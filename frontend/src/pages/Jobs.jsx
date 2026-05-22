import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { RefreshCw, ExternalLink, Loader, ChevronDown } from 'lucide-react';
import { syncJobApi } from '../api/client';

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }) {
  const map = {
    SUCCESS: 'bg-green-100 text-green-700',
    FAILED: 'bg-red-100 text-red-700',
    RUNNING: 'bg-blue-100 text-blue-700',
    PENDING: 'bg-amber-100 text-amber-700',
    PARTIAL_SUCCESS: 'bg-orange-100 text-orange-700',
  };
  const cls = map[status] || 'bg-gray-100 text-gray-600';
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded ${cls}`}>
      {status === 'RUNNING' && (
        <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
      )}
      {status}
    </span>
  );
}

// ─── Jobs ─────────────────────────────────────────────────────────────────────

const STATUS_TABS = ['ALL', 'SUCCESS', 'FAILED', 'RUNNING', 'PENDING'];

export default function Jobs() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [configFilter, setConfigFilter] = useState('ALL');
  const [showConfigDropdown, setShowConfigDropdown] = useState(false);
  const [rerunningId, setRerunningId] = useState(null);
  const dropdownRef = useRef(null);

  const load = async () => {
    try {
      const res = await syncJobApi.list(0, 100);
      setJobs(res.data.content || []);
      setError(null);
    } catch (e) {
      setError('Failed to load sync jobs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowConfigDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleRerun = async (configId, e) => {
    e.stopPropagation();
    try {
      setRerunningId(configId);
      await syncJobApi.trigger(configId);
      setTimeout(load, 800);
    } catch (err) {
      alert('Failed to re-run: ' + (err.response?.data?.message || err.message));
    } finally {
      setRerunningId(null);
    }
  };

  // Unique config names for dropdown
  const configNames = [...new Set(jobs.map(j => j.configName).filter(Boolean))].sort();

  const filteredJobs = jobs.filter(j => {
    const statusOk = statusFilter === 'ALL' || j.status === statusFilter;
    const configOk = configFilter === 'ALL' || j.configName === configFilter;
    return statusOk && configOk;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader size={20} className="animate-spin text-blue-500 mr-2" />
        <span className="text-sm text-gray-500">Loading jobs...</span>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* Page header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Sync Jobs</h1>
          <p className="text-sm text-gray-500 mt-0.5">{jobs.length} jobs in the last 24h</p>
        </div>

        {/* Filter controls */}
        <div className="flex items-center gap-1.5">
          {/* Status tabs */}
          <div className="flex items-center bg-gray-100 rounded-lg p-0.5 gap-0.5">
            {STATUS_TABS.map(tab => (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`text-xs font-medium px-2.5 py-1 rounded-md transition-colors ${
                  statusFilter === tab
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Config dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setShowConfigDropdown(v => !v)}
              className="flex items-center gap-1.5 text-sm text-gray-600 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-50"
            >
              <span>⊞ {configFilter === 'ALL' ? 'Config' : configFilter}</span>
              <ChevronDown size={13} />
            </button>
            {showConfigDropdown && (
              <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-20 min-w-[160px] py-1">
                <button
                  onClick={() => { setConfigFilter('ALL'); setShowConfigDropdown(false); }}
                  className={`w-full text-left px-3 py-1.5 text-sm hover:bg-gray-50 ${configFilter === 'ALL' ? 'text-blue-600 font-medium' : 'text-gray-700'}`}
                >
                  All configs
                </button>
                {configNames.map(name => (
                  <button
                    key={name}
                    onClick={() => { setConfigFilter(name); setShowConfigDropdown(false); }}
                    className={`w-full text-left px-3 py-1.5 text-sm hover:bg-gray-50 ${configFilter === name ? 'text-blue-600 font-medium' : 'text-gray-700'}`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button className="flex items-center gap-1.5 text-sm text-gray-600 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-50">
            ◷ Last 24h
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{error}</div>
      )}

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Job</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Configuration</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Records · Created / Upd / Failed</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Duration</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Started</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredJobs.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-400 text-sm">
                    No jobs found
                  </td>
                </tr>
              )}
              {filteredJobs.map(job => {
                const isRunning = job.status === 'RUNNING';
                const isFailed = job.status === 'FAILED';
                const rowBg = isRunning
                  ? 'bg-blue-50/30'
                  : isFailed
                  ? 'bg-red-50/30'
                  : '';

                const startedStr = job.startedAt || job.createdAt;
                const tableSlug = job.configName
                  ? `public.${job.configName.toLowerCase().replace(/\s+/g, '_')}`
                  : `config_${job.configId}`;

                return (
                  <tr
                    key={job.id}
                    className={`border-b border-gray-100 hover:bg-gray-50/60 transition-colors cursor-pointer ${rowBg}`}
                    onClick={() => navigate(`/jobs/${job.id}`)}
                  >
                    {/* Job ID */}
                    <td className="px-4 py-3">
                      <span className="font-semibold text-gray-900 font-mono">#{job.id}</span>
                    </td>

                    {/* Configuration */}
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{job.configName}</div>
                      <div className="text-[11px] text-gray-400 font-mono">{tableSlug}</div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3">
                      <StatusBadge status={job.status} />
                    </td>

                    {/* Records */}
                    <td className="px-4 py-3 text-xs">
                      <span className="text-gray-700">{(job.recordsCreated || 0).toLocaleString()}</span>
                      <span className="text-gray-400"> / </span>
                      <span className="text-gray-700">{job.recordsUpdated || 0}</span>
                      <span className="text-gray-400"> / </span>
                      <span className={job.recordsFailed > 0 ? 'text-red-600 font-medium' : 'text-gray-700'}>
                        {job.recordsFailed || 0}
                      </span>
                    </td>

                    {/* Duration */}
                    <td className="px-4 py-3 text-xs text-gray-600 font-mono">
                      {isRunning
                        ? <span className="text-blue-600 italic">running…</span>
                        : job.durationSeconds != null
                        ? `${job.durationSeconds}s`
                        : '—'}
                    </td>

                    {/* Started */}
                    <td className="px-4 py-3 text-xs">
                      {startedStr ? (
                        <>
                          <div className="text-gray-700 font-mono">{format(new Date(startedStr), 'HH:mm:ss')}</div>
                          <div className="text-gray-400">{format(new Date(startedStr), 'yyyy-MM-dd')}</div>
                        </>
                      ) : '—'}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                        <button
                          onClick={e => handleRerun(job.configId, e)}
                          disabled={rerunningId === job.configId}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors disabled:opacity-50"
                          title="Re-run"
                        >
                          {rerunningId === job.configId
                            ? <Loader size={14} className="animate-spin" />
                            : <RefreshCw size={14} />}
                        </button>
                        <button
                          onClick={() => navigate(`/jobs/${job.id}`)}
                          className="p-1.5 text-gray-500 hover:bg-gray-100 rounded transition-colors"
                          title="View details"
                        >
                          <ExternalLink size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
