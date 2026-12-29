import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { sanitizeMobile10, isValidMobile10 } from '../../utils/validators';
import {
  PhoneCall,
  Plus,
  Search,
  Edit3,
  Trash2,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  X,
  UserCheck,
} from 'lucide-react';

export const AdminBrokersPage = () => {
  const [brokers, setBrokers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBroker, setEditingBroker] = useState(null);
  const [brokerCode, setBrokerCode] = useState('');
  const [brokerName, setBrokerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  const { addToast } = useToast();

  const fetchBrokers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/brokers');
      if (res.success && Array.isArray(res.data?.brokers)) {
        setBrokers(res.data.brokers);
      }
    } catch (err) {
      addToast(err.message || 'Failed to load broker references', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBrokers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreateModal = () => {
    setEditingBroker(null);
    setBrokerCode('');
    setBrokerName('');
    setMobileNumber('');
    setLoginEmail('');
    setLoginPassword('');
    setLoginPin('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (broker) => {
    setEditingBroker(broker);
    setBrokerCode(broker.broker_code || '');
    setBrokerName(broker.broker_name || '');
    setMobileNumber(sanitizeMobile10(broker.mobile_number || ''));
    setLoginEmail(broker.email || '');
    setLoginPassword('');
    setLoginPin('');
    setIsActive(Boolean(broker.is_active));
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const cleanCode = brokerCode.trim().toUpperCase();
    const cleanMobile = sanitizeMobile10(mobileNumber);

    if (!/^[A-Z0-9_-]{2,40}$/.test(cleanCode)) {
      addToast('Broker ID must be 2–40 chars (letters, numbers, hyphen, or underscore).', 'warning');
      return;
    }
    if (!isValidMobile10(cleanMobile)) {
      addToast('Mobile number must be 10 valid Indian digits (starting with 6-9).', 'warning');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        broker_code: cleanCode,
        broker_name: brokerName.trim(),
        mobile_number: cleanMobile,
        is_active: isActive,
        ...(loginEmail.trim() ? { email: loginEmail.trim() } : {}),
        ...(loginPassword.trim() ? { password: loginPassword.trim() } : {}),
        ...(loginPin.trim() ? { security_pin: loginPin.trim() } : {}),
      };

      if (editingBroker) {
        await api.put(`/admin/brokers/${editingBroker.id}`, payload);
        addToast(`Broker ${cleanCode} updated successfully!`, 'success');
      } else {
        await api.post('/admin/brokers', payload);
        addToast(`Broker ${cleanCode} added successfully!`, 'success');
      }

      setModalOpen(false);
      fetchBrokers();
    } catch (err) {
      addToast(err.message || 'Failed to save broker reference', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (broker) => {
    try {
      await api.patch(`/admin/brokers/${broker.id}/toggle`);
      addToast(
        `${broker.broker_code} ${broker.is_active ? 'deactivated' : 'activated'}`,
        'success'
      );
      fetchBrokers();
    } catch (err) {
      addToast(err.message || 'Failed to update broker status', 'error');
    }
  };

  const handleDelete = async (broker) => {
    if (!window.confirm(`Delete broker reference ${broker.broker_code} (${broker.mobile_number})?`)) {
      return;
    }
    try {
      await api.delete(`/admin/brokers/${broker.id}`);
      addToast(`Broker ${broker.broker_code} deleted`, 'success');
      fetchBrokers();
    } catch (err) {
      addToast(err.message || 'Failed to delete broker reference', 'error');
    }
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const filtered = brokers.filter((b) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      String(b.broker_code || '').toLowerCase().includes(q) ||
      String(b.broker_name || '').toLowerCase().includes(q) ||
      String(b.mobile_number || '').toLowerCase().includes(q)
    );
  });

  const activeCount = brokers.filter((b) => b.is_active).length;

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Header & Controls */}
      <div className="admin-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-extrabold text-navy-950">Broker ID &amp; Mobile References</h2>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
              {activeCount} Active
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Active broker IDs and mobile numbers shown here appear inside the Buy/Sell Contact Broker modal for clients.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Broker ID or mobile..."
              className="pl-8 pr-3 py-2 sm:py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:border-finblue-500 w-full"
            />
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white text-xs font-semibold transition-colors shadow-xs shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Broker Reference</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="admin-card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading broker references...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <PhoneCall className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-navy-950">No broker references found</p>
            <p className="text-xs text-slate-500">
              Add a Broker ID and mobile number so users can contact them directly from Buy/Sell.
            </p>
          </div>
        ) : (
          <>
          {/* Mobile Broker Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {filtered.map((b) => (
              <div key={`m-brk-${b.id}`} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-finblue-50 border border-finblue-200/80 text-finblue-700 font-mono font-bold text-xs">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{b.broker_code}</span>
                    </div>
                    <p className="text-xs font-bold text-navy-950 truncate">
                      {b.broker_name || <span className="text-slate-400 italic font-normal">Partner Broker Desk</span>}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggle(b)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${
                      b.is_active
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-slate-100 border-slate-200 text-slate-500'
                    }`}
                  >
                    {b.is_active ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                    <span>{b.is_active ? 'Active' : 'Inactive'}</span>
                  </button>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <a
                      href={`tel:+91${b.mobile_number}`}
                      className="font-semibold text-navy-950 inline-flex items-center gap-1 tabular-nums"
                    >
                      <PhoneCall className="w-3.5 h-3.5 text-emerald-600" />
                      <span>+91 {b.mobile_number}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy(b.id, b.mobile_number)}
                      className="p-1 rounded bg-white border border-slate-200 text-slate-500"
                      title="Copy mobile number"
                    >
                      {copiedId === b.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span className="truncate">
                      {b.has_login && b.email ? b.email : 'Reference Only (No Panel Login)'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 font-bold text-navy-950 shrink-0 tabular-nums">
                      {b.client_count || 0} clients
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(b)}
                    className="py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-finblue-600" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(b)}
                    className="py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Broker ID</th>
                  <th className="px-4 py-3">Desk / Broker Name</th>
                  <th className="px-4 py-3">Mobile Number</th>
                  <th className="px-4 py-3">Panel Login</th>
                  <th className="px-4 py-3">Clients</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-navy-950">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-finblue-50 border border-finblue-200/80 text-finblue-700">
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{b.broker_code}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 font-medium">
                      {b.broker_name || <span className="text-slate-400 italic">Partner Broker Desk</span>}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <div className="inline-flex items-center gap-2">
                        <a
                          href={`tel:+91${b.mobile_number}`}
                          className="font-semibold text-navy-950 hover:text-finblue-600 inline-flex items-center gap-1"
                        >
                          <PhoneCall className="w-3.5 h-3.5 text-emerald-600" />
                          <span>+91 {b.mobile_number}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopy(b.id, b.mobile_number)}
                          className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-navy-950"
                          title="Copy mobile number"
                        >
                          {copiedId === b.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {b.has_login && b.email ? (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 border border-emerald-200 text-emerald-700">
                            Login Enabled
                          </span>
                          <p className="text-[11px] text-slate-600 font-medium">{b.email}</p>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400 italic">Reference Only</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-navy-950 tabular-nums">
                        {b.client_count || 0} clients
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggle(b)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                          b.is_active
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {b.is_active ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Active</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3" />
                            <span>Inactive</span>
                          </>
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(b)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:border-finblue-300 text-slate-600 hover:text-finblue-600 transition-colors"
                          title="Edit Broker"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(b)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:border-rose-300 text-slate-600 hover:text-rose-600 transition-colors"
                          title="Delete Broker"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold">
                  {editingBroker ? 'Edit Broker Reference' : 'Add Broker Reference'}
                </h3>
                <p className="text-[11px] text-slate-300">
                  Shown to users in the Buy / Sell Contact Broker popup
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-navy-950 mb-1">
                  Broker ID <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={brokerCode}
                  onChange={(e) => setBrokerCode(e.target.value.toUpperCase())}
                  placeholder="e.g. BRK-101"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold uppercase focus:outline-none focus:border-finblue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy-950 mb-1">
                  Mobile Number (10 digits) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(sanitizeMobile10(e.target.value))}
                  placeholder="e.g. 9876543210"
                  maxLength={10}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums focus:outline-none focus:border-finblue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy-950 mb-1">
                  Broker / Desk Name (Optional)
                </label>
                <input
                  type="text"
                  value={brokerName}
                  onChange={(e) => setBrokerName(e.target.value)}
                  placeholder="e.g. Mumbai Equity Desk"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-finblue-500"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-3">
                <div>
                  <p className="text-xs font-bold text-navy-950">Admin Panel Login Credentials (Optional)</p>
                  <p className="text-[10.5px] text-slate-500">
                    Allows this broker to sign in at /admin/login and manage only their own assigned clients.
                  </p>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-navy-950 mb-1">
                    Broker Login Email
                  </label>
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="e.g. broker101@growsmart.in"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-finblue-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-navy-950 mb-1">
                      {editingBroker?.has_login ? 'New Password (optional)' : 'Password (8+ chars)'}
                    </label>
                    <input
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder={editingBroker?.has_login ? 'Leave blank to keep' : 'Min 8 characters'}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-finblue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-navy-950 mb-1">
                      {editingBroker?.has_login ? 'New 6-Digit PIN' : '6-Digit Security PIN'}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={loginPin}
                      onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder={editingBroker?.has_login ? 'Keep existing' : 'e.g. 123456'}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:border-finblue-500"
                    />
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-slate-300 text-finblue-600 focus:ring-finblue-500"
                />
                <span>Active (visible to users in Buy/Sell Contact Broker modal)</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-navy-950 hover:bg-finblue-600 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {submitting ? 'Saving...' : editingBroker ? 'Update Broker' : 'Save Broker'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
