// frontend/src/context/CartContext.jsx
import React, { createContext, useState, useEffect } from 'react';

export const CartContext = createContext();

export const CartProvider = ({ children }) => {
  // Main centralized database repository containing all items
  const [cartItems, setCartItems] = useState(
    localStorage.getItem('cartItems') ? JSON.parse(localStorage.getItem('cartItems')) : []
  );

  // Registry tracking unique custom routine name categories
  const [routinesList, setRoutinesList] = useState(
    localStorage.getItem('routinesList') ? JSON.parse(localStorage.getItem('routinesList')) : []
  );

  // GLOBAL WORKSPACE CONTROLLER: Tracks whether the user is in normal shopping or editing a routine
  const [activeRoutine, setActiveRoutine] = useState(null);

  const [shippingAddress, setShippingAddress] = useState(
    localStorage.getItem('shippingAddress') ? JSON.parse(localStorage.getItem('shippingAddress')) : { address: '', city: '', postalCode: '', country: '' }
  );
  
  const [paymentMethod, setPaymentMethod] = useState('PayPal');
  const [selectedItems, setSelectedItems] = useState([]);

  // Sync checkboxes securely using explicit layout composite keys
  useEffect(() => {
    setSelectedItems((prev) => {
      const activeKeys = cartItems.map((item) => `${item.product}-${item.variantName}-${item.routineName || 'normal'}`);
      return prev.filter((k) => activeKeys.includes(k));
    });
  }, [cartItems]);

  const createEmptyRoutine = (routineName) => {
    if (!routineName || routineName.trim() === '') return;
    const sanitizedName = routineName.trim();

    if (!routinesList.includes(sanitizedName)) {
      setRoutinesList((prevList) => {
        const updatedList = [...prevList, sanitizedName];
        localStorage.setItem('routinesList', JSON.stringify(updatedList));
        return updatedList;
      });
    }
  };

  // Case 1: 🛒 Add To Cart -> Stored with routineName = null (Temporary single purchase)
  const addToCart = (product, variantName, qty) => {
    const variant = product.variants.find((v) => v.name === variantName);
    if (!variant) return;
    
    const newItem = {
      product: product._id,
      name: product.name,
      image: product.image,
      price: variant.price,
      variantName: variantName,
      countInStock: variant.countInStock,
      qty: Number(qty),
      routineName: null // Single purchase trace marker
    };

    const existItemIndex = cartItems.findIndex(
      (x) => x.product === newItem.product && x.variantName === newItem.variantName && !x.routineName
    );

    let newCartItems = [...cartItems];

    if (qty <= 0) {
      if (existItemIndex !== -1) newCartItems.splice(existItemIndex, 1);
    } else {
      if (existItemIndex !== -1) {
        newCartItems[existItemIndex] = { ...newCartItems[existItemIndex], qty: Number(qty) };
      } else {
        newCartItems.push(newItem);
      }
    }

    setCartItems(newCartItems);
    localStorage.setItem('cartItems', JSON.stringify(newCartItems));
  };

  // Case 2: 📂 Add Routine -> Re-declared cleanly with valid references to completely stop crashes
  const addToRoutine = (product, variantName, qty, targetRoutineName) => {
    if (!targetRoutineName || targetRoutineName.trim() === '') return;
    const sanitizedRoutineName = targetRoutineName.trim();

    if (!routinesList.includes(sanitizedRoutineName)) {
      setRoutinesList((prevList) => {
        const updatedList = [...prevList, sanitizedRoutineName];
        localStorage.setItem('routinesList', JSON.stringify(updatedList));
        return updatedList;
      });
    }

    const variant = product.variants.find((v) => v.name === variantName);
    if (!variant) return;

    const newRoutineItem = {
      product: product._id,
      name: product.name,
      image: product.image,
      price: variant.price,
      variantName: variantName,
      countInStock: variant.countInStock,
      qty: Number(qty),
      routineName: sanitizedRoutineName
    };

    // STRICT COMPOSITE CHECK: Locks lookup precisely onto targeted layout contexts
    const existItemIndex = cartItems.findIndex(
      (x) => x.product === newRoutineItem.product && 
             x.variantName === newRoutineItem.variantName && 
             x.routineName === sanitizedRoutineName
    );

    let newCartItems = [...cartItems];

    if (qty <= 0) {
      if (existItemIndex !== -1) newCartItems.splice(existItemIndex, 1);
    } else {
      if (existItemIndex !== -1) {
        // FIXED: Replaced 'exactMatchIndex' reference error block with the validated local 'existItemIndex'
        newCartItems[existItemIndex] = { ...newCartItems[existItemIndex], qty: Number(qty) };
      } else {
        newCartItems.push(newRoutineItem);
      }
    }

    setCartItems(newCartItems);
    localStorage.setItem('cartItems', JSON.stringify(newCartItems));
  };

  // ATOMIC WORKSPACE CLEARANCE ENGINE: Wipes page rows instantly via single transactional filter operations
  const clearVisibleWorkspaceCartOnly = (targetRoutineName) => {
    const cleanRoutineName = targetRoutineName || null;

    // Executes dynamic bulk filtering across the structural dataset array
    const remainingItems = cartItems.filter((item) => item.routineName !== cleanRoutineName);

    setCartItems(remainingItems);
    localStorage.setItem('cartItems', JSON.stringify(remainingItems));
    
    // Reset selection checklist vectors corresponding to this layout canvas context
    const contextTag = targetRoutineName || 'normal';
    setSelectedItems((prev) => prev.filter((key) => !key.includes(`-${contextTag}`)));
  };

  // BUG 1 ENGINE RESOLUTION: Safely appends target routine metrics over to the standard cart line items
  const checkoutEntireRoutine = (targetRoutineName) => {
    const routineItems = cartItems.filter((item) => item.routineName === targetRoutineName);
    if (routineItems.length === 0) return;

    let newCartItems = [...cartItems];

    routineItems.forEach((item) => {
      const existingNormalIndex = newCartItems.findIndex(
        (x) => x.product === item.product && x.variantName === item.variantName && !x.routineName
      );

      if (existingNormalIndex !== -1) {
        // Quantities merge safely without overwriting other structural fields
        const blendedQty = newCartItems[existingNormalIndex].qty + item.qty;
        const boundedQty = Math.min(blendedQty, item.countInStock);
        newCartItems[existingNormalIndex].qty = boundedQty;
      } else {
        // Appends pristine detached record copy matching standard shopping conventions
        newCartItems.push({
          ...item,
          routineName: null
        });
      }
    });

    setCartItems(newCartItems);
    localStorage.setItem('cartItems', JSON.stringify(newCartItems));
  };

  const removeFromContext = (id, variantName, targetContext) => {
    const sanitizedContext = targetContext === 'normal' ? null : targetContext;
    const newCartItems = cartItems.filter(
      (x) => !(x.product === id && x.variantName === variantName && x.routineName === sanitizedContext)
    );
    setCartItems(newCartItems);
    localStorage.setItem('cartItems', JSON.stringify(newCartItems));
  };

  const deleteEntireRoutineGroup = (targetRoutineName) => {
    setRoutinesList((prevList) => {
      const updatedList = prevList.filter((r) => r !== targetRoutineName);
      localStorage.setItem('routinesList', JSON.stringify(updatedList));
      return updatedList;
    });

    setCartItems((prevItems) => {
      const remainingItems = prevItems.filter((item) => item.routineName !== targetRoutineName);
      localStorage.setItem('cartItems', JSON.stringify(remainingItems));
      return remainingItems;
    });

    if (activeRoutine === targetRoutineName) {
      setActiveRoutine(null);
    }
  };

  const clearCart = () => {
    setCartItems([]);
    localStorage.removeItem('cartItems');
  };

  const discardSelectedProducts = (currentContext) => {
    const remainingItems = cartItems.filter(
      (item) => !selectedItems.includes(`${item.product}-${item.variantName}-${item.routineName || 'normal'}`)
    );
    setCartItems(remainingItems);
    localStorage.setItem('cartItems', JSON.stringify(remainingItems));
    setSelectedItems([]);
  };

  const toggleItemSelection = (id, variantName, currentContext) => {
    const targetContext = currentContext || 'normal';
    const key = `${id}-${variantName}-${targetContext}`;
    setSelectedItems((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const saveShippingAddress = (data) => {
    setShippingAddress(data);
    localStorage.setItem('shippingAddress', JSON.stringify(data));
  };

  const savePaymentMethod = (method) => {
    setPaymentMethod(method);
  };

  // DYNAMIC FILTER ENGINE: Computes current view rows based on active workspace state
  const visibleCartItems = activeRoutine 
    ? cartItems.filter((item) => item.routineName === activeRoutine)
    : cartItems.filter((item) => !item.routineName);

  // Dynamic Invoice Price Calculations driven entirely by visible cart rows
  const itemsPrice = visibleCartItems.reduce((acc, item) => acc + item.price * item.qty, 0);
  const shippingPrice = itemsPrice > 100 || itemsPrice === 0 ? 0 : 10;
  const taxPrice = Number((0.15 * itemsPrice).toFixed(2));

  return (
    <CartContext.Provider
      value={{
        cartItems,
        routinesList,
        activeRoutine,
        visibleCartItems,
        selectedItems,
        shippingAddress,
        paymentMethod,
        itemsPrice,
        shippingPrice,
        taxPrice,
        totalPrice: Number((itemsPrice + shippingPrice + taxPrice).toFixed(2)),
        setActiveRoutine,
        toggleItemSelection,
        addToCart,
        addToRoutine,
        checkoutEntireRoutine,
        createEmptyRoutine,
        removeFromContext,
        clearVisibleWorkspaceCartOnly, 
        deleteEntireRoutineGroup,
        deleteRoutine: deleteEntireRoutineGroup, 
        discardSelectedProducts,
        saveShippingAddress,
        savePaymentMethod,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};