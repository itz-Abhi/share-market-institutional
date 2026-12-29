import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Users,
  Search,
  ShieldCheck,
  Ban,
  CheckCircle2,
  Wallet,
  CandlestickChart,
  KeyRound,
  Copy,
  Eye,
  EyeOff,
  Sparkles,
  X,
  LogIn
} from 'lucide-react';

const FILTER_TABS = [
  { id: 'ALL', label: 'Total Client' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'REJECTED', label: 'Reject' },
  { id: 'BLOCKED', label: 'Blocked' },
];

const formatINR = (val) => '₹' + Math.round(Number(val) || 0).toLocaleString('en-IN');

function generateStrongPassword() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const nums = '23456789';
  const special = '@#$%&*!';
  const pick = (s) => s[Math.floor(Math.random() * s.length)];
  return [
    pick(upper), pick(upper),
    pick(lower), pick(lower), pick(lower),
    pick(nums), pick(nums), pick(special),
    pick(lower), pick(nums)
  ].sort(() => Math.random() - 0.5).join('');
}

function generatePin6() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function classifyClient(u) {
  if (['BLOCKED', 'SUSPENDED', 'INACTIVE'].includes(u.status)) return 'BLOCKED';
  const ds = String(u.demat_status || '');
  if (ds.startsWith('Active')) return 'APPROVED';
  if (ds.startsWith('KYC Rejected')) return 'REJECTED';
  return 'PENDING';
}

