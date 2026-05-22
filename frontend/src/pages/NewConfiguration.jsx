import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle, ChevronRight, Loader, GripVertical, Trash2, Plus } from 'lucide-react';
import { syncConfigApi } from '../api/client';

// ─── Cron helpers (same as ConfigForm) ───────────────────────────────────────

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
  const daily = cron.match(/^0 (\d+) (\d+) \* \* \?$/);
  if (daily) return { freq: 'daily', time: `${daily[2].padStart(2, '0')}:${daily[1].padStart(2, '0')}`, weekDay: 'MON', monthDay: 1 };
  const weekly = cron.match(/^0 (\d+) (\d+) \? \* (\w+)$/);
  if (weekly) return { freq: 'weekly', time: `${weekly[2].padStart(2, '0')}:${weekly[1].padStart(2, '0')}`, weekDay: weekly[3], monthDay: 1 };
  const monthly = cron.match(/^0 (\d+) (\d+) (\d+) \* \?$/);
  if (monthly) return { freq: 'monthly', time: `${monthly[2].padStart(2, '0')}:${monthly[1].padStart(2, '0')}`, weekDay: 'MON', monthDay: parseInt(monthly[3]) };
  return { freq: 'daily', time: '08:00', weekDay: 'MON', monthDay: 1 };
}

function toCron(freq, time, weekDay, monthDay) {
  const [h, m] = (time || '08:00').split(':');
  if (freq === 'daily') return `0 ${parseInt(m)} ${parseInt(h)} * * ?`;
  if (freq === 'weekly') return `0 ${parseInt(m)} ${parseInt(h)} ? * ${weekDay}`;
  if (freq === 'monthly') return `0 ${parseInt(m)} ${parseInt(h)} ${monthDay} * ?`;
  return `0 ${parseInt(m)} ${parseInt(h)} * * ?`;
}

function describeSchedule(freq, time, weekDay, monthDay) {
  const label = WEEK_DAYS.find(d => d.value === weekDay)?.label || weekDay;
  if (freq === 'daily') return `Every day at ${time}`;
  if (freq === 'weekly') return `Every ${label} at ${time}`;
  if (freq === 'monthly') return `Monthly on day ${monthDay} at ${time}`;
  return '';
}

// ─── CronPicker ───────────────────────────────────────────────────────────────

