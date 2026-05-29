// frontend/src/pages/AdminUsers.jsx
import React, { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';

const AdminUsers = () => {
  const { userInfo } = useContext(AuthContext);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchUserRegistry = async () => {
      try {
        setLoading(true);
        setError(null);
        const config = {
          headers: {
            Authorization: `Bearer ${userInfo.token}`,
          },
        };
        const { data } = await axios.get('/api/admin/users', config);
        setUsers(data);
        setLoading(false);
      } catch (err) {
        setError(err.response && err.response.data.message ? err.response.data.message : err.message);
        setLoading(false);
      }
    };

    if (userInfo) {
      fetchUserRegistry();
    }
  }, [userInfo]);

  if (loading) return <p className="text-center py-12 text-sm font-semibold text-gray-600 animate-pulse">Loading registered customers...</p>;
  if (error) return <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-xl text-xs font-semibold max-w-4xl mx-auto mt-6">⚠️ {error}</div>;

  return (
    <div className="max-w-[1400px] mx-auto py-6 space-y-6 font-sans text-gray-800">
      
      {/* Animation for table rows */}
      <style>{`
        @keyframes fadeInRow {
          from { opacity: 0; transform: translateY(5px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-row { animation: fadeInRow 0.4s ease-out forwards; }
      `}</style>

      <div className="border-b border-gray-200 pb-3">
        <h1 className="text-xl font-bold text-gray-900 uppercase tracking-tight">Registered Customers</h1>
        <p className="text-xs text-gray-700 font-semibold mt-1">Audit customer profile records and access permission levels.</p>
      </div>

      <div className="bg-white border border-gray-300 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-gray-300 text-gray-900 font-bold uppercase tracking-wider bg-gray-100 text-[11px]">
                <th className="p-4">Customer ID</th>
                <th className="p-4">Full Name</th>
                <th className="p-4">Email Address</th>
                <th className="p-4">Account Role</th>
                <th className="p-4">Registration Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 font-medium text-gray-800">
              {users.map((user, index) => (
                <tr key={user._id} className="hover:bg-emerald-50/50 transition-colors animate-row" style={{ animationDelay: `${index * 50}ms` }}>
                  <td className="p-4 font-mono text-gray-900 text-[11px]">{user._id.slice(-8)}</td>
                  <td className="p-4 font-bold text-gray-950">{user.name}</td>
                  <td className="p-4 text-emerald-700 font-semibold">{user.email}</td>
                  <td className="p-4">
                    {user.isAdmin ? (
                      <span className="bg-amber-100 text-amber-900 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded border border-amber-300">
                        Admin
                      </span>
                    ) : (
                      <span className="bg-gray-200 text-gray-800 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded border border-gray-300">
                        User
                      </span>
                    )}
                  </td>
                  <td className="p-4 text-gray-700">{new Date(user.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminUsers;