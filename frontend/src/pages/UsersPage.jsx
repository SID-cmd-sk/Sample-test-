// frontend/src/pages/UsersPage.jsx
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usersApi } from '../api/index.js';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import {
  Plus, Edit, Trash2, Loader2, X, User,
  Shield, RefreshCw, CheckCircle
} from 'lucide-react';

const ROLES = ['technician', 'admin'];

const UserFormModal = ({ user: editUser, onClose, onSaved }) => {
  const isEdit = !!editUser;
  const [form, setForm] = useState({
    name: editUser?.name || '',
    email: editUser?.email || '',
    password: '',
    role: editUser?.role || 'technician',
    employeeCode: editUser?.employeeCode || '',
    phone: editUser?.phone || '',
  });
  const [errors, setErrors] = useState({});

  const mutation = useMutation({
    mutationFn: (data) => isEdit ? usersApi.update(editUser._id, data) : usersApi.create(data),
    onSuccess: () => {
      toast.success(isEdit ? 'User updated!' : 'User created!');
      onSaved();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed.'),
  });

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Required';
    if (!form.email.trim()) errs.email = 'Required';
    if (!isEdit && !form.password) errs.password = 'Required for new user';
    if (!isEdit && form.password && form.password.length < 6) errs.password = 'Min 6 characters';
    return errs;
  };

  const handleSubmit = () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    const data = { ...form };
    if (isEdit && !data.password) delete data.password;
    mutation.mutate(data);
  };

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })); };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-bold text-gray-900">{isEdit ? 'Edit User' : 'Create New User'}</h2>
          <button onClick={onClose}><X size={20} className="text-gray-400" /></button>
        </div>
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">Full Name *</label>
              <input className={`input ${errors.name ? 'input-error' : ''}`}
                value={form.name} onChange={(e) => set('name', e.target.value)} />
              {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
            </div>
            <div className="col-span-2">
              <label className="label">Email *</label>
              <input type="email" className={`input ${errors.email ? 'input-error' : ''}`}
                value={form.email} onChange={(e) => set('email', e.target.value)} />
              {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
            </div>
            <div className="col-span-2">
              <label className="label">{isEdit ? 'New Password (leave blank to keep)' : 'Password *'}</label>
              <input type="password" className={`input ${errors.password ? 'input-error' : ''}`}
                placeholder={isEdit ? '(unchanged)' : 'Min 6 characters'}
                value={form.password} onChange={(e) => set('password', e.target.value)} />
              {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
            </div>
            <div>
              <label className="label">Role</label>
              <select className="input" value={form.role} onChange={(e) => set('role', e.target.value)}>
                {ROLES.map((r) => <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Employee Code</label>
              <input className="input" placeholder="e.g. EMP001"
                value={form.employeeCode} onChange={(e) => set('employeeCode', e.target.value)} />
            </div>
            <div className="col-span-2">
              <label className="label">Phone</label>
              <input className="input" placeholder="+91 XXXXX XXXXX"
                value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            </div>
          </div>
        </div>
        <div className="p-6 border-t border-gray-100 flex gap-3 justify-end">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={handleSubmit} disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
            {isEdit ? 'Save Changes' : 'Create User'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default function UsersPage() {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState(null); // null | 'create' | user object
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.getAll(),
  });
  const users = data?.data?.users || [];

  const deleteMutation = useMutation({
    mutationFn: (id) => usersApi.delete(id),
    onSuccess: () => {
      toast.success('User deactivated.');
      setDeleteConfirm(null);
      queryClient.invalidateQueries(['users']);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed.'),
  });

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Manage Users</h1>
          <p className="text-sm text-gray-500 mt-1">{users.length} active users</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => refetch()}>
            <RefreshCw size={16} />
          </button>
          <button className="btn-primary" onClick={() => setModal('create')}>
            <Plus size={16} /> Add User
          </button>
        </div>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : (
          <div className="table-container rounded-none border-0">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Employee Code</th>
                  <th>Role</th>
                  <th>Phone</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center text-gray-400 py-10">No users found.</td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u._id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                            <span className="text-blue-700 text-xs font-bold">
                              {u.name?.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <span className="font-medium text-gray-900 text-sm">{u.name}</span>
                        </div>
                      </td>
                      <td className="text-sm text-gray-600">{u.email}</td>
                      <td className="font-mono text-xs text-gray-500">{u.employeeCode || '—'}</td>
                      <td>
                        <span className={`badge ${u.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                          {u.role === 'admin' ? <Shield size={10} className="mr-1" /> : <User size={10} className="mr-1" />}
                          {u.role}
                        </span>
                      </td>
                      <td className="text-sm text-gray-500">{u.phone || '—'}</td>
                      <td className="text-xs text-gray-400">
                        {format(new Date(u.createdAt), 'dd MMM yyyy')}
                      </td>
                      <td>
                        <div className="flex gap-2">
                          <button
                            className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-500 transition-colors"
                            onClick={() => setModal(u)}
                          >
                            <Edit size={15} />
                          </button>
                          <button
                            className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 transition-colors"
                            onClick={() => setDeleteConfirm(u)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      {modal && (
        <UserFormModal
          user={modal === 'create' ? null : modal}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); queryClient.invalidateQueries(['users']); }}
        />
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <h2 className="font-bold text-gray-900 mb-2">Deactivate User?</h2>
            <p className="text-gray-600 text-sm mb-5">
              Deactivating <strong>{deleteConfirm.name}</strong> will prevent them from logging in.
              Their data will be preserved.
            </p>
            <div className="flex gap-3 justify-end">
              <button className="btn-secondary" onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button
                className="btn-danger"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteConfirm._id)}
              >
                {deleteMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                Deactivate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
