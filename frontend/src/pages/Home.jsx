// frontend/src/pages/Home.jsx

import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import axios from 'axios';
import ProductCard from '../components/ProductCard';
import { CartContext } from '../context/CartContext';

const Home = () => {
  const { routinesList, addToRoutine, cartItems, activeRoutine } = useContext(CartContext);

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [activeRoutineProduct, setActiveRoutineProduct] = useState(null);
  const [activeVariantName, setActiveVariantName] = useState('');
  const [newRoutineName, setNewRoutineName] = useState('');

  // CONCURRENT REFRESH ENGINE: Polls inventory master data to catch multi-user updates live
  const fetchFreshProducts = async () => {
    try {
      const { data } = await axios.get('/api/products');
      setProducts(data.slice(0, 8));
      setLoading(false);
    } catch (err) {
      setError(
        err.response && err.response.data.message
          ? err.response.data.message
          : err.message
      );
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFreshProducts();

    // Auto-refresh landing choices every 5.5 seconds smoothly to reflect true remaining stock levels
    const livePollingTimer = setInterval(fetchFreshProducts, 5500);
    return () => clearInterval(livePollingTimer);
  }, []);

  useEffect(() => {
    if (activeRoutineProduct) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [activeRoutineProduct]);

  const closeRoutineModal = () => {
    setActiveRoutineProduct(null);
    setActiveVariantName('');
    setNewRoutineName('');
  };

  const handleCreateNewRoutineFromModal = (e) => {
    e.preventDefault();
    if (!newRoutineName.trim() || !activeRoutineProduct) return;

    addToRoutine(
      activeRoutineProduct,
      activeVariantName,
      1,
      newRoutineName.trim()
    );

    closeRoutineModal();
  };

  const handleAddToExistingRoutineFromModal = (routineName) => {
    if (!activeRoutineProduct) return;

    addToRoutine(
      activeRoutineProduct,
      activeVariantName,
      1,
      routineName
    );

    closeRoutineModal();
  };

  const handleOpenRoutineModalTrigger = (product, selectedVariantName) => {
    setActiveRoutineProduct(product);
    setActiveVariantName(selectedVariantName);
  };

  return (
    <div className="max-w-[1400px] mx-auto py-6 space-y-12 font-sans text-gray-800">

      <style>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        .animate-fade-in-up {
          animation: fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .animate-fade {
          animation: fadeIn 0.4s ease-out forwards;
        }
      `}</style>

      {/* HERO SECTION */}
      <div className="bg-emerald-50 rounded-2xl p-8 md:p-12 border border-emerald-100 flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-hidden animate-fade">
        <div className="max-w-2xl relative z-10 space-y-4 text-center md:text-left">
          <span className="bg-emerald-200 text-emerald-900 text-[10px] uppercase tracking-widest px-3 py-1 rounded-sm font-semibold">
            100% Fresh Guaranteed
          </span>

          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 tracking-tight leading-tight">
            Fresh Groceries,
            <br />
            <span className="text-emerald-600">
              Delivered Straight to Your Door.
            </span>
          </h1>

          <p className="text-gray-700 text-sm leading-relaxed max-w-lg mx-auto md:mx-0">
            DailyMart makes shopping simple. Get your everyday essentials delivered quickly and safely right when you need them.
          </p>

          <div className="pt-2">
            <Link
              to="/browse"
              className="inline-block bg-gray-900 hover:bg-emerald-600 text-white text-sm px-6 py-2.5 rounded-lg shadow-xs transition-colors font-bold uppercase tracking-wider"
            >
              Shop All Products
            </Link>
          </div>
        </div>

        <div className="hidden md:flex relative z-10 w-64 h-64 bg-emerald-100 rounded-full items-center justify-center border-4 border-white shadow-xs">
          <span className="text-7xl">🛒</span>
        </div>
      </div>

      {/* PRODUCTS SECTION */}
      <div className="animate-fade-in-up">
        <div className="flex justify-between items-end mb-6">
          <div>
            <h2 className="text-xl font-bold text-gray-900 tracking-tight uppercase">
              Featured Products
            </h2>
            <p className="text-xs text-gray-600 mt-1 font-semibold">
              Check out our most popular daily essentials.
            </p>
          </div>

          <Link
            to="/browse"
            className="text-xs text-emerald-600 hover:text-emerald-700 uppercase tracking-widest font-bold hidden sm:block hover:underline"
          >
            View All Items →
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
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
        ) : error ? (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-4 rounded-xl font-bold">
            ⚠️ {error}
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-12 bg-white border border-dashed border-gray-300 rounded-xl max-w-xl mx-auto p-6">
            <p className="text-gray-600 text-sm tracking-wide font-bold">
              We couldn't find any products right now.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((product) => (
              <div
                key={product._id}
                className={activeRoutineProduct ? 'pointer-events-none animate-none transform-none' : ''}
              >
                <ProductCard
                  product={product}
                  onOpenRoutineModal={handleOpenRoutineModalTrigger}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* INFORMATIONAL SUMMARY INFO AREA */}
      <div className="bg-gray-50 border border-gray-200 rounded-2xl p-8 text-center space-y-4 relative overflow-hidden shadow-xs animate-fade">
        <h2 className="text-2xl font-bold text-gray-900 tracking-tight uppercase">
          Custom Routine Grocery Staging
        </h2>
        <p className="text-gray-700 text-sm max-w-xl mx-auto leading-relaxed font-semibold">
          Organize products into personalized folders like{' '}
          <span className="text-emerald-600 font-extrabold">"Breakfast Items"</span>{' '}
          or{' '}
          <span className="text-emerald-600 font-extrabold">"Office Snacks"</span>.
          Re-order items inside custom routines with detached counts whenever you want!
        </p>
      </div>

      {/* FIXED PORTAL MODAL */}
      {activeRoutineProduct &&
        createPortal(
          <div
            onClick={closeRoutineModal}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0,0,0,0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center', 
              zIndex: 9999999,
              padding: '16px',
              backdropFilter: 'blur(2px)',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '325px',
                transform: 'none',
                transition: 'none',
              }}
              className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xl space-y-4 text-left animate-fade"
            >
              <div className="pb-1">
                <h3 className="text-sm font-extrabold text-gray-900 uppercase tracking-tight">
                  Organize Into Routine Group
                </h3>
              </div>

              {/* EXISTING ROUTINES */}
              <div className="space-y-1.5">
                <label className="block text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                  Select Existing Routine
                </label>

                {routinesList.length === 0 ? (
                  <p className="text-[11px] text-gray-400 italic bg-gray-50 rounded-lg p-2.5 text-center border border-dashed border-gray-200">
                    No custom routines built yet.
                  </p>
                ) : (
                  <div className="max-h-28 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-lg bg-white custom-scrollbar">
                    {routinesList.map((routineName) => (
                      <div
                        key={routineName}
                        className="p-2.5 flex justify-between items-center text-xs"
                      >
                        <span className="font-semibold text-gray-800 flex items-center gap-1">
                          📁 {routineName}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAddToExistingRoutineFromModal(routineName)}
                          className="text-emerald-500 font-bold hover:underline text-[11px] cursor-pointer"
                        >
                          Instantly Add →
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* CREATE NEW ROUTINE */}
              <form
                onSubmit={handleCreateNewRoutineFromModal}
                className="space-y-1.5 pt-2 border-t border-gray-100"
              >
                <label className="block text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                  Or Create New Custom Routine
                </label>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    required
                    placeholder="e.g., Office Snacks, Breakfast Grid"
                    value={newRoutineName}
                    onChange={(e) => setNewRoutineName(e.target.value)}
                    className="flex-grow border border-gray-300 bg-white text-xs px-2.5 py-1.5 rounded outline-none focus:border-gray-400 text-gray-900 font-semibold"
                  />
                  <button
                    type="submit"
                    className="bg-gray-900 text-white text-[10px] uppercase tracking-wider font-bold px-3 rounded cursor-pointer"
                  >
                    Create
                  </button>
                </div>
              </form>

              {/* CLOSE TRIGGER FOOTER */}
              <div className="pt-2 border-t border-gray-100 flex justify-center">
                <button
                  type="button"
                  onClick={closeRoutineModal}
                  className="text-[11px] text-gray-500 font-bold uppercase tracking-wider hover:text-gray-800 transition-colors cursor-pointer"
                >
                  Close Window
                </button>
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

export default Home;