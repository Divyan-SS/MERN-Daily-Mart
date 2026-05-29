// frontend/src/components/Footer.jsx
import React from 'react';
import { Link } from 'react-router-dom';

const Footer = () => {
  return (
    <footer className="bg-white text-gray-700 mt-auto border-t border-gray-200 font-sans">

      <style>{`
        .footer-link {
          transition: all 0.2s ease-in-out;
        }
        .footer-link:hover {
          color: #059669;
          transform: translateY(-1px);
        }
      `}</style>

      <div className="max-w-[1400px] mx-auto px-4 py-10">

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">

          {/* Brand Section (UPDATED LOGO) */}
          <div className="space-y-3 text-center md:text-left">

            <div className="flex items-center justify-center md:justify-start gap-2">
              <Link
                to="/"
                className="text-1xl font-semibold text-emerald-600 tracking-tight flex items-center"
              >
                Daily<span className="text-red-500">Mart</span>
              </Link>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed max-w-sm mx-auto md:mx-0">
              Your neighborhood online supermarket for fresh groceries and smart automatic deliveries. 🛒✨
            </p>
          </div>

          {/* Links Section */}
          <div className="flex flex-col items-center space-y-3">
            <h3 className="text-[11px] uppercase tracking-widest text-gray-500 font-semibold">
              Quick Links
            </h3>

            <div className="flex flex-wrap justify-center gap-5 text-[11px] uppercase tracking-wide font-medium text-gray-800">
              <span className="footer-link cursor-pointer">🔒 Privacy</span>
              <span className="footer-link cursor-pointer">📄 Terms</span>
              <span className="footer-link cursor-pointer">📞 Support</span>
              <span className="footer-link cursor-pointer">🛍️ Browse</span>
            </div>
          </div>

          {/* Right Section */}
          <div className="text-center md:text-right space-y-2">
            <h3 className="text-[11px] uppercase tracking-widest text-gray-500 font-semibold">
              Stay Connected
            </h3>

            <p className="text-xs text-gray-600">
              Fast delivery • Fresh products • Smart subscriptions
            </p>

            <p className="text-[11px] text-gray-500">
              © 2026 <span className="text-gray-800 font-medium">DailyMart</span>. All rights reserved.
            </p>
          </div>

        </div>

        {/* Bottom Note */}
        <div className="mt-8 border-t border-gray-100 pt-4 text-center">
          <p className="text-[10px] text-gray-400 tracking-widest uppercase">
            Made with care for better daily shopping experience
          </p>
        </div>

      </div>
    </footer>
  );
};

export default Footer;