function CronPicker({ value, onChange }) {
  const init = parseCron(value);
  const [freq, setFreq] = useState(init.freq);
  const [time, setTime] = useState(init.time);
  const [weekDay, setWeekDay] = useState(init.weekDay);
  const [monthDay, setMonthDay] = useState(init.monthDay);

  useEffect(() => {
    onChange(toCron(freq, time, weekDay, monthDay));
  }, [freq, time, weekDay, monthDay]);

  const btn = (f) =>
    `px-4 py-1.5 rounded-lg border text-sm font-medium transition-colors ${
      freq === f
        ? 'bg-blue-600 text-white border-blue-600'
        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
    }`;

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <button type="button" className={btn('daily')} onClick={() => setFreq('daily')}>Daily</button>
        <button type="button" className={btn('weekly')} onClick={() => setFreq('weekly')}>Weekly</button>
        <button type="button" className={btn('monthly')} onClick={() => setFreq('monthly')}>Monthly</button>
      </div>
      <div className="p-3 bg-gray-50 rounded-lg space-y-2">
        {freq === 'weekly' && (
          <div>
            <label className="block text-xs text-gray-600 mb-1">Day of week</label>
            <select
              value={weekDay}
              onChange={e => setWeekDay(e.target.value)}
              className="px-3 py-1.5 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400"
            >
              {WEEK_DAYS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
          </div>
        )}
        {freq === 'monthly' && (
          <div>
            <label className="block text-xs text-gray-600 mb-1">Day of month</label>
            <select
              value={monthDay}
              onChange={e => setMonthDay(parseInt(e.target.value))}
              className="px-3 py-1.5 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400"
            >
              {Array.from({ length: 28 }, (_, i) => (
                <option key={i + 1} value={i + 1}>{i + 1}</option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="block text-xs text-gray-600 mb-1">Start time</label>
          <input
            type="time"
            value={time}
            onChange={e => setTime(e.target.value)}
            className="px-3 py-1.5 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400"
          />
        </div>
      </div>
      <p className="text-sm text-gray-600">
        <span className="font-medium text-gray-900">{describeSchedule(freq, time, weekDay, monthDay)}</span>
        <span className="ml-2 font-mono text-xs text-gray-400">{toCron(freq, time, weekDay, monthDay)}</span>
      </p>
    </div>
  );
}

// ─── Default field mappings ───────────────────────────────────────────────────

const DEFAULT_FIELDS = [
  { sf: 'Id', pg: 'id', type: 'VARCHAR', pk: true, required: true },
  { sf: 'Name', pg: 'name', type: 'VARCHAR', pk: false, required: false },
  { sf: 'CreatedDate', pg: 'created_at', type: 'TIMESTAMP', pk: false, required: false },
  { sf: 'LastModifiedDate', pg: 'updated_at', type: 'TIMESTAMP', pk: false, required: false },
  { sf: 'IsDeleted', pg: 'is_deleted', type: 'BOOLEAN', pk: false, required: false },
];

const FIELD_TYPES = ['VARCHAR', 'TEXT', 'INTEGER', 'BIGINT', 'BOOLEAN', 'TIMESTAMP', 'DATE', 'JSONB', 'DECIMAL'];

const COMMON_OBJECTS = ['Account', 'Contact', 'Opportunity', 'Lead', 'Case'];

// ─── Step progress bar ────────────────────────────────────────────────────────

const STEP_LABELS = ['Source', 'Destination', 'Field mapping', 'Schedule', 'Review'];

function StepBar({ step }) {
  return (
    <div className="flex items-center gap-0 mb-6">
      {STEP_LABELS.map((label, i) => {
        const num = i + 1;
        const done = step > num;
        const active = step === num;
        return (
          <React.Fragment key={label}>
            <div className="flex items-center gap-1.5">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 ${
                done
                  ? 'bg-green-500 text-white'
                  : active
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-200 text-gray-500'
              }`}>
                {done ? <CheckCircle size={14} /> : num}
              </div>
              <span className={`text-sm whitespace-nowrap ${
                active ? 'text-gray-900 font-medium' : done ? 'text-gray-500' : 'text-gray-400'
              }`}>{label}</span>
            </div>
            {i < STEP_LABELS.length - 1 && (
              <div className={`flex-1 h-px mx-2 ${step > num ? 'bg-green-300' : 'bg-gray-200'}`} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ─── Mode Badge ───────────────────────────────────────────────────────────────

function ModeBadge({ mode }) {
  const map = {
    FULL: 'bg-slate-100 text-slate-700',
    DELTA: 'bg-indigo-100 text-indigo-700',
    NEAR_REAL_TIME: 'bg-purple-100 text-purple-700',
  };
  return (
    <span className={`font-mono text-xs font-medium px-2 py-0.5 rounded ${map[mode] || 'bg-gray-100 text-gray-600'}`}>
      {mode}
    </span>
  );
}

// ─── NewConfiguration ─────────────────────────────────────────────────────────

export default function NewConfiguration() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    salesforceObject: '',
    targetTable: 'public.',
    syncMode: 'FULL',
    batchSize: 10000,
    cronExpression: '0 0 */1 * * ?',
    deleteDeletedRecords: false,
    truncateBeforeLoad: false,
    lastSyncDate: 'T1',
    enabled: true,
    maskingConfig: '{}',
    fieldMapping: '{}',
    description: '',
  });

  const [fieldRows, setFieldRows] = useState(DEFAULT_FIELDS.map((f, i) => ({ ...f, id: i })));

  const set = (key, val) => setFormData(prev => ({ ...prev, [key]: val }));

  const handleSave = async (runAfter = false) => {
    setError(null);
    setSaving(true);
    try {
      // Serialize fieldMapping from rows
      const fm = {};
      fieldRows.forEach(row => { if (row.sf && row.pg) fm[row.sf] = row.pg; });
      const payload = {
        ...formData,
        fieldMapping: JSON.stringify(fm),
      };
      await syncConfigApi.create(payload);
      navigate('/configs');
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to save configuration.');
    } finally {
      setSaving(false);
    }
  };

  const addFieldRow = () => {
    setFieldRows(prev => [...prev, { id: Date.now(), sf: '', pg: '', type: 'VARCHAR', pk: false, required: false }]);
  };

  const removeFieldRow = (id) => {
    setFieldRows(prev => prev.filter(r => r.id !== id));
  };

  const updateFieldRow = (id, key, val) => {
    setFieldRows(prev => prev.map(r => r.id === id ? { ...r, [key]: val } : r));
  };

  const autoMap = () => {
    setFieldRows(DEFAULT_FIELDS.map((f, i) => ({ ...f, id: i })));
  };

  // ─── Shared input class ────────────────────────────────────────────────────
  const inputCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none';
  const labelCls = 'block text-sm font-medium text-gray-700 mb-1';

  // ─── Step content ──────────────────────────────────────────────────────────

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-gray-900 mb-0.5">Source</h2>
              <p className="text-sm text-gray-500">Choose the Salesforce object to sync from.</p>
            </div>
            <div>
              <label className={labelCls}>Salesforce Object <span className="text-red-500">*</span></label>
              <input
                className={inputCls}
                value={formData.salesforceObject}
                onChange={e => set('salesforceObject', e.target.value)}
                placeholder="e.g., Account, Contact, Lead"
              />
              <p className="mt-1 text-xs text-gray-500">Enter the API name of the Salesforce object to sync.</p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">Common objects</p>
              <div className="flex flex-wrap gap-2">
                {COMMON_OBJECTS.map(obj => (
                  <button
                    key={obj}
                    type="button"
                    onClick={() => set('salesforceObject', obj)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                      formData.salesforceObject === obj
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-gray-50 text-gray-600 border-gray-300 hover:bg-gray-100'
                    }`}
                  >
                    {obj}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-gray-900 mb-0.5">Destination</h2>
              <p className="text-sm text-gray-500">Configure the target PostgreSQL table and sync settings.</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Configuration Name <span className="text-red-500">*</span></label>
                <input
                  className={inputCls}
                  value={formData.name}
                  onChange={e => set('name', e.target.value)}
                  placeholder="e.g., Account Daily Sync"
                />
              </div>
              <div>
                <label className={labelCls}>Description</label>
                <input
                  className={inputCls}
                  value={formData.description}
                  onChange={e => set('description', e.target.value)}
                  placeholder="Optional description"
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Target PostgreSQL Table <span className="text-red-500">*</span></label>
              <input
                className={inputCls}
                value={formData.targetTable}
                onChange={e => set('targetTable', e.target.value)}
                placeholder="public.accounts"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Sync Mode</label>
                <select
                  className={inputCls}
                  value={formData.syncMode}
                  onChange={e => set('syncMode', e.target.value)}
                >
                  <option value="FULL">FULL</option>
                  <option value="DELTA">DELTA</option>
                  <option value="NEAR_REAL_TIME">NEAR_REAL_TIME</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Batch Size</label>
                <input
                  type="number"
                  className={inputCls}
                  value={formData.batchSize}
                  onChange={e => set('batchSize', parseInt(e.target.value) || 10000)}
                  min={1}
                  max={50000}
                />
              </div>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-gray-900">Field mapping</h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  {fieldRows.length} of {fieldRows.length} Salesforce fields mapped
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={autoMap}
                  className="text-sm text-blue-600 border border-blue-300 rounded-lg px-3 py-1.5 hover:bg-blue-50 transition-colors"
                >
                  Auto-map
                </button>
                <button
                  type="button"
                  onClick={addFieldRow}
                  className="text-sm text-gray-700 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-50 flex items-center gap-1.5 transition-colors"
                >
                  <Plus size={14} /> Add field
                </button>
              </div>
            </div>
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="w-6 px-3 py-2"></th>
                    <th className="text-left px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Salesforce Field</th>
                    <th className="w-5 px-1 py-2 text-gray-400">→</th>
                    <th className="text-left px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Postgres Column</th>
                    <th className="text-left px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Type</th>
                    <th className="text-center px-2 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">PK</th>
                    <th className="text-center px-2 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Req</th>
                    <th className="w-8 px-2 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {fieldRows.map(row => (
                    <tr key={row.id} className="border-b border-gray-100 last:border-0">
                      <td className="px-2 py-2 text-gray-300 cursor-grab">
                        <GripVertical size={14} />
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          className="w-full px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-400 focus:border-blue-400 outline-none"
                          value={row.sf}
                          onChange={e => updateFieldRow(row.id, 'sf', e.target.value)}
                          placeholder="SF field"
                        />
                      </td>
                      <td className="px-1 py-1.5 text-gray-400 text-xs">→</td>
                      <td className="px-3 py-1.5">
                        <input
                          className="w-full px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-400 focus:border-blue-400 outline-none font-mono"
                          value={row.pg}
                          onChange={e => updateFieldRow(row.id, 'pg', e.target.value)}
                          placeholder="pg_column"
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <select
                          className="px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-400 focus:border-blue-400 outline-none"
                          value={row.type}
                          onChange={e => updateFieldRow(row.id, 'type', e.target.value)}
                        >
                          {FIELD_TYPES.map(t => <option key={t}>{t}</option>)}
                        </select>
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <input
                          type="checkbox"
                          checked={!!row.pk}
                          onChange={e => updateFieldRow(row.id, 'pk', e.target.checked)}
                          className="rounded border-gray-300"
                        />
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <input
                          type="checkbox"
                          checked={!!row.required}
                          onChange={e => updateFieldRow(row.id, 'required', e.target.checked)}
                          className="rounded border-gray-300"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <button
                          type="button"
                          onClick={() => removeFieldRow(row.id)}
                          className="p-0.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-gray-900 mb-0.5">Schedule</h2>
              <p className="text-sm text-gray-500">Set when this sync should run automatically.</p>
            </div>
            <CronPicker
              value={formData.cronExpression}
              onChange={cron => set('cronExpression', cron)}
            />
            <div className="space-y-3 pt-2 border-t border-gray-100">
              <div>
                <label className={labelCls}>Last Sync Date range</label>
                <input
                  className={`${inputCls} max-w-xs`}
                  value={formData.lastSyncDate}
                  onChange={e => set('lastSyncDate', e.target.value)}
                  placeholder="T0, T1, T7, Tn"
                />
                <p className="text-xs text-gray-400 mt-1">For DELTA mode: how far back to look (T1 = yesterday, T7 = last 7 days)</p>
              </div>
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formData.deleteDeletedRecords}
                  onChange={e => set('deleteDeletedRecords', e.target.checked)}
                  className="rounded border-gray-300 text-blue-600"
                />
                <div>
                  <span className="text-sm font-medium text-gray-900">Delete deleted records from SF</span>
                  <p className="text-xs text-gray-400">When a record is deleted in SF, also delete it in PG</p>
                </div>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formData.truncateBeforeLoad}
                  onChange={e => set('truncateBeforeLoad', e.target.checked)}
                  className="rounded border-gray-300 text-blue-600"
                />
                <div>
                  <span className="text-sm font-medium text-gray-900">Truncate before load</span>
                  <p className="text-xs text-gray-400">Clear the target table before every sync run</p>
                </div>
              </label>
            </div>
          </div>
        );

      case 5:
        return (
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-gray-900 mb-0.5">Review</h2>
              <p className="text-sm text-gray-500">Confirm your configuration before creating.</p>
            </div>
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3 text-sm">
              {[
                ['Name', formData.name || '(not set)'],
                ['Source', formData.salesforceObject || '(not set)'],
                ['Destination', formData.targetTable],
                ['Sync Mode', formData.syncMode],
                ['Batch Size', formData.batchSize],
                ['Schedule', formData.cronExpression],
                ['Last Sync Date', formData.lastSyncDate],
                ['Delete deleted records', formData.deleteDeletedRecords ? 'Yes' : 'No'],
                ['Truncate before load', formData.truncateBeforeLoad ? 'Yes' : 'No'],
                ['Field mappings', `${fieldRows.length} fields`],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between border-b border-gray-100 pb-2 last:border-0 last:pb-0">
                  <span className="text-gray-500">{label}</span>
                  <span className="font-medium text-gray-900 text-right max-w-[60%] break-words">{String(value)}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between pt-2">
              <div>
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <div
                    onClick={() => set('enabled', !formData.enabled)}
                    className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer ${formData.enabled ? 'bg-blue-600' : 'bg-gray-300'}`}
                  >
                    <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${formData.enabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </div>
                  <span className="text-sm font-medium text-gray-900">Enable immediately after creation</span>
                </label>
              </div>
            </div>
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{error}</div>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="p-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-gray-500 mb-4">
        <Link to="/" className="hover:text-gray-700">SF Sync</Link>
        <span>/</span>
        <Link to="/configs" className="hover:text-gray-700">Configurations</Link>
        <span>/</span>
        <span className="text-gray-800 font-medium">New configuration</span>
      </nav>

      {/* Page title + actions */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">New configuration</h1>
          <p className="text-sm text-gray-500 mt-0.5">Wire a Salesforce object to a Postgres table</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/configs"
            className="text-sm text-gray-600 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-50"
          >
            Cancel
          </Link>
          <button
            type="button"
            className="text-sm text-gray-700 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-50"
          >
            Save draft
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={saving}
            className="text-sm font-medium bg-blue-600 text-white rounded-lg px-3 py-1.5 hover:bg-blue-700 flex items-center gap-1.5 disabled:opacity-50"
          >
            {saving ? <Loader size={14} className="animate-spin" /> : <CheckCircle size={14} />}
            Create &amp; run
          </button>
        </div>
      </div>

      {/* Step bar */}
      <StepBar step={step} />

      {/* Two-column layout */}
      <div className="grid gap-6" style={{ gridTemplateColumns: '1fr 280px' }}>
        {/* Left: form */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
          {renderStep()}

          {/* Navigation buttons */}
          <div className="flex items-center justify-between mt-8 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setStep(s => Math.max(1, s - 1))}
              disabled={step === 1}
              className="text-sm text-gray-600 border border-gray-300 rounded-lg px-4 py-1.5 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Back
            </button>
            {step < 5 ? (
              <button
                type="button"
                onClick={() => setStep(s => Math.min(5, s + 1))}
                className="text-sm font-medium bg-blue-600 text-white rounded-lg px-4 py-1.5 hover:bg-blue-700 flex items-center gap-1.5"
              >
                Next <ChevronRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSave(true)}
                disabled={saving}
                className="text-sm font-medium bg-blue-600 text-white rounded-lg px-4 py-1.5 hover:bg-blue-700 flex items-center gap-1.5 disabled:opacity-50"
              >
                {saving ? <Loader size={14} className="animate-spin" /> : <CheckCircle size={14} />}
                Create &amp; run
              </button>
            )}
          </div>
        </div>

        {/* Right: summary + connection check */}
        <div className="space-y-4">
          {/* Summary */}
          <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
            <div className="text-sm font-medium text-gray-700 mb-3">Summary</div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Name</span>
                <span className="text-gray-800 font-medium truncate max-w-[130px]" title={formData.name}>
                  {formData.name || <span className="text-gray-300 italic">–</span>}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Source</span>
                <span className="text-gray-800">{formData.salesforceObject || <span className="text-gray-300 italic">–</span>}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Destination</span>
                <span className="font-mono text-xs text-gray-700 bg-gray-50 border border-gray-100 px-1.5 py-0.5 rounded truncate max-w-[130px]">
                  {formData.targetTable}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Mode</span>
                <ModeBadge mode={formData.syncMode} />
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Schedule</span>
                <span className="font-mono text-xs text-gray-600">{formData.cronExpression}</span>
              </div>
            </div>
          </div>

          {/* Connection check */}
          <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
            <div className="text-sm font-medium text-gray-700 mb-3">Connection check</div>
            <div className="space-y-2">
              {[
                'Salesforce auth',
                'Bulk API access',
                'Postgres reachable',
                'Target table writable',
              ].map(label => (
                <div key={label} className="flex items-center gap-2 text-sm text-gray-600">
                  <span className="w-2 h-2 bg-green-400 rounded-full flex-shrink-0" />
                  {label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
