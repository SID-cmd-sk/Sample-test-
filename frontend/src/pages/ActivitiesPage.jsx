// frontend/src/pages/ActivitiesPage.jsx
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { activitiesApi, srApi } from '../api/index.js';
import { useAuth } from '../store/AuthContext.jsx';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { Plus, Clock, AlertTriangle, Trash2, Loader2, X, RefreshCw } from 'lucide-react';

const ACTIVITY_TYPES = ['Installation', 'Repair', 'Maintenance', 'Training', 'Follow-up', 'Remote Support', 'Others'];

export default function ActivitiesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const today = format(new Date(), 'yyyy-MM-dd');
  const [filterDate, setFilterDate] = useState(today);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    srId: '', activityType: 'Installation', customerName: '',
    details: '', timeSpentMinutes: '', issuesFaced: '',
  });

  // Fetch my SRs for dropdown
  const { data: srData } = useQuery({
    queryKey: ['my-open-srs'],
    queryFn: () => srApi.getAll({ status: 'In Progress' }),
  });
  const mySRs = srData?.data?.srs || [];

  // Fetch activities for selected date
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['my-activities', filterDate],
    queryFn: () => activitiesApi.getAll({ date: filterDate }),
  });
  const activities = data?.data?.activities || [];

  const createMutation = useMutation({
    mutationFn: (data) => activitiesApi.create(data),
    onSuccess: () => {
      toast.success('Activity logged!');
      setShowForm(false);
      setForm({ srId: '', activityType: 'Installation', customerName: '', details: '', timeSpentMinutes: '', issuesFaced: '' });
      queryClient.invalidateQueries(['my-activities']);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => activitiesApi.delete(id),
    onSuccess: () => { toast.success('Deleted.'); queryClient.invalidateQueries(['my-activities']); },
  });

  const handleSubmit = () => {
    if (!form.srId) return toast.error('Please select an SR.');
    if (!form.details.trim()) return toast.error('Activity details required.');
    createMutation.mutate(form);
  };

  const totalTime = activities.reduce((sum, a) => sum + (a.timeSpentMinutes || 0), 0);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Activity Logs</h1>
          <p className="text-sm text-gray-500 mt-1">
            {activities.length} activities · {totalTime} min total
          </p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm(!showForm)}>
          <Plus size={16} /> Log Activity
        </button>
      </div>

      {/* Date filter */}
      <div className="card p-4 flex items-center gap-3 flex-wrap">
        <label className="text-sm font-medium text-gray-700">Filter by Date:</label>
        <input type="date" className="input w-40" value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)} />
        <button className="btn-secondary btn-sm" onClick={() => setFilterDate(today)}>Today</button>
        <button className="btn-secondary btn-sm" onClick={() => refetch()}>
          <RefreshCw size={14} />
        </button>
      </div>

      {/* New Activity Form */}
      {showForm && (
        <div className="card">
          <div className="card-header">
            <h2 className="font-semibold text-gray-800">Log New Activity</h2>
            <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600">
              <X size={18} />
            </button>
          </div>
          <div className="card-body grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="label">Select SR *</label>
              <select className="input" value={form.srId}
                onChange={(e) => {
                  const sr = mySRs.find((s) => s._id === e.target.value);
                  setForm({ ...form, srId: e.target.value, customerName: sr?.customerName || '' });
                }}>
                <option value="">-- Select SR --</option>
                {mySRs.map((sr) => (
                  <option key={sr._id} value={sr._id}>
                    {sr.srNumber} – {sr.customerName}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-400 mt-1">
                Only showing "In Progress" SRs. If not listed,{' '}
                <button className="text-blue-500 underline" onClick={() => srApi.getAll({}).then(() => queryClient.invalidateQueries(['my-open-srs']))}>
                  refresh
                </button>
              </p>
            </div>
            <div>
              <label className="label">Activity Type</label>
              <select className="input" value={form.activityType}
                onChange={(e) => setForm({ ...form, activityType: e.target.value })}>
                {ACTIVITY_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Customer Name</label>
              <input className="input" value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Activity Details *</label>
              <textarea rows={3} className="input resize-none"
                placeholder="e.g. Installed 1 more license out of 4 licenses (HFCL - shantha ji)"
                value={form.details}
                onChange={(e) => setForm({ ...form, details: e.target.value })} />
            </div>
            <div>
              <label className="label">Time Spent (minutes)</label>
              <input type="number" className="input" min="1" placeholder="90"
                value={form.timeSpentMinutes}
                onChange={(e) => setForm({ ...form, timeSpentMinutes: e.target.value })} />
            </div>
            <div>
              <label className="label">Issues Faced</label>
              <input className="input" placeholder="Any issues?"
                value={form.issuesFaced}
                onChange={(e) => setForm({ ...form, issuesFaced: e.target.value })} />
            </div>
          </div>
          <div className="px-6 pb-5 flex gap-3 justify-end">
            <button className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            <button className="btn-primary" onClick={handleSubmit} disabled={createMutation.isPending}>
              {createMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              Log Activity
            </button>
          </div>
        </div>
      )}

      {/* Activity list */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : activities.length === 0 ? (
          <div className="card text-center py-14">
            <Clock size={36} className="text-gray-200 mx-auto mb-3" />
            <p className="text-gray-400">No activities logged for this date.</p>
            <button className="btn-primary mt-4 inline-flex" onClick={() => setShowForm(true)}>
              <Plus size={16} /> Log First Activity
            </button>
          </div>
        ) : (
          activities.map((act, index) => (
            <div key={act._id} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mt-0.5">
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-xs font-medium bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                        {act.activityType}
                      </span>
                      {act.srId?.srNumber && (
                        <span className="text-xs text-gray-400 font-mono">{act.srId.srNumber}</span>
                      )}
                      <span className="text-xs text-gray-400">
                        {format(new Date(act.activityDate), 'HH:mm')}
                      </span>
                      {act.timeSpentMinutes && (
                        <span className="text-xs text-gray-400 flex items-center gap-0.5">
                          <Clock size={10} /> {act.timeSpentMinutes}m
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-800 font-medium">{act.details}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{act.customerName}</p>
                    {act.issuesFaced && (
                      <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                        <AlertTriangle size={11} /> {act.issuesFaced}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  className="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0"
                  onClick={() => {
                    if (confirm('Delete this activity?')) deleteMutation.mutate(act._id);
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
