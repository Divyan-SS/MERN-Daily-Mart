// frontend/src/pages/Register.jsx
import React, { useState, useEffect, useContext } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [validationError, setValidationError] = useState('');

  const { userInfo, loading, error, register } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const redirect = location.state?.from?.pathname || '/';

  useEffect(() => {
    if (userInfo) {
      navigate(redirect, { replace: true });
    }
  }, [userInfo, navigate, redirect]);

  const submitHandler = async (e) => {
    e.preventDefault();
    setValidationError('');

    if (password !== confirmPassword) {
      setValidationError('Passwords do not match.');
      return;
    }

    try {
      await register(name, email, password);
    } catch (err) {
      // handled in context
    }
  };

  return (
    <div className="max-w-md mx-auto my-12 bg-white border border-gray-300 rounded-2xl p-8 flex flex-col font-sans text-gray-700 shadow-xs relative overflow-hidden">

      {/* Animation */}
      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-up {
          animation: fadeInUp 0.5s ease-out forwards;
        }
      `}</style>

      <div className="text-center mb-6 animate-up">
        <h2 className="text-2xl font-semibold text-gray-900 tracking-tight uppercase">
          Create Account
        </h2>
        <p className="text-xs text-gray-400 font-medium mt-1">
          Join DailyMart to track orders and subscriptions easily.
        </p>
      </div>

      {(validationError || error) && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-medium p-3 rounded-xl mb-4 animate-up">
          ⚠️ {validationError || error}
        </div>
      )}

      <form onSubmit={submitHandler} className="space-y-4 animate-up">

        <div>
          <label className="block text-[11px] text-gray-400 uppercase tracking-wide mb-1">
            Full Name
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="John Doe"
            className="w-full border border-gray-300 p-2 rounded text-xs focus:ring-1 focus:ring-emerald-500 outline-none bg-white font-normal text-gray-800"
          />
        </div>

        <div>
          <label className="block text-[11px] text-gray-400 uppercase tracking-wide mb-1">
            Email Address
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="yourname@example.com"
            className="w-full border border-gray-300 p-2 rounded text-xs focus:ring-1 focus:ring-emerald-500 outline-none bg-white font-normal text-gray-800"
          />
        </div>

        <div>
          <label className="block text-[11px] text-gray-400 uppercase tracking-wide mb-1">
            Password
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
            className="w-full border border-gray-300 p-2 rounded text-xs focus:ring-1 focus:ring-emerald-500 outline-none bg-white font-normal text-gray-800"
          />
        </div>

        <div>
          <label className="block text-[11px] text-gray-400 uppercase tracking-wide mb-1">
            Confirm Password
          </label>
          <input
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••••••"
            className="w-full border border-gray-300 p-2 rounded text-xs focus:ring-1 focus:ring-emerald-500 outline-none bg-white font-normal text-gray-800"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-medium py-2 rounded-lg mt-2 uppercase tracking-widest text-xs transition-all shadow-xs disabled:bg-gray-200 disabled:text-gray-400"
        >
          {loading ? 'Creating Account...' : 'Create Account'}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-gray-100 text-center animate-up">
        <p className="text-xs text-gray-400 font-medium">
          Already have an account?{' '}
          <Link
            to="/login"
            className="text-emerald-600 hover:text-emerald-700 font-medium tracking-wide ml-0.5 underline"
          >
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Register;