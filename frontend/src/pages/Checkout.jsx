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
    clearCart,
  } = useContext(CartContext);

  const { userInfo } = useContext(AuthContext);
  const navigate = useNavigate();

  const [address, setAddress] = useState(shippingAddress.address || '');
  const [city, setCity] = useState(shippingAddress.city || '');
  const [postalCode, setPostalCode] = useState(shippingAddress.postalCode || '');
  const [country, setCountry] = useState(shippingAddress.country || '');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (cartItems.length === 0) {
      navigate('/browse');
    }
  }, [cartItems, navigate]);

  // REDUCER ENGINE: Group items dynamically by their assigned custom routine folders
  const groupedItems = cartItems.reduce((groups, item) => {
    const key = item.routineName || 'Normal Products';
    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(item);
    return groups;
  }, {});

  // Compute aggregated comprehensive costs across all normal and organized rows
  const aggregateItemsPrice = cartItems.reduce((acc, item) => acc + item.price * item.qty, 0);
  const aggregateShippingPrice = aggregateItemsPrice > 100 || aggregateItemsPrice === 0 ? 0 : 10;
  const aggregateTaxPrice = Number((0.15 * aggregateItemsPrice).toFixed(2));
  const aggregateTotalPrice = Number((aggregateItemsPrice + aggregateShippingPrice + aggregateTaxPrice).toFixed(2));

  const placeOrderHandler = async (e) => {
    e.preventDefault();
    setError(null);

    if (!address || !city || !postalCode || !country) {
      setError('⚠️ Please fill out all delivery address fields before proceeding.');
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

      // Construct a scalable, multi-routine execution order payload map
      const orderPayload = {
        orderItems: cartItems.map(item => ({
          product: item.product,
          name: item.name,
          image: item.image,
          price: item.price,
          variantName: item.variantName,
          qty: item.qty,
          routineGroupLabel: item.routineName || 'Normal'
        })),
        shippingAddress: compiledAddress,
        paymentMethod,
        itemsPrice: aggregateItemsPrice,
        taxPrice: aggregateTaxPrice,
        shippingPrice: aggregateShippingPrice,
        totalPrice: aggregateTotalPrice,
        orderType: 'OrganizedGroceryGrid'
      };

      const { data } = await axios.post('/api/orders', orderPayload, config);

      clearCart();
      setLoading(false);
      navigate(`/payment/${data._id}`);
    } catch (err) {
      setLoading(false);
      setError(err.response?.data?.message || err.message);
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="max-w-[1200px] mx-auto py-8 font-sans">
        <div className="bg-white border border-gray-300 rounded-2xl py-20 flex flex-col items-center justify-center text-center px-4 shadow-xs">
          <h3 className="text-base font-semibold text-gray-900 mb-2">📦 Your checkout pipeline is empty</h3>
          <p className="text-gray-500 text-xs mb-6 max-w-sm font-medium">Add products as standard purchases or inside a routine folder to checkout.</p>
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
        <p className="text-xs text-gray-500 font-semibold mt-0.5">Review normal items and grouped routine lists before executing payment.</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-300 text-red-700 text-xs p-3.5 rounded-xl font-bold animate-pulse">
          {error}
        </div>
      )}

      <form onSubmit={placeOrderHandler} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* LEFT TWO-COLUMNS: DETAILS & ITEM LISTS */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* DELIVERY ADDRESS BLOCK */}
          <div className="bg-white border border-gray-300 p-6 rounded-xl shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider border-b border-gray-100 pb-1.5">📍 Delivery Address</h2>
            <div>
              <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Street Address</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter flat number, wing, street name, and area"
                className="w-full border border-gray-300 p-2.5 rounded text-xs text-gray-900 font-medium bg-white focus:border-emerald-500 outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">City</label>
                <input type="text" required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="w-full border border-gray-300 p-2.5 rounded text-xs text-gray-900 font-medium bg-white focus:border-emerald-500 outline-none" />
              </div>
              <div>
                <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Postal Code</label>
                <input type="text" required value={postalCode} onChange={(e) => setPostalCode(e.target.value)} placeholder="Pincode" className="w-full border border-gray-300 p-2.5 rounded text-xs text-gray-900 font-medium bg-white focus:border-emerald-500 outline-none" />
              </div>
              <div>
                <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Country</label>
                <input type="text" required value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Country" className="w-full border border-gray-300 p-2.5 rounded text-xs text-gray-900 font-medium bg-white focus:border-emerald-500 outline-none" />
              </div>
            </div>
          </div>

          {/* CHOSEN ORGANIZATIONAL GROUP ITEM SEGMENTS */}
          <div className="bg-white border border-gray-300 p-6 rounded-xl shadow-xs space-y-6">
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider border-b border-gray-100 pb-1.5">📦 Shipment Contents Check</h2>
            
            {Object.keys(groupedItems).map((groupName) => (
              <div key={groupName} className="border border-gray-200 rounded-xl overflow-hidden shadow-xs">
                {/* Section Group Banner */}
                <div className="bg-gray-50 border-b border-gray-200 px-4 py-2 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-900">
                    {groupName === 'Normal Products' ? '🛒 Standard Items (Unassigned)' : `📁 Routine: ${groupName}`}
                  </span>
                  <span className="text-[10px] font-bold bg-white text-gray-600 border border-gray-300 px-2 py-0.5 rounded-full">
                    {groupedItems[groupName].length} Item(s)
                  </span>
                </div>

                {/* Group Rows List */}
                <div className="divide-y divide-gray-100 bg-white">
                  {groupedItems[groupName].map((item) => (
                    <div key={`${item.product}-${item.variantName}-${groupName}`} className="p-3.5 flex items-center justify-between gap-4 text-xs">
                      <div className="flex items-center gap-3">
                        <img src={item.image} alt={item.name} className="w-8 h-9 object-contain bg-gray-50 p-0.5 rounded border" />
                        <div>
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

          {/* SECURE GATEWAYS PAYMENT BOX */}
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

        {/* RIGHT COLUMN: AGGREGATE PRICE INVOICE CONTAINER */}
        <div className="bg-white border border-gray-300 p-5 rounded-xl space-y-4 shadow-xs sticky top-4">
          <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider border-b border-gray-100 pb-2">📊 Consolidated Invoice Summary</h3>
          <div className="space-y-2.5 text-xs text-gray-700 font-medium">
            <div className="flex justify-between">
              <span>All Items Subtotal</span>
              <span className="text-gray-900 font-semibold">₹{aggregateItemsPrice.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Global Shipping Charges</span>
              <span className="text-gray-900 font-semibold">₹{aggregateShippingPrice.toFixed(2)}</span>
            </div>
            <div className="flex justify-between border-b border-gray-200 pb-2">
              <span>Tax Valuation (GST 15%)</span>
              <span className="text-gray-900 font-semibold">₹{aggregateTaxPrice.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-green-700 font-bold text-sm pt-2">
              <span>💰 Total Aggregate Payable Cost</span>
              <span className="text-sm font-bold">₹{aggregateTotalPrice.toFixed(2)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-4 py-3 rounded-lg font-bold uppercase tracking-widest transition-all disabled:bg-gray-300 active:scale-95 shadow-xs"
          >
            {loading ? '⏳ Processing Secure Order Matrix...' : '🚀 Place Order & Pay'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Checkout;