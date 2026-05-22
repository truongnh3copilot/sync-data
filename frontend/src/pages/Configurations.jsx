import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format, differenceInMinutes } from 'date-fns';
import { Plus, Edit2, Trash2, Power, Play, Loader, Filter, Search } from 'lucide-react';
import { syncConfigApi, syncJobApi } from '../api/client';
import ConfigForm from '../components/ConfigForm';

// ─── Badges ──────────────────────────────────────────────────────────────────

function ModeBadge({ mode }) {
  const map = {
    FULL: 'bg-slate-100 text-slate-700',
    DELTA: 'bg-indigo-100 text-indigo-700',
    NEAR_REAL_TIME: 'bg-purple-100 text-purple-700',
    INCREMENTAL: 'bg-cyan-100 text-cyan-700',
  };
  return (
    <span className={`font-mono text-xs font-medium px-2 py-0.5 rounded ${map[mode] || 'bg-gray-100 text-gray-600'}`}>
      {mode}
    </span>
  );
}

function StatusBadge({ enabled }) {
  return enabled ? (
    <span className="bg-green-100 text-green-700 text-xs font-medium px-2 py-0.5 rounded">ACTIVE</span>
  ) : (
    <span className="bg-amber-100 text-amber-700 text-xs font-medium px-2 py-0.5 rounded">PAUSED</span>
  );
}

// ─── Schedule cell ───────────────────────────────────────────────────────────

function ScheduleCell({ config }) {
  if (!config.nextScheduledAt) {
    return (
      <div>
        <div className="text-xs text-gray-400">—</div>
        <div className="text-[11px] text-gray-300 font-mono mt-0.5">{config.cronExpression}</div>
      </div>
    );
  }
  const next = new Date(config.nextScheduledAt);
  const mins = differenceInMinutes(next, new Date());
  const label = mins < 60
    ? `in ${mins}m`
    : mins < 1440
    ? `in ${Math.floor(mins / 60)}h ${mins % 60}m`
    : `in ${Math.floor(mins / 1440)}d`;

  return (
    <div>
      <div className="text-xs text-gray-700 font-medium">{format(next, 'dd/MM HH:mm')}</div>
      <div className="text-[11px] text-blue-500">{label}</div>
      <div className="text-[11px] text-gray-400 font-mono mt-0.5">{config.cronExpression}</div>
    </div>
  );
}

// ─── Configurations ───────────────────────────────────────────────────────────

