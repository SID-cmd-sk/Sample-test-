// frontend/src/pages/SRListPage.jsx
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { srApi, exportApi, downloadBlob } from '../api/index.js';
import { useAuth } from '../store/AuthContext.jsx';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import {
  Plus, Search, Filter, Download, RefreshCw,
  Eye, ChevronLeft, ChevronRight, FileText
} from 'lucide-react';

const STATUS_OPTIONS = ['', 'Open', 'In Progress', 'Completed', 'Cancelled'];
const ACTIVITY_TYPES = ['', 'Installation', 'Repair', 'Maintenance', 'Training', 'Others'];

const StatusBadge = ({ status }) => {
  const classes = {
    Open: 'badge-open',
    'In Progress': 'badge-progress',
    Completed: 'badge-completed',
    Cancelled: 'badge-cancelled',
  };
  return <span className={classes[status] || 'badge bg-gray-100 text-gray-700'}>{status}</span>;
};

const PriorityBadge = ({ priority }) => {
  const classes = {
    Low: 'bg-gray-100 text-gray-600',
    Medium: 'bg-blue-100 text-blue-700',
    High: 'bg-orange-100 text-orange-700',
    Critical: 'bg-red-100 text-red-700',
  };
  return (
    <span className={`badge ${classes[priority] || ''}`}>{priority}</span>
  );
};

export default function SRListPage() {
  const { isAdmin } = useAuth();
  const [filters, setFilters] = useState({
    status: '', search: '', startDate: '', endDate: '', page: 1,
  });
  const [showFilters, setShowFilters] = useState(false);
  const [exporting, setExporting] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['srs', filters],
    queryFn: () => srApi.getAll({
      status: filters.status || undefined,
      search: filters.search || undefined,
      startDate: filters.startDate || undefined,
      endDate: filters.endDate || undefined,
      page: filters.page,
      limit: 15,
    }),
    keepPreviousData: true,
  });

  const srs = data?.data?.srs || [];
  const totalPages = data?.data?.totalPages || 1;
  const total = data?.data?.total || 0;

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await exportApi.exportSRs({
        status: filters.status || undefined,
        startDate: filters.startDate || undefined,
        endDate: filters.endDate || undefined,
        format: 'xlsx',
      });
      downloadBlob(res.data, `service_requests_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
      toast.success('Export downloaded!');
    } catch {
      toast.error('Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const updateFilter = (key, val) => setFilters((f) => ({ ...f, [key]: val, page: 1 }));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Service Requests</h1>
          <p className="text-gray-500 text-sm mt-1">{total} total records</p>
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <>
              <button
                onClick={handleExport}
                disabled={exporting}
                className="btn-secondary"
              >
                <Download size={16} />
                {exporting ? 'Exporting...' : 'Export'}
              </button>
              <Link to="/sr/create" className="btn-primary">
                <Plus size={16} /> New SR
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Search + Filter bar */}
      <div className="card p-4 space-y-3">
        <div className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search SR number, customer..."
              className="input pl-9"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
            />
          </div>
          <select
            className="input w-40"
            value={filters.status}
            onChange={(e) => updateFilter('status', e.target.value)}
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s || 'All Statuses'}</option>
            ))}
          </select>
          <button
            className="btn-secondary"
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter size={16} /> {showFilters ? 'Hide' : 'More Filters'}
          </button>
          <button className="btn-secondary" onClick={() => refetch()}>
            <RefreshCw size={16} />
          </button>
        </div>

        {showFilters && (
          <div className="flex gap-3 flex-wrap pt-2 border-t border-gray-100">
            <div>
              <label className="label text-xs">From Date</label>
              <input
                type="date"
                className="input w-40"
                value={filters.startDate}
                onChange={(e) => updateFilter('startDate', e.target.value)}
              />
            </div>
            <div>
              <label className="label text-xs">To Date</label>
              <input
                type="date"
                className="input w-40"
                value={filters.endDate}
                onChange={(e) => updateFilter('endDate', e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <button
                className="btn-secondary text-xs"
                onClick={() => setFilters({ status: '', search: '', startDate: '', endDate: '', page: 1 })}
              >
                Clear Filters
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : srs.length === 0 ? (
          <div className="text-center py-16">
            <FileText size={40} className="text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">No service requests found.</p>
            {isAdmin && (
              <Link to="/sr/create" className="btn-primary mt-4 inline-flex">
                <Plus size={16} /> Create First SR
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="table-container rounded-none border-0">
              <table className="table">
                <thead>
                  <tr>
                    <th>SR Number</th>
                    <th>Customer</th>
                    <th>Activity</th>
                    <th>Technician</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Scheduled</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {srs.map((sr) => (
                    <tr key={sr._id}>
                      <td>
                        <span className="font-mono text-sm font-semibold text-blue-700">
                          {sr.srNumber}
                        </span>
                      </td>
                      <td>
                        <div className="font-medium text-gray-900 text-sm">{sr.customerName}</div>
                        {sr.customerEmail && (
                          <div className="text-xs text-gray-400">{sr.customerEmail}</div>
                        )}
                      </td>
                      <td className="text-sm text-gray-600">{sr.activityType}</td>
                      <td>
                        <div className="text-sm text-gray-700">{sr.assignedTo?.name || '—'}</div>
                        {sr.assignedTo?.employeeCode && (
                          <div className="text-xs text-gray-400 font-mono">{sr.assignedTo.employeeCode}</div>
                        )}
                      </td>
                      <td><PriorityBadge priority={sr.priority} /></td>
                      <td><StatusBadge status={sr.status} /></td>
                      <td className="text-xs text-gray-500">
                        {sr.scheduledDate ? format(new Date(sr.scheduledDate), 'dd MMM yyyy') : '—'}
                      </td>
                      <td>
                        <Link
                          to={`/sr/${sr._id}`}
                          className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 text-sm font-medium"
                        >
                          <Eye size={15} /> View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  Page {filters.page} of {totalPages}
                </p>
                <div className="flex gap-2">
                  <button
                    className="btn-secondary btn-sm"
                    disabled={filters.page === 1}
                    onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    className="btn-secondary btn-sm"
                    disabled={filters.page === totalPages}
                    onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
