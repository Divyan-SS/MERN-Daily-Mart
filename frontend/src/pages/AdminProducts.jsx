// frontend/src/pages/AdminProducts.jsx
import React, { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import { ToastContext } from '../context/ToastContext';

const AdminProducts = () => {
  const { userInfo } = useContext(AuthContext);
  const { showConfirm } = useContext(ToastContext);

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState(null);

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [rating, setRating] = useState(0); 
  const [gst, setGst] = useState(0);

  const [variantName, setVariantName] = useState('');
  const [variantPrice, setVariantPrice] = useState('');
  const [variantOriginalPrice, setVariantOriginalPrice] = useState('');
  const [variantStock, setVariantStock] = useState('');
  const [variantsList, setVariantsList] = useState([]);

  const [isEditingVariant, setIsEditingVariant] = useState(false);
  const [editingVariantIndex, setEditingVariantIndex] = useState(null);

  const fetchInventoryGrid = async () => {
    try {
      setLoading(true);
      const { data } = await axios.get('/api/products');
      setProducts(data);
      setLoading(false);
    } catch (err) {
      setLoading(false);
      alert(err.response?.data?.message || err.message);
    }
  };

  useEffect(() => {
    if (userInfo) fetchInventoryGrid();
  }, [userInfo]);

  const addVariantToStaging = () => {
    if (!variantName || variantPrice === '') {
      return alert('Please enter pack size and selling price.');
    }

    const sPrice = Number(variantPrice);
    const oPrice = variantOriginalPrice !== '' ? Number(variantOriginalPrice) : sPrice;

    if (oPrice < sPrice) {
      return alert('⚠️ Pricing Boundary Alert: Original Price must be greater than or equal to the Selling Price.');
    }

    const compiledVariant = {
      name: variantName,
      price: sPrice,
      originalPrice: oPrice,
      countInStock: Number(variantStock || 0),
    };

    if (isEditingVariant) {
      const updatedList = [...variantsList];
      updatedList[editingVariantIndex] = compiledVariant;
      setVariantsList(updatedList);
      setIsEditingVariant(false);
      setEditingVariantIndex(null);
    } else {
      setVariantsList([...variantsList, compiledVariant]);
    }

    setVariantName('');
    setVariantPrice('');
    setVariantOriginalPrice('');
    setVariantStock('');
  };

  const startEditVariantHandler = (index) => {
    const targetVariant = variantsList[index];
    setIsEditingVariant(true);
    setEditingVariantIndex(index);

    setVariantName(targetVariant.name);
    setVariantPrice(targetVariant.price);
    setVariantOriginalPrice(targetVariant.originalPrice === targetVariant.price ? '' : targetVariant.originalPrice);
    setVariantStock(targetVariant.countInStock || 0);
  };

  const cancelVariantEditHandler = () => {
    setIsEditingVariant(false);
    setEditingVariantIndex(null);
    setVariantName('');
    setVariantPrice('');
    setVariantOriginalPrice('');
    setVariantStock('');
  };

  const removeVariantFromStaging = (index) => {
    if (isEditingVariant && editingVariantIndex === index) {
      cancelVariantEditHandler();
    }
    setVariantsList(variantsList.filter((_, i) => i !== index));
  };

  const handleCategoryChange = (val) => {
    setCategory(val);
    const catLower = val.trim().toLowerCase();
    if (catLower === 'fruits & vegetables') {
      setGst(0);
    } else if (catLower === 'dairy & milk products' || catLower === 'kitchen essentials') {
      setGst(5);
    } else if (catLower === 'personal care products' || catLower === 'home essentials') {
      setGst(18);
    }
  };

  const startCreateHandler = () => {
    setIsEditing(true);
    setEditId(null);

    setName('');
    setBrand('');
    setCategory('');
    setDescription('');
    setImage('');
    setRating(0); 
    setGst(0);
    setVariantsList([]);
    cancelVariantEditHandler();
  };

  const startEditHandler = (product) => {
    setIsEditing(true);
    setEditId(product._id);

    setName(product.name);
    setBrand(product.brand);
    setCategory(product.category);
    setDescription(product.description || '');
    setImage(product.image);
    setRating(product.rating || 0); 
    setGst(product.gst || 0);
    setVariantsList(product.variants || []);
    cancelVariantEditHandler();
  };

  const saveProductFormHandler = async (e) => {
    e.preventDefault();

    if (!category) {
      return alert('Please select product category.');
    }

    if (variantsList.length === 0) {
      return alert('Please add at least one pack size.');
    }

    const payload = {
      name,
      brand,
      category,
      description: description || '',
      image,
      rating: Number(rating) || 0, 
      gst: Number(gst) || 0,
      variants: variantsList,
    };

    try {
      const config = {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userInfo.token}`,
        },
      };

      if (editId) {
        await axios.put(`/api/admin/products/${editId}`, payload, config);
        alert('Product updated successfully.');
      } else {
        await axios.post('/api/admin/products', payload, config);
        alert('Product added successfully.');
      }

      setIsEditing(false);
      setEditId(null);
      fetchInventoryGrid();
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  const deleteProductHandler = async (id) => {
    const isConfirmed = await showConfirm('Delete this product permanently?');
    if (!isConfirmed) return;

    try {
      const config = {
        headers: {
          Authorization: `Bearer ${userInfo.token}`,
        },
      };

      await axios.delete(`/api/admin/products/${id}`, config);
      fetchInventoryGrid();
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto py-6 font-sans text-gray-800">

      <style>{`
        @keyframes containerReveal {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-form-reveal {
          animation: containerReveal 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

      <div className="flex justify-between items-center border-b border-gray-200 pb-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 uppercase tracking-tight">Store Products</h1>
          <p className="text-xs text-gray-600 font-semibold mt-0.5">Add and manage products, prices, offers, and stock.</p>
        </div>

        {!isEditing && (
          <button
            type="button"
            onClick={startCreateHandler}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider px-4 py-2 rounded-lg shadow-xs transition-colors active:scale-95 cursor-pointer"
          >
            + Add Product
          </button>
        )}
      </div>

      {isEditing && (
        <form
          onSubmit={saveProductFormHandler}
          className="bg-white border border-gray-300 p-6 rounded-xl mt-5 grid md:grid-cols-2 gap-6 shadow-xs animate-form-reveal"
        >
          {/* LEFT SECTION: MAIN DETAILS */}
          <div className="space-y-4">
            <h3 className="font-semibold text-xs uppercase tracking-wider border-b pb-1.5 text-emerald-700">Product Details</h3>

            <div>
              <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Product Name</label>
              <input
                type="text"
                required
                placeholder="e.g., Fresh Milk"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-gray-300 p-2 text-xs rounded bg-white text-gray-900 font-medium focus:border-emerald-500 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Brand Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Amul"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="w-full border border-gray-300 p-2 text-xs rounded bg-white text-gray-900 font-medium focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Category</label>
                <input
                  type="text"
                  list="categoryList"
                  required
                  placeholder="Select Category"
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full border border-gray-300 p-2 text-xs rounded bg-white text-gray-900 font-medium focus:border-emerald-500 outline-none"
                />
                <datalist id="categoryList">
                  <option value="Dairy & Milk Products" />
                  <option value="Home Essentials" />
                  <option value="Fruits & Vegetables" />
                  <option value="Personal Care Products" />
                  <option value="Kitchen Essentials" />
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">
                  Catalog Display Rating ({rating || 'Not Rated'} Stars)
                </label>
                <div className="flex items-center gap-4 bg-gray-50 border border-gray-300 rounded p-2 h-[38px]">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((starValue) => (
                      <button
                        key={starValue}
                        type="button"
                        onClick={() => setRating(starValue)}
                        className={`text-base focus:outline-none cursor-pointer transition-colors ${starValue <= rating ? 'text-amber-500' : 'text-gray-300 hover:text-amber-400'}`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <span className="text-gray-300">|</span>
                  <input
                    type="number"
                    min="0"
                    max="5"
                    step="0.1"
                    placeholder="0.0"
                    value={rating || ''}
                    onChange={(e) => {
                      let inputVal = Number(e.target.value);
                      if (inputVal > 5) inputVal = 5;
                      if (inputVal < 0) inputVal = 0;
                      setRating(inputVal);
                    }}
                    className="w-16 bg-white border border-gray-300 text-center text-xs font-bold rounded py-0.5 text-gray-900 outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">
                  GST Rate (%)
                </label>
                <select
                  value={gst}
                  onChange={(e) => setGst(Number(e.target.value))}
                  className="w-full border border-gray-300 p-2 text-xs rounded bg-white text-gray-905 font-bold focus:border-emerald-500 outline-none cursor-pointer h-[38px]"
                >
                  <option value="0">0% (GST Free)</option>
                  <option value="5">5% GST</option>
                  <option value="18">18% GST</option>
                  <option value="28">28% GST</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Product Image URL</label>
              <input
                type="text"
                required
                placeholder="https://example.com/image.jpg"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                className="w-full border border-gray-300 p-2 text-xs rounded bg-white text-gray-800 font-mono focus:border-emerald-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Product Description</label>
              <textarea
                placeholder="Write product details..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows="4"
                className="w-full border border-gray-300 p-2 text-xs rounded bg-white text-gray-900 font-medium focus:border-emerald-500 outline-none resize-none"
              />
            </div>
          </div>

          {/* RIGHT SECTION: STAGING VARIANT FORMS CONTROLLERS */}
          <div className="bg-gray-50 border border-gray-300 p-4 rounded-xl space-y-4">
            <h3 className="text-xs font-bold text-center uppercase tracking-wider text-gray-900 border-b border-gray-200 pb-1.5">
              {isEditingVariant ? '📝 Modify Selected Pack Size' : 'Pack Sizes & Prices'}
            </h3>

            <div className={`bg-white border p-4 rounded-lg grid grid-cols-2 gap-3 shadow-xs transition-all ${isEditingVariant ? 'border-amber-400 bg-amber-50/10' : 'border-gray-200'}`}>
              <div className="col-span-2">
                <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Pack Size</label>
                <input
                  list="variantList"
                  placeholder="e.g., 500ml, 1kg"
                  value={variantName}
                  onChange={(e) => setVariantName(e.target.value)}
                  className="w-full border border-gray-300 p-2 text-xs rounded text-gray-900 font-medium outline-none focus:border-emerald-500 bg-white"
                />
                <datalist id="variantList">
                  <option value="500ml" />
                  <option value="1lt" />
                  <option value="1kg" />
                  <option value="250g" />
                </datalist>
              </div>

              <div>
                <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Original Price (₹)</label>
                <input
                  placeholder="Optional (Blank = Selling Price)"
                  type="number"
                  step="0.01"
                  value={variantOriginalPrice}
                  onChange={(e) => setVariantOriginalPrice(e.target.value)}
                  className="w-full border border-gray-300 p-2 text-xs rounded text-gray-900 font-semibold bg-red-50/30 outline-none focus:border-red-400"
                />
              </div>

              <div>
                <label className="block text-[11px] text-green-700 font-bold uppercase tracking-wide mb-1">Selling Price (₹)</label>
                <input
                  placeholder="Enter selling price"
                  type="number"
                  step="0.01"
                  value={variantPrice}
                  onChange={(e) => setVariantPrice(e.target.value)}
                  className="w-full border border-gray-300 p-2 text-xs rounded text-gray-900 font-bold bg-green-50/30 outline-none focus:border-green-500"
                />
              </div>

              <div className="col-span-2">
                <label className="block text-[11px] text-gray-600 font-bold uppercase tracking-wide mb-1">Stock Quantity</label>
                <input
                  placeholder="e.g., 50"
                  type="number"
                  value={variantStock}
                  onChange={(e) => setVariantStock(e.target.value)}
                  className="w-full border border-gray-300 p-2 text-xs rounded text-gray-900 font-semibold outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div className="col-span-2 flex gap-2 mt-1">
                <button
                  type="button"
                  onClick={addVariantToStaging}
                  className={`flex-grow font-bold text-xs py-2 rounded transition-all active:scale-95 cursor-pointer text-white ${isEditingVariant ? 'bg-amber-600 hover:bg-amber-700' : 'bg-gray-900 hover:bg-emerald-600'}`}
                >
                  {isEditingVariant ? '✓ Update Variant Spec' : '+ Add Pack Size'}
                </button>
                {isEditingVariant && (
                  <button
                    type="button"
                    onClick={cancelVariantEditHandler}
                    className="border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 font-bold text-xs px-3 rounded transition-all"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {variantsList.map((v, i) => {
                const hasDiscount = v.originalPrice && v.originalPrice > v.price;
                const percentage = hasDiscount ? Math.round(((v.originalPrice - v.price) / v.originalPrice) * 100) : 0;
                const isItemBeingEdited = isEditingVariant && editingVariantIndex === i;

                return (
                  <div
                    key={i}
                    className={`flex justify-between items-center p-2.5 text-xs rounded-lg border shadow-xs animate-form-reveal transition-all ${isItemBeingEdited ? 'border-amber-400 bg-amber-50/30 ring-1 ring-amber-400' : 'bg-white border-gray-200'}`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-gray-900 font-bold">{v.name}</span>
                      <span className="text-gray-400">|</span>
                      {hasDiscount ? (
                        <>
                          <span className="text-gray-400 line-through">₹{v.originalPrice}</span>
                          <span className="text-green-700 font-bold">₹{v.price}</span>
                          <span className="bg-red-50 text-red-500 border border-red-100 text-[9px] px-1 rounded font-bold">{percentage}% OFF</span>
                        </>
                      ) : (
                        <span className="text-gray-900 font-semibold">₹{v.price}</span>
                      )}
                      <span className="text-gray-400 font-normal">({v.countInStock} In Stock)</span>
                    </div>

                    <div className="flex items-center gap-3 flex-shrink-0">
                      <button
                        type="button"
                        disabled={isItemBeingEdited}
                        onClick={() => startEditVariantHandler(i)}
                        className="text-emerald-600 hover:text-emerald-800 disabled:opacity-30 font-bold uppercase text-[10px] tracking-wider transition-colors cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => removeVariantFromStaging(i)}
                        className="text-red-500 hover:text-red-700 font-bold uppercase text-[10px] tracking-wider transition-colors cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2.5 pt-3 border-t border-gray-200">
              <button
                type="submit"
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider py-2.5 rounded-lg transition-all shadow-sm active:scale-95 cursor-pointer"
              >
                💾 Save Product
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="flex-1 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 font-bold text-xs uppercase tracking-wider py-2.5 rounded-lg transition-all active:scale-95 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-center text-xs font-bold text-gray-600 mt-12 animate-pulse">Loading products...</p>
      ) : (
        <div className="border border-gray-300 rounded-xl overflow-hidden mt-6 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-gray-100 border-b border-gray-300 text-gray-900 font-bold uppercase tracking-wider text-[11px]">
                  <th className="p-4">ID</th>
                  <th className="p-4">Brand</th>
                  <th className="p-4">Product</th>
                  <th className="p-4">Category</th>
                  <th className="p-4 text-center">GST</th>
                  <th className="p-4 text-center">Pack Sizes</th>
                  <th className="p-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 font-medium text-gray-800">
                {products.map((p) => (
                  <tr key={p._id} className="hover:bg-emerald-50/40 transition-colors">
                    <td className="p-4 font-mono text-gray-500 text-[11px]">{p._id.slice(-6)}</td>
                    <td className="p-4 font-bold text-gray-950">{p.brand}</td>
                    <td className="p-4 text-gray-900 font-medium truncate max-w-[240px]">{p.name}</td>
                    <td className="p-4">
                      <span className="bg-gray-50 border border-gray-200 text-gray-700 px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wide">
                        {p.category}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <span className="bg-gray-100 border border-gray-200 text-gray-700 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wide">
                        {p.gst || 0}%
                      </span>
                    </td>
                    <td className="p-4 text-center text-emerald-700 font-bold">{p.variants?.length || 0}</td>
                    <td className="p-4 text-center space-x-4">
                      <button
                        onClick={() => startEditHandler(p)}
                        className="text-emerald-700 hover:text-emerald-900 font-bold uppercase tracking-wider text-[10px] cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteProductHandler(p._id)}
                        className="text-red-600 hover:text-red-800 font-bold uppercase tracking-wider text-[10px] cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminProducts;