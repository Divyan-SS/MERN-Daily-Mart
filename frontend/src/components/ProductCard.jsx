// frontend/src/components/ProductCard.jsx

import React, { useState, useContext } from 'react';
import { CartContext } from '../context/CartContext';

const ProductCard = ({ product, onOpenRoutineModal }) => {
  const { cartItems, addToCart } = useContext(CartContext);

  const [selectedVariantName, setSelectedVariantName] = useState(
    product.variants && product.variants.length > 0 ? product.variants[0].name : ''
  );

  const activeVariant = product.variants.find((v) => v.name === selectedVariantName) || {
    price: 0,
    originalPrice: 0,
    countInStock: 0,
  };

  // Tracks standard items uniquely via ProductID + VariantName + (routineName = null)
  const normalCartItemRef = cartItems.find(
    (item) =>
      item.product === product._id &&
      item.variantName === selectedVariantName &&
      !item.routineName
  );

  const handleStandardAddToCart = () => {
    if (activeVariant.countInStock === 0) {
      alert('Sorry, this item is currently out of stock.');
      return;
    }
    const currentQty = normalCartItemRef ? normalCartItemRef.qty : 0;
    addToCart(product, selectedVariantName, currentQty + 1);
  };

  const handleDecreaseNormalQty = () => {
    if (!normalCartItemRef) return;
    addToCart(product, selectedVariantName, normalCartItemRef.qty - 1);
  };

  const calculateDiscount = (current, original) => {
    if (!original || original <= current) return 0;
    return Math.round(((original - current) / original) * 100);
  };

  const discountPercentage = calculateDiscount(activeVariant.price, activeVariant.originalPrice);

  return (
    <div className="bg-white rounded-xl border border-gray-300 overflow-hidden flex flex-col font-sans text-gray-800 relative">
      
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
        <h3 className="text-gray-900 text-sm font-bold mb-2.5 truncate">
          {product.name}
        </h3>

        {/* VARIANT SELECTOR */}
        <div className="mb-3">
          <div className="relative border border-gray-300 rounded bg-white">
            <select
              value={selectedVariantName}
              onChange={(e) => setSelectedVariantName(e.target.value)}
              className="w-full py-1.5 text-xs text-center bg-transparent appearance-none outline-none font-bold text-gray-700 cursor-pointer"
              style={{ textAlignLast: 'center' }}
            >
              {product.variants.map((v) => (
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
            {product.rating || '4.3'}
          </span>
        </div>

        {/* ISOLATED PURCHASE ACTIONS AND TRIGGER CONTROLS */}
        <div className="mt-auto space-y-2">
          {normalCartItemRef && normalCartItemRef.qty > 0 ? (
            <div className="flex items-center justify-between border border-emerald-600 rounded-lg overflow-hidden w-full bg-white shadow-3xs">
              <button
                type="button"
                onClick={handleDecreaseNormalQty}
                className="bg-emerald-600 hover:bg-emerald-700 text-white w-10 py-1.5 text-sm font-black transition-colors"
              >
                -
              </button>
              <span className="text-xs font-bold text-gray-900 px-2">
                In Cart: {normalCartItemRef.qty}
              </span>
              <button
                type="button"
                onClick={handleStandardAddToCart}
                disabled={normalCartItemRef.qty >= activeVariant.countInStock}
                className="bg-emerald-600 hover:bg-emerald-700 text-white w-10 py-1.5 text-sm font-black disabled:bg-gray-200 disabled:text-gray-400 transition-colors"
              >
                +
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleStandardAddToCart}
              disabled={activeVariant.countInStock === 0}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs py-2 rounded-lg font-bold uppercase tracking-wider disabled:bg-gray-200 disabled:text-gray-400 transition-colors shadow-2xs"
            >
              {activeVariant.countInStock > 0 ? '🛒 Add to Cart' : 'Out of Stock'}
            </button>
          )}

          {/* DUMB EMITTER TRIGGER BUTTON: Forwards modal logic exclusively to parent page container */}
          <button
            type="button"
            onClick={() => onOpenRoutineModal(product, selectedVariantName)}
            disabled={activeVariant.countInStock === 0}
            className="w-full bg-white border border-gray-400 hover:border-gray-900 text-gray-900 text-xs py-2 rounded-lg font-bold uppercase tracking-wider disabled:opacity-40 transition-colors shadow-3xs"
          >
            📂 Add Routine
          </button>
        </div>

      </div>
    </div>
  );
};

export default ProductCard;