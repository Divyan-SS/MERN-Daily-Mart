// frontend/src/pages/Profile.jsx
import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import { ToastContext } from '../context/ToastContext';

const Profile = () => {
  const { userInfo, updateProfile, logout } = useContext(AuthContext);
  const { showConfirm } = useContext(ToastContext);
  const navigate = useNavigate();

  const [name, setName] = useState(userInfo?.name || '');
  const [email, setEmail] = useState(userInfo?.email || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [orders, setOrders] = useState([]);
  const [routines, setRoutines] = useState([]);

  const [deliveryLocation, setDeliveryLocation] = useState(() => {
    try {
      const loc = localStorage.getItem('deliveryLocation');
      return loc ? JSON.parse(loc) : null;
    } catch (e) {
      return null;
    }
  });

  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMessage, setProfileMessage] = useState(null);
  const [profileError, setProfileError] = useState(null);

  const [dataLoading, setDataLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setTimeout(() => setMounted(true), 80);
    try {
      const loc = localStorage.getItem('deliveryLocation');
      if (loc) {
        setDeliveryLocation(JSON.parse(loc));
      }
    } catch (e) {}
  }, []);

  const fetchUserRecords = async () => {
    try {
      setDataLoading(true);
      const config = {
        headers: {
          Authorization: `Bearer ${userInfo.token}`,
        },
      };

      const ordersResponse = await axios.get('/api/orders/myorders', config);
      setOrders(ordersResponse.data);

      const routinesResponse = await axios.get('/api/routines', config);
      setRoutines(routinesResponse.data);

      setDataLoading(false);
    } catch (err) {
      setDataLoading(false);
      console.error(err.message);
    }
  };

  useEffect(() => {
    if (userInfo) fetchUserRecords();
  }, [userInfo]);

  const submitProfileHandler = async (e) => {
    e.preventDefault();
    setProfileMessage(null);
    setProfileError(null);

    if (password !== confirmPassword) {
      setProfileError('Passwords do not match.');
      return;
    }

    try {
      setProfileLoading(true);
      await updateProfile({ id: userInfo._id, name, email, password });
      setProfileMessage('Profile updated successfully.');
      setProfileLoading(false);
    } catch (err) {
      setProfileError(err.message);
      setProfileLoading(false);
    }
  };

  const deleteRoutineHandler = async (routineId) => {
    const isConfirmed = await showConfirm('Are you absolutely sure you want to delete this custom routine list? This will remove all its saved grocery templates.');
    if (!isConfirmed) return;
    try {
      const config = {
        headers: {
          Authorization: `Bearer ${userInfo.token}`,
        },
      };
      await axios.delete(`/api/routines/${routineId}`, config);
      setRoutines(routines.filter((r) => r._id !== routineId));
      alert('Routine template list removed completely.');
    } catch (err) {
      alert(err.message);
    }
  };

  const logoutSessionHandler = async () => {
    const isConfirmed = await showConfirm('Are you sure you want to sign out safely from your account?');
    if (isConfirmed) {
      logout();
      navigate('/login');
    }
  };

  return (
    <div className={`max-w-[1400px] mx-auto py-6 space-y-8 font-sans text-gray-700 transition-all duration-500 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}`}>
      
      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-gray-100 pb-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 uppercase tracking-tight">👤 My Profile</h1>
          <p className="text-xs text-gray-500 font-semibold mt-1">Manage your account, orders, and preferences easily.</p>
        </div>
        <button
          type="button"
          onClick={logoutSessionHandler}
          className="bg-red-50 border border-red-200 text-red-500 hover:bg-red-100 font-bold text-xs uppercase tracking-wider px-4 py-2 rounded-lg transition-all hidden sm:block active:scale-95"
        >
          🚪 Logout
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="space-y-6">
          {/* PROFILE CARD */}
          <div className="bg-white border border-gray-300 rounded-xl p-5 space-y-4 hover:shadow-md transition-all">
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider border-b border-gray-100 pb-1.5">Profile Details</h2>

          {profileMessage && <div className="bg-emerald-50 border border-emerald-200 text-emerald-600 text-xs p-3 rounded-lg font-bold">✓ {profileMessage}</div>}
          {profileError && <div className="bg-red-50 border border-red-200 text-red-600 text-xs p-3 rounded-lg font-bold">⚠️ {profileError}</div>}

          <form onSubmit={submitProfileHandler} className="space-y-4">
            <div>
              <label className="block text-[11px] text-gray-600 uppercase tracking-wide mb-1 font-bold">Account Name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-gray-300 p-2 rounded text-xs focus:ring-1 focus:ring-emerald-500 outline-none font-semibold text-gray-800" />
            </div>
            <div>
              <label className="block text-[11px] text-gray-600 uppercase tracking-wide mb-1 font-bold">📧 Email Address</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border border-gray-300 p-2 rounded text-xs focus:ring-1 focus:ring-emerald-500 outline-none font-semibold text-gray-800" />
            </div>
            <div>
              <label className="block text-[11px] text-gray-600 uppercase tracking-wide mb-1 font-bold">🔑 Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="(optional)" className="w-full border border-gray-300 p-2 rounded text-xs font-semibold" />
            </div>
            <div>
              <label className="block text-[11px] text-gray-600 uppercase tracking-wide mb-1 font-bold">🔑 Confirm Password</label>
              <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="(optional)" className="w-full border border-gray-300 p-2 rounded text-xs font-semibold" />
            </div>

            <div className="text-xs text-gray-800 bg-gray-50 border border-gray-200 p-2 rounded font-bold uppercase tracking-wider">
              👤 {userInfo?.isAdmin ? 'Admin Account' : 'User Account'}
            </div>

            <button type="submit" disabled={profileLoading} className="w-full bg-emerald-500 hover:bg-emerald-600 text-white text-xs uppercase tracking-widest py-2.5 rounded-lg font-bold transition-all active:scale-95 shadow-2xs">
              {profileLoading ? 'Saving...' : '💾 Save Changes'}
            </button>
          </form>
        </div>

        {/* DELIVERY LOCATION CARD */}
        <div className="bg-white border border-gray-300 rounded-xl p-5 space-y-4 hover:shadow-md transition-all">
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider border-b border-gray-100 pb-1.5">📍 Saved Delivery Pin</h2>
          {deliveryLocation ? (
            <div className="space-y-3 text-xs font-semibold text-gray-700">
              <div className="bg-emerald-50 border border-emerald-100 text-emerald-800 p-3 rounded-lg flex items-start gap-2">
                <span className="text-base">📍</span>
                <div className="text-left leading-relaxed">
                  <p className="font-bold text-emerald-950">Active Pin Locked</p>
                  <p className="text-[11px] font-normal text-emerald-800 mt-0.5">{deliveryLocation.address}</p>
                </div>
              </div>
              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-gray-500 uppercase tracking-wide">Coordinates:</span>
                  <span className="font-mono text-gray-900">{deliveryLocation.lat.toFixed(6)}, {deliveryLocation.lng.toFixed(6)}</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-gray-500 uppercase tracking-wide">Distance from Mart:</span>
                  <span className="text-gray-900">{Number(deliveryLocation.distance).toFixed(2)} km</span>
                </div>
              </div>
              <p className="text-[10px] text-gray-400 font-medium pt-2 border-t border-gray-100 italic">
                * To update your delivery point, click "Set Delivery Location" in the navigation bar.
              </p>
            </div>
          ) : (
            <div className="text-center py-4 space-y-2">
              <p className="text-xs text-gray-400 font-bold italic">No delivery location locked on map yet.</p>
              <p className="text-[11px] text-gray-500 font-medium">Please set your address coordinate via the navigation bar map pin.</p>
            </div>
          )}
        </div>
      </div>

      {/* DETAILS COLUMN */}
      <div className="lg:col-span-2 space-y-6">
          {/* CUSTOM USER ROUTINES */}
          <div className="bg-white border border-gray-300 rounded-xl p-5 hover:shadow-md transition-all">
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">📂 Saved Custom Routines</h2>

            {dataLoading ? (
              <p className="text-xs text-gray-400 animate-pulse font-bold">Loading custom templates...</p>
            ) : routines.length === 0 ? (
              <p className="text-xs text-gray-400 font-bold italic">No custom routines configured yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {routines.map((routine) => (
                  <div key={routine._id} className="border border-gray-200 p-4 rounded-xl bg-gray-50 hover:bg-white transition-all flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-center border-b border-gray-200 pb-1.5 mb-2">
                        <h4 className="text-xs font-extrabold text-gray-900 uppercase tracking-tight">📁 {routine.name}</h4>
                        <span className="text-[9px] bg-emerald-50 border border-emerald-200 text-emerald-600 px-2 py-0.5 rounded font-bold uppercase">
                          {routine.items?.length || 0} Slots Saved
                        </span>
                      </div>

                      <div className="text-xs text-gray-500 space-y-1 font-semibold">
                        {routine.items?.map((item, idx) => (
                          <div key={idx} className="truncate">
                            • {item.product?.name || 'Loading Item...'} <span className="text-gray-400">({item.variantName})</span> x{item.qty}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 pt-2 border-t border-gray-100 flex justify-between items-center">
                      <button type="button" onClick={() => navigate(`/routine/${encodeURIComponent(routine.name)}`)} className="text-emerald-600 font-bold text-[10px] uppercase hover:underline">
                        Open Grid View →
                      </button>
                      <button type="button" onClick={() => deleteRoutineHandler(routine._id)} className="text-red-500 text-[10px] font-bold uppercase hover:underline">
                        Delete List
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* COMPLETED ORDERS HISTORY */}
          <div className="bg-white border border-gray-300 rounded-xl p-5 hover:shadow-md transition-all">
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">📦 Order Transactions History</h2>

            {dataLoading ? (
              <p className="text-xs text-gray-400 animate-pulse font-bold">Loading purchase logs...</p>
            ) : orders.length === 0 ? (
              <p className="text-xs text-gray-400 font-bold italic">No order entries found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-gray-400 border-b uppercase tracking-wider text-[10px]">
                      <th className="p-2">Transaction ID</th>
                      <th className="p-2">Date</th>
                      <th className="p-2">Total Paid</th>
                      <th className="p-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="font-semibold">
                    {orders.map((order) => (
                      <tr key={order._id} className="border-b hover:bg-gray-50/70 transition-colors">
                        <td className="p-2 font-mono text-gray-900">{order._id}</td>
                        <td className="p-2 text-gray-600">{new Date(order.createdAt).toLocaleDateString()}</td>
                        <td className="p-2 text-gray-900 font-bold">₹{order.totalPrice.toFixed(2)}</td>
                        <td className="p-2">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${order.isPaid ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-amber-50 text-amber-600 border border-amber-100'}`}>
                            {order.isPaid ? 'SUCCESS' : 'PENDING'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;