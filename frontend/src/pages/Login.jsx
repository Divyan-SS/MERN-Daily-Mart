/// frontend/src/pages/Login.jsx
import React, { useState, useEffect, useContext } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { userInfo, loading, error, login } = useContext(AuthContext);

  const navigate = useNavigate();
  const location = useLocation();
  const redirect = location.state?.from?.pathname || '/';

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setTimeout(() => setMounted(true), 80);
  }, []);

  useEffect(() => {
    if (userInfo) {
      navigate(redirect, { replace: true });
    }
  }, [userInfo, navigate, redirect]);

  const submitHandler = async (e) => {
    e.preventDefault();
    try {
      await login(email, password);
    } catch (err) {
      // handled in context
    }
  };

  return (
    <div
      className={`max-w-md mx-auto my-16 bg-white border border-gray-300 rounded-2xl p-8 flex flex-col font-sans text-gray-700 shadow-xs transition-all duration-500 ${
        mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
      } hover:shadow-md`}
    >
      {/* Header */}
      <div className="text-center mb-6">
        <h2 className="text-2xl font-semibold text-gray-900 tracking-tight uppercase">
          👋 Welcome Back
        </h2>
        <p className="text-xs text-gray-500 font-medium mt-1">
          Sign in to manage your account, orders, and preferences easily.
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-medium p-3 rounded-xl mb-4 animate-pulse">
          ⚠️ {error}
        </div>
      )}

      {/* Form */}
      <form onSubmit={submitHandler} className="space-y-4">
        {/* Email */}
        <div>
          <label className="block text-[11px] text-gray-600 uppercase tracking-wide mb-1 font-medium">
            📧 Email Address
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@dailymart.com"
            className="w-full border border-gray-300 p-2 rounded text-xs focus:ring-1 focus:ring-emerald-500 outline-none bg-white text-gray-800 transition-all hover:border-gray-400"
          />
        </div>

        {/* Password */}
        <div>
          <label className="block text-[11px] text-gray-600 uppercase tracking-wide mb-1 font-medium">
            🔒 Password
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
            className="w-full border border-gray-300 p-2 rounded text-xs focus:ring-1 focus:ring-emerald-500 outline-none bg-white text-gray-800 transition-all hover:border-gray-400"
          />
        </div>

        {/* Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white font-medium py-2 rounded-lg mt-2 uppercase tracking-widest text-xs transition-all shadow-sm disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed"
        >
          {loading ? '⏳ Signing In...' : '🚀 Sign In'}
        </button>
      </form>

      {/* Footer */}
      <div className="mt-6 pt-5 border-t border-gray-100 text-center">
        <p className="text-xs text-gray-500 font-medium">
          New to DailyMart?{' '}
          <Link
            to="/register"
            className="text-emerald-600 hover:text-emerald-700 font-medium tracking-wide ml-0.5 underline hover:opacity-80 transition"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Login;