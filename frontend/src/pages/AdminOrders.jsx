// frontend/src/pages/AdminOrders.jsx
import React, { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';

const AdminOrders = () => {
  const { userInfo } = useContext(AuthContext);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchGlobalOrders = async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);
      const config = {
        headers: {
          Authorization: `Bearer ${userInfo.token}`,
        },
      };
      const { data } = await axios.get('/api/admin/orders', config);
      setOrders(data);
      setLoading(false);
    } catch (err) {
      setError(err.response && err.response.data.message ? err.response.data.message : err.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userInfo) {
      fetchGlobalOrders(true);

      const interval = setInterval(() => {
        fetchGlobalOrders(false);
      }, 5000);

      return () => clearInterval(interval);
    }
  }, [userInfo]);

  const outForDeliveryHandler = async (id) => {
    try {
      const config = {
        headers: {
          Authorization: `Bearer ${userInfo.token}`,
        },
      };
      await axios.put(`/api/admin/orders/${id}/out-for-delivery`, {}, config);
      alert('Order status successfully marked as out for delivery.');
      fetchGlobalOrders();
    } catch (err) {
      alert(err.response && err.response.data.message ? err.response.data.message : err.message);
    }
  };

  const dispatchFulfillmentHandler = async (id) => {
    try {
      const config = {
        headers: {
          Authorization: `Bearer ${userInfo.token}`,
        },
      };
      await axios.put(`/api/admin/orders/${id}/deliver`, {}, config);
      alert('Order status successfully marked as delivered.');
      fetchGlobalOrders();
    } catch (err) {
      alert(err.response && err.response.data.message ? err.response.data.message : err.message);
    }
  };

  if (loading) return <p className="text-center py-12 text-sm font-semibold text-gray-600 animate-pulse">Loading orders dashboard...</p>;
  if (error) return <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-xl text-xs font-semibold max-w-4xl mx-auto mt-6">⚠️ {error}</div>;

  return (
    <div className="max-w-[1400px] mx-auto py-6 px-4 md:px-6 space-y-6 font-sans text-gray-800">
      
      {/* CSS Animation for Table Rows */}
      <style>{`
        @keyframes fadeInRow {
          from { opacity: 0; transform: translateY(5px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-row {
          animation: fadeInRow 0.4s ease-out forwards;
        }
      `}</style>

      <div className="border-b border-gray-200 pb-3">
        <h1 className="text-xl font-bold text-gray-900 uppercase tracking-tight">Customer Orders</h1>
        <p className="text-xs text-gray-700 font-semibold mt-1">Review, track, and update fulfillment statuses for all one-time and recurring orders.</p>
      </div>

      <div className="bg-white border border-gray-300 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-gray-300 text-gray-900 font-bold uppercase tracking-wider bg-gray-100 text-[11px]">
                <th className="p-4">Order ID</th>
                <th className="p-4">Customer Name</th>
                <th className="p-4">Date</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Payment</th>
                <th className="p-4">Delivery Status</th>
                <th className="p-4">Type</th>
                <th className="p-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 font-medium text-gray-800">
              {orders.map((order, index) => (
                <tr key={order._id} className="hover:bg-emerald-50/50 transition-colors animate-row" style={{ animationDelay: `${index * 50}ms` }}>
                  <td className="p-4 font-mono text-gray-900 text-[11px]">{order._id.slice(-8)}</td>
                  <td className="p-4 text-gray-950 font-bold">{order.user?.name || 'Deleted Account'}</td>
                  <td className="p-4 text-gray-700">{new Date(order.createdAt).toLocaleDateString()}</td>
                  <td className="p-4 text-gray-950 font-bold text-sm">₹{order.totalPrice.toFixed(2)}</td>
                  <td className="p-4">
                    <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${order.isPaid ? 'bg-emerald-100 border-emerald-300 text-emerald-800' : 'bg-red-100 border-red-300 text-red-800'}`}>
                      {order.isPaid ? 'Paid' : 'Awaiting'}
                    </span>
                  </td>
                  <td className="p-4">
                    {order.isCancelled ? (
                      <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border bg-red-100 border-red-300 text-red-800">
                        Cancelled
                      </span>
                    ) : order.isDelivered ? (
                      <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border bg-blue-100 border-blue-300 text-blue-800">
                        Delivered
                      </span>
                    ) : order.isOutForDelivery ? (
                      <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border bg-purple-100 border-purple-300 text-purple-800">
                        Out for Delivery
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border bg-amber-100 border-amber-300 text-amber-800">
                        Processing
                      </span>
                    )}
                  </td>
                  <td className="p-4">
                    <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${order.orderType === 'Routine' ? 'bg-purple-100 border-purple-300 text-purple-800' : 'bg-gray-200 border-gray-300 text-gray-800'}`}>
                      {order.orderType === 'Routine' ? 'Sub' : 'One-Time'}
                    </span>
                  </td>
                  <td className="p-4 text-center">
                    {order.isCancelled ? (
                      <span className="text-red-600 font-bold text-[10px] uppercase tracking-wider">Cancelled</span>
                    ) : order.isDelivered ? (
                      <span className="text-emerald-600 font-bold text-[10px] uppercase tracking-wider text-center block">Completed</span>
                    ) : !order.isPaid ? (
                      <span className="text-red-500 font-bold text-[10px] uppercase tracking-wider text-center block">Awaiting Funds</span>
                    ) : !order.isOutForDelivery ? (
                      <button
                        onClick={() => outForDeliveryHandler(order._id)}
                        className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-[10px] uppercase tracking-wider px-3 py-1.5 rounded transition-all shadow-sm active:scale-95"
                      >
                        Out for Delivery
                      </button>
                    ) : (
                      <button
                        onClick={() => dispatchFulfillmentHandler(order._id)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] uppercase tracking-wider px-3 py-1.5 rounded transition-all shadow-sm active:scale-95"
                      >
                        Mark Delivered
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminOrders;