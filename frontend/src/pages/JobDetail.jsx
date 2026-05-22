import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, ExternalLink, RefreshCw, CheckCircle, XCircle, Loader } from 'lucide-react';
import { syncJobApi, syncConfigApi } from '../api/client';

// ─── Helpers ──────────────────────────────────────────────────────────────────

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
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${cls}`}>
      {status === 'RUNNING' && <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />}
      {status}
    </span>
  );
}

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

function MetricCard({ label, value, color }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm text-center">
      <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">{label}</div>
      <div className={`text-2xl font-bold ${color || 'text-gray-900'}`}>{value}</div>
    </div>
  );
}

// Parse logs to extract phase-like lines
function parsePhases(logs, job) {
  if (!logs) {
    return [
      { phase: 'Queued', timestamp: job.createdAt, duration: null },
      { phase: 'Authenticated SF', timestamp: job.startedAt, duration: null },
      { phase: 'Extracting rows', timestamp: null, duration: null },
      { phase: 'Transform', timestamp: null, duration: null },
      { phase: 'COPY → table', timestamp: null, duration: null },
      { phase: 'Complete', timestamp: job.finishedAt, duration: job.durationSeconds ? `${job.durationSeconds}s` : null },
    ];
  }

  const lines = logs.split('\n').filter(l => l.trim());
  return lines.slice(0, 10).map(line => {
    // Try to extract timestamp from line like "[2024-01-01 10:00:00] Phase..."
    const tsMatch = line.match(/\[(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}[^\]]*)\]/);
    const ts = tsMatch ? tsMatch[1] : null;
    const phase = line.replace(/^\[[^\]]+\]\s*/, '').slice(0, 60);
    return { phase, timestamp: ts, duration: null };
  });
}

// ─── JobDetail ────────────────────────────────────────────────────────────────

export default function JobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [job, setJob] = useState(null);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [rerunning, setRerunning] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const jobRes = await syncJobApi.get(id);
        const j = jobRes.data;
        setJob(j);

        if (j.configId) {
          try {
            const cfgRes = await syncConfigApi.get(j.configId);
            setConfig(cfgRes.data);
          } catch {
            // Config might be deleted
          }
        }
        setError(null);
      } catch (e) {
        setError('Failed to load job details.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const handleRerun = async () => {
    if (!job?.configId) return;
    try {
      setRerunning(true);
      await syncJobApi.trigger(job.configId);
      navigate('/jobs');
    } catch (e) {
      alert('Re-run failed: ' + (e.response?.data?.message || e.message));
    } finally {
      setRerunning(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader size={20} className="animate-spin text-blue-500 mr-2" />
        <span className="text-sm text-gray-500">Loading job details...</span>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          {error || 'Job not found.'}
        </div>
        <Link to="/jobs" className="mt-4 inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline">
          <ArrowLeft size={14} /> Back to Jobs
        </Link>
      </div>
    );
  }

  const phases = parsePhases(job.logs, job);
  const logLines = job.logs ? job.logs.split('\n').length : 0;

  const extractedRows = job.recordsCreated || 0;
  const transformedRows = job.recordsCreated || 0;
  const loadedRows = Math.max(0, (job.recordsCreated || 0) - (job.recordsFailed || 0));
  const failedRows = job.recordsFailed || 0;
  const maxRows = Math.max(extractedRows, 1);

  return (
    <div className="p-6 space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-gray-500">
        <Link to="/" className="hover:text-gray-700">SF Sync</Link>
        <span>/</span>
        <Link to="/jobs" className="hover:text-gray-700">Sync Jobs</Link>
        <span>/</span>
        <span className="text-gray-800 font-medium">Job #{id}</span>
      </nav>

      {/* Page header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">
            {job.configName || `Config #${job.configId}`} · Job #{id}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Started{' '}
            {job.startedAt ? format(new Date(job.startedAt), 'yyyy-MM-dd HH:mm:ss') : '—'}
            {job.finishedAt && ` · Finished ${format(new Date(job.finishedAt), 'HH:mm:ss')}`}
            {' · by scheduler'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={job.status} />
          <button className="text-sm text-gray-600 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-50 flex items-center gap-1.5">
            <ExternalLink size={14} /> Open in PG
          </button>
          <button
            onClick={handleRerun}
            disabled={rerunning}
            className="text-sm font-medium bg-blue-600 text-white rounded-lg px-3 py-1.5 hover:bg-blue-700 flex items-center gap-1.5 disabled:opacity-50"
          >
            {rerunning
              ? <Loader size={14} className="animate-spin" />
              : <RefreshCw size={14} />}
            Re-run
          </button>
        </div>
      </div>

      {/* 4 metric cards */}
      <div className="grid grid-cols-4 gap-4">
        <MetricCard
          label="Duration"
          value={job.durationSeconds != null ? `${job.durationSeconds}s` : '—'}
        />
        <MetricCard
          label="Created"
          value={(job.recordsCreated || 0).toLocaleString()}
          color="text-green-600"
        />
        <MetricCard
          label="Updated"
          value={(job.recordsUpdated || 0).toLocaleString()}
          color="text-blue-600"
        />
        <MetricCard
          label="Failed"
          value={(job.recordsFailed || 0).toLocaleString()}
          color={failedRows > 0 ? 'text-red-600' : 'text-gray-900'}
        />
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-3 gap-6">
        {/* LEFT: phases + logs */}
        <div className="col-span-2 space-y-4">
          {/* Phases */}
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100">
              <span className="text-sm font-medium text-gray-700">Phases</span>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Timestamp</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Phase</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Duration</th>
                </tr>
              </thead>
              <tbody>
                {phases.map((p, i) => (
                  <tr key={i} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-2 text-xs text-gray-500 font-mono whitespace-nowrap">
                      {p.timestamp
                        ? (() => {
                            try {
                              return format(new Date(p.timestamp), 'HH:mm:ss');
                            } catch {
                              return p.timestamp.slice(0, 19);
                            }
                          })()
                        : '—'}
                    </td>
                    <td className="px-4 py-2 text-gray-700 max-w-xs truncate">{p.phase}</td>
                    <td className="px-4 py-2 text-xs text-gray-500 font-mono">
                      {p.duration || (i === phases.length - 1 && job.durationSeconds != null ? `${job.durationSeconds}s` : '—')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Logs */}
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
              <span className="text-sm font-medium text-gray-700">Logs</span>
              <span className="text-xs text-gray-400">tail: {logLines} rows</span>
            </div>
            <div className="bg-slate-900 rounded-b-lg p-4 font-mono text-xs text-green-400 max-h-64 overflow-y-auto whitespace-pre-wrap">
              {job.logs || '(no logs)'}
            </div>
          </div>
        </div>

        {/* RIGHT: config + records flow */}
        <div className="space-y-4">
          {/* Configuration card */}
          <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
            <div className="text-sm font-medium text-gray-700 mb-3">Configuration</div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Name</span>
                <span className="text-gray-800 font-medium">{config?.name || job.configName || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Source</span>
                <span className="text-gray-800">{config?.salesforceObject || '—'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Destination</span>
                <span className="font-mono text-xs text-gray-700 bg-gray-50 border border-gray-100 px-1.5 py-0.5 rounded">
                  {config?.targetTable || '—'} · PG
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Mode</span>
                {config?.syncMode ? <ModeBadge mode={config.syncMode} /> : <span className="text-gray-400">—</span>}
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Trigger</span>
                <span className="text-gray-700 text-xs font-mono">
                  Scheduled · {config?.cronExpression || '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Run ID</span>
                <span className="font-mono text-xs text-gray-500">job-{job.id}</span>
              </div>
            </div>
          </div>

          {/* Records flow */}
          <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
            <div className="text-sm font-medium text-gray-700 mb-3">Records flow</div>
            <div className="space-y-3">
              {[
                { label: 'Extracted from SF', count: extractedRows, color: 'bg-blue-500' },
                { label: 'Transformed', count: transformedRows, color: 'bg-indigo-500' },
                { label: 'Loaded to PG', count: loadedRows, color: 'bg-green-500' },
                { label: 'Failed', count: failedRows, color: 'bg-red-400' },
              ].map(({ label, count, color }) => (
                <div key={label}>
                  <div className="flex justify-between text-xs text-gray-600 mb-1">
                    <span>{label}</span>
                    <span className="font-mono font-medium">{count.toLocaleString()}</span>
                  </div>
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${color} rounded-full transition-all`}
                      style={{ width: `${Math.min(100, (count / maxRows) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Outcome */}
            <div className="mt-4 pt-3 border-t border-gray-100">
              {job.status === 'SUCCESS' && (
                <div className="flex items-center gap-1.5 text-green-600 text-sm">
                  <CheckCircle size={15} />
                  <span>Completed cleanly</span>
                </div>
              )}
              {job.status === 'FAILED' && (
                <div className="flex items-start gap-1.5 text-red-600 text-sm">
                  <XCircle size={15} className="mt-0.5 flex-shrink-0" />
                  <span className="break-words">{job.errorMessage || 'Job failed'}</span>
                </div>
              )}
              {job.status === 'RUNNING' && (
                <div className="flex items-center gap-1.5 text-blue-600 text-sm">
                  <Loader size={14} className="animate-spin" />
                  <span>In progress…</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
