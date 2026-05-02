// frontend/src/pages/SRDetailPage.jsx
import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { srApi, activitiesApi } from '../api/index.js';
import { useAuth } from '../store/AuthContext.jsx';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import {
  ArrowLeft, CheckCircle, Plus, Loader2, Mail,
  Clock, User, Phone, Building, AlertTriangle,
  ChevronDown, ChevronUp, Edit, Trash2, X
} from 'lucide-react';

const StatusBadge = ({ status }) => {
  const cls = { Open: 'badge-open', 'In Progress': 'badge-progress', Completed: 'badge-completed', Cancelled: 'badge-cancelled' };
  return <span className={cls[status] || 'badge bg-gray-100'}>{status}</span>;
};

// ─── Activity Log Form ────────────────────────────────────────────────────────
const ActivityLogForm = ({ srId, customerName, onSuccess, onCancel }) => {
  const [form, setForm] = useState({
    activityType: 'Installation',
    customerName: customerName || '',
    details: '',
    timeSpentMinutes: '',
    issuesFaced: '',
  });

  const mutation = useMutation({
    mutationFn: (data) => activitiesApi.create({ ...data, srId }),
    onSuccess: () => {
      toast.success('Activity logged!');
      onSuccess();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to log activity.'),
  });

  const TYPES = ['Installation', 'Repair', 'Maintenance', 'Training', 'Follow-up', 'Remote Support', 'Others'];

  return (
    <div className="border border-blue-200 rounded-xl p-4 bg-blue-50 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-800 text-sm">Log New Activity</h3>
        <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
          <X size={18} />
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="label text-xs">Activity Type</label>
          <select className="input text-sm" value={form.activityType}
            onChange={(e) => setForm({ ...form, activityType: e.target.value })}>
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="label text-xs">Customer Name</label>
          <input className="input text-sm" value={form.customerName}
            onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <label className="label text-xs">Activity Details *</label>
          <textarea rows={2} className="input text-sm resize-none"
            placeholder="What did you do? e.g. Installed 1 license out of 4 (HFCL - shantha ji)"
            value={form.details}
            onChange={(e) => setForm({ ...form, details: e.target.value })} />
        </div>
        <div>
          <label className="label text-xs">Time Spent (minutes)</label>
          <input type="number" className="input text-sm" placeholder="e.g. 90"
            value={form.timeSpentMinutes}
            onChange={(e) => setForm({ ...form, timeSpentMinutes: e.target.value })} />
        </div>
        <div>
          <label className="label text-xs">Issues Faced</label>
          <input className="input text-sm" placeholder="Any issues..."
            value={form.issuesFaced}
            onChange={(e) => setForm({ ...form, issuesFaced: e.target.value })} />
        </div>
      </div>
      <div className="flex gap-2 justify-end">
        <button className="btn-secondary btn-sm" onClick={onCancel}>Cancel</button>
        <button
          className="btn-primary btn-sm"
          disabled={!form.details.trim() || mutation.isPending}
          onClick={() => mutation.mutate(form)}
        >
          {mutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
          Log Activity
        </button>
      </div>
    </div>
  );
};

// ─── Complete SR Modal ────────────────────────────────────────────────────────
const CompleteModal = ({ sr, onClose, onComplete }) => {
  const [solution, setSolution] = useState(sr.solution || '');
  const [majorIssues, setMajorIssues] = useState(sr.majorIssuesFaced || '');

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-bold text-gray-900">Mark SR as Completed</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
            <AlertTriangle size={16} className="inline mr-2" />
            This will mark the SR as <strong>Completed</strong> and trigger an Outlook email draft to the customer.
          </div>
          <div>
            <label className="label">Solution Provided *</label>
            <textarea rows={4} className="input resize-none"
              placeholder="Describe the solution provided..."
              value={solution} onChange={(e) => setSolution(e.target.value)} />
          </div>
          <div>
            <label className="label">Major Issues Faced</label>
            <textarea rows={2} className="input resize-none"
              placeholder="Document any major issues encountered..."
              value={majorIssues} onChange={(e) => setMajorIssues(e.target.value)} />
          </div>
        </div>
        <div className="p-6 border-t border-gray-100 flex gap-3 justify-end">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn-success"
            disabled={!solution.trim()}
            onClick={() => onComplete({ solution, majorIssuesFaced: majorIssues })}
          >
            <CheckCircle size={16} /> Complete SR & Send Email
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Email Preview Modal ──────────────────────────────────────────────────────
const EmailPreviewModal = ({ emailHtml, emailResult, onClose }) => (
  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col">
      <div className="p-6 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h2 className="font-bold text-gray-900">SR Completion Email</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {emailResult?.draftUrl
              ? '✅ Draft created in your Outlook'
              : '⚠️ Email preview (Outlook not configured)'}
          </p>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
          <X size={20} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-6">
        <div
          className="border border-gray-200 rounded-lg overflow-hidden"
          dangerouslySetInnerHTML={{ __html: emailHtml }}
        />
      </div>
      <div className="p-4 border-t border-gray-100 flex gap-3 justify-end">
        {emailResult?.draftUrl && (
          <a href={emailResult.draftUrl} target="_blank" rel="noreferrer" className="btn-primary btn-sm">
            <Mail size={14} /> Open Outlook Drafts
          </a>
        )}
        <button className="btn-secondary btn-sm" onClick={onClose}>Close</button>
      </div>
    </div>
  </div>
);

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function SRDetailPage() {
  const { id } = useParams();
  const { isAdmin, user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showActivityForm, setShowActivityForm] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [emailPreview, setEmailPreview] = useState(null);
  const [showStatusEdit, setShowStatusEdit] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['sr', id],
    queryFn: () => srApi.getById(id),
  });

  const sr = data?.data?.sr;
  const activityLogs = data?.data?.activityLogs || [];

  const completeMutation = useMutation({
    mutationFn: (data) => srApi.complete(id, data),
    onSuccess: (res) => {
      toast.success('SR completed!');
      setShowCompleteModal(false);
      if (res.data.emailHtml) {
        setEmailPreview({ html: res.data.emailHtml, result: res.data.email });
      }
      queryClient.invalidateQueries(['sr', id]);
      queryClient.invalidateQueries(['srs']);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to complete SR.'),
  });

  const updateStatusMutation = useMutation({
    mutationFn: (status) => srApi.update(id, { status }),
    onSuccess: () => {
      toast.success('Status updated!');
      setShowStatusEdit(false);
      refetch();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Update failed.'),
  });

  const deleteActivityMutation = useMutation({
    mutationFn: (actId) => activitiesApi.delete(actId),
    onSuccess: () => {
      toast.success('Activity deleted.');
      refetch();
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!sr) {
    return (
      <div className="text-center py-16">
        <p className="text-gray-500">SR not found.</p>
        <Link to="/sr" className="btn-primary mt-4 inline-flex">Back to SRs</Link>
      </div>
    );
  }

  const canComplete = sr.status !== 'Completed' && sr.status !== 'Cancelled';
  const isAssigned = sr.assignedTo?._id === user?._id;
  const canAct = isAdmin || isAssigned;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link to="/sr" className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 mt-0.5">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl font-bold font-mono text-blue-700">{sr.srNumber}</h1>
              <StatusBadge status={sr.status} />
              {sr.emailSent && (
                <span className="badge bg-green-100 text-green-700">
                  <Mail size={10} className="mr-1" /> Email Sent
                </span>
              )}
            </div>
            <p className="text-gray-500 text-sm mt-1">{sr.customerName}</p>
          </div>
        </div>

        {/* Action buttons */}
        {canAct && canComplete && (
          <button
            className="btn-success flex-shrink-0"
            onClick={() => setShowCompleteModal(true)}
          >
            <CheckCircle size={16} /> Mark Complete
          </button>
        )}
      </div>

      {/* SR Info cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main details */}
        <div className="lg:col-span-2 space-y-4">
          <div className="card">
            <div className="card-header">
              <h2 className="font-semibold text-gray-800">SR Information</h2>
              {canAct && !showStatusEdit && sr.status !== 'Completed' && (
                <button className="btn-secondary btn-sm" onClick={() => setShowStatusEdit(true)}>
                  <Edit size={14} /> Update Status
                </button>
              )}
            </div>
            <div className="card-body space-y-4">
              {showStatusEdit && (
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 flex items-center gap-3">
                  <label className="text-sm text-gray-600 font-medium">Status:</label>
                  <select
                    className="input w-40 text-sm"
                    defaultValue={sr.status}
                    onChange={(e) => updateStatusMutation.mutate(e.target.value)}
                  >
                    {['Open', 'In Progress', 'Completed', 'Cancelled'].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <button className="text-gray-400 hover:text-gray-600" onClick={() => setShowStatusEdit(false)}>
                    <X size={16} />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">Activity Type</p>
                  <p className="font-medium text-gray-800">{sr.activityType}</p>
                </div>
                <div>
                  <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">Priority</p>
                  <p className="font-medium text-gray-800">{sr.priority}</p>
                </div>
                <div>
                  <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">Scheduled Date</p>
                  <p className="font-medium text-gray-800">
                    {sr.scheduledDate ? format(new Date(sr.scheduledDate), 'dd MMM yyyy') : '—'}
                  </p>
                </div>
                {sr.completedAt && (
                  <div>
                    <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">Completed At</p>
                    <p className="font-medium text-green-700">
                      {format(new Date(sr.completedAt), 'dd MMM yyyy HH:mm')}
                    </p>
                  </div>
                )}
              </div>

              <div>
                <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">Issue Description</p>
                <p className="text-gray-800 bg-gray-50 rounded-lg p-3 text-sm whitespace-pre-wrap">
                  {sr.issueDescription}
                </p>
              </div>

              {sr.solution && (
                <div>
                  <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">Solution</p>
                  <p className="text-gray-800 bg-green-50 border border-green-100 rounded-lg p-3 text-sm whitespace-pre-wrap">
                    {sr.solution}
                  </p>
                </div>
              )}

              {sr.majorIssuesFaced && (
                <div>
                  <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">Major Issues Faced</p>
                  <p className="text-gray-800 bg-red-50 border border-red-100 rounded-lg p-3 text-sm whitespace-pre-wrap">
                    {sr.majorIssuesFaced}
                  </p>
                </div>
              )}

              {sr.notes && (
                <div>
                  <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">Notes</p>
                  <p className="text-gray-700 text-sm">{sr.notes}</p>
                </div>
              )}
            </div>
          </div>

          {/* Activity Logs */}
          <div className="card">
            <div className="card-header">
              <h2 className="font-semibold text-gray-800">
                Activity Logs
                <span className="ml-2 text-xs font-normal text-gray-400">({activityLogs.length})</span>
              </h2>
              {canAct && sr.status !== 'Completed' && (
                <button
                  className="btn-primary btn-sm"
                  onClick={() => setShowActivityForm(!showActivityForm)}
                >
                  <Plus size={14} /> Log Activity
                </button>
              )}
            </div>
            <div className="card-body space-y-4">
              {showActivityForm && (
                <ActivityLogForm
                  srId={sr._id}
                  customerName={sr.customerName}
                  onSuccess={() => { setShowActivityForm(false); refetch(); }}
                  onCancel={() => setShowActivityForm(false)}
                />
              )}

              {activityLogs.length === 0 && !showActivityForm ? (
                <p className="text-gray-400 text-sm text-center py-4">No activities logged yet.</p>
              ) : (
                <div className="space-y-3">
                  {activityLogs.map((log) => (
                    <div key={log._id} className="border border-gray-100 rounded-lg p-4 bg-gray-50">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap mb-1.5">
                            <span className="text-xs font-medium bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                              {log.activityType}
                            </span>
                            <span className="text-xs text-gray-400">
                              {format(new Date(log.activityDate), 'dd MMM yyyy, HH:mm')}
                            </span>
                            {log.timeSpentMinutes && (
                              <span className="text-xs text-gray-400 flex items-center gap-1">
                                <Clock size={11} /> {log.timeSpentMinutes} min
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-800">{log.details}</p>
                          {log.issuesFaced && (
                            <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                              <AlertTriangle size={11} /> {log.issuesFaced}
                            </p>
                          )}
                        </div>
                        {(isAdmin || log.technician?._id === user?._id) && (
                          <button
                            className="text-gray-300 hover:text-red-500 transition-colors"
                            onClick={() => {
                              if (confirm('Delete this activity log?')) {
                                deleteActivityMutation.mutate(log._id);
                              }
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Customer info */}
          <div className="card">
            <div className="card-header">
              <h2 className="font-semibold text-gray-800 text-sm">Customer</h2>
            </div>
            <div className="card-body space-y-3 text-sm">
              <div className="flex items-start gap-2">
                <Building size={15} className="text-gray-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-gray-900">{sr.customerName}</p>
                  {sr.customerCompany && <p className="text-gray-500 text-xs">{sr.customerCompany}</p>}
                </div>
              </div>
              {sr.customerContact && (
                <div className="flex items-center gap-2">
                  <User size={15} className="text-gray-400 flex-shrink-0" />
                  <p className="text-gray-700">{sr.customerContact}</p>
                </div>
              )}
              {sr.customerPhone && (
                <div className="flex items-center gap-2">
                  <Phone size={15} className="text-gray-400 flex-shrink-0" />
                  <p className="text-gray-700">{sr.customerPhone}</p>
                </div>
              )}
              {sr.customerEmail && (
                <div className="flex items-center gap-2">
                  <Mail size={15} className="text-gray-400 flex-shrink-0" />
                  <a href={`mailto:${sr.customerEmail}`} className="text-blue-600 hover:underline text-xs break-all">
                    {sr.customerEmail}
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Assigned Technician */}
          <div className="card">
            <div className="card-header">
              <h2 className="font-semibold text-gray-800 text-sm">Assigned To</h2>
            </div>
            <div className="card-body space-y-2 text-sm">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                  <span className="text-blue-700 font-semibold text-sm">
                    {sr.assignedTo?.name?.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="font-medium text-gray-900">{sr.assignedTo?.name}</p>
                  {sr.assignedTo?.employeeCode && (
                    <p className="text-xs text-gray-400 font-mono">{sr.assignedTo.employeeCode}</p>
                  )}
                </div>
              </div>
              {sr.assignedTo?.email && (
                <p className="text-xs text-gray-500">{sr.assignedTo.email}</p>
              )}
            </div>
          </div>

          {/* Meta */}
          <div className="card">
            <div className="card-body text-xs text-gray-400 space-y-1.5">
              <p>Created: {format(new Date(sr.createdAt), 'dd MMM yyyy, HH:mm')}</p>
              <p>By: {sr.createdBy?.name || '—'}</p>
              {sr.updatedAt && <p>Updated: {format(new Date(sr.updatedAt), 'dd MMM yyyy, HH:mm')}</p>}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showCompleteModal && (
        <CompleteModal
          sr={sr}
          onClose={() => setShowCompleteModal(false)}
          onComplete={(data) => completeMutation.mutate(data)}
        />
      )}
      {emailPreview && (
        <EmailPreviewModal
          emailHtml={emailPreview.html}
          emailResult={emailPreview.result}
          onClose={() => setEmailPreview(null)}
        />
      )}
    </div>
  );
}
