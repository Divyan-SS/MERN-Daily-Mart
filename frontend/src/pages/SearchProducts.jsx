// frontend/src/pages/SearchProducts.jsx

import React, { useState, useEffect, useContext } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import axios from 'axios';
import ProductCard from '../components/ProductCard';
import { CartContext } from '../context/CartContext';

const SearchProducts = () => {
  const { routinesList, addToRoutine, cartItems, activeRoutine } = useContext(CartContext);

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // ELEVATED MODAL STATES
  const [activeRoutineProduct, setActiveRoutineProduct] = useState(null);
  const [activeVariantName, setActiveVariantName] = useState('');
  const [newRoutineName, setNewRoutineName] = useState('');

  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const query = searchParams.get('q') || '';

  useEffect(() => {
    const executeSearchStream = async () => {
      try {
        setLoading(true);
        setError(null);
        const { data } = await axios.get(`/api/products?keyword=${query}`);
        setProducts(data);
        setLoading(false);
      } catch (err) {
        setError(err.response && err.response.data.message ? err.response.data.message : err.message);
        setLoading(false);
      }
    };

    if (query) {
      executeSearchStream();
    } else {
      setProducts([]);
    }
  }, [query]);

  // Modal Control Shuts
  const closeRoutineModal = () => {
    setActiveRoutineProduct(null);
    setActiveVariantName('');
    setNewRoutineName('');
  };

  const handleOpenRoutineModalTrigger = (product, selectedVariantName) => {
    setActiveRoutineProduct(product);
    setActiveVariantName(selectedVariantName);
  };

  const handleCreateNewRoutineFromModal = (e) => {
    e.preventDefault();
    if (!newRoutineName.trim() || !activeRoutineProduct) return;

    addToRoutine(activeRoutineProduct, activeVariantName, 1, newRoutineName.trim());
    closeRoutineModal();
  };

  const handleAddToExistingRoutineFromModal = (routineName) => {
    if (!activeRoutineProduct) return;

    addToRoutine(activeRoutineProduct, activeVariantName, 1, routineName);
    closeRoutineModal();
  };

  return (
    <div className="max-w-[1400px] mx-auto py-6 space-y-6 font-sans text-gray-700">

      {/* Animation */}
      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-up {
          animation: fadeInUp 0.5s ease-out forwards;
        }
      `}</style>

      {/* Header */}
      <div className="border-b border-gray-200 pb-3 animate-up">
        <h1 className="text-xl font-bold text-gray-900 uppercase tracking-tight">
          Search Results
        </h1>
        <p className="text-xs text-gray-600 font-semibold mt-1">
          Showing results for:{" "}
          <span className="text-emerald-600 font-extrabold">"{query}"</span>
        </p>
      </div>

      {/* Tip notice for out-of-stock items */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950 font-semibold flex items-start gap-2.5 shadow-3xs text-left animate-up">
        <span className="text-sm">💡</span>
        <div>
          <span className="font-extrabold text-amber-900 block mb-0.5">Looking for a specific brand or item?</span>
          <span>If your preferred product or pack size is currently out of stock, please check the dropdown selector for other available sizes/variants of that item.</span>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 animate-up">
          {[...Array(4)].map((_, n) => (
            <div
              key={n}
              className="bg-white border border-gray-200 rounded-xl p-4 space-y-4 animate-pulse h-80 shadow-xs"
            >
              <div className="h-40 bg-gray-100 rounded-lg w-full"></div>
              <div className="h-4 bg-gray-100 rounded w-2/3 mx-auto"></div>
              <div className="h-6 bg-gray-100 rounded w-1/2 mx-auto"></div>
              <div className="h-8 bg-gray-100 rounded w-full mt-auto"></div>
            </div>
          ))}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3.5 rounded-xl font-bold animate-up">
          ⚠️ {error}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && products.length === 0 ? (
        <div className="text-center py-20 bg-white border border-gray-200 rounded-xl max-w-xl mx-auto shadow-xs p-6 animate-up">
          <span className="text-3xl block mb-3">🔍</span>
          <p className="text-gray-900 font-bold text-base mb-1">
            No products found matching your search.
          </p>
          <p className="text-gray-500 text-xs mb-6 font-semibold">
            Try checking your spelling, using different keywords, or explore our main categories.
          </p>
          <Link
            to="/browse"
            className="inline-block bg-emerald-500 hover:bg-emerald-600 text-white text-xs uppercase tracking-widest px-5 py-2.5 rounded-lg font-bold transition-colors shadow-2xs"
          >
            Browse All Products
          </Link>
        </div>
      ) : (
        !loading && !error && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 animate-up">
            {products.map((product) => (
              <div key={product._id} className={activeRoutineProduct ? 'pointer-events-none' : ''}>
                <ProductCard 
                  product={product} 
                  onOpenRoutineModal={handleOpenRoutineModalTrigger} 
                />
              </div>
            ))}
          </div>
        )
      )}

      {/* FIXED PORTAL OVERLAY CONTAINER LAYER BINDING */}
      {activeRoutineProduct && createPortal(
        <div 
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999999, backdropFilter: 'blur(2px)' }}
          className="p-4"
          onClick={closeRoutineModal}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: '325px', transform: 'none', transition: 'none' }}
            className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xl space-y-4 relative text-left"
          >
            <div className="pb-1">
              <h3 className="text-sm font-extrabold text-gray-900 uppercase tracking-tight">Organize Into Routine Group</h3>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[10px] text-gray-400 font-bold uppercase tracking-wider">Select Existing Routine</label>
              {routinesList.length === 0 ? (
                <p className="text-[11px] text-gray-400 italic bg-gray-50 rounded-lg p-2.5 text-center border border-dashed border-gray-200">No active routines built yet.</p>
              ) : (
                <div className="max-h-28 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-lg bg-white custom-scrollbar">
                  {routinesList.map((routineName) => (
                    <div key={routineName} className="p-2.5 flex justify-between items-center text-xs">
                      <span className="font-semibold text-gray-800 flex items-center gap-1">📁 {routineName}</span>
                      <button type="button" onClick={() => handleAddToExistingRoutineFromModal(routineName)} className="text-emerald-500 font-bold hover:underline text-[11px] cursor-pointer">Instantly Add →</button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={handleCreateNewRoutineFromModal} className="space-y-1.5 pt-2 border-t border-gray-100">
              <label className="block text-[10px] text-gray-400 font-bold uppercase tracking-wider">Or Create New Custom Routine</label>
              <div className="flex gap-1.5">
                <input type="text" required placeholder="e.g., Office Snacks, Breakfast Grid" value={newRoutineName} onChange={(e) => setNewRoutineName(e.target.value)} className="flex-grow border border-gray-300 bg-white text-xs px-2.5 py-1.5 rounded outline-none text-gray-900 font-semibold" />
                <button type="submit" className="bg-gray-900 text-white text-[10px] uppercase tracking-wider font-bold px-3 rounded cursor-pointer">Create</button>
              </div>
            </form>

            <div className="pt-2 flex justify-center border-t border-gray-100">
              <button type="button" onClick={closeRoutineModal} className="text-[11px] text-gray-500 font-bold uppercase tracking-wider hover:text-gray-800 cursor-pointer">Close Window</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Floating Go to Cart button */}
      {(() => {
        const normalCartItems = cartItems?.filter(item => !item.routineName) || [];
        const normalItemsQty = normalCartItems.reduce((acc, item) => acc + item.qty, 0);
        const normalItemsPrice = normalCartItems.reduce((acc, item) => acc + item.price * item.qty, 0);
        
        if (normalItemsQty === 0) return null;
        
        return (
          <div className="fixed bottom-6 right-6 z-40 animate-fade">
            <Link
              to="/cart"
              className="flex items-center gap-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs uppercase tracking-wider py-3.5 px-6 rounded-full shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95 group border-2 border-white/20"
            >
              <span className="text-sm group-hover:animate-bounce">🛒</span>
              <span>Go to Cart ({normalItemsQty})</span>
              <span className="bg-emerald-800 text-[10px] py-1 px-2.5 rounded-full font-black text-emerald-100">
                ₹{normalItemsPrice.toFixed(2)}
              </span>
            </Link>
          </div>
        );
      })()}
    </div>
  );
};

export default SearchProducts;