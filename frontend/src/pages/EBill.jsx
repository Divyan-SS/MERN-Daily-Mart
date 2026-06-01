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
  const [pdfLoading, setPdfLoading] = useState(false);

  const downloadPDFHandler = async () => {
    setPdfLoading(true);
    try {
      // Load html2pdf from cdnjs dynamically if it isn't already loaded
      const html2pdfLib = await new Promise((resolve, reject) => {
        if (window.html2pdf) {
          resolve(window.html2pdf);
          return;
        }
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
        script.onload = () => resolve(window.html2pdf);
        script.onerror = () => reject(new Error('Failed to load PDF library. Falling back to native print.'));
        document.body.appendChild(script);
      });

      const element = document.getElementById('bill-receipt-card');
      const opt = {
        margin: [0.3, 0.3, 0.3, 0.3],
        filename: `dailymart_invoice_${order._id.slice(-8)}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, letterRendering: true },
        jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
      };

      await html2pdfLib().from(element).set(opt).save();
    } catch (err) {
      console.error('PDF Generation Error:', err);
      // Fallback: Trigger native browser print which has Save as PDF
      window.print();
    } finally {
      setPdfLoading(false);
    }
  };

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
      id="bill-receipt-card"
      className={`max-w-2xl mx-auto bg-white border border-gray-300 shadow-xs rounded-2xl overflow-hidden my-8 p-6 md:p-8 space-y-6 relative font-sans text-gray-700 transition-all duration-500 ${
        mounted
          ? 'opacity-100 translate-y-0'
          : 'opacity-0 translate-y-3'
      } hover:shadow-md`}
    >
      <style>{`
        @media print {
          /* Hide navigation panels and interactive buttons during PDF compilation or printing */
          nav, header, footer, [data-html2pdf-ignore] {
            display: none !important;
          }
          body {
            background-color: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          #bill-receipt-card {
            border: none !important;
            box-shadow: none !important;
            margin: 0 !important;
            padding: 20px !important;
            max-width: 100% !important;
            transform: none !important;
            opacity: 1 !important;
          }
        }
      `}</style>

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
            {order.shippingAddress.postalCode}
          </span>
        </div>

        {order.deliveryLocation && (
          <>
            <div>
              <span className="text-gray-900 font-medium">
                Delivery Coordinates:
              </span>{' '}
              <span className="font-mono text-gray-600">
                {order.deliveryLocation.lat.toFixed(6)}, {order.deliveryLocation.lng.toFixed(6)}
              </span>
            </div>
            <div>
              <span className="text-gray-900 font-medium">
                Delivery Distance:
              </span>{' '}
              <span className="text-gray-600">
                {Number(order.deliveryLocation.distance).toFixed(2)} km
              </span>
            </div>
          </>
        )}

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
              <th className="pb-2 text-center">GST Rate</th>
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
                  {/* FIXED: Added Brand Ledger display for consistency in checkout/receipt layouts */}
                  {item.brand && (
                    <span className="block font-semibold text-[10px] text-emerald-600 uppercase tracking-wider mb-0.5">
                      {item.brand}
                    </span>
                  )}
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

                <td className="py-3 text-center text-gray-500 font-bold">
                  {item.gst || 0}%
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
          <span>GST (Calculated):</span>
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

        <div className="flex justify-center gap-4" data-html2pdf-ignore="true">
          <Link
            to="/"
            className="inline-block bg-gray-900 hover:bg-gray-800 text-white font-medium text-xs uppercase tracking-widest px-5 py-2.5 rounded-lg transition-all hover:scale-105 active:scale-95 cursor-pointer"
          >
            🏠 Back to Home
          </Link>
          <button
            onClick={downloadPDFHandler}
            disabled={pdfLoading}
            className="inline-block bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs uppercase tracking-widest px-5 py-2.5 rounded-lg transition-all hover:scale-105 active:scale-95 disabled:bg-gray-300 cursor-pointer"
          >
            {pdfLoading ? '⏳ Generating...' : '📥 Download PDF'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default EBill;