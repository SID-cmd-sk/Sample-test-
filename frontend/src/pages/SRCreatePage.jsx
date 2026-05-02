// frontend/src/pages/SRCreatePage.jsx
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { srApi, usersApi } from '../api/index.js';
import toast from 'react-hot-toast';
import { ArrowLeft, Loader2, Save } from 'lucide-react';

const ACTIVITY_TYPES = ['Installation', 'Repair', 'Maintenance', 'Training', 'Others'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

export default function SRCreatePage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    customerContact: '',
    customerCompany: '',
    activityType: 'Installation',
    issueDescription: '',
    assignedTo: '',
    scheduledDate: '',
    priority: 'Medium',
    notes: '',
    majorIssuesFaced: '',
  });
  const [errors, setErrors] = useState({});

  const { data: techData } = useQuery({
    queryKey: ['technicians'],
    queryFn: () => usersApi.getTechnicians(),
  });
  const technicians = techData?.data?.technicians || [];

  const createMutation = useMutation({
    mutationFn: (data) => srApi.create(data),
    onSuccess: (res) => {
      toast.success(`SR created: ${res.data.sr.srNumber}`);
      navigate(`/sr/${res.data.sr._id}`);
    },
    onError: (err) => {
      const msg = err.response?.data?.message || 'Failed to create SR.';
      toast.error(msg);
    },
  });

  const validate = () => {
    const errs = {};
    if (!form.customerName.trim()) errs.customerName = 'Required';
    if (!form.activityType) errs.activityType = 'Required';
    if (!form.issueDescription.trim()) errs.issueDescription = 'Required';
    if (!form.assignedTo) errs.assignedTo = 'Please select a technician';
    if (!form.scheduledDate) errs.scheduledDate = 'Required';
    return errs;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    createMutation.mutate(form);
  };

  const set = (key, val) => {
    setForm((f) => ({ ...f, [key]: val }));
    setErrors((e) => ({ ...e, [key]: '' }));
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link to="/sr" className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h1 className="page-title">Create New Service Request</h1>
          <p className="text-sm text-gray-500 mt-0.5">SR number will be auto-generated</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Customer Info */}
        <div className="card">
          <div className="card-header">
            <h2 className="font-semibold text-gray-800">Customer Information</h2>
          </div>
          <div className="card-body grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Customer Name *</label>
              <input className={`input ${errors.customerName ? 'input-error' : ''}`}
                placeholder="e.g. HFCL Ltd" value={form.customerName}
                onChange={(e) => set('customerName', e.target.value)} />
              {errors.customerName && <p className="text-red-500 text-xs mt-1">{errors.customerName}</p>}
            </div>
            <div>
              <label className="label">Contact Person</label>
              <input className="input" placeholder="e.g. Mr. Deepak Dhiman"
                value={form.customerContact} onChange={(e) => set('customerContact', e.target.value)} />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input" placeholder="customer@email.com"
                value={form.customerEmail} onChange={(e) => set('customerEmail', e.target.value)} />
            </div>
            <div>
              <label className="label">Phone</label>
              <input className="input" placeholder="+91 XXXXX XXXXX"
                value={form.customerPhone} onChange={(e) => set('customerPhone', e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Company</label>
              <input className="input" placeholder="Company name"
                value={form.customerCompany} onChange={(e) => set('customerCompany', e.target.value)} />
            </div>
          </div>
        </div>

        {/* SR Details */}
        <div className="card">
          <div className="card-header">
            <h2 className="font-semibold text-gray-800">Service Request Details</h2>
          </div>
          <div className="card-body grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Activity Type *</label>
              <select className={`input ${errors.activityType ? 'input-error' : ''}`}
                value={form.activityType} onChange={(e) => set('activityType', e.target.value)}>
                {ACTIVITY_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select className="input" value={form.priority}
                onChange={(e) => set('priority', e.target.value)}>
                {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Assign To *</label>
              <select className={`input ${errors.assignedTo ? 'input-error' : ''}`}
                value={form.assignedTo} onChange={(e) => set('assignedTo', e.target.value)}>
                <option value="">-- Select Technician --</option>
                {technicians.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name}{t.employeeCode ? ` (${t.employeeCode})` : ''}
                  </option>
                ))}
              </select>
              {errors.assignedTo && <p className="text-red-500 text-xs mt-1">{errors.assignedTo}</p>}
            </div>
            <div>
              <label className="label">Scheduled Date *</label>
              <input type="date" className={`input ${errors.scheduledDate ? 'input-error' : ''}`}
                value={form.scheduledDate} onChange={(e) => set('scheduledDate', e.target.value)} />
              {errors.scheduledDate && <p className="text-red-500 text-xs mt-1">{errors.scheduledDate}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className="label">Issue Description *</label>
              <textarea rows={3} className={`input resize-none ${errors.issueDescription ? 'input-error' : ''}`}
                placeholder="Describe the issue in detail..."
                value={form.issueDescription} onChange={(e) => set('issueDescription', e.target.value)} />
              {errors.issueDescription && <p className="text-red-500 text-xs mt-1">{errors.issueDescription}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className="label">Notes / Additional Info</label>
              <textarea rows={2} className="input resize-none" placeholder="Any additional notes..."
                value={form.notes} onChange={(e) => set('notes', e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Major Issues Faced</label>
              <textarea rows={2} className="input resize-none" placeholder="Document any major issues..."
                value={form.majorIssuesFaced} onChange={(e) => set('majorIssuesFaced', e.target.value)} />
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex gap-3 justify-end">
          <Link to="/sr" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
            {createMutation.isPending ? (
              <><Loader2 size={16} className="animate-spin" /> Creating...</>
            ) : (
              <><Save size={16} /> Create SR</>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