export default function Configurations() {
  const [configs, setConfigs] = useState([]);
  const [latestJobByConfig, setLatestJobByConfig] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [runningId, setRunningId] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [totalElements, setTotalElements] = useState(0);

  const load = async () => {
    try {
      const [cfgRes, jobRes] = await Promise.all([
        syncConfigApi.list(0, 100),
        syncJobApi.list(0, 100),
      ]);
      const cfgs = cfgRes.data.content || [];
      const jobs = jobRes.data.content || [];

      // Build latestJobByConfig map
      const map = {};
      // jobs are already sorted desc by createdAt; iterate in order and keep first seen per configId
      jobs.forEach(j => {
        if (!map[j.configId]) {
          map[j.configId] = j;
        }
      });

      setConfigs(cfgs);
      setLatestJobByConfig(map);
      setTotalElements(cfgRes.data.totalElements || cfgs.length);
      setError(null);
    } catch (e) {
      setError('Failed to load configurations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleToggle = async (id, enabled) => {
    try {
      if (enabled) await syncConfigApi.disable(id);
      else await syncConfigApi.enable(id);
      load();
    } catch (e) {
      console.error('Toggle failed', e);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this configuration?')) return;
    try {
      await syncConfigApi.delete(id);
      load();
    } catch (e) {
      console.error('Delete failed', e);
    }
  };

  const handleRun = async (id) => {
    try {
      setRunningId(id);
      await syncJobApi.trigger(id);
    } catch (e) {
      alert('Failed to trigger sync: ' + (e.response?.data?.message || e.message));
    } finally {
      setRunningId(null);
      load();
    }
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingId(null);
    load();
  };

  const toggleSelect = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === configs.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(configs.map(c => c.id)));
    }
  };

  const activeCount = configs.filter(c => c.enabled).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader size={20} className="animate-spin text-blue-500 mr-2" />
        <span className="text-sm text-gray-500">Loading configurations...</span>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Sync Configurations</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {totalElements} total · {activeCount} active
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button className="text-sm text-gray-600 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-50 flex items-center gap-1.5">
            <Filter size={14} /> Filter
          </button>
          <button className="text-sm text-gray-600 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-50 flex items-center gap-1.5">
            <Search size={14} /> Search
          </button>
          <Link
            to="/configs/new"
            className="text-sm font-medium bg-blue-600 text-white rounded-lg px-3 py-1.5 hover:bg-blue-700 flex items-center gap-1.5"
          >
            <Plus size={15} /> New Configuration
          </Link>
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
                <th className="px-4 py-3 w-8">
                  <input
                    type="checkbox"
                    className="rounded border-gray-300"
                    checked={configs.length > 0 && selectedIds.size === configs.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Name</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Source (Salesforce)</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Destination (Postgres)</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Mode</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Schedule</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Last Run</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Rows</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {configs.length === 0 && (
                <tr>
                  <td colSpan={10} className="text-center py-12 text-gray-400 text-sm">
                    No configurations yet.{' '}
                    <Link to="/configs/new" className="text-blue-600 hover:underline">Create one to get started.</Link>
                  </td>
                </tr>
              )}
              {configs.map(config => {
                const latestJob = latestJobByConfig[config.id];
                return (
                  <tr key={config.id} className="border-b border-gray-100 hover:bg-gray-50/60 transition-colors">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        className="rounded border-gray-300"
                        checked={selectedIds.has(config.id)}
                        onChange={() => toggleSelect(config.id)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{config.name}</div>
                      {config.description && (
                        <div className="text-xs text-gray-400 mt-0.5 truncate max-w-[160px]">{config.description}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{config.salesforceObject}</td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-gray-600 bg-gray-50 border border-gray-100 px-1.5 py-0.5 rounded">
                        {config.targetTable}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <ModeBadge mode={config.syncMode} />
                    </td>
                    <td className="px-4 py-3">
                      <ScheduleCell config={config} />
                    </td>
                    <td className="px-4 py-3">
                      {latestJob ? (
                        <div>
                          <div className="text-xs text-gray-700 font-medium">
                            {latestJob.startedAt ? format(new Date(latestJob.startedAt), 'HH:mm') : '—'}
                          </div>
                          <div className="text-[11px] text-gray-400">
                            {latestJob.durationSeconds != null ? `${latestJob.durationSeconds}s` : ''}{' '}
                            {latestJob.recordsCreated != null ? `· ${latestJob.recordsCreated.toLocaleString()} rows` : ''}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">
                      {latestJob?.recordsCreated != null
                        ? latestJob.recordsCreated.toLocaleString()
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge enabled={config.enabled} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {/* Run */}
                        <button
                          onClick={() => handleRun(config.id)}
                          disabled={runningId === config.id}
                          className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors disabled:opacity-50"
                          title="Run now"
                        >
                          {runningId === config.id
                            ? <Loader size={15} className="animate-spin" />
                            : <Play size={15} />}
                        </button>
                        {/* Edit */}
                        <button
                          onClick={() => { setEditingId(config.id); setShowForm(true); }}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                          title="Edit"
                        >
                          <Edit2 size={15} />
                        </button>
                        {/* Toggle */}
                        <button
                          onClick={() => handleToggle(config.id, config.enabled)}
                          className={`p-1.5 rounded transition-colors ${
                            config.enabled
                              ? 'text-amber-500 hover:bg-amber-50'
                              : 'text-gray-400 hover:bg-gray-100'
                          }`}
                          title={config.enabled ? 'Disable' : 'Enable'}
                        >
                          <Power size={15} />
                        </button>
                        {/* Delete */}
                        <button
                          onClick={() => handleDelete(config.id)}
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={15} />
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

      {/* Footer info boxes */}
      <div className="grid grid-cols-2 gap-4 mt-4">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
          <span className="font-medium">⚡ Bulk run</span> — Select multiple configurations to run them sequentially or in parallel.
        </div>
        <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-green-700">
          <span className="font-medium">✓ Schema drift detection · on</span> — SF metadata is checked before every full sync.
        </div>
      </div>

      {/* Edit/Create modal */}
      {showForm && (
        <ConfigForm
          configId={editingId}
          onSuccess={handleFormSuccess}
          onCancel={() => { setShowForm(false); setEditingId(null); }}
        />
      )}
    </div>
  );
}
