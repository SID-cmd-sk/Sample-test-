// frontend/src/pages/ProfilePage.jsx
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { authApi, usersApi } from '../api/index.js';
import { useAuth } from '../store/AuthContext.jsx';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { User, Lock, Mail, Eye, EyeOff, Loader2, Save, Link as LinkIcon } from 'lucide-react';
import api from '../api/client.js';

export default function ProfilePage() {
  const { user, refetchUser } = useAuth();
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
  });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showPw, setShowPw] = useState(false);
  const [pwErrors, setPwErrors] = useState({});

  const updateMutation = useMutation({
    mutationFn: (data) => usersApi.update(user._id, data),
    onSuccess: () => { toast.success('Profile updated!'); refetchUser(); },
    onError: (err) => toast.error(err.response?.data?.message || 'Update failed.'),
  });

  const pwMutation = useMutation({
    mutationFn: (data) => authApi.changePassword(data),
    onSuccess: () => {
      toast.success('Password changed!');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Password change failed.'),
  });

  const validatePw = () => {
    const errs = {};
    if (!pwForm.currentPassword) errs.currentPassword = 'Required';
    if (!pwForm.newPassword) errs.newPassword = 'Required';
    else if (pwForm.newPassword.length < 6) errs.newPassword = 'Min 6 characters';
    if (pwForm.newPassword !== pwForm.confirmPassword) errs.confirmPassword = "Passwords don't match";
    return errs;
  };

  const handlePwSubmit = () => {
    const errs = validatePw();
    if (Object.keys(errs).length > 0) { setPwErrors(errs); return; }
    pwMutation.mutate({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword });
  };

  const connectMicrosoft = async () => {
    try {
      const res = await api.get('/auth/microsoft');
      window.location.href = res.data.authUrl;
    } catch {
      toast.error('Microsoft OAuth not configured. Check .env settings.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="page-header">
        <h1 className="page-title">My Profile</h1>
      </div>

      {/* Avatar + basic info */}
      <div className="card p-6 flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center flex-shrink-0 shadow-md">
          <span className="text-white text-2xl font-bold">
            {user?.name?.charAt(0).toUpperCase()}
          </span>
        </div>
        <div>
          <p className="text-xl font-bold text-gray-900">{user?.name}</p>
          <p className="text-gray-500 text-sm">{user?.email}</p>
          <div className="flex items-center gap-2 mt-1.5">
            <span className={`badge ${user?.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
              {user?.role}
            </span>
            {user?.employeeCode && (
              <span className="text-xs text-gray-400 font-mono">{user.employeeCode}</span>
            )}
          </div>
        </div>
      </div>

      {/* Edit Profile */}
      <div className="card">
        <div className="card-header">
          <h2 className="font-semibold text-gray-800 flex items-center gap-2">
            <User size={18} className="text-blue-600" /> Profile Information
          </h2>
        </div>
        <div className="card-body space-y-4">
          <div>
            <label className="label">Full Name</label>
            <input className="input" value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Email Address</label>
            <input className="input bg-gray-50" value={user?.email} disabled />
            <p className="text-xs text-gray-400 mt-1">Email cannot be changed. Contact admin.</p>
          </div>
          <div>
            <label className="label">Phone</label>
            <input className="input" placeholder="+91 XXXXX XXXXX"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
          </div>
          <div className="flex justify-end">
            <button
              className="btn-primary"
              onClick={() => updateMutation.mutate(profileForm)}
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              Save Changes
            </button>
          </div>
        </div>
      </div>

      {/* Change Password */}
      <div className="card">
        <div className="card-header">
          <h2 className="font-semibold text-gray-800 flex items-center gap-2">
            <Lock size={18} className="text-blue-600" /> Change Password
          </h2>
        </div>
        <div className="card-body space-y-4">
          <div>
            <label className="label">Current Password</label>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                className={`input pr-10 ${pwErrors.currentPassword ? 'input-error' : ''}`}
                value={pwForm.currentPassword}
                onChange={(e) => { setPwForm({ ...pwForm, currentPassword: e.target.value }); setPwErrors({ ...pwErrors, currentPassword: '' }); }}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                onClick={() => setShowPw(!showPw)}
              >
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {pwErrors.currentPassword && <p className="text-red-500 text-xs mt-1">{pwErrors.currentPassword}</p>}
          </div>
          <div>
            <label className="label">New Password</label>
            <input
              type="password"
              className={`input ${pwErrors.newPassword ? 'input-error' : ''}`}
              placeholder="Min 6 characters"
              value={pwForm.newPassword}
              onChange={(e) => { setPwForm({ ...pwForm, newPassword: e.target.value }); setPwErrors({ ...pwErrors, newPassword: '' }); }}
            />
            {pwErrors.newPassword && <p className="text-red-500 text-xs mt-1">{pwErrors.newPassword}</p>}
          </div>
          <div>
            <label className="label">Confirm New Password</label>
            <input
              type="password"
              className={`input ${pwErrors.confirmPassword ? 'input-error' : ''}`}
              value={pwForm.confirmPassword}
              onChange={(e) => { setPwForm({ ...pwForm, confirmPassword: e.target.value }); setPwErrors({ ...pwErrors, confirmPassword: '' }); }}
            />
            {pwErrors.confirmPassword && <p className="text-red-500 text-xs mt-1">{pwErrors.confirmPassword}</p>}
          </div>
          <div className="flex justify-end">
            <button className="btn-primary" onClick={handlePwSubmit} disabled={pwMutation.isPending}>
              {pwMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
              Change Password
            </button>
          </div>
        </div>
      </div>

      {/* Microsoft Outlook Connect */}
      <div className="card">
        <div className="card-header">
          <h2 className="font-semibold text-gray-800 flex items-center gap-2">
            <Mail size={18} className="text-blue-600" /> Outlook Integration
          </h2>
        </div>
        <div className="card-body space-y-3">
          <p className="text-sm text-gray-600">
            Connect your Microsoft account to enable automatic email drafts when SRs are completed.
          </p>
          <button className="btn-secondary" onClick={connectMicrosoft}>
            <LinkIcon size={16} /> Connect Microsoft Outlook
          </button>
          <p className="text-xs text-gray-400">
            This uses Microsoft Graph API. Make sure your admin has configured Azure App Registration.
          </p>
        </div>
      </div>

      {/* Account info */}
      <div className="card p-4 bg-gray-50 text-xs text-gray-400 space-y-1">
        <p>Account created: {user?.createdAt ? format(new Date(user.createdAt), 'dd MMM yyyy') : '—'}</p>
        {user?.lastLogin && <p>Last login: {format(new Date(user.lastLogin), 'dd MMM yyyy, HH:mm')}</p>}
      </div>
    </div>
  );
}
