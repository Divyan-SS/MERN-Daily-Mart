// frontend/src/components/ProductCard.jsx

import React, { useState, useContext } from 'react';
import { CartContext } from '../context/CartContext';

const ProductCard = ({ product, onOpenRoutineModal }) => {
  const { cartItems, activeRoutine, addToCart, addToRoutine } = useContext(CartContext);

  const [selectedVariantName, setSelectedVariantName] = useState(
    product.variants && product.variants.length > 0 ? product.variants[0].name : ''
  );

  const activeVariant = product.variants?.find((v) => v.name === selectedVariantName) || {
    price: 0,
    originalPrice: 0,
    countInStock: 0,
  };

  // DYNAMIC LOOKUP ENGINE: Intercept reference rows depending on the global active workspace mode
  const currentWorkspaceItemRef = cartItems.find((item) => {
    if (activeRoutine) {
      return (
        item.product === product._id &&
        item.variantName === selectedVariantName &&
        item.routineName === activeRoutine
      );
    } else {
      return (
        item.product === product._id &&
        item.variantName === selectedVariantName &&
        !item.routineName
      );
    }
  });

  // Track total quantity of this specific variant across all contexts for correct stock calculation
  const totalVariantQtyInCart = cartItems
    .filter((item) => item.product === product._id && item.variantName === selectedVariantName)
    .reduce((acc, item) => acc + item.qty, 0);

  // Compute live real-time remaining stock values cleanly
  const remainingLiveStock = Math.max(0, activeVariant.countInStock - totalVariantQtyInCart);
  const currentSelectedQty = currentWorkspaceItemRef ? currentWorkspaceItemRef.qty : 0;

  const handleQtyAdjustment = (targetQty) => {
    if (targetQty < 0) return;

    const packedProduct = {
      ...product,
      variants: product.variants || []
    };

    if (activeRoutine) {
      addToRoutine(packedProduct, selectedVariantName, targetQty, activeRoutine);
    } else {
      addToCart(packedProduct, selectedVariantName, targetQty);
    }
  };

  const handleWorkspaceQtyIncrement = () => {
    if (remainingLiveStock === 0) return;
    handleQtyAdjustment(currentSelectedQty + 1);
  };

  const handleWorkspaceQtyDecrement = () => {
    if (currentSelectedQty === 0) return;
    handleQtyAdjustment(currentSelectedQty - 1);
  };

  const handlePureAddToCart = () => {
    if (remainingLiveStock === 0) return;
    
    const normalCartItem = cartItems.find(
      (item) => item.product === product._id && item.variantName === selectedVariantName && !item.routineName
    );
    const currentNormalQty = normalCartItem ? normalCartItem.qty : 0;
    
    const packedProduct = {
      ...product,
      variants: product.variants || []
    };

    addToCart(packedProduct, selectedVariantName, currentNormalQty + 1);
  };

  const calculateDiscount = (current, original) => {
    if (!original || original <= current) return 0;
    return Math.round(((original - current) / original) * 100);
  };

  const discountPercentage = calculateDiscount(activeVariant.price, activeVariant.originalPrice);

  const getVariantHint = () => {
    if (!product.variants || product.variants.length <= 1) return "";
    
    // Check first variant name to guess type (sizes or general variant/color)
    const firstVarName = product.variants[0].name.toLowerCase();
    
    // Pattern for weights, sizes, liquid measures, counts, or size letters
    if (/\d/.test(firstVarName) || firstVarName.includes('g') || firstVarName.includes('ml') || firstVarName.includes('kg') || firstVarName.includes('pack') || firstVarName.includes('pc') || ['s', 'm', 'l', 'xl', 'xxl'].includes(firstVarName)) {
      return "Check other sizes";
    }
    
    // Otherwise general colors / flavors hint
    return "Check other variants/colors";
  };

  return (
    <>
      {/* DESKTOP VIEW CARD (lg:flex) */}
      <div className="hidden lg:flex bg-white rounded-xl border border-gray-300 overflow-hidden flex-col font-sans text-gray-800 relative">
        
        {/* IMAGE CONTAINER */}
        <div className="relative h-48 bg-white p-4 flex items-center justify-center">
          {discountPercentage > 0 && (
            <span className="absolute top-2 left-2 bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-sm font-bold uppercase tracking-wider z-10">
              {discountPercentage}% OFF
            </span>
          )}

          <img
            src={product.image}
            alt={product.name}
            className="max-h-full max-w-full object-contain"
            onError={(e) => {
              e.target.src = 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600';
            }}
          />
        </div>

        {/* BODY CONTENT */}
        <div className="p-4 flex flex-col flex-grow text-center border-t border-gray-100">
          
          {/* BRAND LEDGER BADGE METADATA */}
          <span className="block text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-0.5 truncate max-w-full">
            {product.brand || 'Store Brand'}
          </span>

          <h3 className="text-gray-900 text-sm font-bold mb-2.5 truncate">
            {product.name}
          </h3>

          {/* VARIANT SELECTOR */}
          <div className="mb-2">
            <div className="relative border border-gray-300 rounded bg-white">
              <select
                value={selectedVariantName}
                onChange={(e) => {
                  const selectedVal = e.target.value;
                  const v = product.variants?.find((varItem) => varItem.name === selectedVal);
                  if (v && v.countInStock === 0) {
                    alert("no stock");
                  }
                  setSelectedVariantName(selectedVal);
                }}
                className="w-full py-1.5 text-xs text-center bg-transparent appearance-none outline-none font-bold text-gray-700 cursor-pointer"
                style={{ textAlignLast: 'center' }}
              >
                {product.variants?.map((v) => (
                  <option key={v._id || v.name} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] text-gray-400 pointer-events-none">
                ▼
              </span>
            </div>
          </div>

          {/* STOCK STATUS FIELD */}
          <div className="text-[10px] uppercase font-bold tracking-wider mb-2">
            {activeVariant.countInStock === 0 ? (
              <div className="space-y-1">
                <span className="text-red-500 bg-red-50 px-2 py-0.5 rounded">No Stock</span>
                {getVariantHint() && (
                  <span className="block text-[9px] text-amber-600 font-bold normal-case leading-none mt-1">
                    {getVariantHint()}
                  </span>
                )}
              </div>
            ) : remainingLiveStock === 0 ? (
              <span className="text-amber-600 bg-amber-50 px-2 py-0.5 rounded">Maxed in Cart</span>
            ) : (
              <span className="text-gray-500">Stock Left: {remainingLiveStock}</span>
            )}
          </div>

          {/* PRICE BAR */}
          <div className="flex items-center justify-center gap-2 mb-2 text-xs font-bold">
            {discountPercentage > 0 && (
              <span className="text-gray-400 line-through font-semibold">
                ₹{Math.round(activeVariant.originalPrice)}
              </span>
            )}
            <span className="text-green-700 text-sm font-extrabold">
              ₹{activeVariant.price}
            </span>
          </div>

          {/* RATINGS LABELS */}
          <div className="flex items-center justify-center gap-1 mb-4 text-xs text-amber-500 font-bold">
            <span>★</span>
            <span className="text-gray-700 text-[11px] font-semibold">
              {product.rating ? product.rating : 'Not Rated'}
            </span>
          </div>

          {/* ACTIONS CONTROL SELECTION PANELS */}
          <div className="mt-auto space-y-2">
            {currentSelectedQty > 0 ? (
              <div className="flex items-center justify-between border border-emerald-600 rounded-lg overflow-hidden w-full bg-white shadow-3xs">
                <button
                  type="button"
                  onClick={handleWorkspaceQtyDecrement}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white w-10 py-1.5 text-sm font-black transition-colors cursor-pointer select-none"
                >
                  -
                </button>
                <span className="text-xs font-bold text-gray-900 px-2 truncate">
                  {activeRoutine ? `In Routine: ` : `In Cart: `}{currentSelectedQty}
                </span>
                <button
                  type="button"
                  onClick={handleWorkspaceQtyIncrement}
                  disabled={remainingLiveStock === 0}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white w-10 py-1.5 text-sm font-black disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors cursor-pointer select-none"
                >
                  +
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={activeRoutine ? handleWorkspaceQtyIncrement : handlePureAddToCart}
                disabled={activeVariant.countInStock === 0 || remainingLiveStock === 0}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs py-2 rounded-lg font-bold uppercase tracking-wider disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors shadow-2xs cursor-pointer"
              >
                {activeVariant.countInStock > 0 
                  ? (remainingLiveStock > 0 
                      ? (activeRoutine ? `➕ Add to ${activeRoutine}` : '🛒 Add to Cart') 
                      : 'Max Reached')
                  : 'Out of Stock'
                }
              </button>
            )}

            {activeRoutine ? (
              <button
                type="button"
                onClick={handlePureAddToCart}
                disabled={remainingLiveStock === 0}
                className="w-full bg-gray-900 hover:bg-black text-white text-xs py-2 rounded-lg font-bold uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-3xs cursor-pointer"
              >
                🛒 Buy Outside Routine
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenRoutineModal(product, selectedVariantName)}
                disabled={activeVariant.countInStock === 0}
                className="w-full bg-white border border-gray-400 hover:border-gray-900 text-gray-900 text-xs py-2 rounded-lg font-bold uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-3xs cursor-pointer"
              >
                📂 Add Routine
              </button>
            )}
          </div>

        </div>
      </div>

      {/* MOBILE/TABLET VIEW COMPACT SQUARE CARD (lg:hidden) */}
      <div className="lg:hidden bg-white rounded-xl border border-gray-300 overflow-hidden flex flex-col aspect-square font-sans text-gray-800 relative p-2 text-left justify-between hover:shadow-sm transition-shadow">
        
        {/* IMAGE AREA */}
        <div className="relative h-[45%] w-full bg-white flex items-center justify-center p-1.5 flex-shrink-0 animate-fade">
          {discountPercentage > 0 && (
            <span className="absolute top-0.5 left-0.5 bg-red-500 text-white text-[8px] px-1 py-0.5 rounded-sm font-bold uppercase tracking-wider z-10 leading-none">
              {discountPercentage}% OFF
            </span>
          )}

          {/* Add Routine Folder Button overlayed on top-right */}
          <button
            type="button"
            onClick={() => onOpenRoutineModal(product, selectedVariantName)}
            disabled={activeVariant.countInStock === 0}
            className="absolute top-0.5 right-0.5 bg-white/90 hover:bg-white text-gray-700 hover:text-emerald-600 w-6 h-6 rounded-full flex items-center justify-center shadow-md border border-gray-200 text-[10px] cursor-pointer z-10 transition-all disabled:opacity-40"
            title="Add to Routine"
          >
            📂
          </button>

          <img
            src={product.image}
            alt={product.name}
            className="max-h-full max-w-full object-contain"
            onError={(e) => {
              e.target.src = 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600';
            }}
          />

          {/* Rating overlayed on bottom-right */}
          <div className="absolute bottom-0.5 right-0.5 bg-amber-50/90 text-amber-600 px-1 py-0.5 rounded text-[8px] font-black flex items-center gap-0.5 shadow-3xs">
            <span>★</span>
            <span className="text-gray-700 font-bold">
              {product.rating ? product.rating : '4.3'}
            </span>
          </div>
        </div>

        {/* DETAILS CONTAINER */}
        <div className="flex flex-col h-[50%] justify-between mt-1 min-h-0">
          
          {/* Brand and Name */}
          <div className="leading-none flex-shrink-0">
            <span className="block text-[8px] xs:text-[9px] text-gray-400 font-extrabold uppercase tracking-wider truncate">
              {product.brand || 'Store Brand'}
            </span>
            <h3 className="text-gray-900 text-[10px] xs:text-[11px] font-black truncate mt-0.5" title={product.name}>
              {product.name}
            </h3>
          </div>

          {/* Variant Selector */}
          <div className="my-0.5 flex-shrink-0">
            <div className="relative border border-gray-300 rounded bg-white">
              <select
                value={selectedVariantName}
                onChange={(e) => {
                  const selectedVal = e.target.value;
                  const v = product.variants?.find((varItem) => varItem.name === selectedVal);
                  if (v && v.countInStock === 0) {
                    alert("no stock");
                  }
                  setSelectedVariantName(selectedVal);
                }}
                className="w-full py-0.5 pl-1.5 pr-4 text-[9px] xs:text-[10px] bg-transparent appearance-none outline-none font-bold text-gray-700 cursor-pointer"
              >
                {product.variants?.map((v) => (
                  <option key={v._id || v.name} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>
              <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[7px] text-gray-400 pointer-events-none">
                ▼
              </span>
            </div>
          </div>

          {/* Stock and Price/Actions Row */}
          <div className="space-y-0.5">
            {/* Stock Status text */}
            <div className="text-[8px] xs:text-[9px] uppercase font-bold tracking-wider leading-none">
              {activeVariant.countInStock === 0 ? (
                <div className="space-y-0.5">
                  <span className="text-red-500 font-black block">No Stock</span>
                  {getVariantHint() && (
                    <span className="text-amber-600 text-[7px] xs:text-[8px] font-bold normal-case block leading-none">
                      {getVariantHint()}
                    </span>
                  )}
                </div>
              ) : remainingLiveStock === 0 ? (
                <span className="text-amber-600 font-black">Maxed</span>
              ) : (
                <span className="text-gray-400">Stock: {remainingLiveStock}</span>
              )}
            </div>

            {/* Price and Actions footer row */}
            <div className="flex items-center justify-between gap-1 pt-0.5">
              {/* Prices */}
              <div className="flex flex-col items-start leading-none">
                {discountPercentage > 0 && (
                  <span className="text-gray-400 line-through text-[8px] xs:text-[9px]">
                    ₹{Math.round(activeVariant.originalPrice)}
                  </span>
                )}
                <span className="text-green-700 text-[10px] xs:text-[11px] font-black">
                  ₹{activeVariant.price}
                </span>
              </div>

              {/* Add / Qty Controls */}
              <div className="flex-shrink-0">
                {currentSelectedQty > 0 ? (
                  <div className="flex items-center border border-emerald-600 rounded bg-white h-5 overflow-hidden w-12 xs:w-14">
                    <button
                      type="button"
                      onClick={handleWorkspaceQtyDecrement}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white w-4 h-full flex items-center justify-center font-black text-[9px] xs:text-[10px] cursor-pointer"
                    >
                      -
                    </button>
                    <span className="flex-grow text-[9px] xs:text-[10px] font-black text-center text-gray-800 leading-none">
                      {currentSelectedQty}
                    </span>
                    <button
                      type="button"
                      onClick={handleWorkspaceQtyIncrement}
                      disabled={remainingLiveStock === 0}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white w-4 h-full flex items-center justify-center font-black text-[9px] xs:text-[10px] disabled:bg-gray-200 disabled:text-gray-400 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={activeRoutine ? handleWorkspaceQtyIncrement : handlePureAddToCart}
                    disabled={activeVariant.countInStock === 0 || remainingLiveStock === 0}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] xs:text-[10px] px-2 py-1 rounded font-black uppercase tracking-wider disabled:bg-gray-200 disabled:text-gray-400 cursor-pointer leading-none flex items-center justify-center"
                  >
                    {activeVariant.countInStock > 0 
                      ? (remainingLiveStock > 0 ? 'ADD' : 'MAX')
                      : 'OUT'
                    }
                  </button>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>
    </>
  );
};

export default ProductCard;