// frontend/src/pages/Cart.jsx

import React, { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CartContext } from '../context/CartContext';

const Cart = () => {
  const {
    activeRoutine,
    visibleCartItems,
    selectedItems,
    toggleItemSelection,
    updateProductEntryInCentralStorage,
    removeFromContext,
    discardSelectedProducts,
    runLiveInventoryProtectionGuard
  } = useContext(CartContext);

  const navigate = useNavigate();
  const [guardErrors, setGuardErrors] = useState([]);
  const [isValidating, setIsValidating] = useState(false);

  const handleVariantDropdownChange = (item, newVariantName) => {
    const productReconstruct = {
      _id: item.product,
      name: item.name,
      image: item.image,
      variants: item.rawVariants || []
    };

    const targetVariantData = item.rawVariants?.find(v => v.name === newVariantName);
    const maxStock = targetVariantData ? targetVariantData.countInStock : 0;
    
    // Safety clamp quantity automatically against new variant stock ceilings
    const safeQty = Math.min(item.qty, maxStock) || 1;

    updateProductEntryInCentralStorage(
      productReconstruct, 
      item.variantName, 
      newVariantName, 
      safeQty, 
      activeRoutine
    );
  };

  const handleQuantityStepButton = (item, action) => {
    const change = action === 'increment' ? 1 : -1;
    const finalQty = item.qty + change;
    
    if (finalQty < 1) return;
    if (finalQty > item.countInStock) {
      alert(`Sorry, maximum available stock reached (${item.countInStock} units left).`);
      return;
    }

    const productReconstruct = { _id: item.product, name: item.name, image: item.image, variants: item.rawVariants || [] };
    updateProductEntryInCentralStorage(productReconstruct, item.variantName, item.variantName, finalQty, activeRoutine);
  };

  const handleManualKeyboardQuantityInput = (item, eventInputString) => {
    const standardizedDigits = eventInputString.replace(/[^0-9]/g, '');
    if (standardizedDigits === '') return;

    let computedValue = Number(standardizedDigits);
    if (computedValue < 1) computedValue = 1;
    if (computedValue > item.countInStock) {
      alert(`⚠️ Bounds alert: Limiting entry input map to max available stock (${item.countInStock} units left).`);
      computedValue = item.countInStock;
    }

    const productReconstruct = { _id: item.product, name: item.name, image: item.image, variants: item.rawVariants || [] };
    updateProductEntryInCentralStorage(productReconstruct, item.variantName, item.variantName, computedValue, activeRoutine);
  };

  const handleManualInputBlurFallback = (item) => {
    if (!item.qty || item.qty < 1) {
      const productReconstruct = { _id: item.product, name: item.name, image: item.image, variants: item.rawVariants || [] };
      updateProductEntryInCentralStorage(productReconstruct, item.variantName, item.variantName, 1, activeRoutine);
    }
  };

  const handleClearCurrentWorkspace = () => {
    const message = activeRoutine 
      ? `Are you completely sure you want to discard ALL products from the "${activeRoutine}" routine workspace?`
      : 'Are you completely sure you want to discard ALL items from your active shopping cart?';

    if (!window.confirm(message)) return;

    visibleCartItems.forEach((item) => {
      removeFromContext(item.product, item.variantName, item.routineName || 'normal');
    });
  };

  // PRODUCTION-GRADE SECURE CHECKOUT COUPLING GUARD
  const handleSecureCheckoutHandler = async () => {
    if (visibleCartItems.length === 0) return alert('Your current workspace is empty.');
    setGuardErrors([]);

    try {
      setIsValidating(true);
      const protectionResult = await runLiveInventoryProtectionGuard();
      setIsValidating(false);

      if (!protectionResult.passed) {
        setGuardErrors(protectionResult.errors || ["Stock validation conflicts triggered."]);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      navigate('/checkout');
    } catch (err) {
      setIsValidating(false);
      alert("Validation engine drop-off fault occurred.");
    }
  };

  const calculateInlineOfferPercentage = (current, original) => {
    if (!original || original <= current) return 0;
    return Math.round(((original - current) / original) * 100);
  };

  return (
    <div className="max-w-[1200px] mx-auto py-8 font-sans text-gray-800">
      
      <style>{`
        @keyframes fadeInRow {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes popIn {
          from { transform: scale(0.98); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .animate-row {
          animation: fadeInRow 0.45s ease-out forwards;
        }
        .animate-pop {
          animation: popIn 0.35s ease-out forwards;
        }
      `}</style>

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 border-b border-gray-200 pb-3 animate-pop">
        <div className="flex items-center gap-2">
          <span className="text-2xl animate-bounce">{activeRoutine ? '📁' : '🛒'}</span>
          <h1 className="text-xl font-bold text-gray-900 uppercase tracking-tight">
            {activeRoutine ? `Workspace Cart: ${activeRoutine}` : 'Your Shopping Cart'}
          </h1>
        </div>
        {activeRoutine && (
          <span className="bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
            Viewing Routine Collection Slots Only
          </span>
        )}
      </div>

      {/* REJECTION WARNINGS */}
      {guardErrors.length > 0 && (
        <div className="mb-6 bg-red-50 border border-red-300 text-red-800 rounded-xl p-4 space-y-2 animate-pulse text-xs font-bold shadow-xs">
          <p className="uppercase tracking-wider text-red-900 font-black flex items-center gap-1">⚠️ Checkout Blocked: Real-Time Stock Collision</p>
          <ul className="list-disc pl-4 space-y-1 font-semibold">
            {guardErrors.map((err, idx) => <li key={idx}>{err}</li>)}
          </ul>
          <p className="text-[11px] text-red-600 font-medium pt-1">Quantities have been automatically matched with remaining storage ceilings. Review items before reprocessing payment gateways.</p>
        </div>
      )}

      {/* EMPTY STATE */}
      {visibleCartItems.length === 0 ? (
        <div className="text-center py-16 bg-white border border-dashed border-gray-300 rounded-2xl max-w-2xl mx-auto p-6 shadow-xs animate-pop">
          <p className="text-gray-600 text-sm font-bold">
            {activeRoutine ? `This "${activeRoutine}" workspace context is empty.` : 'Your shopping cart is currently empty.'}
          </p>
          <p className="text-xs text-gray-400 mt-1 font-semibold">
            {activeRoutine 
              ? 'Browse items to save reusable grocery products into this custom workspace context.' 
              : 'Browse through items to append standard groceries here. 🍎'}
          </p>
          <Link
            to="/browse"
            className="inline-block mt-5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs uppercase tracking-widest px-6 py-2.5 rounded-lg font-bold transition-all hover:scale-105 active:scale-95 shadow-2xs"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          
          {/* LIVE EDITABLE PRODUCT CARDS HUB */}
          <div className="space-y-3.5">
            {visibleCartItems.map((item, index) => {
              const currentContext = item.routineName || 'normal';
              const itemKey = `${item.product}-${item.variantName}-${currentContext}-${item.userId}`;
              const isSelected = selectedItems.includes(itemKey);
              const inlineDiscountPct = calculateInlineOfferPercentage(item.price, item.originalPrice);

              return (
                <div
                  key={itemKey}
                  style={{ animationDelay: `${index * 40}ms` }}
                  className="bg-white border border-gray-300 rounded-xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between shadow-2xs animate-row hover:shadow-sm transition-all duration-200"
                >
                  
                  {/* CHECKBOX, IMAGE THUMBNAIL, AND STOCK INDICATOR */}
                  <div className="flex items-center gap-4 w-full md:w-auto md:flex-2">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleItemSelection(item.product, item.variantName, currentContext)}
                      className="w-4 h-4 rounded border-gray-400 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />

                    <div className="relative w-14 h-16 flex-shrink-0 bg-white border border-gray-200 flex items-center justify-center p-1 rounded-lg">
                      <img src={item.image} alt="" className="max-h-full max-w-full object-contain" />
                      {inlineDiscountPct > 0 && (
                        <span className="absolute -top-1.5 -left-1.5 bg-red-500 text-white font-black text-[8px] px-1 rounded-xs">
                          {inlineDiscountPct}%
                        </span>
                      )}
                    </div>

                    <div className="truncate max-w-[200px]">
                      <h3 className="text-gray-900 text-sm font-bold truncate">{item.name}</h3>
                      <p className="text-[10px] text-gray-400 font-bold uppercase mt-0.5 tracking-wide">
                        {item.countInStock > 0 ? `Stock: ${item.countInStock} Left` : "Out Of Stock"}
                      </p>
                    </div>
                  </div>

                  {/* IN-LINE VARIANT SELECTOR DROPDOWN */}
                  <div className="w-full md:w-auto md:flex-1">
                    <div className="relative border border-gray-300 rounded-lg bg-gray-50/50">
                      <select
                        value={item.variantName}
                        onChange={(e) => handleVariantDropdownChange(item, e.target.value)}
                        className="w-full py-2 pl-3 pr-8 text-xs text-left bg-transparent appearance-none outline-none font-bold text-gray-700 cursor-pointer"
                      >
                        {item.rawVariants?.map((v) => (
                          <option key={v._id || v.name} value={v.name}>
                            Size/Pack: {v.name}
                          </option>
                        ))}
                      </select>
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[8px] text-gray-400 pointer-events-none">▼</span>
                    </div>
                  </div>

                  {/* PRICE BAR WITH ORIGINAL AND SELLING PRICE LABELS */}
                  <div className="w-full md:w-auto md:flex-1 flex md:flex-col justify-start md:items-center gap-1.5 text-xs">
                    {inlineDiscountPct > 0 && (
                      <span className="text-gray-400 line-through font-semibold text-[11px]">
                        ₹{Math.round(item.originalPrice)}
                      </span>
                    )}
                    <span className="text-green-700 text-sm font-extrabold">₹{item.price}</span>
                  </div>

                  {/* INLINE STEPPER WITH MANUAL KEYBOARD INPUT BLOCK */}
                  <div className="w-full md:w-auto flex items-center justify-start md:justify-center gap-1.5 md:flex-1">
                    <button
                      type="button"
                      onClick={() => handleQuantityStepButton(item, 'decrement')}
                      className="bg-gray-100 hover:bg-gray-200 border border-gray-300 text-gray-800 w-7 h-7 rounded-md flex items-center justify-center text-sm font-black transition-colors"
                    >
                      -
                    </button>

                    <input
                      type="text"
                      value={item.qty}
                      onChange={(e) => handleManualKeyboardQuantityInput(item, e.target.value)}
                      onBlur={() => handleManualInputBlurFallback(item)}
                      className="w-10 h-7 border border-gray-300 text-center text-xs font-bold text-gray-900 bg-white rounded-md outline-none focus:border-emerald-500"
                    />

                    <button
                      type="button"
                      onClick={() => handleQuantityStepButton(item, 'increment')}
                      disabled={item.qty >= item.countInStock}
                      className="bg-gray-100 hover:bg-gray-200 border border-gray-300 text-gray-800 w-7 h-7 rounded-md flex items-center justify-center text-sm font-black transition-colors disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>

                  {/* DELETE / REMOVE ACTION BUTTON */}
                  <div className="w-full md:w-auto flex justify-end items-center md:flex-1">
                    <button
                      type="button"
                      onClick={() => removeFromContext(item.product, item.variantName, currentContext)}
                      className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 bg-red-50/50 hover:bg-red-50 font-bold transition-all shadow-3xs"
                    >
                      Remove
                    </button>
                  </div>

                </div>
              );
            })}
          </div>

          {/* SYSTEM INTERPRETATION FOOTER BUTTON MATRIX */}
          <div className="flex flex-col items-center gap-4 mt-8 pt-6 border-t border-gray-200 animate-pop">
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/browse')}
                className="text-gray-700 bg-white hover:bg-gray-50 text-[11px] uppercase tracking-wider px-5 py-2.5 rounded-lg border border-gray-300 font-bold transition-all shadow-3xs hover:scale-102"
              >
                + Add More Products
              </button>

              <button
                type="button"
                onClick={() => discardSelectedProducts(activeRoutine || 'normal')}
                disabled={selectedItems.length === 0}
                className="text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 text-[11px] uppercase tracking-wider px-5 py-2.5 rounded-lg font-bold transition-all disabled:opacity-40"
              >
                Discard Selected
              </button>

              <button
                type="button"
                onClick={handleClearCurrentWorkspace}
                className="text-white bg-red-600 hover:bg-red-700 text-[11px] uppercase tracking-wider px-5 py-2.5 rounded-lg font-bold transition-all hover:scale-102"
              >
                {activeRoutine ? 'Clear Workspace' : 'Clear Cart'}
              </button>
            </div>

            <button
              type="button"
              disabled={isValidating}
              onClick={handleSecureCheckoutHandler}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs uppercase tracking-widest px-10 py-3 rounded-lg font-bold tracking-widest transition-all mt-2 shadow-sm disabled:bg-gray-400 active:scale-95"
            >
              {isValidating ? "⏳ Validating Store Stock..." : (activeRoutine ? `Proceed with ${activeRoutine} Routine` : 'Proceed to Pay')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Cart;