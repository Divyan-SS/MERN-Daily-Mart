// frontend/src/pages/EBill.jsx
import React, { useState, useEffect, useContext } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';

const EBill = () => {
  const { id } = useParams();
  const { userInfo } = useContext(AuthContext);

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const fetchPaidOrder = async () => {
      try {
        setLoading(true);
        setError(null);

        const config = {
          headers: {
            Authorization: `Bearer ${userInfo.token}`,
          },
        };

        const { data } = await axios.get(`/api/orders/${id}`, config);
        setOrder(data);
        setLoading(false);

        setTimeout(() => setMounted(true), 80);
      } catch (err) {
        setError(
          err.response?.data?.message || err.message
        );
        setLoading(false);
      }
    };

    if (userInfo) fetchPaidOrder();
  }, [id, userInfo]);

  if (loading)
    return (
      <p className="text-center py-12 text-sm text-gray-400 animate-pulse font-medium">
        🧾 Generating secure receipt...
      </p>
    );

  if (error)
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-xs font-medium max-w-2xl mx-auto mt-6 animate-pulse">
        ⚠️ {error}
      </div>
    );

  return (
    <div
      className={`max-w-2xl mx-auto bg-white border border-gray-300 shadow-xs rounded-2xl overflow-hidden my-8 p-6 md:p-8 space-y-6 relative font-sans text-gray-700 transition-all duration-500 ${
        mounted
          ? 'opacity-100 translate-y-0'
          : 'opacity-0 translate-y-3'
      }`}
    >
      {/* Top Accent */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600"></div>

      {/* Header */}
      <div className="text-center space-y-1 animate-pulse">
        <h1 className="text-xl font-medium text-gray-900 tracking-tight uppercase">
          🧾 DailyMart Order Receipt
        </h1>
        <p className="text-gray-500 text-xs font-medium">
          Thank you for shopping with us! 💚
        </p>
        <p className="text-gray-400 text-xs font-mono">
          Date: {new Date(order.createdAt).toLocaleString()}
        </p>
      </div>

      {/* Order Info */}
      <div className="border-y border-dashed border-gray-200 py-4 space-y-2 text-xs font-normal">
        <div>
          <span className="text-gray-900 font-medium">
            Order ID:
          </span>{' '}
          <span className="font-mono text-gray-600">
            {order._id}
          </span>
        </div>

        <div>
          <span className="text-gray-900 font-medium">
            Customer:
          </span>{' '}
          <span className="text-gray-600">
            {order.user.name} ({order.user.email})
          </span>
        </div>

        <div>
          <span className="text-gray-900 font-medium">
            Address:
          </span>{' '}
          <span className="text-gray-600">
            {order.shippingAddress.address},{' '}
            {order.shippingAddress.city},{' '}
            {order.shippingAddress.postalCode},{' '}
            {order.shippingAddress.country}
          </span>
        </div>

        <div>
          <span className="text-gray-900 font-medium">
            Payment:
          </span>{' '}
          <span className="text-gray-600">
            {order.paymentMethod}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-gray-900 font-medium">
            Status:
          </span>
          <span
            className={`px-2 py-0.5 rounded text-[9px] font-medium tracking-wide ${
              order.isPaid
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                : 'bg-red-50 border border-red-200 text-red-500'
            }`}
          >
            {order.isPaid ? 'PAID' : 'PENDING'}
          </span>
        </div>

        {order.isPaid && (
          <div>
            <span className="text-gray-900 font-medium">
              Transaction ID:
            </span>{' '}
            <span className="font-mono text-gray-600">
              {order.paymentResult?.id}
            </span>
          </div>
        )}
      </div>

      {/* Items Table */}
      <div>
        <h3 className="text-gray-900 text-xs font-medium mb-3 uppercase tracking-wider">
          📦 Items Ordered
        </h3>

        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] text-gray-400 uppercase tracking-wider">
              <th className="pb-2">Item</th>
              <th className="pb-2 text-center">Qty</th>
              <th className="pb-2 text-right">Price</th>
              <th className="pb-2 text-right">Total</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {order.orderItems.map((item) => (
              <tr
                key={`${item.product}-${item.variantName}`}
                className="hover:bg-gray-50/50 transition"
              >
                <td className="py-3">
                  <span className="text-gray-900 font-medium block">
                    {item.name}
                  </span>
                  <span className="text-[10px] text-gray-400 block mt-0.5">
                    Size: {item.variantName}
                  </span>
                </td>

                <td className="py-3 text-center text-gray-500">
                  {item.qty}
                </td>

                <td className="py-3 text-right text-gray-500">
                  ₹{item.price.toFixed(2)}
                </td>

                <td className="py-3 text-right text-gray-900 font-medium">
                  ₹{(item.price * item.qty).toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Summary */}
      <div className="border-t border-dashed border-gray-200 pt-4 max-w-xs ml-auto space-y-2 text-xs">
        <div className="flex justify-between">
          <span>Items:</span>
          <span className="text-gray-700 font-medium">
            ₹{order.itemsPrice.toFixed(2)}
          </span>
        </div>

        <div className="flex justify-between">
          <span>Delivery:</span>
          <span className="text-gray-700 font-medium">
            ₹{order.shippingPrice.toFixed(2)}
          </span>
        </div>

        <div className="flex justify-between">
          <span>Tax (15%):</span>
          <span className="text-gray-700 font-medium">
            ₹{order.taxPrice.toFixed(2)}
          </span>
        </div>

        <div className="flex justify-between border-t border-gray-200 pt-2">
          <span className="text-emerald-600 font-medium uppercase tracking-wider">
            Total
          </span>
          <span className="text-green-600 font-semibold text-base">
            ₹{order.totalPrice.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center pt-4 border-t border-gray-100">
        <p className="text-[10px] text-gray-300 uppercase tracking-widest mb-4 animate-pulse">
          *** Thanks for your purchase *** ✨
        </p>

        <Link
          to="/"
          className="inline-block bg-gray-900 hover:bg-emerald-600 text-white font-medium text-xs uppercase tracking-widest px-5 py-2 rounded-lg transition-all hover:scale-105 active:scale-95"
        >
          🏠 Back to Home
        </Link>
      </div>
    </div>
  );
};

export default EBill;