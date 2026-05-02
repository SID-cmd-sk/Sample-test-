// frontend/src/pages/DashboardPage.jsx
import { useQuery } from '@tanstack/react-query';
import { srApi } from '../api/index.js';
import { useAuth } from '../store/AuthContext.jsx';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import {
  FileText, CheckCircle, Clock, AlertTriangle,
  TrendingUp, Users, ArrowRight, Plus
} from 'lucide-react';
import { format } from 'date-fns';

const STATUS_COLORS = {
  Open: '#3b82f6',
  'In Progress': '#f59e0b',
  Completed: '#10b981',
  Cancelled: '#6b7280',
};

const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'];

const StatusBadge = ({ status }) => {
  const classes = {
    Open: 'badge-open',
    'In Progress': 'badge-progress',
    Completed: 'badge-completed',
    Cancelled: 'badge-cancelled',
  };
  return <span className={classes[status] || 'badge'}>{status}</span>;
};

// ─── Technician Dashboard (simpler view) ─────────────────────────────────────
const TechnicianDashboard = () => {
  const { user } = useAuth();
  const { data: mySRs } = useQuery({
    queryKey: ['my-srs'],
    queryFn: () => srApi.getAll({ status: 'Open' }),
  });

  const openSRs = mySRs?.data?.srs || [];

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {user?.name} 👋</h1>
          <p className="text-gray-500 text-sm mt-1">{format(new Date(), 'EEEE, dd MMMM yyyy')}</p>
        </div>
        <Link to="/daily-report" className="btn-primary">
          <FileText size={16} /> Send Daily Report
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="stat-card">
          <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center flex-shrink-0">
            <FileText size={22} className="text-blue-600" />
          </div>
          <div>
            <p className="text-gray-500 text-sm">Open SRs</p>
            <p className="text-2xl font-bold text-gray-900">{openSRs.length}</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center flex-shrink-0">
            <CheckCircle size={22} className="text-green-600" />
          </div>
          <div>
            <p className="text-gray-500 text-sm">Log Today's Activities</p>
            <Link to="/activities" className="text-blue-600 text-sm font-medium hover:underline flex items-center gap-1 mt-1">
              Go to Activities <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>

      {/* Open SRs list */}
      <div className="card">
        <div className="card-header">
          <h2 className="font-semibold text-gray-900">Your Open Service Requests</h2>
          <Link to="/sr" className="text-sm text-blue-600 hover:underline">View all</Link>
        </div>
        <div className="divide-y divide-gray-100">
          {openSRs.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">No open SRs assigned to you.</p>
          ) : (
            openSRs.slice(0, 5).map((sr) => (
              <Link
                key={sr._id}
                to={`/sr/${sr._id}`}
                className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
              >
                <div>
                  <p className="font-medium text-sm text-gray-900">{sr.srNumber}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{sr.customerName}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={sr.status} />
                  <ArrowRight size={16} className="text-gray-400" />
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// ─── Admin Dashboard ──────────────────────────────────────────────────────────
const AdminDashboard = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => srApi.getDashboardStats(),
    refetchInterval: 60000, // Refresh every minute
  });

  const stats = data?.data?.stats;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const statCards = [
    { label: 'Total SRs', value: stats?.totalSRs || 0, icon: FileText, color: 'blue', bg: 'bg-blue-100', iconColor: 'text-blue-600' },
    { label: 'Completed Today', value: stats?.completedToday || 0, icon: CheckCircle, color: 'green', bg: 'bg-green-100', iconColor: 'text-green-600' },
    { label: 'Completed This Week', value: stats?.completedThisWeek || 0, icon: TrendingUp, color: 'amber', bg: 'bg-amber-100', iconColor: 'text-amber-600' },
    { label: 'Completed This Month', value: stats?.completedThisMonth || 0, icon: Clock, color: 'purple', bg: 'bg-purple-100', iconColor: 'text-purple-600' },
  ];

  const statusData = (stats?.statusBreakdown || []).map((s) => ({
    name: s._id,
    value: s.count,
    fill: STATUS_COLORS[s._id] || '#6b7280',
  }));

  const activityTypeData = (stats?.activityTypeBreakdown || []).map((a) => ({
    name: a._id,
    count: a.count,
  }));

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="text-gray-500 text-sm mt-1">{format(new Date(), 'EEEE, dd MMMM yyyy')}</p>
        </div>
        <Link to="/sr/create" className="btn-primary">
          <Plus size={16} /> New SR
        </Link>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div key={card.label} className="stat-card">
            <div className={`w-12 h-12 rounded-xl ${card.bg} flex items-center justify-center flex-shrink-0`}>
              <card.icon size={22} className={card.iconColor} />
            </div>
            <div>
              <p className="text-gray-500 text-sm">{card.label}</p>
              <p className="text-2xl font-bold text-gray-900">{card.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status Pie Chart */}
        <div className="card">
          <div className="card-header">
            <h2 className="font-semibold text-gray-900">SR Status Breakdown</h2>
          </div>
          <div className="card-body">
            {statusData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={index} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [value, name]} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-gray-400 text-center py-10 text-sm">No data yet</p>
            )}
          </div>
        </div>

        {/* Activity Type Bar Chart */}
        <div className="card">
          <div className="card-header">
            <h2 className="font-semibold text-gray-900">Activity Type Distribution</h2>
          </div>
          <div className="card-body">
            {activityTypeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={activityTypeData}>
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-gray-400 text-center py-10 text-sm">No data yet</p>
            )}
          </div>
        </div>
      </div>

      {/* Technician Performance */}
      <div className="card">
        <div className="card-header">
          <h2 className="font-semibold text-gray-900">Technician Performance</h2>
          <Link to="/users" className="text-sm text-blue-600 hover:underline">Manage Users</Link>
        </div>
        <div className="table-container rounded-none border-0">
          <table className="table">
            <thead>
              <tr>
                <th>Technician</th>
                <th>Employee Code</th>
                <th>Total SRs</th>
                <th>Completed</th>
                <th>Completion Rate</th>
              </tr>
            </thead>
            <tbody>
              {(stats?.techPerformance || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-gray-400 py-8">No data yet</td>
                </tr>
              ) : (
                (stats?.techPerformance || []).map((tech) => (
                  <tr key={tech._id}>
                    <td className="font-medium text-gray-900">{tech.name}</td>
                    <td className="text-gray-500 font-mono text-xs">{tech.employeeCode || '—'}</td>
                    <td>{tech.total}</td>
                    <td>
                      <span className="text-green-600 font-medium">{tech.completed}</span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-gray-100 rounded-full h-1.5 max-w-24">
                          <div
                            className="bg-green-500 h-1.5 rounded-full"
                            style={{ width: `${tech.total ? (tech.completed / tech.total) * 100 : 0}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-500">
                          {tech.total ? Math.round((tech.completed / tech.total) * 100) : 0}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent SRs */}
      <div className="card">
        <div className="card-header">
          <h2 className="font-semibold text-gray-900">Recent Service Requests</h2>
          <Link to="/sr" className="text-sm text-blue-600 hover:underline">View all</Link>
        </div>
        <div className="table-container rounded-none border-0">
          <table className="table">
            <thead>
              <tr>
                <th>SR Number</th>
                <th>Customer</th>
                <th>Technician</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {(stats?.recentSRs || []).map((sr) => (
                <tr key={sr._id}>
                  <td>
                    <Link to={`/sr/${sr._id}`} className="font-mono text-sm text-blue-600 hover:underline font-medium">
                      {sr.srNumber}
                    </Link>
                  </td>
                  <td className="text-gray-700">{sr.customerName}</td>
                  <td className="text-gray-500">{sr.assignedTo?.name || '—'}</td>
                  <td><StatusBadge status={sr.status} /></td>
                  <td className="text-gray-500 text-xs">{format(new Date(sr.createdAt), 'dd MMM yyyy')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default function DashboardPage() {
  const { isAdmin } = useAuth();
  return isAdmin ? <AdminDashboard /> : <TechnicianDashboard />;
}
