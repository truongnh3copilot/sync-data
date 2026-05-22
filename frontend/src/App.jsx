import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Settings2, RefreshCw, TrendingUp, Bell, Link2
} from 'lucide-react';
import Dashboard from './pages/Dashboard';
import Configurations from './pages/Configurations';
import NewConfiguration from './pages/NewConfiguration';
import Jobs from './pages/Jobs';
import JobDetail from './pages/JobDetail';
import { syncConfigApi, syncJobApi } from './api/client';

// ─── Sidebar ────────────────────────────────────────────────────────────────

function Sidebar({ configCount, jobCount }) {
  const workspaceLinks = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard', exact: true },
    { to: '/configs', icon: Settings2, label: 'Configurations', badge: configCount },
    { to: '/jobs', icon: RefreshCw, label: 'Sync Jobs', badge: jobCount },
  ];

  const insightLinks = [
    { to: '/throughput', icon: TrendingUp, label: 'Throughput' },
    { to: '/alerts', icon: Bell, label: 'Alerts', badge: 2, badgeRed: true },
    { to: '/connections', icon: Link2, label: 'Connections' },
  ];

  const NavItem = ({ to, icon: Icon, label, badge, badgeRed, exact }) => (
    <NavLink
      to={to}
      end={exact}
      className={({ isActive }) =>
        `flex items-center gap-2.5 px-3 py-2 rounded text-sm mb-0.5 border-l-[3px] transition-colors ${
          isActive
            ? 'bg-blue-50 text-blue-600 border-l-blue-600 font-medium'
            : 'text-gray-600 hover:bg-gray-50 border-l-transparent'
        }`
      }
    >
      <Icon size={16} />
      <span className="flex-1">{label}</span>
      {badge !== undefined && badge !== null && (
        <span className={`text-xs font-medium px-1.5 py-0.5 rounded-full ${
          badgeRed ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'
        }`}>
          {badge}
        </span>
      )}
    </NavLink>
  );

  return (
    <aside className="w-[220px] flex-shrink-0 bg-white border-r border-gray-200 flex flex-col h-screen">
      {/* Header */}
      <div className="bg-[#0f172a] px-4 py-3 flex items-center gap-2.5">
        <div className="w-7 h-7 bg-blue-500 rounded flex items-center justify-center flex-shrink-0">
          <span className="text-white text-xs font-bold">SF</span>
        </div>
        <div>
          <div className="text-white text-sm font-semibold leading-tight">SF Sync</div>
          <div className="text-gray-400 text-[10px] font-medium tracking-widest uppercase">Pipeline Ops</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto p-3">
        <div className="mb-4">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest px-3 mb-1">Workspace</p>
          {workspaceLinks.map(link => (
            <NavItem key={link.to} {...link} />
          ))}
        </div>

        <div>
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest px-3 mb-1">Insights</p>
          {insightLinks.map(link => (
            <NavItem key={link.to} {...link} />
          ))}
        </div>
      </nav>

      {/* Bottom status */}
      <div className="px-4 py-3 border-t border-gray-100">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 bg-green-400 rounded-full flex-shrink-0"></span>
          <span className="text-xs text-gray-500">All connectors online</span>
        </div>
      </div>
    </aside>
  );
}

// ─── TopBar ──────────────────────────────────────────────────────────────────

function TopBar() {
  const location = useLocation();

  const breadcrumbMap = {
    '/': 'Dashboard',
    '/configs': 'Configurations',
    '/configs/new': 'New configuration',
    '/jobs': 'Sync Jobs',
  };

  let pageName = breadcrumbMap[location.pathname] || '';
  if (!pageName) {
    const jobMatch = location.pathname.match(/^\/jobs\/(\d+)$/);
    if (jobMatch) pageName = `Job #${jobMatch[1]}`;
    else pageName = '';
  }

  return (
    <header className="h-12 bg-white border-b border-gray-200 flex items-center px-4 gap-4 flex-shrink-0">
      {/* Breadcrumb */}
      <div className="text-sm text-gray-500 flex items-center gap-1 flex-shrink-0">
        <span>SF Sync</span>
        {pageName && (
          <>
            <span className="text-gray-300">/</span>
            <span className="text-gray-800 font-medium">{pageName}</span>
          </>
        )}
      </div>

      {/* Search */}
      <div className="flex-1 flex justify-center">
        <div className="relative w-full max-w-sm">
          <input
            type="text"
            placeholder="Search..."
            className="w-full h-7 pl-3 pr-10 text-sm bg-gray-50 border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-400 focus:border-blue-400 placeholder-gray-400"
          />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 bg-gray-100 border border-gray-200 rounded px-1 py-0.5 font-mono">
            ⌘K
          </span>
        </div>
      </div>

      {/* Right pills */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <span className="text-xs font-medium bg-gray-100 border border-gray-200 text-gray-600 px-2.5 py-1 rounded-full whitespace-nowrap">
          SF API 4,187 / 100k
        </span>
        <span className="text-xs font-medium bg-gray-100 border border-gray-200 text-gray-600 px-2.5 py-1 rounded-full whitespace-nowrap">
          PG 23ms
        </span>
      </div>
    </header>
  );
}

// ─── App ─────────────────────────────────────────────────────────────────────

function AppInner() {
  const [configCount, setConfigCount] = useState(null);
  const [jobCount, setJobCount] = useState(null);

  useEffect(() => {
    const fetchCounts = async () => {
      try {
        const [configRes, jobRes] = await Promise.all([
          syncConfigApi.list(0, 1),
          syncJobApi.list(0, 1),
        ]);
        setConfigCount(configRes.data.totalElements ?? null);
        setJobCount(jobRes.data.totalElements ?? null);
      } catch {
        // silently ignore
      }
    };
    fetchCounts();
    const interval = setInterval(fetchCounts, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar configCount={configCount} jobCount={jobCount} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/configs" element={<Configurations />} />
            <Route path="/configs/new" element={<NewConfiguration />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/jobs/:id" element={<JobDetail />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <AppInner />
    </Router>
  );
}
