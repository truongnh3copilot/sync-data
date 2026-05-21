import React, { useEffect, useState } from 'react';
import { syncJobApi } from '../api/client';
import { format } from 'date-fns';
import { ChevronDown } from 'lucide-react';

export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedJob, setExpandedJob] = useState(null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    loadJobs();
    const interval = setInterval(loadJobs, 10000); // Refresh every 10s
    return () => clearInterval(interval);
  }, [page]);

  const loadJobs = async () => {
    try {
      const res = await syncJobApi.list(page, 20);
      setJobs(res.data.content || []);
      setLoading(false);
    } catch (error) {
      console.error('Error loading jobs:', error);
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      'SUCCESS': 'bg-green-100 text-green-800',
      'FAILED': 'bg-red-100 text-red-800',
      'RUNNING': 'bg-blue-100 text-blue-800',
      'PENDING': 'bg-yellow-100 text-yellow-800',
      'PARTIAL_SUCCESS': 'bg-orange-100 text-orange-800'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Sync Jobs History</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left py-3 px-6 font-semibold text-gray-900">Config</th>
              <th className="text-left py-3 px-6 font-semibold text-gray-900">Status</th>
              <th className="text-left py-3 px-6 font-semibold text-gray-900">Records</th>
              <th className="text-left py-3 px-6 font-semibold text-gray-900">Duration</th>
              <th className="text-left py-3 px-6 font-semibold text-gray-900">Started</th>
              <th className="text-left py-3 px-6 font-semibold text-gray-900"></th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <React.Fragment key={job.id}>
                <tr className="border-b hover:bg-gray-50 cursor-pointer">
                  <td className="py-3 px-6">
                    <p className="font-medium text-gray-900">{job.configName}</p>
                    <p className="text-xs text-gray-500">Job ID: {job.id}</p>
                  </td>
                  <td className="py-3 px-6">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(job.status)}`}>
                      {job.status}
                    </span>
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-900">
                    <div>Created: {job.recordsCreated}</div>
                    <div>Updated: {job.recordsUpdated}</div>
                    <div className="text-red-600">Failed: {job.recordsFailed}</div>
                  </td>
                  <td className="py-3 px-6 text-gray-900">
                    {job.durationSeconds ? `${job.durationSeconds}s` : '-'}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600">
                    {job.createdAt ? format(new Date(job.createdAt), 'yyyy-MM-dd HH:mm:ss') : '-'}
                  </td>
                  <td className="py-3 px-6">
                    <button
                      onClick={() => setExpandedJob(expandedJob === job.id ? null : job.id)}
                      className="p-2 text-gray-600 hover:bg-gray-100 rounded"
                    >
                      <ChevronDown
                        size={18}
                        style={{
                          transform: expandedJob === job.id ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 0.2s'
                        }}
                      />
                    </button>
                  </td>
                </tr>

                {expandedJob === job.id && (
                  <tr className="border-b bg-gray-50">
                    <td colSpan="6" className="py-4 px-6">
                      <div className="space-y-3">
                        {job.errorMessage && (
                          <div className="bg-red-50 border border-red-200 rounded p-3">
                            <p className="text-sm font-semibold text-red-900">Error:</p>
                            <p className="text-sm text-red-800 mt-1">{job.errorMessage}</p>
                          </div>
                        )}

                        {job.logs && (
                          <div className="bg-gray-900 rounded p-3">
                            <p className="text-sm font-semibold text-gray-300 mb-2">Logs:</p>
                            <pre className="text-xs text-gray-300 max-h-64 overflow-y-auto whitespace-pre-wrap break-words">
                              {job.logs}
                            </pre>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <p className="text-sm font-semibold text-gray-900">Started At:</p>
                            <p className="text-sm text-gray-600">
                              {job.startedAt ? format(new Date(job.startedAt), 'yyyy-MM-dd HH:mm:ss') : '-'}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-900">Finished At:</p>
                            <p className="text-sm text-gray-600">
                              {job.finishedAt ? format(new Date(job.finishedAt), 'yyyy-MM-dd HH:mm:ss') : '-'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>

        {jobs.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-600">No sync jobs yet</p>
          </div>
        )}
      </div>
    </div>
  );
}
