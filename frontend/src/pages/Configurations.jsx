import React, { useEffect, useState } from 'react';
import { syncConfigApi, syncJobApi } from '../api/client';
import { Plus, Edit2, Trash2, Power, Play, Loader } from 'lucide-react';
import ConfigForm from '../components/ConfigForm';

export default function Configurations() {
  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [page, setPage] = useState(0);
  const [runningId, setRunningId] = useState(null);

  useEffect(() => {
    loadConfigurations();
  }, [page]);

  const loadConfigurations = async () => {
    try {
      const res = await syncConfigApi.list(page, 10);
      setConfigs(res.data.content || []);
      setLoading(false);
    } catch (error) {
      console.error('Error loading configurations:', error);
      setLoading(false);
    }
  };

  const handleToggleStatus = async (id, enabled) => {
    try {
      if (enabled) {
        await syncConfigApi.disable(id);
      } else {
        await syncConfigApi.enable(id);
      }
      loadConfigurations();
    } catch (error) {
      console.error('Error toggling status:', error);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this configuration?')) {
      try {
        await syncConfigApi.delete(id);
        loadConfigurations();
      } catch (error) {
        console.error('Error deleting configuration:', error);
      }
    }
  };

  const handleRunNow = async (id) => {
    try {
      setRunningId(id);
      await syncJobApi.trigger(id);
      alert('Sync job đã được khởi động!');
    } catch (error) {
      alert('Lỗi khi trigger sync: ' + (error.response?.data?.message || error.message));
    } finally {
      setRunningId(null);
    }
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingId(null);
    loadConfigurations();
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Sync Configurations</h1>
        <button
          onClick={() => {
            setEditingId(null);
            setShowForm(true);
          }}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
        >
          <Plus size={20} /> New Configuration
        </button>
      </div>

      {showForm && (
        <ConfigForm
          configId={editingId}
          onSuccess={handleFormSuccess}
          onCancel={() => setShowForm(false)}
        />
      )}

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left py-3 px-6 font-semibold text-gray-900">Name</th>
              <th className="text-left py-3 px-6 font-semibold text-gray-900">Salesforce Object</th>
              <th className="text-left py-3 px-6 font-semibold text-gray-900">Target Table</th>
              <th className="text-left py-3 px-6 font-semibold text-gray-900">Sync Mode</th>
              <th className="text-left py-3 px-6 font-semibold text-gray-900">Status</th>
              <th className="text-left py-3 px-6 font-semibold text-gray-900">Actions</th>
            </tr>
          </thead>
          <tbody>
            {configs.map((config) => (
              <tr key={config.id} className="border-b hover:bg-gray-50">
                <td className="py-3 px-6">
                  <div>
                    <p className="font-medium text-gray-900">{config.name}</p>
                    <p className="text-sm text-gray-600">{config.description}</p>
                  </div>
                </td>
                <td className="py-3 px-6 text-gray-900">{config.salesforceObject}</td>
                <td className="py-3 px-6 text-gray-900">{config.targetTable}</td>
                <td className="py-3 px-6">
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">
                    {config.syncMode}
                  </span>
                </td>
                <td className="py-3 px-6">
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    config.enabled
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {config.enabled ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="py-3 px-6">
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleRunNow(config.id)}
                      disabled={runningId === config.id}
                      className="p-2 text-green-600 hover:bg-green-50 rounded disabled:opacity-50"
                      title="Run Now"
                    >
                      {runningId === config.id ? <Loader size={18} className="animate-spin" /> : <Play size={18} />}
                    </button>
                    <button
                      onClick={() => {
                        setEditingId(config.id);
                        setShowForm(true);
                      }}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded"
                      title="Edit"
                    >
                      <Edit2 size={18} />
                    </button>
                    <button
                      onClick={() => handleToggleStatus(config.id, config.enabled)}
                      className="p-2 text-yellow-600 hover:bg-yellow-50 rounded"
                      title={config.enabled ? 'Disable' : 'Enable'}
                    >
                      <Power size={18} />
                    </button>
                    <button
                      onClick={() => handleDelete(config.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded"
                      title="Delete"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {configs.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-600">No configurations yet. Create one to get started!</p>
          </div>
        )}
      </div>
    </div>
  );
}
