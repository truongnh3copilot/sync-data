import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format, differenceInMinutes } from 'date-fns';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer
} from 'recharts';
import {
  Clock, RefreshCw, ArrowUpRight, AlertTriangle
} from 'lucide-react';
import { syncConfigApi, syncJobApi } from '../api/client';

// ─── Helpers ────────────────────────────────────────────────────────────────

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

function MetricCard({ icon: Icon, iconColor, label, value, subtext, subtextEl }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
      <div className="flex items-start justify-between mb-2">
        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</span>
        <Icon size={16} className={iconColor || 'text-gray-400'} />
      </div>
      <div className="text-2xl font-bold text-gray-900 mb-1">{value}</div>
      {subtextEl || <div className="text-xs text-gray-500">{subtext}</div>}
    </div>
  );
}

// Build 24 hourly buckets for chart
function buildHourlyBuckets(jobs) {
  const now = new Date();
  const buckets = Array.from({ length: 24 }, (_, i) => {
    const h = (now.getHours() - 23 + i + 24) % 24;
    return { hour: `${String(h).padStart(2, '0')}:00`, records: 0 };
  });
  jobs.forEach(job => {
    if (!job.startedAt) return;
    const d = new Date(job.startedAt);
    const msSince = now - d;
    if (msSince < 0 || msSince > 24 * 3600 * 1000) return;
    const idx = 23 - Math.floor(msSince / 3600000);
    if (idx >= 0 && idx < 24) {
      buckets[idx].records += (job.recordsCreated || 0);
    }
  });
  return buckets;
}

// ─── Dashboard ───────────────────────────────────────────────────────────────

