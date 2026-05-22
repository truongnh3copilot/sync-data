import React, { useEffect, useState } from 'react';
import { syncConfigApi } from '../api/client';
import { X } from 'lucide-react';

const WEEK_DAYS = [
  { value: 'MON', label: 'Monday' },
  { value: 'TUE', label: 'Tuesday' },
  { value: 'WED', label: 'Wednesday' },
  { value: 'THU', label: 'Thursday' },
  { value: 'FRI', label: 'Friday' },
  { value: 'SAT', label: 'Saturday' },
  { value: 'SUN', label: 'Sunday' },
];

function parseCron(cron) {
  if (!cron) return { freq: 'daily', time: '08:00', weekDay: 'MON', monthDay: 1 };
  const daily   = cron.match(/^0 (\d+) (\d+) \* \* \?$/);
  if (daily) return { freq: 'daily', time: `${daily[2].padStart(2,'0')}:${daily[1].padStart(2,'0')}`, weekDay: 'MON', monthDay: 1 };
  const weekly  = cron.match(/^0 (\d+) (\d+) \? \* (\w+)$/);
  if (weekly) return { freq: 'weekly', time: `${weekly[2].padStart(2,'0')}:${weekly[1].padStart(2,'0')}`, weekDay: weekly[3], monthDay: 1 };
  const monthly = cron.match(/^0 (\d+) (\d+) (\d+) \* \?$/);
  if (monthly) return { freq: 'monthly', time: `${monthly[2].padStart(2,'0')}:${monthly[1].padStart(2,'0')}`, weekDay: 'MON', monthDay: parseInt(monthly[3]) };
  return { freq: 'daily', time: '08:00', weekDay: 'MON', monthDay: 1 };
}

function toCron(freq, time, weekDay, monthDay) {
  const [h, m] = (time || '08:00').split(':');
  if (freq === 'daily')   return `0 ${parseInt(m)} ${parseInt(h)} * * ?`;
  if (freq === 'weekly')  return `0 ${parseInt(m)} ${parseInt(h)} ? * ${weekDay}`;
  if (freq === 'monthly') return `0 ${parseInt(m)} ${parseInt(h)} ${monthDay} * ?`;
  return `0 ${parseInt(m)} ${parseInt(h)} * * ?`;
}

function describeSchedule(freq, time, weekDay, monthDay) {
  const label = WEEK_DAYS.find(d => d.value === weekDay)?.label || weekDay;
  if (freq === 'daily')   return `Every day at ${time}`;
  if (freq === 'weekly')  return `Every ${label} at ${time}`;
  if (freq === 'monthly') return `Monthly on day ${monthDay} at ${time}`;
  return '';
}

function CronPicker({ value, onChange }) {
  const init = parseCron(value);
  const [freq, setFreq]           = useState(init.freq);
  const [time, setTime]           = useState(init.time);
  const [weekDay, setWeekDay]     = useState(init.weekDay);
  const [monthDay, setMonthDay]   = useState(init.monthDay);

  useEffect(() => {
    onChange(toCron(freq, time, weekDay, monthDay));
  }, [freq, time, weekDay, monthDay]);

  const btn = (f) => {
    const isActive = freq === f;
    return `px-5 py-2 rounded-lg border text-sm font-medium transition-colors ${
      isActive ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
    }`;
  };

  return (
    <div className="space-y-4">
      {/* Frequency */}
      <div className="flex gap-2">
        <button type="button" className={btn('daily')}   onClick={() => setFreq('daily')}>Daily</button>
        <button type="button" className={btn('weekly')}  onClick={() => setFreq('weekly')}>Weekly</button>
        <button type="button" className={btn('monthly')} onClick={() => setFreq('monthly')}>Monthly</button>
      </div>

      {/* Detail options */}
      <div className="p-4 bg-gray-50 rounded-lg space-y-3">
        {freq === 'weekly' && (
          <div>
            <label className="block text-sm text-gray-600 mb-1">Day of week</label>
            <select value={weekDay} onChange={e => setWeekDay(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm w-full max-w-xs focus:ring-2 focus:ring-blue-500">
              {WEEK_DAYS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
          </div>
        )}

        {freq === 'monthly' && (
          <div>
            <label className="block text-sm text-gray-600 mb-1">Day of month</label>
            <select value={monthDay} onChange={e => setMonthDay(parseInt(e.target.value))}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm w-full max-w-xs focus:ring-2 focus:ring-blue-500">
              {Array.from({length: 28}, (_, i) => (
                <option key={i+1} value={i+1}>{i+1}</option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-sm text-gray-600 mb-1">Start time</label>
          <input type="time" value={time} onChange={e => setTime(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>

      {/* Summary */}
      <p className="text-sm text-gray-600">
        <span className="font-medium text-gray-900">{describeSchedule(freq, time, weekDay, monthDay)}</span>
        <span className="ml-2 font-mono text-xs text-gray-400">{toCron(freq, time, weekDay, monthDay)}</span>
      </p>
    </div>
  );
}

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
            <label className="block text-sm font-medium text-gray-900 mb-2">
              Schedule *
            </label>
            <CronPicker
              value={formData.cronExpression}
              onChange={cron => setFormData(prev => ({ ...prev, cronExpression: cron }))}
            />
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
