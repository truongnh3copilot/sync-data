import React, { useEffect, useState } from 'react';
import { syncConfigApi } from '../api/client';
import { X } from 'lucide-react';

export default function ConfigForm({ configId, onSuccess, onCancel }) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    salesforceObject: '',
    targetTable: '',
    syncMode: 'DELTA',
    batchSize: 2000,
    cronExpression: '0 0 * * * ?',
    deleteDeletedRecords: false,
    truncateBeforeLoad: false,
    lastSyncDate: 'T1',
    maskingConfig: '{}'
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (configId) {
      loadConfiguration();
    }
  }, [configId]);

  const loadConfiguration = async () => {
    try {
      setLoading(true);
      const res = await syncConfigApi.get(configId);
      setFormData(res.data);
    } catch (err) {
      setError('Failed to load configuration');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      JSON.parse(formData.maskingConfig);

      if (configId) {
        await syncConfigApi.update(configId, formData);
      } else {
        await syncConfigApi.create(formData);
      }
      onSuccess();
    } catch (err) {
      if (err instanceof SyntaxError) {
        setError('Invalid JSON in masking config');
      } else {
        setError(err.response?.data?.message || 'Failed to save configuration');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-2xl my-8">
        <div className="flex justify-between items-center p-6 border-b">
          <h2 className="text-xl font-bold">
            {configId ? 'Edit Configuration' : 'New Configuration'}
          </h2>
          <button
            onClick={onCancel}
            className="text-gray-500 hover:text-gray-700"
          >
            <X size={24} />
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 p-4 m-6 rounded text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">
                Configuration Name *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">
                Description
              </label>
              <input
                type="text"
                name="description"
                value={formData.description}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Salesforce & Database */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">
                Salesforce Object *
              </label>
              <input
                type="text"
                name="salesforceObject"
                value={formData.salesforceObject}
                onChange={handleChange}
                placeholder="e.g., Account, Contact"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">
                Target PostgreSQL Table *
              </label>
              <input
                type="text"
                name="targetTable"
                value={formData.targetTable}
                onChange={handleChange}
                placeholder="e.g., public.accounts"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Sync Settings */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">
                Sync Mode *
              </label>
              <select
                name="syncMode"
                value={formData.syncMode}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option>FULL</option>
                <option>DELTA</option>
                <option>NEAR_REAL_TIME</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">
                Records per Batch
              </label>
              <input
                type="number"
                name="batchSize"
                value={formData.batchSize}
                onChange={handleChange}
                min="1"
                max="2000"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">Số record mỗi lần fetch từ Salesforce (tối đa 2000)</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-1">
                Last Sync Date
              </label>
              <input
                type="text"
                name="lastSyncDate"
                value={formData.lastSyncDate}
                onChange={handleChange}
                placeholder="T0, T1, T7, Tn"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Cron Expression */}
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">
              Cron Expression (Schedule)
            </label>
            <input
              type="text"
              name="cronExpression"
              value={formData.cronExpression}
              onChange={handleChange}
              placeholder="0 0 * * * ?"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">
              e.g., '0 0 * * * ?' = daily at midnight
            </p>
          </div>

          {/* Checkboxes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex items-center">
              <input
                type="checkbox"
                name="deleteDeletedRecords"
                checked={formData.deleteDeletedRecords}
                onChange={handleChange}
                className="mr-2"
              />
              <span className="text-sm font-medium text-gray-900">
                Delete Deleted Records from SF
              </span>
            </label>
            <label className="flex items-center">
              <input
                type="checkbox"
                name="truncateBeforeLoad"
                checked={formData.truncateBeforeLoad}
                onChange={handleChange}
                className="mr-2"
              />
              <span className="text-sm font-medium text-gray-900">
                Truncate Before Load
              </span>
            </label>
          </div>

          {/* Masking Config */}
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-1">
              Masking Config (JSON) <span className="text-gray-400 font-normal">— tuỳ chọn</span>
            </label>
            <textarea
              name="maskingConfig"
              value={formData.maskingConfig}
              onChange={handleChange}
              rows="3"
              placeholder='{"Email": {"type": "EMAIL_HASH"}, "Phone": {"type": "PHONE_MASK"}}'
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-xs"
            />
            <p className="text-xs text-gray-500 mt-1">
              Sync 1-1: tất cả trường Salesforce sẽ tự động tạo cột tương ứng trong PostgreSQL.
            </p>
          </div>

          {/* Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
