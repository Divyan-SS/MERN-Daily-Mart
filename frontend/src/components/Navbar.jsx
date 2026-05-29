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
    deleteRoutine, 
    createEmptyRoutine 
  } = useContext(CartContext); 
  const navigate = useNavigate();
  const location = useLocation();

  // Dropdown and search states
  const [keyword, setKeyword] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [showRoutineDropdown, setShowRoutineDropdown] = useState(false);
  const [routineSearch, setRoutineSearch] = useState('');
  
  // States: Inline creation input and verification popup trackers
  const [navNewRoutineName, setNavNewRoutineName] = useState('');
  const [isConfirmingCreate, setIsConfirmingCreate] = useState(false);
  const [confirmDeleteName, setConfirmDeleteName] = useState(null);

  // State to control clicking the profile icon
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);

  // References to handle clicking outside to close menus
  const profileRef = useRef(null);
  const routineRef = useRef(null);

  // AUTOMATIC EXIT ROUTINE LOGIC: If user shifts away from any route prefix not belonging 
  // to a custom routine or shopping cart pipeline, completely reset activeRoutine to normal shopping mode
  useEffect(() => {
    const path = location.pathname;
    if (!path.startsWith('/routine') && path !== '/cart' && path !== '/checkout') {
      setActiveRoutine(null);
    }
  }, [location.pathname, setActiveRoutine]);

  // Automatically close dropdowns if you click anywhere else on the screen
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
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Search functionality
  useEffect(() => {
    if (keyword.trim()) {
      const delayDebounce = setTimeout(async () => {
        try {
          const { data } = await axios.get(`/api/products?keyword=${keyword}`);
          setSearchResults(data);
          setShowSearchDropdown(true);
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
    // Explicitly transition workspace focus mode cleanly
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
    alert(`Empty folder "${freshName}" created successfully!`);
  };

  const handleNavConfirmDelete = (routineName) => {
    deleteRoutine(routineName);
    setConfirmDeleteName(null);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setShowSearchDropdown(false);
    navigate(`/search?q=${keyword}`);
  };

  const filteredRoutines = routinesList.filter((routineName) =>
    routineName.toLowerCase().includes(routineSearch.toLowerCase())
  );

  // NAVBAR COUNTER WORKSPACE BALANCER: Matches the current view state directly
  const totalCartQty = cartItems
    .filter((item) => (activeRoutine ? item.routineName === activeRoutine : !item.routineName))
    .reduce((acc, item) => acc + item.qty, 0);

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm font-sans text-gray-700">
      
      <style>{`
        /* 1. Item placed into cart shake effect */
        @keyframes trolleyJerkEffect {
          0% { transform: scale(1) rotate(0deg); }
          20% { transform: scale(1.25) rotate(-10deg); }
          40% { transform: scale(0.9) rotate(8deg); }
          60% { transform: scale(1.1) rotate(-4deg); }
          80% { transform: scale(0.95) rotate(2deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
        .animate-trolley-jerk {
          display: inline-block;
          animation: trolleyJerkEffect 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94) both;
        }

        /* 2. Soft Slide down and Fade-in for menu overlays */
        @keyframes dropdownReveal {
          from { opacity: 0; transform: translateY(6px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .animate-dropdown-fade {
          animation: dropdownReveal 0.15s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        /* 3. Map Pin Drop Hover Bounce */
        @keyframes pinBobbing {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        .hover-pin-bounce:hover .pin-emoji {
          animation: pinBobbing 0.6s ease-in-out infinite;
        }
      `}</style>

      {/* Top Bar Layout Container */}
      <div className="max-w-[1400px] mx-auto px-4 py-3.5 flex flex-col md:flex-row items-center justify-between gap-4">
        
        {/* Logo */}
        <div className="flex items-center justify-between w-full md:w-auto gap-4">
          <Link to="/" onClick={() => setActiveRoutine(null)} className="text-2xl font-semibold text-emerald-600 tracking-tight flex items-center">
            Daily<span className="text-red-500">Mart</span>
          </Link>
          
          {/* Dynamic Active Workspace Badge Mode Indicator */}
          {activeRoutine && (
            <span className="bg-amber-400 text-gray-900 text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider animate-pulse">
              Workspace: {activeRoutine}
            </span>
          )}
        </div>

        {/* Search Bar */}
        <div className="relative w-full md:max-w-xl flex-grow mx-2">
          <form onSubmit={handleSearchSubmit} className="group relative flex items-center border border-gray-300 rounded-lg overflow-hidden bg-gray-50 focus-within:ring-1 focus-within:ring-emerald-500 focus-within:border-emerald-500 transition-all">
            <input
              type="text"
              placeholder={activeRoutine ? `Search and add items temporarily outside ${activeRoutine}...` : "Search for groceries, snacks, and daily essentials..."}
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onFocus={() => keyword.trim() && setShowSearchDropdown(true)}
              className="w-full px-4 py-2 text-sm font-normal text-gray-900 bg-transparent placeholder-gray-400 outline-none"
            />
            <button type="submit" className="px-4 text-gray-600 hover:text-emerald-600 group-focus-within:scale-110 transition-transform duration-200">
              🔍
            </button>
          </form>

          {/* Predictive Search Floating Window */}
          {showSearchDropdown && searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-h-80 overflow-y-auto divide-y divide-gray-100 custom-scrollbar animate-dropdown-fade">
              {searchResults.map((product) => {
                const standardVariant = product.variants?.[0] || { price: 0, name: 'Default' };
                return (
                  <div key={product._id} className="p-3 flex items-center justify-between hover:bg-gray-50 transition-colors gap-3">
                    <div className="flex items-center gap-3">
                      <img src={product.image} alt="" className="w-10 h-10 object-contain bg-gray-50 border rounded-md p-0.5" />
                      <div>
                        <h4 className="font-bold text-gray-900 text-sm">{product.name}</h4>
                        <span className="text-xs text-gray-600 font-bold">₹{standardVariant.price.toFixed(2)}</span>
                      </div>
                    </div>
                    {/* MOST IMPORTANT RULE: Clicking Add To Cart here always treats it as a temporary normal purchase (routineName = null) */}
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(product, standardVariant.name, 1);
                        setShowSearchDropdown(false);
                        alert(`"${product.name}" staged as temporary purchase row! Stays out of routine configurations.`);
                      }}
                      className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs px-3 py-1.5 rounded-lg transition-colors shadow-sm"
                    >
                      🛒 Add Cart
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Action Menu Cluster */}
        <div className="flex items-center justify-end gap-6 w-full md:w-auto text-sm">
          
          {/* Backlit Custom Routine Dropdown Menu Button */}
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
                
                {/* Empty Routine Staging Container with Double-Action Verification Check */}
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
                      <button
                        type="submit"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] uppercase tracking-wide px-3 rounded-lg transition-colors shadow-2xs"
                      >
                        Create
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="pb-3 border-b border-gray-100 bg-emerald-50/60 border border-emerald-200 p-2 rounded-lg flex items-center justify-between gap-1 text-[11px]">
                    <span className="font-bold text-emerald-800 truncate">Build folder "{navNewRoutineName}"?</span>
                    <div className="flex gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={handleNavConfirmCreate}
                        className="bg-emerald-600 text-white font-black text-[9px] uppercase px-2 py-1 rounded-md hover:bg-emerald-700 shadow-3xs"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsConfirmingCreate(false)}
                        className="bg-white border border-gray-300 text-gray-600 font-bold text-[9px] uppercase px-2 py-1 rounded-md hover:bg-gray-100"
                      >
                        Cancel
                      </button>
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
                                <button
                                  type="button"
                                  onClick={() => handleOpenRoutineCart(routineName)}
                                  className="bg-gray-900 text-white text-[10px] font-black uppercase tracking-wider px-2.5 py-1.5 rounded-md hover:bg-emerald-600 transition-colors"
                                >
                                  Open
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setConfirmDeleteName(routineName); setIsConfirmingCreate(false); }}
                                  className="text-[10px] text-gray-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-md transition-colors"
                                  title="Delete Routine"
                                >
                                  🗑️
                                </button>
                              </div>
                            </>
                          ) : (
                            <div className="w-full bg-red-50/70 border border-red-200/60 rounded-lg p-2 flex items-center justify-between gap-1 text-[11px]">
                              <span className="font-bold text-red-700">Delete folder?</span>
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleNavConfirmDelete(routineName)}
                                  className="bg-red-600 text-white font-black text-[9px] uppercase px-2 py-1 rounded-md hover:bg-red-700 shadow-3xs"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteName(null)}
                                  className="bg-white border border-gray-300 text-gray-600 font-bold text-[9px] uppercase px-2 py-1 rounded-md hover:bg-gray-100"
                                >
                                  Cancel
                                </button>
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

          {/* Delivery Location Indicator with Drop Bobbing Animation */}
          <div className="hover-pin-bounce flex items-center gap-1 text-gray-700 hover:text-emerald-600 transition-colors cursor-pointer text-xs font-bold uppercase tracking-wide">
            <span className="pin-emoji inline-block text-red-500 text-base transition-transform">📍</span>
            <span className="underline decoration-dotted underline-offset-4 text-gray-700">Set Delivery Location</span>
          </div>

          {/* Icon-Only Shopping Cart with Trolley-Jerk Animation */}
          <Link 
            key={totalCartQty}
            to="/cart" 
            className="relative flex items-center p-1 text-gray-700 hover:text-emerald-600 transition-all"
          >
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
              <button 
                type="button"
                onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                className="text-gray-900 outline-none focus:outline-none flex items-center pt-1"
              >
                <div className="w-8 h-8 rounded-full bg-gray-100 border border-gray-300 flex items-center justify-center font-bold text-sm uppercase text-gray-700 hover:border-emerald-500 hover:text-emerald-600 hover:scale-105 transition-all cursor-pointer">
                  {userInfo.name.charAt(0)}
                </div>
              </button>
              
              {/* Profile options overlay menu */}
              {showProfileDropdown && (
                <div className="absolute right-0 mt-2 w-52 bg-white border border-gray-200 rounded-xl shadow-xl z-50 p-2 text-xs font-bold divide-y divide-gray-100 transform origin-top-right animate-dropdown-fade">
                  <div className="px-3 py-2 text-gray-600 font-bold truncate">
                    Hello, <span className="text-gray-900 font-black">{userInfo.name}</span>
                  </div>
                  <div className="py-1">
                    {userInfo.isAdmin && (
                      <Link 
                        to="/admin" 
                        onClick={() => setShowProfileDropdown(false)}
                        className="block px-3 py-2 text-amber-800 hover:bg-amber-50 rounded-lg transition-colors font-black tracking-wide uppercase text-[10px]"
                      >
                        👑 Admin Dashboard
                      </Link>
                    )}
                    <Link 
                      to="/profile" 
                      onClick={() => setShowProfileDropdown(false)}
                      className="block px-3 py-2 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                    >
                      👤 My Profile Settings
                    </Link>
                  </div>
                  <div className="pt-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileDropdown(false);
                        logout();
                        navigate('/login');
                      }}
                      className="w-full text-left px-3 py-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors font-bold uppercase tracking-wider text-[10px]"
                    >
                      🚪 Log Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" className="text-gray-700 hover:text-emerald-600 transition-all pt-1">
              <div className="w-8 h-8 rounded-full bg-gray-50 border border-gray-200 flex items-center justify-center font-black text-sm">
                👤
              </div>
            </Link>
          )}

        </div>
      </div>

      {/* Horizontal Navigation Categories Bar */}
      <div className="bg-gray-50 border-t border-gray-200 overflow-x-auto custom-scrollbar">
        <div className="max-w-[1400px] mx-auto px-4 py-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider whitespace-nowrap text-gray-600">
          <button className="bg-blue-50 border border-blue-200 text-blue-700 px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 hover:bg-blue-100 transition-all text-[11px]">
            🛍️ Shop by Category <span>▼</span>
          </button>
          {[
            { label: 'All Products', query: 'All Products' },
            { label: '🥛 Dairy & Milk Products', query: 'Dairy Products' },
            { label: '🏠 Home Essentials', query: 'Household Products' },
            { label: '🍎 Fruits & Vegetables', query: 'Fruits & Vegetables' },
            { label: '🧼 Personal Care Products', query: 'Personal Care' },
            { label: '🍳 Kitchen Essentials', query: 'Kitchen Essentials' }
          ].map((cat, i) => (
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

      {/* Breadcrumb Section with Arrow Back Marker */}
      <div className="bg-gray-100 border-b border-gray-200 px-4 py-2 text-xs font-bold text-gray-600">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-bold">
            <Link to="/" onClick={() => setActiveRoutine(null)} className="text-gray-500 hover:text-gray-700 hover:underline">Home</Link>
            <span>/</span>
            <span className="text-emerald-600 uppercase tracking-wider text-[10px] font-black">{location.pathname.split('/')[1] || 'Dashboard'}</span>
          </div>
          <button onClick={() => navigate(-1)} className="bg-white border border-gray-300 text-gray-700 font-bold px-2.5 py-1 rounded-md text-[10px] hover:bg-gray-50 flex items-center gap-1 transition-colors uppercase tracking-wider">
            👈 Back
          </button>
        </div>
      </div>
    </header>
  );
};

export default Navbar;