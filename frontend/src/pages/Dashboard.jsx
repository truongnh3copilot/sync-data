import React, { useEffect, useState } from 'react';
import { syncConfigApi, syncJobApi } from '../api/client';
import { AlertCircle, CheckCircle, Clock } from 'lucide-react';

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalConfigs: 0,
    activeConfigs: 0,
    totalJobs: 0,
    successfulJobs: 0,
    failedJobs: 0,
    recentJobs: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
    const interval = setInterval(loadDashboardData, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const loadDashboardData = async () => {
    try {
      const [configsRes, jobsRes] = await Promise.all([
        syncConfigApi.list(0, 100),
        syncJobApi.list(0, 10)
      ]);

      const configs = configsRes.data.content || [];
      const jobs = jobsRes.data.content || [];

      setStats({
        totalConfigs: configsRes.data.totalElements || 0,
        activeConfigs: configs.filter(c => c.enabled).length,
        totalJobs: jobsRes.data.totalElements || 0,
        successfulJobs: jobs.filter(j => j.status === 'SUCCESS').length,
        failedJobs: jobs.filter(j => j.status === 'FAILED').length,
        recentJobs: jobs.slice(0, 5)
      });

      setLoading(false);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  return (
    <div className="space-y-8">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Total Configurations</p>
              <p className="text-3xl font-bold text-gray-900">{stats.totalConfigs}</p>
              <p className="text-green-600 text-sm mt-1">
                {stats.activeConfigs} active
              </p>
            </div>
            <span className="text-4xl">⚙️</span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Sync Jobs</p>
              <p className="text-3xl font-bold text-gray-900">{stats.totalJobs}</p>
              <p className="text-green-600 text-sm mt-1">
                {stats.successfulJobs} successful
              </p>
            </div>
            <span className="text-4xl">📊</span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Failed Jobs</p>
              <p className="text-3xl font-bold text-red-600">{stats.failedJobs}</p>
              <p className="text-gray-600 text-sm mt-1">
                Success rate: {stats.totalJobs > 0
                  ? ((stats.successfulJobs / stats.totalJobs) * 100).toFixed(1)
                  : 0}%
              </p>
            </div>
            <span className="text-4xl">⚠️</span>
          </div>
        </div>
      </div>

      {/* Recent Jobs */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Sync Jobs</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2 px-4">Config Name</th>
                <th className="text-left py-2 px-4">Status</th>
                <th className="text-left py-2 px-4">Records</th>
                <th className="text-left py-2 px-4">Duration</th>
              </tr>
            </thead>
            <tbody>
              {stats.recentJobs.map((job) => (
                <tr key={job.id} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4">{job.configName}</td>
                  <td className="py-3 px-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      job.status === 'SUCCESS'
                        ? 'bg-green-100 text-green-800'
                        : job.status === 'RUNNING'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {job.status}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-sm">
                      Created: {job.recordsCreated}, Updated: {job.recordsUpdated}
                    </span>
                  </td>
                  <td className="py-3 px-4">{job.durationSeconds}s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* System Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex">
            <Clock className="text-blue-600 mr-3" size={20} />
            <div>
              <h4 className="font-semibold text-blue-900">Next Scheduled Jobs</h4>
              <p className="text-blue-700 text-sm mt-1">
                Check the Configurations page to manage schedules
              </p>
            </div>
          </div>
        </div>

        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex">
            <CheckCircle className="text-green-600 mr-3" size={20} />
            <div>
              <h4 className="font-semibold text-green-900">System Health</h4>
              <p className="text-green-700 text-sm mt-1">
                All connectors operational
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
