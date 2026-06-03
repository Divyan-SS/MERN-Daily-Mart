// frontend/src/pages/Checkout.jsx
import React, { useState, useContext, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';

const Checkout = () => {
  const {
    cartItems,
    shippingAddress,
    paymentMethod,
    saveShippingAddress,
    savePaymentMethod,
    clearNormalCart,
  } = useContext(CartContext);

  const { userInfo } = useContext(AuthContext);
  const navigate = useNavigate();

  const [deliveryLocation, setDeliveryLocation] = useState(() => {
    try {
      const loc = localStorage.getItem('deliveryLocation');
      return loc ? JSON.parse(loc) : null;
    } catch (e) {
      return null;
    }
  });

  const [address, setAddress] = useState(() => {
    if (shippingAddress.address) return shippingAddress.address;
    try {
      const loc = localStorage.getItem('deliveryLocation');
      if (loc) {
        const parsed = JSON.parse(loc);
        return parsed.streetAndArea || parsed.area || parsed.address || '';
      }
    } catch (e) {}
    return '';
  });
  const [city, setCity] = useState(shippingAddress.city || 'Tiruppur');
  const [postalCode, setPostalCode] = useState(() => {
    if (shippingAddress.postalCode) return shippingAddress.postalCode;
    try {
      const loc = localStorage.getItem('deliveryLocation');
      if (loc) {
        const parsed = JSON.parse(loc);
        return parsed.postcode || '';
      }
    } catch (e) {}
    return '';
  });
  const [country, setCountry] = useState(shippingAddress.country || 'India');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Only check normal cart items (without routineName)
    const normalItems = cartItems.filter(item => !item.routineName);
    if (normalItems.length === 0) {
      navigate('/browse');
    }

    try {
      const loc = localStorage.getItem('deliveryLocation');
      if (loc) {
        const parsed = JSON.parse(loc);
        setDeliveryLocation(parsed);
        if (!address) {
          setAddress(parsed.streetAndArea || parsed.area || parsed.address || '');
        }
        if (!postalCode) {
          setPostalCode(parsed.postcode || '');
        }
      }
    } catch (e) {}
  }, [cartItems, navigate]);

  useEffect(() => {
    const handleLocationChange = (e) => {
      const parsed = e.detail;
      setDeliveryLocation(parsed);
      if (parsed) {
        setAddress(parsed.streetAndArea || parsed.area || parsed.address || '');
        setPostalCode(parsed.postcode || '');
      }
    };
    window.addEventListener('deliveryLocationChanged', handleLocationChange);
    return () => {
      window.removeEventListener('deliveryLocationChanged', handleLocationChange);
    };
  }, []);

  // 🔥 Only normal items (without routineName) are considered for checkout
  const normalCartItems = cartItems.filter(item => !item.routineName);

  const aggregateItemsPrice = normalCartItems.reduce((acc, item) => acc + item.price * item.qty, 0);

  // Calculate delivery charge based on the distance matrix:
  // 0-2 km: Free
  // 2-5 km: ₹10 - ₹20
  // 5-8 km: ₹20 - ₹40
  // 8-10 km: ₹40 - ₹60
  // Above 10 km: actual cost (₹60 + ₹15/km surcharge)
  const distance = deliveryLocation ? Number(deliveryLocation.distance) || 0 : 0;
  
  const calculateShipping = (dist) => {
    if (dist <= 2) return 0;
    if (dist <= 5) return Math.round(10 + ((dist - 2) / 3) * 10);
    if (dist <= 8) return Math.round(20 + ((dist - 5) / 3) * 20);
    if (dist <= 10) return Math.round(40 + ((dist - 8) / 2) * 20);
    return Math.round(60 + (dist - 10) * 15);
  };

  const aggregateShippingPrice = aggregateItemsPrice === 0 ? 0 : calculateShipping(distance);

  // Calculate GST dynamically from each item's specific rate (0%, 5%, 18%, 28%)
  const aggregateTaxPrice = Number(
    normalCartItems.reduce((acc, item) => {
      const itemGst = item.gst || 0;
      return acc + (item.price * item.qty * itemGst) / 100;
    }, 0).toFixed(2)
  );

  const aggregateTotalPrice = Number((aggregateItemsPrice + aggregateShippingPrice + aggregateTaxPrice).toFixed(2));

  const groupedItems = { 'Normal Products': normalCartItems };

  const placeOrderHandler = async (e) => {
    e.preventDefault();
    setError(null);

    if (!deliveryLocation) {
      setError('⚠️ Please select your delivery location using the "Set Delivery Location" button in the navigation bar first.');
      return;
    }

    if (!address || !city || !postalCode) {
      setError('⚠️ Please fill out all delivery address fields before proceeding.');
      return;
    }

    if (normalCartItems.length === 0) {
      setError('⚠️ Your cart is empty. Use "Checkout Full Routine" from a routine page to copy routine items to your cart first.');
      return;
    }

    const compiledAddress = { address, city, postalCode, country };
    saveShippingAddress(compiledAddress);

    try {
      setLoading(true);
      const config = {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userInfo.token}`,
        },
      };

      const orderPayload = {
        orderItems: normalCartItems.map(item => ({
          product: item.product,
          name: item.name,
          image: item.image,
          price: item.price,
          variantName: item.variantName,
          qty: item.qty,
          gst: item.gst || 0,
          routineGroupLabel: 'Normal'
        })),
        shippingAddress: compiledAddress,
        deliveryLocation: deliveryLocation ? {
          lat: deliveryLocation.lat,
          lng: deliveryLocation.lng,
          address: deliveryLocation.address,
          area: deliveryLocation.area || '',
          distance: Number(deliveryLocation.distance) || 0
        } : undefined,
        paymentMethod,
        itemsPrice: aggregateItemsPrice,
        taxPrice: aggregateTaxPrice,
        shippingPrice: aggregateShippingPrice,
        totalPrice: aggregateTotalPrice,
        orderType: 'OrganizedGroceryGrid'
      };

      const { data } = await axios.post('/api/orders', orderPayload, config);

      // Clear only the normal cart items (keep routine items in state)
      clearNormalCart();
      
      setLoading(false);
      navigate(`/payment/${data._id}`);
    } catch (err) {
      setLoading(false);
      setError(err.response?.data?.message || err.message);
    }
  };

  if (normalCartItems.length === 0) {
    return (
      <div className="max-w-[1200px] mx-auto py-8 font-sans">
        <div className="bg-white border border-gray-300 rounded-2xl py-20 flex flex-col items-center justify-center text-center px-4 shadow-xs">
          <h3 className="text-base font-semibold text-gray-900 mb-2">📦 Your checkout pipeline is empty</h3>
          <p className="text-gray-500 text-xs mb-6 max-w-sm font-medium">Add products to your cart, or use "Checkout Full Routine" from a routine page to copy routine items here.</p>
          <Link to="/browse" className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-5 py-2.5 rounded-lg uppercase tracking-wider font-semibold shadow-xs">
            ➕ Browse Products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`max-w-[1200px] mx-auto py-6 space-y-6 font-sans text-gray-800 transition-all duration-500 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}>
      <div className="border-b border-gray-200 pb-3">
        <h1 className="text-xl font-bold text-gray-900 uppercase tracking-tight">🧾 Secure Checkout</h1>
        <p className="text-xs text-gray-500 font-semibold mt-0.5">Review your normal cart items. Routine items are not included – use a routine page to copy them first.</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-300 text-red-700 text-xs p-3.5 rounded-xl font-bold animate-pulse">
          {error}
        </div>
      )}

      <form onSubmit={placeOrderHandler} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          {/* Warning banner if deliveryLocation is not set */}
          {!deliveryLocation && (
            <div className="bg-amber-50 border border-amber-300 text-amber-800 text-xs p-4 rounded-xl font-semibold flex items-center gap-3 shadow-xs">
              <svg className="w-5 h-5 text-amber-600 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
              </svg>
              <div>
                <p className="font-bold">Delivery Location Map Pin Required</p>
                <p className="mt-0.5">Please click the "Set Delivery Location" option in the top navigation bar to lock your delivery coordinates in Tiruppur.</p>
              </div>
            </div>
          )}

          {/* Delivery address block */}
          <div className="bg-white border border-gray-300 p-6 rounded-xl shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider border-b border-gray-100 pb-1.5 flex items-center gap-1.5">
              <svg className="w-4 h-4 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
              </svg>
              <span>Delivery Address</span>
            </h2>
            <div>
              <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Street Address / Area</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter flat number, wing, street name, and area"
                className="w-full border border-gray-300 p-2.5 rounded text-xs text-gray-900 font-medium bg-white focus:border-emerald-500 outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">District</label>
                <input 
                  type="text" 
                  required 
                  readOnly 
                  value={city} 
                  className="w-full border border-gray-200 bg-gray-50 p-2.5 rounded text-xs text-gray-500 font-semibold cursor-not-allowed outline-none" 
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Postal Code</label>
                <input 
                  type="text" 
                  required 
                  value={postalCode} 
                  onChange={(e) => setPostalCode(e.target.value)} 
                  placeholder="Pincode" 
                  className="w-full border border-gray-300 p-2.5 rounded text-xs text-gray-900 font-medium bg-white focus:border-emerald-500 outline-none" 
                />
              </div>
            </div>

            {deliveryLocation && (
              <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-3.5 text-xs text-gray-700 space-y-1.5 shadow-2xs">
                <p className="font-bold text-emerald-950 flex items-center gap-1.5">
                  <span>🚗 Map Pin Registered</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-semibold text-emerald-800">
                  <div>
                    <span className="text-emerald-600">Coordinates:</span> {deliveryLocation.lat.toFixed(6)}, {deliveryLocation.lng.toFixed(6)}
                  </div>
                  <div>
                    <span className="text-emerald-600">Distance from Depot:</span> {Number(deliveryLocation.distance).toFixed(2)} km
                  </div>
                </div>
              </div>
            )}
            {deliveryLocation && distance > 10 && (
              <div className="mt-3 bg-amber-50/60 border border-amber-200 text-amber-900 p-3.5 rounded-xl text-xs font-bold text-left animate-pulse">
                ⚠️ Long Distance Delivery: Your location is {distance.toFixed(1)} km away from our central hub. A premium actual-cost delivery surcharge is applied.
              </div>
            )}
          </div>

          {/* Items list (only normal items) */}
          <div className="bg-white border border-gray-300 p-6 rounded-xl shadow-xs space-y-6">
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider border-b border-gray-100 pb-1.5">📦 Shipment Contents</h2>
            {Object.keys(groupedItems).map((groupName) => (
              <div key={groupName} className="border border-gray-200 rounded-xl overflow-hidden shadow-xs">
                <div className="bg-gray-50 border-b border-gray-200 px-4 py-2 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-900">🛒 {groupName}</span>
                  <span className="text-[10px] font-bold bg-white text-gray-600 border border-gray-300 px-2 py-0.5 rounded-full">
                    {groupedItems[groupName].length} Item(s)
                  </span>
                </div>
                <div className="divide-y divide-gray-100 bg-white">
                  {groupedItems[groupName].map((item) => (
                    <div key={`${item.product}-${item.variantName}`} className="p-3.5 flex items-center justify-between gap-4 text-xs">
                      <div className="flex items-center gap-3">
                        <img src={item.image} alt={item.name} className="w-8 h-9 object-contain bg-gray-50 p-0.5 rounded border" />
                        <div className="text-left">
                          {item.brand && <span className="block font-semibold text-[11px] text-emerald-600 uppercase tracking-wider mb-0.5">{item.brand}</span>}
                          <p className="font-semibold text-gray-900">{item.name}</p>
                          <p className="text-[10px] text-gray-400 font-bold uppercase">Variant: {item.variantName}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-gray-600">Qty: {item.qty}</p>
                        <p className="font-bold text-gray-900">₹{(item.price * item.qty).toFixed(2)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Payment options (unchanged) */}
          <div className="bg-white border border-gray-300 p-6 rounded-xl shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">💳 Payment Options</h2>
            <label className="flex items-center gap-2 border border-gray-300 p-3 rounded-lg cursor-pointer hover:bg-gray-50 transition">
              <input type="radio" value="PayPal" checked={paymentMethod === 'PayPal'} onChange={(e) => savePaymentMethod(e.target.value)} className="w-4 h-4 text-emerald-600 focus:ring-emerald-500" />
              <span className="text-xs text-gray-900 font-semibold">PayPal / NetBanking Secure Gateway</span>
            </label>
            <label className="flex items-center gap-2 border border-gray-300 p-3 rounded-lg cursor-pointer hover:bg-gray-50 transition">
              <input type="radio" value="Stripe" checked={paymentMethod === 'Stripe'} onChange={(e) => savePaymentMethod(e.target.value)} className="w-4 h-4 text-emerald-600 focus:ring-emerald-500" />
              <span className="text-xs text-gray-900 font-semibold">Credit Card / Debit Card (Stripe Secure)</span>
            </label>
          </div>
        </div>

        {/* Summary (unchanged) */}
        <div className="bg-white border border-gray-300 p-5 rounded-xl space-y-4 shadow-xs sticky top-4">
          <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider border-b border-gray-100 pb-2">📊 Invoice Summary</h3>
          <div className="space-y-2.5 text-xs text-gray-700 font-medium">
            <div className="flex justify-between"><span>Subtotal</span><span className="text-gray-900 font-semibold">₹{aggregateItemsPrice.toFixed(2)}</span></div>
            <div className="flex justify-between">
              <span>Shipping {distance > 0 ? `(${distance.toFixed(1)} km)` : ''}</span>
              <span className="text-gray-900 font-semibold">
                {aggregateShippingPrice === 0 ? 'Free' : `₹${aggregateShippingPrice.toFixed(2)}`}
              </span>
            </div>
            <div className="flex justify-between border-b border-gray-200 pb-2">
              <span>GST (Calculated)</span>
              <span className="text-gray-900 font-semibold">₹{aggregateTaxPrice.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-green-700 font-bold text-sm pt-2">
              <span>💰 Total</span>
              <span className="text-sm font-bold">₹{aggregateTotalPrice.toFixed(2)}</span>
            </div>
          </div>
          <button type="submit" disabled={loading || !deliveryLocation} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-4 py-3 rounded-lg font-bold uppercase tracking-widest transition-all disabled:bg-gray-300 active:scale-95 shadow-xs cursor-pointer">
            {loading ? '⏳ Processing...' : '🚀 Place Order & Pay'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Checkout;