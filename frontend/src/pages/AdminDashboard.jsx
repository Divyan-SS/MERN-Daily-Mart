// frontend/src/pages/AdminDashboard.jsx
import React, { useState, useEffect, useContext } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { AuthContext } from "../context/AuthContext";

const AdminDashboard = () => {
  const { userInfo } = useContext(AuthContext);

  const [metrics, setMetrics] = useState({
    totalOrders: 0,
    totalProducts: 0,
    totalUsers: 0,
    totalSales: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const config = {
          headers: {
            Authorization: `Bearer ${userInfo?.token || ""}`,
          },
        };

        const { data } = await axios.get("/api/admin/analytics", config);

        setMetrics({
          totalOrders: data?.totalOrders || 0,
          totalProducts: data?.totalProducts || 0,
          totalUsers: data?.totalUsers || 0,
          totalSales: data?.totalSales || 0,
        });

        setLoading(false);
      } catch (err) {
        setError(err?.response?.data?.message || err.message || "Could not load stats.");
        setLoading(false);
      }
    };

    if (userInfo?.token) {
      fetchAnalytics();
    }
  }, [userInfo]);

  if (loading)
    return (
      <p className="text-center py-12 text-sm text-gray-500 animate-pulse font-medium">
        Loading dashboard metrics...
      </p>
    );

  if (error)
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-xs font-medium max-w-4xl mx-auto mt-6">
        ⚠️ {error}
      </div>
    );

  return (
    <div className="max-w-[1400px] mx-auto py-6 space-y-8 font-sans text-gray-700">
      {/* Title */}
      <div className="border-b border-gray-100 pb-3">
        <h1 className="text-xl font-medium text-gray-900 uppercase tracking-tight">
          Admin Dashboard
        </h1>
        <p className="text-xs text-gray-600 font-medium mt-1">
          Quick overview of overall sales, products, users, and customer grocery orders.
        </p>
      </div>

      {/* Metrics Cards Display */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-gray-300 p-5 rounded-xl shadow-xs">
          <span className="text-gray-600 text-xs font-semibold uppercase tracking-wider block">
            Total Sales
          </span>
          <span className="text-2xl font-semibold text-green-600 tracking-tight block mt-1.5">
            QA₹{Number(metrics.totalSales || 0).toFixed(2)}
          </span>
        </div>

        <div className="bg-white border border-gray-300 p-5 rounded-xl shadow-xs">
          <span className="text-gray-600 text-xs font-semibold uppercase tracking-wider block">
            Total Orders
          </span>
          <span className="text-2xl font-semibold text-gray-900 tracking-tight block mt-1.5">
            {metrics.totalOrders || 0} Orders
          </span>
        </div>

        <div className="bg-white border border-gray-300 p-5 rounded-xl shadow-xs">
          <span className="text-gray-600 text-xs font-semibold uppercase tracking-wider block">
            Total Products
          </span>
          <span className="text-2xl font-semibold text-gray-900 tracking-tight block mt-1.5">
            {metrics.totalProducts || 0} Products
          </span>
        </div>

        <div className="bg-white border border-gray-300 p-5 rounded-xl shadow-xs">
          <span className="text-gray-600 text-xs font-semibold uppercase tracking-wider block">
            Registered Users
          </span>
          <span className="text-2xl font-semibold text-gray-900 tracking-tight block mt-1.5">
            {metrics.totalUsers || 0} Customers
          </span>
        </div>
      </div>

      {/* Navigation Controls */}
      <div className="bg-white border border-gray-300 rounded-xl p-5 shadow-xs">
        <h2 className="text-xs font-semibold text-gray-900 uppercase tracking-wider mb-5 border-b border-gray-100 pb-2">
          Management Controls
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            to="/admin/products"
            className="p-5 border border-gray-300 hover:border-emerald-500 hover:bg-emerald-50/20 rounded-xl block transition-all"
          >
            <h4 className="font-semibold text-sm uppercase tracking-wide text-gray-900">
              Manage Products
            </h4>
            <p className="text-xs text-gray-600 font-normal mt-2 leading-relaxed">
              Add new grocery items, update stock quantities, change pricing details, or remove store entries.
            </p>
          </Link>

          <Link
            to="/admin/orders"
            className="p-5 border border-gray-300 hover:border-emerald-500 hover:bg-emerald-50/20 rounded-xl block transition-all"
          >
            <h4 className="font-semibold text-sm uppercase tracking-wide text-gray-900">
              Manage Orders
            </h4>
            <p className="text-xs text-gray-600 font-normal mt-2 leading-relaxed">
              Track active delivery schedules, verify successful purchases, and mark orders as shipped or delivered.
            </p>
          </Link>

          <Link
            to="/admin/users"
            className="p-5 border border-gray-300 hover:border-emerald-500 hover:bg-emerald-50/20 rounded-xl block transition-all"
          >
            <h4 className="font-semibold text-sm uppercase tracking-wide text-gray-900">
              Manage Users
            </h4>
            <p className="text-xs text-gray-600 font-normal mt-2 leading-relaxed">
              View customer profiles, look up account information records, and easily check active user counts.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;