export const AdminUsersPage = () => {
  const { isSuperAdmin, isBroker, impersonateClient } = useAuth();
  const navigate = useNavigate();
  const [impersonatingId, setImpersonatingId] = useState(null);
  const [users, setUsers] = useState([]);
  const [brokers, setBrokers] = useState([]);
  const [brokerFilter, setBrokerFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const activeFilter = (searchParams.get('filter') || 'ALL').toUpperCase();
  const { addToast } = useToast();

  // Reset Password / PIN Modal state
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPwdEnabled, setResetPwdEnabled] = useState(true);
  const [resetPinEnabled, setResetPinEnabled] = useState(true);
  const [newPassword, setNewPassword] = useState('');
  const [newPin, setNewPin] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(true);
  const [mustChangePwd, setMustChangePwd] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [resetDoneInfo, setResetDoneInfo] = useState(null);

  const openResetModal = (u) => {
    setResetTarget(u);
    setResetPwdEnabled(true);
    setResetPinEnabled(true);
    setNewPassword(generateStrongPassword());
    setNewPin(generatePin6());
    setShowNewPassword(true);
    setMustChangePwd(true);
    setResetDoneInfo(null);
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (!resetPwdEnabled && !resetPinEnabled) {
      addToast('Select at least Password or Security PIN to reset.', 'warning');
      return;
    }

    try {
      setResetting(true);
      const payload = {
        new_password: resetPwdEnabled ? newPassword : '',
        new_pin: resetPinEnabled ? newPin : '',
        must_change_password: mustChangePwd
      };
      const res = await api.post(`/admin/users/${resetTarget.id}/reset-credentials`, payload);
      if (res?.success) {
        addToast(res.message || 'Credentials reset successfully', 'success');
        setResetDoneInfo({
          full_name: resetTarget.full_name,
          client_code: resetTarget.client_code || `#${resetTarget.id}`,
          email: resetTarget.email,
          password: resetPwdEnabled ? newPassword : null,
          pin: resetPinEnabled ? newPin : null
        });
      }
    } catch (err) {
      addToast(err.message || 'Failed to reset credentials', 'error');
    } finally {
      setResetting(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    if (isSuperAdmin) {
      api.get('/admin/brokers')
        .then((res) => {
          if (res?.success && Array.isArray(res.data?.brokers)) {
            setBrokers(res.data.brokers);
          }
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuperAdmin]);

  const handleLoginAsClient = async (u) => {
    try {
      setImpersonatingId(u.id);
      await impersonateClient(u.id);
      addToast(`Switched to ${u.full_name}'s client panel`, 'success');
      navigate('/dashboard');
    } catch (err) {
      addToast(err.message || 'Could not log in to client panel', 'error');
    } finally {
      setImpersonatingId(null);
    }
  };

  const handleAssignBroker = async (userId, nextBrokerId) => {
    try {
      const res = await api.patch(`/admin/users/${userId}/broker`, {
        broker_id: nextBrokerId ? Number(nextBrokerId) : null
      });
      if (res?.success) {
        addToast(res.message || 'Broker updated', 'success');
        setUsers((prev) =>
          prev.map((u) =>
            u.id === userId
              ? {
                  ...u,
                  broker_id: res.data?.broker_id || null,
                  broker_code: res.data?.broker_code || null,
                  broker_name: res.data?.broker_name || null,
                }
              : u
          )
        );
      }
    } catch (err) {
      addToast(err.message || 'Failed to assign broker', 'error');
    }
  };

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/users');
      if (res.success && res.data?.users) {
        setUsers(res.data.users);
      }
    } catch (err) {
      addToast(err.message || 'Error fetching user directory', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (userId, newStatus) => {
    try {
      await api.patch(`/admin/users/${userId}/status`, { status: newStatus });
      addToast(`User account marked as ${newStatus}`, 'success');
      fetchUsers();
    } catch (err) {
      addToast(err.message || 'Failed to update user status', 'error');
    }
  };

  const counts = useMemo(() => {
    const clients = users.filter((u) => !u.roles?.includes('ADMIN') && !u.roles?.includes('BROKER'));
    return {
      ALL: clients.length,
      APPROVED: clients.filter((u) => classifyClient(u) === 'APPROVED').length,
      PENDING: clients.filter((u) => classifyClient(u) === 'PENDING').length,
      REJECTED: clients.filter((u) => classifyClient(u) === 'REJECTED').length,
      BLOCKED: clients.filter((u) => classifyClient(u) === 'BLOCKED').length,
    };
  }, [users]);

  const filtered = useMemo(() => {
    return users.filter((u) => {
      const isClient = !u.roles?.includes('ADMIN') && !u.roles?.includes('BROKER');
      if (activeFilter !== 'ALL') {
        if (!isClient) return false;
        if (classifyClient(u) !== activeFilter) return false;
      }
      if (isSuperAdmin && brokerFilter !== 'ALL') {
        if (!isClient) return false;
        if (brokerFilter === 'UNASSIGNED') {
          if (u.broker_id) return false;
        } else if (Number(u.broker_id || 0) !== Number(brokerFilter)) {
          return false;
        }
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        u.full_name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.client_code?.toLowerCase().includes(q) ||
        u.pan_number?.toLowerCase().includes(q) ||
        u.broker_code?.toLowerCase().includes(q)
      );
    });
  }, [users, activeFilter, brokerFilter, isSuperAdmin, search]);

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      <div className="admin-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-semibold text-navy-950 flex items-center gap-2">
              <Users className="w-5 h-5 text-finblue-600" />
              {isBroker ? `My Clients (${filtered.length})` : `Client & User Accounts (${filtered.length})`}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBroker
                ? 'Manage your assigned clients, balances, trades, and access status.'
                : 'Filter Approved, Pending, Rejected, or Blocked clients, manage access blocks, and open client PayIn / Payout ledgers.'}
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            {isSuperAdmin && brokers.length > 0 && (
              <select
                value={brokerFilter}
                onChange={(e) => setBrokerFilter(e.target.value)}
                className="admin-input px-2.5 py-2 text-xs font-semibold text-navy-950 w-full sm:w-40"
                title="Filter by Broker"
              >
                <option value="ALL">All Brokers</option>
                <option value="UNASSIGNED">Direct / Unassigned</option>
                {brokers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.broker_code} ({b.broker_name || 'Partner'})
                  </option>
                ))}
              </select>
            )}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isBroker ? 'Search name, ID, PAN...' : 'Search name, email, code, PAN...'}
                className="admin-input w-full pl-9 pr-3 py-2 text-xs placeholder:text-slate-400"
              />
            </div>
          </div>
        </div>

        {/* 5-Bucket Client Filter Pills */}
        <div
          className={`flex items-center gap-1.5 sm:gap-2 pt-2.5 border-t border-slate-100 ${
            isBroker ? 'overflow-x-auto no-scrollbar md:flex-wrap' : 'flex-wrap'
          }`}
        >
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSearchParams(tab.id === 'ALL' ? {} : { filter: tab.id })}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11.5px] sm:text-xs font-semibold border transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-navy-950 text-white border-navy-950 shadow-xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  {counts[tab.id] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="admin-card p-12 text-center text-slate-500 text-sm">Loading users...</div>
      ) : (
        <>
          <div className="md:hidden space-y-3">
              {filtered.length === 0 ? (
                <div className="admin-card p-8 text-center text-slate-400 text-xs font-medium">
                  No accounts match the selected filter.
                </div>
              ) : (
                filtered.map((u) => {
                  const isBlocked = ['BLOCKED', 'SUSPENDED', 'INACTIVE'].includes(u.status);
                  const availBal =
                    Number(u.total_deposit || 0) + Number(u.net_profit || 0) - Number(u.total_withdrawn || 0);
                  return (
                    <div
                      key={`mob-u-${u.id}`}
                      className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-bold text-navy-950 truncate">{u.full_name}</p>
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-finblue-700 text-[10px] font-semibold tabular-nums shrink-0">
                              {u.client_code || `#${u.id}`}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">{u.email}</p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {u.mobile_number} {u.pan_number ? `· PAN: ${u.pan_number}` : ''}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                            u.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {u.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-[11px]">
                        <div>
                          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Available Bal</span>
                          <span className="font-extrabold text-navy-950 tabular-nums">{formatINR(availBal)}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Demat / KYC</span>
                          <span className="font-semibold text-slate-700 truncate block">{u.demat_status || 'Not Linked'}</span>
                        </div>
                      </div>

                      <div className={`grid ${isBroker ? 'grid-cols-2' : 'grid-cols-4'} gap-1.5 pt-1`}>
                        <Link
                          to={`/admin/trades?clientId=${u.id}`}
                          className="py-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold flex items-center justify-center gap-1"
                        >
                          <CandlestickChart className="w-3.5 h-3.5" /> Trade
                        </Link>
                        {!isBroker && (
                          <Link
                            to={`/admin/funds?clientId=${u.id}`}
                            className="py-2 rounded-xl bg-blue-50 text-finblue-700 border border-blue-200 text-[11px] font-semibold flex items-center justify-center gap-1"
                          >
                            <Wallet className="w-3.5 h-3.5" /> Funds
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => handleLoginAsClient(u)}
                          disabled={isBlocked || impersonatingId === u.id}
                          className="py-2 rounded-xl bg-navy-950 text-white border border-navy-950 text-[11px] font-semibold flex items-center justify-center gap-1 disabled:opacity-50"
                        >
                          <LogIn className="w-3.5 h-3.5" /> {impersonatingId === u.id ? 'Opening...' : 'Client Panel'}
                        </button>
                        {!isBroker && (
                          <>
                            <button
                              type="button"
                              onClick={() => openResetModal(u)}
                              className="py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold flex items-center justify-center gap-1"
                            >
                              <KeyRound className="w-3.5 h-3.5" /> Reset
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(u.id, isBlocked ? 'ACTIVE' : 'BLOCKED')}
                              className={`py-2 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1 ${
                                isBlocked
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {isBlocked ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                              {isBlocked ? 'Allow' : 'Block'}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

          <div className="hidden md:block admin-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[11.5px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-3">Client</th>
                  <th className="py-3 px-2.5">Contact &amp; PAN</th>
                  <th className="py-3 px-2.5">Broker</th>
                  <th className="py-3 px-2.5">KYC / Demat</th>
                  <th className="py-3 px-2.5">Balance</th>
                  <th className="py-3 px-2.5">Status</th>
                  <th className="py-3 px-3 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400 font-medium">
                      No accounts match the selected filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((u) => {
                    const isAdminAccount = u.roles?.includes('ADMIN');
                    const isBrokerAccount = u.roles?.includes('BROKER') && !isAdminAccount;
                    const isBlocked = ['BLOCKED', 'SUSPENDED', 'INACTIVE'].includes(u.status);
                    const availBal =
                      Number(u.total_deposit || 0) + Number(u.net_profit || 0) - Number(u.total_withdrawn || 0);

                    return (
                      <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3 font-semibold text-navy-950 min-w-[130px] max-w-[175px]">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="break-words">{u.full_name}</span>
                            {isAdminAccount && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                ADMIN
                              </span>
                            )}
                            {isBrokerAccount && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                                BROKER
                              </span>
                            )}
                          </div>
                          <span className="block text-[10.5px] font-medium text-finblue-600 tabular-nums mt-0.5">
                            {u.client_code || `ID: #${u.id}`}
                          </span>
                        </td>
                        <td className="py-3 px-2.5 space-y-0.5 max-w-[180px]">
                          <div className="text-slate-900 font-medium truncate" title={u.email}>{u.email}</div>
                          <div className="text-slate-500 text-[10.5px] tabular-nums truncate">
                            {u.mobile_number} {u.pan_number ? `· ${u.pan_number}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-2.5">
                          {isAdminAccount || isBrokerAccount ? (
                            <span className="text-[11px] text-slate-400">—</span>
                          ) : isSuperAdmin ? (
                            <select
                              value={u.broker_id || ''}
                              onChange={(e) => handleAssignBroker(u.id, e.target.value)}
                              className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-navy-950 focus:outline-none focus:border-finblue-500"
                            >
                              <option value="">Direct (Unassigned)</option>
                              {brokers.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.broker_code}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-finblue-50 text-finblue-700 border border-finblue-200">
                              {u.broker_code || 'Assigned'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          {String(u.demat_status || '').startsWith('KYC Submitted') ? (
                            <Link
                              to="/admin/kyc"
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 whitespace-nowrap"
                            >
                              <ShieldCheck className="w-3 h-3 shrink-0" /> Pending KYC →
                            </Link>
                          ) : (
                            <span
                              title={u.demat_status || 'Not Linked'}
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border whitespace-nowrap ${
                                String(u.demat_status || '').startsWith('Active')
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : String(u.demat_status || '').startsWith('KYC Rejected')
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {String(u.demat_status || '').startsWith('Active')
                                ? 'Active · Linked'
                                : u.demat_status || 'Not Linked'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <div className="font-semibold text-navy-950 tabular-nums">{formatINR(availBal)}</div>
                          <div className="text-[10.5px] text-slate-500 tabular-nums">
                            In: {formatINR(u.total_deposit)} · Out: {formatINR(u.total_withdrawn)}
                          </div>
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          {isAdminAccount || isBroker ? (
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                                u.status === 'ACTIVE'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {u.status}
                            </span>
                          ) : (
                            <select
                              value={u.status}
                              onChange={(e) => handleStatusChange(u.id, e.target.value)}
                              className={`rounded-full text-[10.5px] font-bold py-1 px-2.5 border cursor-pointer focus:outline-none ${
                                u.status === 'ACTIVE'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                              title="Change Account Access Status"
                            >
                              <option value="ACTIVE">ACTIVE</option>
                              <option value="BLOCKED">BLOCKED</option>
                              <option value="INACTIVE">INACTIVE</option>
                              <option value="SUSPENDED">SUSPENDED</option>
                            </select>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex flex-col items-end gap-1.5">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {!isAdminAccount && !isBrokerAccount && (
                                <button
                                  type="button"
                                  onClick={() => handleLoginAsClient(u)}
                                  disabled={isBlocked || impersonatingId === u.id}
                                  className="px-2.5 py-1 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors disabled:opacity-45"
                                  title={isBlocked ? 'Unblock client to log into their panel' : `Log in to ${u.full_name}'s Client Panel`}
                                >
                                  <LogIn className="w-3 h-3 shrink-0" /> {impersonatingId === u.id ? 'Opening...' : 'Client Login'}
                                </button>
                              )}
                              {!isAdminAccount && (
                                <Link
                                  to={`/admin/trades?clientId=${u.id}`}
                                  className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                                >
                                  <CandlestickChart className="w-3 h-3 shrink-0" /> Trades
                                </Link>
                              )}
                              {!isAdminAccount && !isBroker && (
                                <Link
                                  to={`/admin/funds?clientId=${u.id}`}
                                  className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-finblue-700 border border-blue-200 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                                >
                                  <Wallet className="w-3 h-3 shrink-0" /> Funds
                                </Link>
                              )}
                            </div>
                            {!isAdminAccount && !isBroker && (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openResetModal(u)}
                                  className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                                  title="Reset Password or 6-Digit Security PIN"
                                >
                                  <KeyRound className="w-3 h-3 shrink-0" /> Reset Login
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(u.id, isBlocked ? 'ACTIVE' : 'BLOCKED')}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                                    isBlocked
                                      ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                                      : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                                  }`}
                                >
                                  {isBlocked ? (
                                    <>
                                      <CheckCircle2 className="w-3 h-3 shrink-0" /> Unblock
                                    </>
                                  ) : (
                                    <>
                                      <Ban className="w-3 h-3 shrink-0" /> Block
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* Reset Client Password / Security PIN Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-navy-950 text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <div>
                  <h3 className="text-sm font-semibold">Reset Client Password / PIN</h3>
                  <p className="text-[11px] text-slate-400">
                    {resetTarget.full_name} · {resetTarget.client_code || `#${resetTarget.id}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {resetDoneInfo ? (
              <div className="p-5 space-y-4 text-xs">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                  <strong>Credentials Reset Successfully!</strong> Share the updated login details below with {resetDoneInfo.full_name}.
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div><span className="text-slate-400">Client ID:</span> <strong className="text-navy-950">{resetDoneInfo.client_code}</strong></div>
                  <div><span className="text-slate-400">Email:</span> <strong className="text-navy-950">{resetDoneInfo.email}</strong></div>
                  {resetDoneInfo.password && (
                    <div><span className="text-slate-400">New Password:</span> <strong className="text-navy-950">{resetDoneInfo.password}</strong></div>
                  )}
                  {resetDoneInfo.pin && (
                    <div><span className="text-slate-400">New 6-Digit PIN:</span> <strong className="text-navy-950">{resetDoneInfo.pin}</strong></div>
                  )}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const lines = [
                        `GrowSmart Updated Login Credentials`,
                        `Client: ${resetDoneInfo.full_name} (${resetDoneInfo.client_code})`,
                        `Email: ${resetDoneInfo.email}`,
                        resetDoneInfo.password ? `New Password: ${resetDoneInfo.password}` : '',
                        resetDoneInfo.pin ? `New Security PIN: ${resetDoneInfo.pin}` : ''
                      ].filter(Boolean).join('\n');
                      navigator.clipboard?.writeText(lines);
                      addToast('Credentials copied to clipboard', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-navy-950"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="px-4 py-2 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white font-semibold"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleResetSubmit} className="p-5 space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Choose what to reset for this client:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNewPassword(generateStrongPassword());
                      setNewPin(generatePin6());
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-finblue-600 hover:underline"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Auto-Generate
                  </button>
                </div>

                {/* Password section */}
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                  <label className="flex items-center gap-2 font-semibold text-navy-950 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resetPwdEnabled}
                      onChange={(e) => setResetPwdEnabled(e.target.checked)}
                      className="rounded border-slate-300 text-finblue-600"
                    />
                    Reset Login Password
                  </label>
                  {resetPwdEnabled && (
                    <div className="space-y-2">
                      <div className="relative">
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Min 8 chars (Upper, Lower, Number, Special)"
                          className="admin-input w-full px-3 py-2 pr-9 text-xs"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                        >
                          {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={mustChangePwd}
                          onChange={(e) => setMustChangePwd(e.target.checked)}
                          className="rounded border-slate-300 text-finblue-600"
                        />
                        Force client to change password on next login
                      </label>
                    </div>
                  )}
                </div>

                {/* 6-Digit Security PIN section */}
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                  <label className="flex items-center gap-2 font-semibold text-navy-950 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resetPinEnabled}
                      onChange={(e) => setResetPinEnabled(e.target.checked)}
                      className="rounded border-slate-300 text-finblue-600"
                    />
                    Reset 6-Digit Security PIN
                  </label>
                  {resetPinEnabled && (
                    <input
                      type="text"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      maxLength={6}
                      placeholder="6-digit PIN"
                      className="admin-input w-full px-3 py-2 text-xs tracking-widest font-semibold"
                      required
                    />
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={resetting}
                    className="px-4 py-2 rounded-lg bg-navy-950 hover:bg-finblue-600 disabled:opacity-60 text-white font-semibold"
                  >
                    {resetting ? 'Resetting...' : 'Confirm Reset'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