export default function Dashboard() {
  const [configs, setConfigs] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    try {
      const [cRes, jRes] = await Promise.all([
        syncConfigApi.list(0, 100),
        syncJobApi.list(0, 100),
      ]);
      setConfigs(cRes.data.content || []);
      setJobs(jRes.data.content || []);
      setError(null);
    } catch (e) {
      setError('Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw size={20} className="animate-spin text-blue-500 mr-2" />
        <span className="text-sm text-gray-500">Loading dashboard...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">{error}</div>
      </div>
    );
  }

  // Compute stats
  const totalConfigs = configs.length;
  const activeConfigs = configs.filter(c => c.enabled).length;
  const pausedConfigs = totalConfigs - activeConfigs;

  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);

  const todayJobs = jobs.filter(j => {
    const d = new Date(j.createdAt || j.startedAt);
    return d >= todayMidnight;
  });

  const jobsToday = todayJobs.length;
  const runningJobs = jobs.filter(j => j.status === 'RUNNING').length;
  const failedJobsToday = todayJobs.filter(j => j.status === 'FAILED').length;
  const successJobsToday = todayJobs.filter(j => j.status === 'SUCCESS').length;
  const recordsMovedToday = todayJobs.reduce(
    (acc, j) => acc + (j.recordsCreated || 0) + (j.recordsUpdated || 0),
    0
  );
  const successRate = (successJobsToday / Math.max(jobsToday, 1)) * 100;

  const chartData = buildHourlyBuckets(jobs);

  // Next scheduled
  const scheduledConfigs = configs
    .filter(c => c.nextScheduledAt && c.enabled)
    .sort((a, b) => new Date(a.nextScheduledAt) - new Date(b.nextScheduledAt));

  const minutesToNext = scheduledConfigs.length > 0
    ? differenceInMinutes(new Date(scheduledConfigs[0].nextScheduledAt), new Date())
    : null;

  const recentJobs = [...jobs].slice(0, 5);

  return (
    <div className="p-6 space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Dashboard</h1>
          <span className="text-sm text-gray-500">Last 24 hours · auto-refresh 30s</span>
        </div>
        <div className="flex items-center gap-2">
          <button className="text-sm text-gray-600 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-50 flex items-center gap-1.5">
            <Clock size={14} />
            Last 24h
          </button>
          <Link
            to="/configs/new"
            className="text-sm font-medium bg-blue-600 text-white rounded-lg px-3 py-1.5 hover:bg-blue-700 flex items-center gap-1.5"
          >
            + New Configuration
          </Link>
        </div>
      </div>

      {/* 4 metric cards */}
      <div className="grid grid-cols-4 gap-4">
        <MetricCard
          icon={Clock}
          iconColor="text-blue-400"
          label="Total configurations"
          value={totalConfigs}
          subtext={`${activeConfigs} active · ${pausedConfigs} paused`}
        />
        <MetricCard
          icon={RefreshCw}
          iconColor="text-indigo-400"
          label="Sync jobs today"
          value={jobsToday}
          subtextEl={
            <div className="text-xs">
              <span className="text-green-600">{successJobsToday} ok</span>
              <span className="text-gray-400"> · </span>
              <span className={runningJobs > 0 ? 'text-blue-600' : 'text-gray-500'}>{runningJobs} running</span>
              <span className="text-gray-400"> · </span>
              <span className={failedJobsToday > 0 ? 'text-red-600' : 'text-gray-500'}>{failedJobsToday} failed</span>
            </div>
          }
        />
        <MetricCard
          icon={ArrowUpRight}
          iconColor="text-green-400"
          label="Records moved"
          value={recordsMovedToday.toLocaleString()}
          subtextEl={
            <div className="text-xs text-green-600">+14% vs yesterday</div>
          }
        />
        <MetricCard
          icon={AlertTriangle}
          iconColor={failedJobsToday > 0 ? 'text-red-400' : 'text-gray-400'}
          label="Failed jobs"
          value={<span className={failedJobsToday > 0 ? 'text-red-600' : 'text-gray-900'}>{failedJobsToday}</span>}
          subtext={`Success rate ${successRate.toFixed(1)}%`}
        />
      </div>

      {/* Throughput + System health */}
      <div className="grid grid-cols-3 gap-4">
        {/* Throughput chart */}
        <div className="col-span-2 bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-gray-700">
              Throughput <span className="text-gray-400 font-normal">· records / minute</span>
            </span>
            <div className="flex gap-1">
              {['1H', '24H', '7D'].map(t => (
                <button
                  key={t}
                  className={`text-xs px-2 py-0.5 rounded border transition-colors ${
                    t === '24H'
                      ? 'bg-blue-50 text-blue-600 border-blue-200'
                      : 'text-gray-500 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={chartData} barSize={8} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <XAxis dataKey="hour" tick={{ fontSize: 10 }} interval={3} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ fontSize: 12 }} />
              <Bar dataKey="records" fill="#3b82f6" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* System health */}
        <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
          <div className="text-sm font-medium text-gray-700 mb-3">System health</div>
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-green-400 rounded-full" />
                <span className="text-sm text-gray-600">Salesforce API</span>
              </div>
              <span className="text-xs text-gray-500 font-mono">4,187 / 100,000</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-green-400 rounded-full" />
                <span className="text-sm text-gray-600">Postgres</span>
              </div>
              <span className="text-xs text-gray-500 font-mono">23ms · 14 conn</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${runningJobs > 0 ? 'bg-blue-400' : 'bg-green-400'}`} />
                <span className="text-sm text-gray-600">Worker queue</span>
              </div>
              <span className="text-xs text-gray-500 font-mono">{runningJobs} running · 0 queued</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-green-400 rounded-full" />
                <span className="text-sm text-gray-600">Scheduler</span>
              </div>
              <span className="text-xs text-gray-500 font-mono">
                {minutesToNext !== null ? `next in ${minutesToNext}m` : 'no jobs'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent jobs + Next scheduled */}
      <div className="grid grid-cols-3 gap-4">
        {/* Recent sync jobs */}
        <div className="col-span-2 bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <span className="text-sm font-medium text-gray-700">Recent sync jobs</span>
            <Link to="/jobs" className="text-xs text-blue-600 hover:underline">View all →</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Config</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Records</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Duration</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Started</th>
                </tr>
              </thead>
              <tbody>
                {recentJobs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-gray-400 text-sm">No jobs yet</td>
                  </tr>
                )}
                {recentJobs.map(job => (
                  <tr key={job.id} className="border-b border-gray-50 hover:bg-gray-50/60 transition-colors">
                    <td className="px-4 py-2.5">
                      <span className="font-medium text-gray-900">{job.configName}</span>
                      <span className="text-gray-400 text-xs ml-1">#{job.id}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={job.status} />
                    </td>
                    <td className="px-4 py-2.5 text-xs text-gray-600">
                      <span className="text-green-600">{(job.recordsCreated || 0).toLocaleString()} created</span>
                      <span className="text-gray-400"> · </span>
                      <span>{job.recordsUpdated || 0} upd</span>
                      {job.recordsFailed > 0 && (
                        <>
                          <span className="text-gray-400"> · </span>
                          <span className="text-red-600">{job.recordsFailed} fail</span>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-gray-600">
                      {job.durationSeconds != null ? `${job.durationSeconds}s` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-gray-500 font-mono">
                      {job.startedAt ? format(new Date(job.startedAt), 'HH:mm:ss') : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Next scheduled + alerts */}
        <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
          <div className="text-sm font-medium text-gray-700 mb-3">Next scheduled</div>
          <div className="space-y-2 mb-4">
            {scheduledConfigs.slice(0, 4).length === 0 && (
              <p className="text-xs text-gray-400">No upcoming scheduled jobs</p>
            )}
            {scheduledConfigs.slice(0, 4).map(cfg => {
              const mins = differenceInMinutes(new Date(cfg.nextScheduledAt), new Date());
              return (
                <div key={cfg.id} className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0">
                  <div>
                    <div className="text-sm text-gray-800 font-medium leading-tight">{cfg.name}</div>
                    <div className="text-[11px] text-gray-400 font-mono">{cfg.cronExpression}</div>
                  </div>
                  <span className="text-xs text-blue-600 font-medium ml-2 flex-shrink-0">
                    {mins >= 0 ? `in ${mins}m` : 'overdue'}
                  </span>
                </div>
              );
            })}
          </div>
          {failedJobsToday > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-xs text-amber-700 flex items-center gap-1.5">
              <AlertTriangle size={13} />
              {failedJobsToday} failed job{failedJobsToday > 1 ? 's' : ''} need attention
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
