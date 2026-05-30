// frontend/src/components/Navbar.jsx
import React, { useState, useEffect, useContext, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';

const Navbar = () => {
  const { userInfo, logout } = useContext(AuthContext);
  const { 
    cartItems, 
    routinesList, 
    activeRoutine, 
    setActiveRoutine, 
    addToCart, 
    addToRoutine,
    deleteRoutine, 
    createEmptyRoutine 
  } = useContext(CartContext); 
  const navigate = useNavigate();
  const location = useLocation();

  const [keyword, setKeyword] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [showRoutineDropdown, setShowRoutineDropdown] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [routineSearch, setRoutineSearch] = useState('');
  
  const [searchVariantsState, setSearchVariantsState] = useState({});
  const [navNewRoutineName, setNavNewRoutineName] = useState('');
  const [isConfirmingCreate, setIsConfirmingCreate] = useState(false);
  const [confirmDeleteName, setConfirmDeleteName] = useState(null);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);

  const profileRef = useRef(null);
  const routineRef = useRef(null);
  const categoryRef = useRef(null);
  const searchRef = useRef(null);

  const categories = [
    { label: 'All Products', query: 'All Products', icon: '📦' },
    { label: 'Dairy & Milk Products', query: 'Dairy & Milk Products', icon: '🥛' },
    { label: 'Home Essentials', query: 'Home Essentials', icon: '🏠' },
    { label: 'Fruits & Vegetables', query: 'Fruits & Vegetables', icon: '🍎' },
    { label: 'Personal Care Products', query: 'Personal Care Products', icon: '🧼' },
    { label: 'Kitchen Essentials', query: 'Kitchen Essentials', icon: '🍳' }
  ];

  useEffect(() => {
    const path = location.pathname;
    if (!path.startsWith('/routine') && path !== '/cart' && path !== '/checkout') {
      setActiveRoutine(null);
    }
  }, [location.pathname, setActiveRoutine]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setShowProfileDropdown(false);
      }
      if (routineRef.current && !routineRef.current.contains(event.target)) {
        setShowRoutineDropdown(false);
        setConfirmDeleteName(null); 
        setIsConfirmingCreate(false);
      }
      if (categoryRef.current && !categoryRef.current.contains(event.target)) {
        setShowCategoryDropdown(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (keyword.trim()) {
      const delayDebounce = setTimeout(async () => {
        try {
          const { data } = await axios.get(`/api/products?keyword=${keyword}`);
          setSearchResults(data);
          setShowSearchDropdown(true);

          const initialVariantsMap = {};
          data.forEach(product => {
            if (product.variants && product.variants.length > 0) {
              initialVariantsMap[product._id] = product.variants[0].name;
            }
          });
          setSearchVariantsState(prev => ({ ...initialVariantsMap, ...prev }));
        } catch (err) {
          console.error(err.message);
        }
      }, 200);
      return () => clearTimeout(delayDebounce);
    } else {
      setSearchResults([]); 
      setShowSearchDropdown(false);
    }
  }, [keyword]);

  const handleOpenRoutineCart = (routineName) => {
    setShowRoutineDropdown(false);
    setConfirmDeleteName(null);
    setIsConfirmingCreate(false);
    setActiveRoutine(routineName);
    navigate(`/routine/${encodeURIComponent(routineName)}`);
  };

  const handleNavTriggerCreateStage = (e) => {
    e.preventDefault();
    if (!navNewRoutineName.trim()) return;
    if (routinesList.includes(navNewRoutineName.trim())) {
      alert('A routine folder with this name identity already exists.');
      return;
    }
    setIsConfirmingCreate(true);
  };

  const handleNavConfirmCreate = () => {
    const freshName = navNewRoutineName.trim();
    if (!freshName) return;
    createEmptyRoutine(freshName);
    setNavNewRoutineName('');
    setIsConfirmingCreate(false);
  };

  const handleNavConfirmDelete = (routineName) => {
    deleteRoutine(routineName);
    setConfirmDeleteName(null);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setShowSearchDropdown(false);
    navigate(`/browse?selectedProduct=${encodeURIComponent(keyword)}`);
  };

  const handleSearchRowQtyMutation = (product, targetVariantSpecs, currentQty, delta) => {
    const computedFinalQty = currentQty + delta;
    if (computedFinalQty < 0) return;
    
    const variantTotalAllocated = cartItems
      .filter(item => item.product === product._id && item.variantName === targetVariantSpecs.name)
      .reduce((acc, item) => acc + item.qty, 0);

    const inventoryDelta = computedFinalQty - currentQty;

    if (variantTotalAllocated + inventoryDelta > targetVariantSpecs.countInStock) {
      alert(`Multi-User Allocation Restriction: Only ${Math.max(0, targetVariantSpecs.countInStock - variantTotalAllocated)} units left available for purchase.`);
      return;
    }

    const packedProductPayload = {
      ...product,
      variants: product.variants || []
    };

    if (activeRoutine) {
      addToRoutine(packedProductPayload, targetVariantSpecs.name, computedFinalQty, activeRoutine);
    } else {
      addToCart(packedProductPayload, targetVariantSpecs.name, computedFinalQty);
    }
  };

  const filteredRoutines = routinesList.filter((routineName) =>
    routineName.toLowerCase().includes(routineSearch.toLowerCase())
  );

  const totalCartQty = cartItems
    .filter((item) => (activeRoutine ? item.routineName === activeRoutine : !item.routineName))
    .reduce((acc, item) => acc + item.qty, 0);

  // FIXED BREADCRUMB PARSING MATRIX: Resolves tree duplications on landing parameters
  const buildDynamicBreadcrumbs = () => {
    const searchParams = new URLSearchParams(location.search);
    const categoryParam = searchParams.get('category');
    const selectedProdParam = searchParams.get('selectedProduct');
    const pathSegments = location.pathname.split('/').filter(Boolean);

    // Baseline root configuration array layout
    const crumbTree = [{ label: 'Home', url: '/' }];

    // Safe escape exit: If we are resting purely on the base landing page context, return 'Home' alone immediately
    if (pathSegments.length === 0) {
      return crumbTree;
    }

    if (pathSegments[0] === 'browse') {
      crumbTree.push({ label: 'Browse', url: '/browse' });
      if (categoryParam) {
        crumbTree.push({ label: decodeURIComponent(categoryParam), url: `/browse?category=${categoryParam}` });
      }
      if (selectedProdParam) {
        crumbTree.push({ label: decodeURIComponent(selectedProdParam), url: `/browse?selectedProduct=${selectedProdParam}` });
      }
    } else if (pathSegments[0] === 'routine' && pathSegments[1]) {
      crumbTree.push({ label: 'Routines', url: '/browse' });
      crumbTree.push({ label: decodeURIComponent(pathSegments[1]), url: location.pathname });
    } else if (pathSegments[0]) {
      crumbTree.push({ label: pathSegments[0].toUpperCase(), url: location.pathname });
    }

    return crumbTree;
  };

  const currentCrumbs = buildDynamicBreadcrumbs();

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm font-sans text-gray-700">
      <style>{`
        @keyframes trolleyJerkEffect {
          0% { transform: scale(1) rotate(0deg); }
          20% { transform: scale(1.25) rotate(-10deg); }
          40% { transform: scale(0.9) rotate(8deg); }
          60% { transform: scale(1.1) rotate(-4deg); }
          80% { transform: scale(0.95) rotate(2deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
        .animate-trolley-jerk { display: inline-block; animation: trolleyJerkEffect 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94) both; }
        @keyframes dropdownReveal {
          from { opacity: 0; transform: translateY(6px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .animate-dropdown-fade { animation: dropdownReveal 0.15s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes pinBobbing { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
        .hover-pin-bounce:hover .pin-emoji { animation: pinBobbing 0.6s ease-in-out infinite; }
        .custom-scrollbar::-webkit-scrollbar { width: 5px; height: 5px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { bg-color: #cbd5e1; border-radius: 4px; }
      `}</style>

      <div className="max-w-[1400px] mx-auto px-4 py-3.5 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center justify-between w-full md:w-auto gap-4">
          <Link to="/" onClick={() => setActiveRoutine(null)} className="text-2xl font-semibold text-emerald-600 tracking-tight flex items-center">
            Daily<span className="text-red-500">Mart</span>
          </Link>
          {activeRoutine && (
            <span className="bg-amber-400 text-gray-900 text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider animate-pulse">
              Workspace: {activeRoutine}
            </span>
          )}
        </div>

        <div className="relative w-full md:max-w-2xl flex-grow mx-2" ref={searchRef}>
          <div className="group relative flex items-center border border-gray-300 rounded-lg overflow-hidden bg-gray-50 focus-within:ring-1 focus-within:ring-emerald-500 focus-within:border-emerald-500 transition-all">
            <input
              type="text"
              placeholder={activeRoutine ? `Search and append products into "${activeRoutine}" workspace context...` : "Search for groceries, snacks, brands..."}
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onFocus={() => keyword.trim() && setShowSearchDropdown(true)}
              className="w-full px-4 py-2 text-sm font-normal text-gray-900 bg-transparent placeholder-gray-400 outline-none"
            />
            <button type="button" onClick={handleSearchSubmit} className="px-4 text-gray-600 hover:text-emerald-600 group-focus-within:scale-110 transition-transform duration-200 cursor-pointer">
              🔍
            </button>
          </div>

          {showSearchDropdown && searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-300 rounded-xl shadow-2xl z-50 max-h-[460px] overflow-y-auto p-3 space-y-3 custom-scrollbar animate-dropdown-fade w-full md:w-[740px] md:-left-16">
              <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider border-b pb-1 mb-1 text-left">Live Search Feature Catalog Matches</div>
              
              {searchResults.map((product) => {
                const currentSelectedVariantName = searchVariantsState[product._id] || product.variants?.[0]?.name || '';
                const activeVariantSpecs = product.variants?.find(v => v.name === currentSelectedVariantName) || { price: 0, originalPrice: 0, countInStock: 0 };
                
                const originalPriceVal = Number(activeVariantSpecs.originalPrice || activeVariantSpecs.price);
                const sellingPriceVal = Number(activeVariantSpecs.price);
                const discountPct = originalPriceVal > sellingPriceVal ? Math.round(((originalPriceVal - sellingPriceVal) / originalPriceVal) * 100) : 0;

                const activeCartInstance = cartItems.find(item => 
                  item.product === product._id && 
                  item.variantName === currentSelectedVariantName && 
                  (activeRoutine ? item.routineName === activeRoutine : !item.routineName)
                );
                const inlineCount = activeCartInstance ? activeCartInstance.qty : 0;

                const variantTotalAllocated = cartItems
                  .filter(item => item.product === product._id && item.variantName === currentSelectedVariantName)
                  .reduce((acc, item) => acc + item.qty, 0);
                const remainingStock = Math.max(0, activeVariantSpecs.countInStock - variantTotalAllocated);

                return (
                  <div key={product._id} className="bg-gray-50 border border-gray-200 rounded-xl p-3 flex flex-col sm:flex-row items-center justify-between gap-3 hover:border-gray-400 transition-all">
                    <div className="flex items-center gap-3 w-full sm:w-1/3 truncate">
                      <img src={product.image} alt="" className="w-11 h-11 object-contain bg-white border rounded-lg p-0.5 flex-shrink-0" />
                      <div className="truncate text-left">
                        <h4 className="font-extrabold text-gray-900 text-xs truncate">{product.name}</h4>
                        <div className="flex items-center gap-1.5 text-[10px] text-amber-500 font-black mt-0.5">
                          <span>★ {product.rating || '4.3'}</span>
                          <span className={`${remainingStock === 0 ? 'text-red-500' : 'text-gray-400'} font-bold`}>
                            | Stock Left: {remainingStock}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="w-full sm:w-auto">
                      <select
                        value={currentSelectedVariantName}
                        onChange={(e) => setSearchVariantsState(prev => ({ ...prev, [product._id]: e.target.value }))}
                        className="border border-gray-300 rounded bg-white text-[11px] py-1 pl-2 pr-6 font-bold text-gray-700 outline-none cursor-pointer"
                      >
                        {product.variants?.map(v => (
                          <option key={v.name} value={v.name}>{v.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="w-full sm:w-auto text-left sm:text-right min-w-[80px] flex sm:flex-row items-center sm:items-end gap-1.5 sm:gap-0">
                      {discountPct > 0 && (
                        <div className="flex items-center gap-1">
                          <span className="text-gray-400 line-through text-[11px]">₹{Math.round(originalPriceVal)}</span>
                          <span className="text-red-500 font-extrabold text-[9px] bg-red-50 px-0.5 rounded">-{discountPct}%</span>
                        </div>
                      )}
                      <span className="text-green-700 font-black text-xs sm:text-sm">₹{sellingPriceVal}</span>
                    </div>

                    <div className="w-full sm:w-auto flex justify-end flex-shrink-0">
                      {inlineCount > 0 ? (
                        <div className="flex items-center border border-emerald-600 rounded bg-white h-7 overflow-hidden">
                          <button type="button" onClick={() => handleSearchRowQtyMutation(product, activeVariantSpecs, inlineCount, -1)} className="px-2.5 bg-emerald-600 text-white font-black text-xs hover:bg-emerald-700 h-full cursor-pointer">-</button>
                          <span className="px-3 text-xs font-black text-gray-900 bg-white">{inlineCount}</span>
                          <button type="button" onClick={() => handleSearchRowQtyMutation(product, activeVariantSpecs, inlineCount, 1)} disabled={remainingStock === 0} className="px-2.5 bg-emerald-600 text-white font-black text-xs hover:bg-emerald-700 h-full disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer">+</button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={remainingStock === 0}
                          onClick={() => handleSearchRowQtyMutation(product, activeVariantSpecs, 0, 1)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded transition-all disabled:bg-gray-200 disabled:text-gray-400 cursor-pointer"
                        >
                          {remainingStock > 0 ? '🛒 Add Cart' : 'Out Of Stock'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-6 w-full md:w-auto text-sm">
          <div className="relative" ref={routineRef}>
            <button
              type="button"
              onClick={() => {
                setShowRoutineDropdown(!showRoutineDropdown);
                setRoutineSearch('');
                setNavNewRoutineName('');
                setConfirmDeleteName(null);
                setIsConfirmingCreate(false);
              }}
              className="px-4 py-2 bg-emerald-50 border border-emerald-400 text-emerald-700 shadow-[0_0_12px_rgba(16,185,129,0.2)] hover:bg-emerald-100/70 rounded-lg flex items-center gap-1 font-bold text-xs tracking-wide uppercase transition-all outline-none"
            >
              Routines 🔻
            </button>

            {showRoutineDropdown && (
              <div className="absolute right-0 mt-2 w-80 bg-white border border-gray-200 rounded-xl shadow-xl z-50 p-4 flex flex-col space-y-3.5 animate-dropdown-fade">
                {!isConfirmingCreate ? (
                  <form onSubmit={handleNavTriggerCreateStage} className="pb-3 border-b border-gray-100 flex flex-col space-y-1.5">
                    <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Create Fresh Empty Routine</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        required
                        placeholder="e.g., Office Snacks, Diet Plan"
                        value={navNewRoutineName}
                        onChange={(e) => setNavNewRoutineName(e.target.value)}
                        className="flex-grow p-2 border border-gray-200 text-xs rounded-lg outline-none focus:border-emerald-500 bg-gray-50 font-bold text-gray-800"
                      />
                      <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] uppercase tracking-wide px-3 rounded-lg shadow-2xs cursor-pointer">Create</button>
                    </div>
                  </form>
                ) : (
                  <div className="pb-3 border-b border-gray-100 bg-emerald-50/60 border border-emerald-200 p-2 rounded-lg flex items-center justify-between gap-1 text-[11px]">
                    <span className="font-bold text-emerald-800 truncate">Build folder "{navNewRoutineName}"?</span>
                    <div className="flex gap-1 flex-shrink-0">
                      <button type="button" onClick={handleNavConfirmCreate} className="bg-emerald-600 text-white font-black text-[9px] uppercase px-2 py-1 rounded-md hover:bg-emerald-700 shadow-3xs cursor-pointer">Confirm</button>
                      <button type="button" onClick={() => setIsConfirmingCreate(false)} className="bg-white border border-gray-300 text-gray-600 font-bold text-[9px] uppercase px-2 py-1 rounded-md hover:bg-gray-100">Cancel</button>
                    </div>
                  </div>
                )}

                <div className="flex flex-col space-y-1.5">
                  <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Search & Manage Folders</label>
                  <input
                    type="text"
                    placeholder="Search custom routine folders..."
                    value={routineSearch}
                    onChange={(e) => setRoutineSearch(e.target.value)}
                    className="w-full p-2 border border-gray-200 text-xs rounded-lg outline-none focus:border-emerald-500 bg-gray-50 font-bold text-gray-800"
                  />
                </div>

                {!userInfo ? (
                  <p className="text-xs font-bold text-amber-800 text-center py-2 bg-amber-50 rounded-lg border border-amber-200">Please sign in to view your folders.</p>
                ) : filteredRoutines.length === 0 ? (
                  <p className="text-xs font-bold text-gray-400 text-center py-4 italic border border-dashed rounded-lg bg-gray-50/50">No routines built yet.</p>
                ) : (
                  <div className="max-h-44 overflow-y-auto custom-scrollbar divide-y divide-gray-100 pr-0.5">
                    {filteredRoutines.map((routineName) => {
                      const itemCount = cartItems.filter(item => item.routineName === routineName).length;
                      const isConfirming = confirmDeleteName === routineName;

                      return (
                        <div key={routineName} className="py-2.5 flex justify-between items-center text-xs gap-2 first:pt-0">
                          {!isConfirming ? (
                            <>
                              <div className="truncate max-w-[130px]">
                                <p className="font-bold text-gray-900 truncate">📁 {routineName}</p>
                                <span className="text-[10px] text-gray-400 font-bold">{itemCount} items packed</span>
                              </div>
                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                <button type="button" onClick={() => handleOpenRoutineCart(routineName)} className="bg-gray-900 text-white text-[10px] font-black uppercase tracking-wider px-2.5 py-1.5 rounded-md hover:bg-emerald-600 transition-colors cursor-pointer">Open</button>
                                <button type="button" onClick={() => { setConfirmDeleteName(routineName); setIsConfirmingCreate(false); }} className="text-[10px] text-gray-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-md transition-colors cursor-pointer" title="Delete Routine">🗑️</button>
                              </div>
                            </>
                          ) : (
                            <div className="w-full bg-red-50/70 border border-red-200/60 rounded-lg p-2 flex items-center justify-between gap-1 text-[11px]">
                              <span className="font-bold text-red-700">Delete folder?</span>
                              <div className="flex gap-1">
                                <button type="button" onClick={() => handleNavConfirmDelete(routineName)} className="bg-red-600 text-white font-black text-[9px] uppercase px-2 py-1 rounded-md hover:bg-red-700 shadow-3xs cursor-pointer">Confirm</button>
                                <button type="button" onClick={() => setConfirmDeleteName(null)} className="bg-white border border-gray-300 text-gray-600 font-bold text-[9px] uppercase px-2 py-1 rounded-md hover:bg-gray-100">Cancel</button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="hover-pin-bounce flex items-center gap-1 text-gray-700 hover:text-emerald-600 transition-colors cursor-pointer text-xs font-bold uppercase tracking-wide">
            <span className="pin-emoji inline-block text-red-500 text-base transition-transform">📍</span>
            <span className="underline decoration-dotted underline-offset-4 text-gray-700">Set Delivery Location</span>
          </div>

          <Link key={totalCartQty} to="/cart" className="relative flex items-center p-1 text-gray-700 hover:text-emerald-600 transition-all">
            <span className={`text-xl ${totalCartQty > 0 ? 'animate-trolley-jerk' : 'hover:scale-110 transition-transform'}`}>
              {activeRoutine ? '📁' : '🛒'}
            </span>
            {totalCartQty > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-gray-900 text-white text-[10px] font-bold rounded-full px-1.5 py-0.5 border border-white">
                {totalCartQty}
              </span>
            )}
          </Link>

          {userInfo ? (
            <div className="relative" ref={profileRef}>
              <button type="button" onClick={() => setShowProfileDropdown(!showProfileDropdown)} className="text-gray-900 outline-none focus:outline-none flex items-center pt-1 cursor-pointer">
                <div className="w-8 h-8 rounded-full bg-gray-100 border border-gray-300 flex items-center justify-center font-bold text-sm uppercase text-gray-700 hover:border-emerald-500 hover:text-emerald-600 hover:scale-105 transition-all">
                  {userInfo.name.charAt(0)}
                </div>
              </button>
              
              {showProfileDropdown && (
                <div className="absolute right-0 mt-2 w-52 bg-white border border-gray-200 rounded-xl shadow-xl z-50 p-2 text-xs font-bold divide-y divide-gray-100 transform origin-top-right animate-dropdown-fade">
                  <div className="px-3 py-2 text-gray-600 font-bold truncate">Hello, <span className="text-gray-900 font-black">{userInfo.name}</span></div>
                  <div className="py-1">
                    {userInfo.isAdmin && (
                      <Link to="/admin" onClick={() => setShowProfileDropdown(false)} className="block px-3 py-2 text-amber-800 hover:bg-amber-50 rounded-lg transition-colors font-black tracking-wide uppercase text-[10px]">👑 Admin Dashboard</Link>
                    )}
                    <Link to="/profile" onClick={() => setShowProfileDropdown(false)} className="block px-3 py-2 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors">👤 My Profile Settings</Link>
                  </div>
                  <div className="pt-1.5">
                    <button type="button" onClick={() => { setShowProfileDropdown(false); logout(); navigate('/login'); }} className="w-full text-left px-3 py-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors font-bold uppercase tracking-wider text-[10px] cursor-pointer">
                      🚪 Log Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" className="text-gray-700 hover:text-emerald-600 transition-all pt-1">
              <div className="w-8 h-8 rounded-full bg-gray-50 border border-gray-200 flex items-center justify-center font-black text-sm">👤</div>
            </Link>
          )}
        </div>
      </div>

      <div className="bg-gray-50 border-t border-gray-200 overflow-x-auto custom-scrollbar relative">
        <div className="max-w-[1400px] mx-auto px-4 py-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider whitespace-nowrap text-gray-600">
          <div className="relative" ref={categoryRef}>
            <button 
              type="button"
              onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
              className="bg-emerald-600 border border-emerald-700 text-white px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 hover:bg-emerald-700 transition-all text-[11px] cursor-pointer outline-none shadow-xs"
            >
              🛍️ Shop by Category <span className="text-[8px] opacity-80">▼</span>
            </button>

            {showCategoryDropdown && (
              <div className="absolute left-0 mt-2 w-72 bg-white border border-gray-200 rounded-xl shadow-2xl z-50 p-2.5 animate-dropdown-fade border-t-4 border-t-emerald-600 text-left">
                <div className="text-[9px] text-gray-400 font-extrabold tracking-widest uppercase px-3 pt-1 pb-2 border-b border-gray-100">Store Departments</div>
                <div className="pt-1.5 space-y-0.5">
                  {categories.map((cat, i) => (
                    <Link
                      key={i}
                      to={`/browse?category=${encodeURIComponent(cat.query)}`}
                      onClick={() => setShowCategoryDropdown(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-bold text-gray-700 hover:bg-emerald-50 hover:text-emerald-800 border-l-2 border-l-transparent hover:border-l-emerald-600 transition-all"
                    >
                      <span className="text-sm bg-white border border-gray-200 shadow-3xs w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0">{cat.icon}</span>
                      <span className="truncate">{cat.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {categories.slice(0, 4).map((cat, i) => (
            <Link
              key={i}
              to={`/browse?category=${encodeURIComponent(cat.query)}`}
              className="px-3 py-1.5 rounded-lg hover:bg-gray-200/60 hover:text-gray-900 transition-all font-bold text-gray-700"
            >
              {cat.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="bg-gray-100 border-b border-gray-200 px-4 py-2 text-xs font-bold text-gray-600">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-bold">
            {currentCrumbs.map((crumb, idx) => {
              const isLastNode = idx === currentCrumbs.length - 1;
              return (
                <React.Fragment key={idx}>
                  {idx > 0 && <span className="text-gray-300">/</span>}
                  {isLastNode ? (
                    <span className="text-emerald-600 uppercase tracking-wider text-[10px] font-black truncate max-w-[200px]">
                      {crumb.label}
                    </span>
                  ) : (
                    <Link to={crumb.url} className="text-gray-400 hover:text-gray-700 hover:underline">
                      {crumb.label}
                    </Link>
                  )}
                </React.Fragment>
              );
            })}
          </div>
          <button type="button" onClick={() => navigate(-1)} className="bg-white border border-gray-300 text-gray-700 font-bold px-2.5 py-1 rounded-md text-[10px] hover:bg-gray-50 flex items-center gap-1 transition-colors uppercase tracking-wider cursor-pointer">
            👈 Back
          </button>
        </div>
      </div>
    </header>
  );
};

export default Navbar;