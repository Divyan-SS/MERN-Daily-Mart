// frontend/src/App.jsx (Optimized for v7 compliance)
import React from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';

// Import pages...
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import Home from './pages/Home';
import BrowseProducts from './pages/BrowseProducts';
import SearchProducts from './pages/SearchProducts';
import Cart from './pages/Cart';
import RoutineCartPage from './pages/RoutineCartPage'; // Added custom workspace route import
import Checkout from './pages/Checkout';
import Payment from './pages/Payment';
import EBill from './pages/EBill';
import Profile from './pages/Profile';
import AdminDashboard from './pages/AdminDashboard';
import AdminProducts from './pages/AdminProducts';
import AdminOrders from './pages/AdminOrders';
import AdminUsers from './pages/AdminUsers';

// Layout wrapper to keep things scannable
const Layout = ({ children }) => (
  <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900 selection:bg-emerald-500 selection:text-white">
    <Navbar />
    <main className="flex-grow max-w-[1400px] w-full mx-auto px-4 py-8">
      {children}
    </main>
    <Footer />
  </div>
);

const router = createBrowserRouter([
  { path: "/", element: <Layout><Home /></Layout> },
  { path: "/login", element: <Layout><Login /></Layout> },
  { path: "/register", element: <Layout><Register /></Layout> },
  { path: "/forgot-password", element: <Layout><ForgotPassword /></Layout> },
  { path: "/browse", element: <Layout><BrowseProducts /></Layout> },
  { path: "/search", element: <Layout><SearchProducts /></Layout> },
  { path: "/cart", element: <Layout><Cart /></Layout> },
  { path: "/routine/:routineName", element: <Layout><RoutineCartPage /></Layout> }, // Registered the custom routine context landing port
  { path: "/checkout", element: <Layout><ProtectedRoute><Checkout /></ProtectedRoute></Layout> },
  { path: "/payment/:id", element: <Layout><ProtectedRoute><Payment /></ProtectedRoute></Layout> },
  { path: "/ebill/:id", element: <Layout><ProtectedRoute><EBill /></ProtectedRoute></Layout> },
  { path: "/profile", element: <Layout><ProtectedRoute><Profile /></ProtectedRoute></Layout> },
  { path: "/admin", element: <Layout><ProtectedRoute isAdminRequired={true}><AdminDashboard /></ProtectedRoute></Layout> },
  { path: "/admin/products", element: <Layout><ProtectedRoute isAdminRequired={true}><AdminProducts /></ProtectedRoute></Layout> },
  { path: "/admin/orders", element: <Layout><ProtectedRoute isAdminRequired={true}><AdminOrders /></ProtectedRoute></Layout> },
  { path: "/admin/users", element: <Layout><ProtectedRoute isAdminRequired={true}><AdminUsers /></ProtectedRoute></Layout> },
], {
  future: {
    v7_startTransition: true,
    v7_relativeSplatPath: true,
  },
});

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <CartProvider>
          <RouterProvider router={router} />
        </CartProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;