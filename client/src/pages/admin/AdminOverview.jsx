import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { downloadEnquiriesCsv, downloadOverviewPdf } from '../../utils/adminDownload';
import { useToast } from '../../context/ToastContext';
import {
  Users,
  Inbox,
  Clock,
  ArrowRight,
  Download,
  FileText,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Ban,
  TrendingUp,
  Wallet
} from 'lucide-react';

export const AdminOverview = () => {
  const { isBroker, user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentEnquiries, setRecentEnquiries] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  useEffect(() => {
    fetchStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/dashboard');
      if (res.success && res.data) {
        setStats(res.data.stats);
        setRecentEnquiries(res.data.recentEnquiries || []);
        setRecentLogs(res.data.recentLogs || []);
      }
    } catch (err) {
      addToast(err.message || 'Error fetching admin metrics', 'error');
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.patch(`/admin/enquiries/${id}/status`, { status });
      addToast(`Enquiry status updated to ${status}`, 'success');
      fetchStats();
    } catch (err) {
      addToast(err.message || 'Failed to update status', 'error');
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center text-slate-500 font-semibold text-sm">
        Loading Executive Metrics...
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto md:h-full flex flex-col gap-4">
      {/* Broker Clean Mobile View (Matches User-Side Systematic White Cards, Spacious & No Table Overflow) */}
      {isBroker && (
        <div className="md:hidden space-y-4">
          {/* Compact White Broker Identity Strip */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                  Broker Account
                </span>
              </div>
              <p className="text-base font-extrabold text-navy-950 font-mono tracking-tight mt-0.5 truncate">
                ID: {user?.managed_broker_code || user?.client_code || 'BROKER'}
              </p>
              <p className="text-[11px] font-medium text-slate-500 truncate">
                {user?.email || (user?.mobile_number ? `+91 ${user.mobile_number}` : 'Partner Desk')}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await downloadEnquiriesCsv();
                    addToast('Enquiries CSV downloaded', 'success');
                  } catch (err) {
                    addToast(err.message || 'CSV export failed', 'error');
                  }
                }}
                className="p-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 active:scale-95 transition-all"
                title="Export CSV"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    downloadOverviewPdf({ stats, recentEnquiries });
                    addToast('Overview report PDF downloaded', 'success');
                  } catch (err) {
                    addToast(err.message || 'PDF export failed', 'error');
                  }
                }}
                className="p-2.5 rounded-xl bg-slate-100 text-rose-600 hover:bg-slate-200 active:scale-95 transition-all"
                title="Export PDF"
              >
                <FileText className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 3 Quick Action Tiles */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-3 grid grid-cols-3 gap-2.5 shadow-2xs">
            <Link
              to="/admin/trades?tab=new-order"
              className="flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-slate-50 active:scale-95 transition-all"
            >
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-finblue-600 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-bold text-slate-700">New Trade</span>
            </Link>
            <Link
              to="/admin/users"
              className="flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-slate-50 active:scale-95 transition-all"
            >
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-bold text-slate-700">My Clients</span>
            </Link>
            <Link
              to="/admin/funds"
              className="flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-slate-50 active:scale-95 transition-all"
            >
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-bold text-slate-700">PayIn / Out</span>
            </Link>
          </div>

          {/* Systematic Client Summary: 4 Proper Individual Cards */}
          <div className="space-y-2.5">
            <div className="px-1 flex items-center justify-between">
              <span className="text-xs font-extrabold text-navy-950 uppercase tracking-wider">Client Summary</span>
              <Link to="/admin/users" className="text-[11px] font-bold text-finblue-600">
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/admin/users"
                className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs flex items-center justify-between gap-2 active:scale-[0.98] transition-all"
              >
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">Total Clients</p>
                  <p className="text-xl font-extrabold text-navy-950 tabular-nums mt-0.5">{stats?.totalClients || 0}</p>
                </div>
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-finblue-600 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
              </Link>

              <Link
                to="/admin/users?filter=APPROVED"
                className="bg-white rounded-2xl border border-emerald-200/80 p-3.5 shadow-2xs flex items-center justify-between gap-2 active:scale-[0.98] transition-all"
              >
                <div>
                  <p className="text-[11px] font-semibold text-emerald-700">Approved</p>
                  <p className="text-xl font-extrabold text-emerald-600 tabular-nums mt-0.5">{stats?.approvedClients || 0}</p>
                </div>
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </Link>

              <Link
                to="/admin/users?filter=PENDING"
                className="bg-white rounded-2xl border border-amber-200/80 p-3.5 shadow-2xs flex items-center justify-between gap-2 active:scale-[0.98] transition-all"
              >
                <div>
                  <p className="text-[11px] font-semibold text-amber-700">Pending</p>
                  <p className="text-xl font-extrabold text-amber-600 tabular-nums mt-0.5">{stats?.pendingClients || 0}</p>
                </div>
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
              </Link>

              <Link
                to="/admin/users?filter=BLOCKED"
                className="bg-white rounded-2xl border border-rose-200/80 p-3.5 shadow-2xs flex items-center justify-between gap-2 active:scale-[0.98] transition-all"
              >
                <div>
                  <p className="text-[11px] font-semibold text-rose-700">Blocked / Rej</p>
                  <p className="text-xl font-extrabold text-rose-600 tabular-nums mt-0.5">
                    {(stats?.blockedClients || 0) + (stats?.rejectedClients || 0)}
                  </p>
                </div>
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <Ban className="w-4 h-4" />
                </div>
              </Link>
            </div>
          </div>

          {/* Compact 3-Column Desk Stats Strip */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 grid grid-cols-3 divide-x divide-slate-100 text-center shadow-2xs">
            <div className="px-2">
              <p className="text-[10px] font-semibold text-slate-400 uppercase">Pending Funds</p>
              <p className="text-base font-extrabold text-finblue-600 tabular-nums mt-1">{stats?.pendingFundRequests || 0}</p>
            </div>
            <div className="px-2">
              <p className="text-[10px] font-semibold text-slate-400 uppercase">New Enquiries</p>
              <p className="text-base font-extrabold text-amber-600 tabular-nums mt-1">{stats?.newEnquiries || 0}</p>
            </div>
            <div className="px-2">
              <p className="text-[10px] font-semibold text-slate-400 uppercase">Active Demat</p>
              <p className="text-base font-extrabold text-emerald-600 tabular-nums mt-1">{stats?.activeDemat || 0}</p>
            </div>
          </div>

          {/* Mobile-Friendly Latest Enquiries List (No Wide Table) */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <span className="text-xs font-extrabold text-navy-950 flex items-center gap-1.5">
                <Inbox className="w-3.5 h-3.5 text-finblue-600" />
                Latest Enquiries
              </span>
              <Link to="/admin/enquiries" className="text-[11px] font-bold text-finblue-600">
                View All ({stats?.totalEnquiries || 0}) →
              </Link>
            </div>
            {recentEnquiries.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">No enquiries assigned yet.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentEnquiries.slice(0, 4).map((enq) => (
                  <div key={`mob-enq-${enq.id}`} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-finblue-700 tabular-nums">{enq.reference_id}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                            enq.enquiry_type === 'BUY'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {enq.enquiry_type}
                        </span>
                        <span className="text-xs font-bold text-navy-950">{enq.stock_symbol}</span>
                      </div>
                      <p className="text-[11.5px] text-slate-500 truncate">{enq.full_name}</p>
                    </div>
                    <select
                      value={enq.status}
                      onChange={(e) => updateStatus(enq.id, e.target.value)}
                      className="admin-input rounded-lg text-[11px] font-semibold text-slate-800 py-1.5 px-2 shrink-0"
                    >
                      <option value="NEW">NEW</option>
                      <option value="CONTACTED">CONTACTED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compact Top Executive Action Strip (Desktop for Broker, Always for Admin) */}
      <div className={`${isBroker ? 'hidden md:flex' : 'flex'} bg-gradient-to-r from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white rounded-xl px-5 py-4 shadow-sm border border-finblue-500/20 flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0`}>
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-blue-300">
            GrowSmart Operations Control
          </p>
          <h1 className="text-base sm:text-lg font-semibold tracking-tight mt-0.5">
            Platform Summary &amp; Live Desk Queue
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={async () => {
              try {
                await downloadEnquiriesCsv();
                addToast('Enquiries CSV downloaded', 'success');
              } catch (err) {
                addToast(err.message || 'CSV export failed', 'error');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-finblue-600 hover:bg-finblue-500 text-white font-semibold text-xs shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                downloadOverviewPdf({ stats, recentEnquiries });
                addToast('Overview report PDF downloaded', 'success');
              } catch (err) {
                addToast(err.message || 'PDF export failed', 'error');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-rose-300" /> Export PDF
          </button>
        </div>
      </div>

      {/* Primary Client Status KPI Row: 1. Total Client, 2. Approved, 3. Pending, 4. Reject, 5. Blocked */}
      <div className={`${isBroker ? 'hidden md:grid' : 'grid'} grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 shrink-0`}>
        <Link
          to="/admin/users"
          className="admin-card p-4 hover:shadow-md hover:border-finblue-300 hover:-translate-y-0.5 transition-all cursor-pointer block"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">1. Total Client</span>
            <Users className="w-4 h-4 text-finblue-600" />
          </div>
          <p className="text-2xl font-bold text-navy-950 mt-1.5 tabular-nums">{stats?.totalClients || 0}</p>
          <span className="text-[11.5px] font-medium text-slate-500">All registered clients</span>
        </Link>

        <Link
          to="/admin/users?filter=APPROVED"
          className="admin-card p-4 border-emerald-200/90 hover:shadow-md hover:border-emerald-400 hover:-translate-y-0.5 transition-all cursor-pointer block"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">2. Approved</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-600 mt-1.5 tabular-nums">{stats?.approvedClients || 0}</p>
          <span className="text-[11.5px] text-emerald-700 font-medium">Verified &amp; active</span>
        </Link>

        <Link
          to="/admin/users?filter=PENDING"
          className="admin-card p-4 border-amber-300/80 hover:shadow-md hover:border-amber-400 hover:-translate-y-0.5 transition-all cursor-pointer block"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">3. Pending</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-amber-600 mt-1.5 tabular-nums">{stats?.pendingClients || 0}</p>
          <span className="text-[11.5px] text-amber-700 font-medium">Awaiting approval</span>
        </Link>

        <Link
          to="/admin/users?filter=REJECTED"
          className="admin-card p-4 border-orange-200/90 hover:shadow-md hover:border-orange-400 hover:-translate-y-0.5 transition-all cursor-pointer block"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-orange-700 uppercase tracking-wider">4. Reject</span>
            <XCircle className="w-4 h-4 text-orange-600" />
          </div>
          <p className="text-2xl font-bold text-orange-600 mt-1.5 tabular-nums">{stats?.rejectedClients || 0}</p>
          <span className="text-[11.5px] text-orange-700 font-medium">KYC rejected</span>
        </Link>

        <Link
          to="/admin/users?filter=BLOCKED"
          className="admin-card p-4 border-rose-200/90 hover:shadow-md hover:border-rose-400 hover:-translate-y-0.5 transition-all cursor-pointer block col-span-2 sm:col-span-1"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider">5. Blocked</span>
            <Ban className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold text-rose-600 mt-1.5 tabular-nums">{stats?.blockedClients || 0}</p>
          <span className="text-[11.5px] text-rose-700 font-medium">Blocked accounts</span>
        </Link>
      </div>

      {/* Secondary Operations Strip (Non-clickable) */}
      <div className={`${isBroker ? 'hidden md:grid' : 'grid'} grid-cols-2 sm:grid-cols-4 gap-3 shrink-0`}>
        <div className="admin-card px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Pending PayIn/Out</p>
            <p className="text-lg font-bold text-finblue-600 tabular-nums mt-0.5">{stats?.pendingFundRequests || 0}</p>
          </div>
          <Wallet className="w-4 h-4 text-finblue-600" />
        </div>
        <div className="admin-card px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">New Enquiries</p>
            <p className="text-lg font-bold text-navy-950 tabular-nums mt-0.5">{stats?.newEnquiries || 0}</p>
          </div>
          <Inbox className="w-4 h-4 text-indigo-600" />
        </div>
        <div className="admin-card px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Active Equities</p>
            <p className="text-lg font-bold text-navy-950 tabular-nums mt-0.5">{stats?.totalStocks || 0}</p>
          </div>
          <TrendingUp className="w-4 h-4 text-emerald-600" />
        </div>
        <div className="admin-card px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Support Inbox</p>
            <p className="text-lg font-bold text-navy-950 tabular-nums mt-0.5">{stats?.newMessages || 0}</p>
          </div>
          <MessageSquare className="w-4 h-4 text-blue-600" />
        </div>
      </div>

      {/* Main Split Workspace (Desktop for Broker, Always for Admin) */}
      <div className={`${isBroker ? 'hidden md:grid' : 'grid'} grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0`}>
        {/* Left: Latest Broker Enquiries */}
        <div className="lg:col-span-8 admin-card p-4 sm:p-5 flex flex-col min-h-0">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
            <h2 className="text-sm font-semibold text-navy-950 flex items-center gap-2">
              <Inbox className="w-4 h-4 text-finblue-600" />
              Latest Broker Enquiries
            </h2>
            <Link to="/admin/enquiries" className="text-xs font-semibold text-finblue-600 hover:underline flex items-center gap-1">
              View All ({stats?.totalEnquiries || 0}) <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Mobile Card View (< md) */}
          <div className="md:hidden space-y-2.5 mt-3">
            {recentEnquiries.slice(0, 5).map((enq) => (
              <div key={`mob-ov-${enq.id}`} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[11px] font-bold text-finblue-700 tabular-nums">{enq.reference_id}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-semibold text-[10px] ${
                        enq.enquiry_type === 'BUY'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {enq.enquiry_type}
                    </span>
                  </div>
                  <span className="font-bold text-xs text-navy-950">{enq.stock_symbol}</span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                  <span className="text-xs text-slate-600 truncate">{enq.full_name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={enq.status}
                      onChange={(e) => updateStatus(enq.id, e.target.value)}
                      className="admin-input rounded-lg text-[11px] font-semibold text-slate-800 py-1 px-2"
                    >
                      <option value="NEW">NEW</option>
                      <option value="CONTACTED">CONTACTED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                    <Link to="/admin/enquiries" className="text-xs text-finblue-600 font-semibold hover:underline">
                      Manage
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto flex-1 mt-2">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[10.5px]">
                  <th className="py-2.5 px-3">Ticket ID</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Security</th>
                  <th className="py-2.5 px-3">Client</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentEnquiries.slice(0, 5).map((enq) => (
                  <tr key={enq.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-finblue-700 whitespace-nowrap tabular-nums">{enq.reference_id}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-md font-semibold text-[10px] ${
                          enq.enquiry_type === 'BUY'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {enq.enquiry_type}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-navy-950">{enq.stock_symbol}</td>
                    <td className="py-2.5 px-3 text-slate-600 truncate max-w-[150px]">{enq.full_name}</td>
                    <td className="py-2.5 px-3">
                      <select
                        value={enq.status}
                        onChange={(e) => updateStatus(enq.id, e.target.value)}
                        className="admin-input rounded-lg text-[11px] font-semibold text-slate-800 py-1 px-2"
                      >
                        <option value="NEW">NEW</option>
                        <option value="CONTACTED">CONTACTED</option>
                        <option value="CLOSED">CLOSED</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <Link to="/admin/enquiries" className="text-finblue-600 font-semibold hover:underline">
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Audit Log Stream */}
        <div className="lg:col-span-4 admin-card p-4 sm:p-5 flex flex-col min-h-0">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
            <h2 className="text-sm font-semibold text-navy-950 flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500" />
              Recent Audit Stream
            </h2>
            <Link to="/admin/logs" className="text-xs font-semibold text-finblue-600 hover:underline">
              Full Logs →
            </Link>
          </div>

          <div className="space-y-2.5 mt-3 overflow-y-auto flex-1 pr-0.5 text-xs">
            {recentLogs.slice(0, 4).map((log) => (
              <div key={log.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="flex justify-between items-center text-[10.5px] tabular-nums">
                  <span className="font-semibold text-finblue-700">{log.action}</span>
                  <span className="text-slate-400">{new Date(log.created_at).toLocaleTimeString()}</span>
                </div>
                <p className="text-slate-700 font-medium line-clamp-1">{log.details}</p>
                <div className="text-[10.5px] text-slate-400">
                  {log.admin_name || 'System'} · {log.ip_address}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
