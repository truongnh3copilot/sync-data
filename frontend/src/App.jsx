import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import Configurations from './pages/Configurations';
import Jobs from './pages/Jobs';

import './App.css';

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <Router>
      <div className="flex h-screen bg-gray-100">
        {/* Sidebar */}
        <aside className={`bg-gray-900 text-white transition-all duration-300 ${
          sidebarOpen ? 'w-64' : 'w-20'
        }`}>
          <div className="p-4 flex items-center justify-between">
            {sidebarOpen && <h1 className="text-xl font-bold">SF Sync</h1>}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-gray-800 rounded"
            >
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>

          <nav className="mt-8">
            <Link
              to="/"
              className="flex items-center px-4 py-3 hover:bg-gray-800 transition"
            >
              <span className="text-xl">📊</span>
              {sidebarOpen && <span className="ml-3">Dashboard</span>}
            </Link>

            <Link
              to="/configs"
              className="flex items-center px-4 py-3 hover:bg-gray-800 transition"
            >
              <span className="text-xl">⚙️</span>
              {sidebarOpen && <span className="ml-3">Configurations</span>}
            </Link>

            <Link
              to="/jobs"
              className="flex items-center px-4 py-3 hover:bg-gray-800 transition"
            >
              <span className="text-xl">📋</span>
              {sidebarOpen && <span className="ml-3">Sync Jobs</span>}
            </Link>


          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          <header className="bg-white shadow p-4 flex items-center justify-between">
            <h2 className="text-2xl font-bold text-gray-900">
              Salesforce ↔ PostgreSQL Data Sync System
            </h2>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">
                Status: <span className="text-green-600 font-semibold">Online</span>
              </span>
            </div>
          </header>

          <div className="p-8">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/configs" element={<Configurations />} />
              <Route path="/jobs" element={<Jobs />} />

            </Routes>
          </div>
        </main>
      </div>
    </Router>
  );
}

export default App;
