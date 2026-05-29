// frontend/src/pages/BrowseProducts.jsx

import React, { useState, useEffect, useContext } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import axios from 'axios';
import ProductCard from '../components/ProductCard';
import { CartContext } from '../context/CartContext';

const BrowseProducts = () => {
  const { 
    routinesList, 
    cartItems, 
    activeRoutine, 
    setActiveRoutine, 
    addToRoutine, 
    addToCart, 
    removeFromContext 
  } = useContext(CartContext);
  const navigate = useNavigate();
  const location = useLocation();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mounted, setMounted] = useState(false);

  // ELEVATED MODAL STATES
  const [activeRoutineProduct, setActiveRoutineProduct] = useState(null);
  const [activeVariantName, setActiveVariantName] = useState('');
  const [newRoutineName, setNewRoutineName] = useState('');

  // ADVANCED CONTEXT EDITOR READERS (From Routine Page deep links)
  const searchParams = new URLSearchParams(location.search);
  const categoryQuery = searchParams.get('category');
  const selectedProductQuery = searchParams.get('selectedProduct');
  const routineContextQuery = searchParams.get('routine'); 

  // Advanced Inline Editor Working States (Isolated from global logs; no auto-saving)
  const [editorVariant, setEditorVariant] = useState('');
  const [editorQty, setEditorQty] = useState(1);
  const [editorRoutineTarget, setEditorRoutineTarget] = useState('');

  const [offerFilter, setOfferFilter] = useState('All');
  const [selectedProduct, setSelectedProduct] = useState(selectedProductQuery ? decodeURIComponent(selectedProductQuery) : '');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [selectedVariant, setSelectedVariant] = useState('');
  const [sortBy, setSortBy] = useState('Relevance');

  useEffect(() => {
    const fetchInventory = async () => {
      try {
        setLoading(true);
        setError(null);
        const { data } = await axios.get('/api/products');
        setProducts(data);
        
        // Populate Advanced Editing state defaults without running mutation saving side effects
        if (selectedProductQuery && data.length > 0) {
          const matchedName = decodeURIComponent(selectedProductQuery);
          const match = data.find(p => p.name === matchedName);
          if (match) {
            setEditorVariant(match.variants?.[0]?.name || '');
            setEditorRoutineTarget(routineContextQuery ? decodeURIComponent(routineContextQuery) : routinesList[0] || '');
            
            // Sync current quantity values matching this exact composite tuple key sequence inside state
            const savedItem = cartItems.find(item => 
              item.product === match._id && 
              item.routineName === (routineContextQuery ? decodeURIComponent(routineContextQuery) : null)
            );
            if (savedItem) setEditorQty(savedItem.qty);
          }
        }
        setLoading(false);
      } catch (err) {
        setError(err.response?.data?.message || err.message);
        setLoading(false);
      }
    };

    fetchInventory();
    const t = setTimeout(() => setMounted(true), 80);
    return () => clearTimeout(t);
  }, [categoryQuery, selectedProductQuery, routineContextQuery]);

  // Handle URL state sync if filter selectors change parameters manually
  useEffect(() => {
    if (selectedProductQuery && selectedProduct === '') {
      navigate('/browse', { replace: true });
    }
  }, [selectedProduct, selectedProductQuery, navigate]);

  const uniqueProducts = [...new Set(products.map((p) => p.name))];
  const uniqueBrands = [...new Set(products.map((p) => p.brand))];
  const uniqueVariants = [...new Set(products.flatMap((p) => p.variants?.map((v) => v.name) || []))];

  let processedProducts = [...products];

  if (categoryQuery && categoryQuery !== 'All Products') {
    processedProducts = processedProducts.filter(
      (p) => p.category && p.category.toLowerCase() === categoryQuery.toLowerCase()
    );
  }

  if (offerFilter === 'Offers') {
    processedProducts = processedProducts.filter((p) => {
      const v = p.variants?.[0];
      return v?.originalPrice && v.originalPrice > v.price;
    });
  }

  if (selectedProduct) processedProducts = processedProducts.filter((p) => p.name === selectedProduct);
  if (selectedBrand) processedProducts = processedProducts.filter((p) => p.brand === selectedBrand);
  if (selectedVariant) processedProducts = processedProducts.filter((p) => p.variants?.some((v) => v.name === selectedVariant));

  if (sortBy === 'Price: Low to High') {
    processedProducts.sort((a, b) => (a.variants?.[0]?.price || 0) - (b.variants?.[0]?.price || 0));
  } else if (sortBy === 'Price: High to Low') {
    processedProducts.sort((a, b) => (b.variants?.[0]?.price || 0) - (a.variants?.[0]?.price || 0));
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // EXPLICIT ACTION ACTUATORS: ADVANCED EDITOR HANDLERS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  const targetEditorProduct = products.find(p => p.name === selectedProduct);

  const handleAdvancedAddToCart = () => {
    if (!targetEditorProduct) return;
    addToCart(targetEditorProduct, editorVariant, editorQty);
    alert(`Added "${targetEditorProduct.name}" (${editorVariant}) x${editorQty} temporarily into your shopping cart list.`);
  };

  const handleAdvancedUpdateRoutine = () => {
    if (!targetEditorProduct || !editorRoutineTarget) return;
    addToRoutine(targetEditorProduct, editorVariant, editorQty, editorRoutineTarget);
    alert(`Successfully synchronized inside your "${editorRoutineTarget}" routine group registry.`);
  };

  const handleAdvancedRemoveFromRoutine = () => {
    if (!targetEditorProduct || !routineContextQuery) return;
    const currentRoutine = decodeURIComponent(routineContextQuery);
    removeFromContext(targetEditorProduct._id, editorVariant, currentRoutine);
    alert(`Wiped item from routine folder. Main catalog entries remain untouched.`);
    setSelectedProduct('');
    navigate('/browse');
  };

  const handleAdvancedMoveToAnotherRoutine = () => {
    if (!targetEditorProduct || !routineContextQuery || !editorRoutineTarget) return;
    const currentRoutine = decodeURIComponent(routineContextQuery);
    
    if (currentRoutine === editorRoutineTarget) {
      alert('Target routine folder matches source folder context exactly.');
      return;
    }

    removeFromContext(targetEditorProduct._id, editorVariant, currentRoutine);
    addToRoutine(targetEditorProduct, editorVariant, editorQty, editorRoutineTarget);
    
    alert(`Transferred template cleanly from "${currentRoutine}" to "${editorRoutineTarget}".`);
    navigate(`/routine/${encodeURIComponent(editorRoutineTarget)}`);
  };

  const handleOpenRoutineModalTrigger = (product, selectedVariantName) => {
    setActiveRoutineProduct(product);
    setActiveVariantName(selectedVariantName);
    setNewRoutineName('');
  };

  const handleCreateNewRoutineFromModal = (e) => {
    e.preventDefault();
    if (!newRoutineName.trim() || !activeRoutineProduct) return;

    addToRoutine(activeRoutineProduct, activeVariantName, 1, newRoutineName.trim());
    alert(`"${activeRoutineProduct.name}" saved permanently into your new custom collection "${newRoutineName.trim()}".`);
    
    setNewRoutineName('');
    setActiveRoutineProduct(null);
  };

  const handleAddToExistingRoutineFromModal = (routineName) => {
    if (!activeRoutineProduct) return;
    addToRoutine(activeRoutineProduct, activeVariantName, 1, routineName);
    alert(`"${activeRoutineProduct.name}" appended securely to your existing "${routineName}" collection.`);
    
    setActiveRoutineProduct(null);
  };

  return (
    <div className={`max-w-[1400px] mx-auto flex flex-col md:flex-row gap-8 py-4 font-sans text-gray-700 transition-all duration-500 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}>
      
      {/* SIDEBAR FILTER CONTROLS */}
      <aside className="w-full md:w-60 flex-shrink-0 space-y-6 md:border-r border-gray-200 md:pr-6">
        <div>
          <h2 className="font-bold text-gray-900 text-xs uppercase tracking-wider mb-3">🔍 Filter By</h2>
          <div className="flex gap-2 mb-5">
            <button type="button" onClick={() => setOfferFilter('All')} className={`flex-1 text-[11px] font-bold py-1.5 border rounded-lg transition-all uppercase tracking-wider ${offerFilter === 'All' ? 'bg-gray-900 border-gray-900 text-white' : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'}`}>📦 All</button>
            <button type="button" onClick={() => setOfferFilter('Offers')} className={`flex-1 text-[11px] font-bold py-1.5 border rounded-lg transition-all uppercase tracking-wider ${offerFilter === 'Offers' ? 'bg-red-600 border-red-600 text-white' : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'}`}>🔥 Offers</button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">🛒 Product Name</label>
              <select value={selectedProduct} onChange={(e) => setSelectedProduct(e.target.value)} className="w-full border border-gray-300 rounded-lg p-2 text-xs text-gray-700 bg-white outline-none cursor-pointer focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition">
                <option value="">All Products</option>
                {uniqueProducts.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">💡 Brand Ledger</label>
              <select value={selectedBrand} onChange={(e) => setSelectedBrand(e.target.value)} className="w-full border border-gray-300 rounded-lg p-2 text-xs text-gray-700 bg-white outline-none cursor-pointer focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition">
                <option value="">All Brands</option>
                {uniqueBrands.map((brand) => <option key={brand} value={brand}>{brand}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Pack Sizes / Variants</label>
              <select value={selectedVariant} onChange={(e) => setSelectedVariant(e.target.value)} className="w-full border border-gray-300 rounded-lg p-2 text-xs text-gray-700 bg-white outline-none cursor-pointer focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition">
                <option value="">All Variants</option>
                {uniqueVariants.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
          </div>
        </div>
      </aside>

      {/* CATALOG GRID AND ADVANCED PRODUCT DETAIL EDITOR CANVAS */}
      <main className="flex-grow space-y-6">
        
        {/* ADVANCED PRODUCT CONTEXT EDITOR COMPLIANT CONTROL SUBPANEL */}
        {routineContextQuery && targetEditorProduct && (
          <div className="bg-gray-900 text-white rounded-2xl p-6 shadow-xl space-y-4 border border-gray-800">
            <div className="border-b border-gray-800 pb-2 flex justify-between items-start gap-4">
              <div>
                <span className="bg-amber-400 text-gray-900 font-black uppercase text-[9px] tracking-widest px-2 py-0.5 rounded">Advanced Product Editor</span>
                <h2 className="text-base font-bold tracking-tight mt-1 text-white">Modifying: <span className="text-emerald-400">"{targetEditorProduct.name}"</span></h2>
                <p className="text-[11px] text-gray-400 mt-0.5">Context: Currently viewing via active routine folder group entry link.</p>
              </div>
              <button 
                type="button" 
                onClick={() => { setSelectedProduct(''); navigate('/browse'); }} 
                className="text-gray-400 hover:text-white text-xs font-bold uppercase tracking-wider"
              >
                Clear Editor ×
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs font-bold">
              {/* Variant Selector */}
              <div className="space-y-1.5">
                <label className="text-gray-400 block text-[10px] uppercase tracking-wider">Selected Variant</label>
                <select 
                  value={editorVariant} 
                  onChange={(e) => setEditorVariant(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-xs outline-none cursor-pointer focus:border-gray-500 transition-colors"
                >
                  {targetEditorProduct.variants?.map(v => (
                    <option key={v.name} value={v.name}>{v.name} — (₹{v.price})</option>
                  ))}
                </select>
              </div>

              {/* Quantity Counter Handler */}
              <div className="space-y-1.5">
                <label className="text-gray-400 block text-[10px] uppercase tracking-wider">Adjustment Quantity</label>
                <div className="flex items-center bg-gray-800 border border-gray-700 rounded-lg overflow-hidden h-[38px]">
                  <button type="button" onClick={() => setEditorQty(Math.max(1, editorQty - 1))} className="w-10 text-white font-black hover:bg-gray-700 h-full text-sm transition-colors">-</button>
                  <span className="flex-grow text-center font-extrabold text-xs text-white bg-gray-900/40 h-full flex items-center justify-center">{editorQty}</span>
                  <button type="button" onClick={() => setEditorQty(editorQty + 1)} className="w-10 text-white font-black hover:bg-gray-700 h-full text-sm transition-colors">+</button>
                </div>
              </div>

              {/* Target Routine Input Directory Selector */}
              <div className="space-y-1.5">
                <label className="text-gray-400 block text-[10px] uppercase tracking-wider">Target Routine Allocation Folder</label>
                <select 
                  value={editorRoutineTarget} 
                  onChange={(e) => setEditorRoutineTarget(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-xs outline-none cursor-pointer focus:border-gray-500 transition-colors"
                >
                  {routinesList.map(name => (
                    <option key={name} value={name}>📁 {name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* BUTTON MATRIX LAYOUT BLOCK */}
            <div className="pt-2 flex flex-wrap gap-2 text-[11px] uppercase tracking-wider font-extrabold">
              <button type="button" onClick={handleAdvancedAddToCart} className="bg-white hover:bg-gray-100 text-gray-900 px-4 py-2 rounded-lg transition-all shadow-md active:scale-95">Add To Cart</button>
              <button type="button" onClick={handleAdvancedUpdateRoutine} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg transition-all shadow-md active:scale-95">Update Routine</button>
              <button type="button" onClick={handleAdvancedMoveToAnotherRoutine} className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg transition-all shadow-md active:scale-95">Move To Another Routine</button>
              <button type="button" onClick={handleAdvancedRemoveFromRoutine} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition-all shadow-md active:scale-95">Remove From Routine</button>
            </div>
          </div>
        )}

        {/* WORKSPACE BINDING NOTICE AREA: Aligns with your live search/browsing mode parameters */}
        {activeRoutine && (
          <div className="mb-4 bg-amber-50 border border-amber-300 rounded-xl p-3.5 flex justify-between items-center text-xs text-amber-900 font-bold animate-pulse">
            <div>
              <span>🎯 Active Editing Workspace Workspace: </span>
              <span className="underline uppercase tracking-tight text-gray-900 font-extrabold">"{activeRoutine}"</span>
              <p className="text-[10px] text-gray-500 font-semibold mt-0.5">Card slider controls directly update this folder. Click 'Add to Cart' to execute normal temporary row purchases.</p>
            </div>
            <button 
              type="button" 
              onClick={() => setActiveRoutine(null)}
              className="bg-white text-gray-800 hover:bg-gray-100 border border-gray-300 text-[10px] uppercase font-black tracking-wider px-3 py-1.5 rounded-lg transition-colors shadow-3xs"
            >
              Exit Workspace Mode ×
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4 border-b border-gray-200 pb-3">
          <h1 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
            ✨ {categoryQuery && categoryQuery !== 'All Products' ? categoryQuery : 'All Products'}
          </h1>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="border border-gray-300 rounded-lg p-1.5 text-xs text-gray-600 bg-white outline-none cursor-pointer w-40 font-semibold transition hover:border-gray-400 focus:border-emerald-500">
            <option value="Relevance">Relevance Index</option>
            <option value="Price: Low to High">Price: Low → High</option>
            <option value="Price: High to Low">Price: High → Low</option>
          </select>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="bg-white border border-gray-200 rounded-xl p-4 space-y-4 animate-pulse h-80">
                <div className="h-40 bg-gray-100 rounded-lg" />
                <div className="h-4 bg-gray-100 rounded w-2/3 mx-auto" />
                <div className="h-6 bg-gray-100 rounded w-1/2 mx-auto" />
                <div className="h-8 bg-gray-100 rounded w-full mt-auto" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-300 text-red-700 text-xs p-3.5 rounded-xl font-bold animate-pulse">⚠️ {error}</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {processedProducts.map((p) => (
              <div key={p._id}>
                <ProductCard product={p} onOpenRoutineModal={handleOpenRoutineModalTrigger} />
              </div>
            ))}
          </div>
        )}
      </main>

      {/* FIXED GLOBAL PORTAL CONTAINER LAYER */}
      {activeRoutineProduct && createPortal(
        <div 
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999999 }}
          className="p-4"
        >
          <div className="bg-white rounded-2xl border border-gray-200 w-[325px] p-5 shadow-2xl space-y-4 relative text-left">
            
            <div className="pb-1">
              <h3 className="text-sm font-extrabold text-gray-900 uppercase tracking-tight">Organize Into Routine Group</h3>
            </div>

            {/* Existing Lists */}
            <div className="space-y-1.5">
              <label className="block text-[10px] text-gray-400 font-bold uppercase tracking-wider">Select Existing Routine</label>
              {routinesList.length === 0 ? (
                <p className="text-[11px] text-gray-400 italic bg-gray-50 rounded-lg p-2.5 text-center border border-dashed border-gray-200">No active routines built yet.</p>
              ) : (
                <div className="max-h-28 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-lg bg-white custom-scrollbar">
                  {routinesList.map((routineName) => (
                    <div key={routineName} className="p-2.5 flex justify-between items-center text-xs">
                      <span className="font-semibold text-gray-800 flex items-center gap-1">📁 {routineName}</span>
                      <button
                        type="button"
                        onClick={() => handleAddToExistingRoutineFromModal(routineName)}
                        className="text-emerald-500 font-bold hover:underline text-[11px]"
                      >
                        Instantly Add →
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Creation Form */}
            <form onSubmit={handleCreateNewRoutineFromModal} className="space-y-1.5 pt-2 border-t border-gray-100">
              <label className="block text-[10px] text-gray-400 font-bold uppercase tracking-wider">Or Create New Custom Routine</label>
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
                  className="bg-gray-900 text-white text-[10px] uppercase tracking-wider font-bold px-3 rounded"
                >
                  Create
                </button>
              </div>
            </form>

            <div className="pt-2 flex justify-center border-t border-gray-100">
              <button
                type="button"
                onClick={() => { setActiveRoutineProduct(null); setNewRoutineName(''); }}
                className="text-[11px] text-gray-500 font-bold uppercase tracking-wider hover:text-gray-800"
              >
                Close Window
              </button>
            </div>

          </div>
        </div>,
        document.body
      )}

    </div>
  );
};

export default BrowseProducts;