import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Bell,
  CheckCircle2,
  CreditCard,
  Headphones,
  LineChart,
  Mail,
  Megaphone,
  MessageSquareHeart,
  Plus,
  Search,
  Send,
  Trash2,
  UserX
} from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';

const SECTION_META = {
  promotions: { title: 'Promotions & Ads Manager', subtitle: 'Manage promotional banners, referral offers, and ad placements', icon: Megaphone, addLabel: 'Add Promotion' },
  insights: { title: 'Market Insights & Research', subtitle: 'Publish index outlooks, sectoral notes, and analyst research calls', icon: LineChart, addLabel: 'Publish Insight' },
  tax: { title: 'Tax & Subscription Plans', subtitle: 'Configure AMC plans, brokerage slabs, and statutory GST/STT rules', icon: CreditCard, addLabel: 'Add Plan' },
  bulkEmail: { title: 'Bulk Email Campaigns', subtitle: 'Send targeted email announcements to client segments', icon: Mail, addLabel: 'Send Bulk Email' },
  notifications: { title: 'Client Notifications', subtitle: 'Broadcast real-time in-app, SMS, and push alerts to investors', icon: Bell, addLabel: 'Send Notification' },
  support: { title: 'Broker Support Desk', subtitle: 'Handle priority client support queries and RM escalations', icon: Headphones, addLabel: 'Create Ticket' },
  feedback: { title: 'Feedback Tickets', subtitle: 'Review client ratings, suggestions, and product feedback', icon: MessageSquareHeart, addLabel: 'Log Feedback' },
  closure: { title: 'Account Closure Requests', subtitle: 'Verify zero open positions/balance and process Demat closure requests', icon: UserX, addLabel: 'New Closure Request' }
};

export const AdminOperationsHubPage = ({ section = 'promotions' }) => {
  const { addToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [fieldA, setFieldA] = useState('');
  const [fieldB, setFieldB] = useState('');
  const [fieldC, setFieldC] = useState('');

  const meta = SECTION_META[section] || SECTION_META.promotions;
  const Icon = meta.icon;

  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/admin/operations?section=${encodeURIComponent(section)}`);
      if (res?.success && Array.isArray(res.data?.items)) {
        setItems(res.data.items);
      }
    } catch (err) {
      addToast(err.message || 'Failed to load records from database', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setShowAdd(false);
    setSearch('');
    fetchItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  const filteredItems = items.filter((item) => {
    if (!search.trim()) return true;
    return JSON.stringify(item).toLowerCase().includes(search.trim().toLowerCase());
  });

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    if (!fieldA.trim()) {
      addToast('Please enter the primary title / subject.', 'warning');
      return;
    }

    const extra = {};
    if (section === 'promotions') extra.clicks = 0;
    if (section === 'tax') {
      extra.gst = '18% GST + STT';
      extra.activeClients = 0;
    }
    if (section === 'support') extra.ticket = `SUP-${Math.floor(1050 + Math.random() * 8900)}`;
    if (section === 'feedback') extra.ticket = `FBK-${Math.floor(210 + Math.random() * 780)}`;
    if (section === 'bulkEmail') {
      extra.message = fieldC.trim();
    }
    if (section === 'closure') {
      extra.requestId = `CLS-${Math.floor(310 + Math.random() * 680)}`;
      extra.openPositions = 0;
    }

    try {
      setSaving(true);
      const res = await api.post('/admin/operations', {
        section,
        title: fieldA.trim(),
        subtitle: fieldB.trim(),
        meta_value: fieldC.trim(),
        extra
      });
      if (res?.success) {
        setFieldA('');
        setFieldB('');
        setFieldC('');
        setShowAdd(false);
        addToast(`${meta.addLabel} saved to database`, 'success');
        await fetchItems();
      }
    } catch (err) {
      addToast(err.message || 'Failed to save record', 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id, nextStatus) => {
    try {
      const res = await api.patch(`/admin/operations/${id}/status`, { status: nextStatus });
      if (res?.success) {
        addToast(`Status updated to ${nextStatus}`, 'success');
        setItems((prev) => prev.map((row) => (row.id === id ? res.data.item : row)));
      }
    } catch (err) {
      addToast(err.message || 'Failed to update status', 'error');
    }
  };

  const deleteRow = async (id) => {
    try {
      const res = await api.delete(`/admin/operations/${id}`);
      if (res?.success) {
        addToast('Record deleted from database', 'info');
        setItems((prev) => prev.filter((row) => row.id !== id));
      }
    } catch (err) {
      addToast(err.message || 'Failed to delete record', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="admin-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-finblue-600 shrink-0">
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-navy-950">{meta.title}</h1>
            <p className="text-xs text-slate-500">{meta.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search records..."
              className="admin-input w-full pl-8 pr-3 py-2 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white text-xs font-semibold transition-colors"
          >
            {section === 'bulkEmail' || section === 'notifications' ? <Send className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {meta.addLabel}
          </button>
        </div>
      </div>

      {/* Quick Create / Bulk Email Composer */}
      {showAdd && (
        <form onSubmit={handleQuickAdd} className="admin-card p-4 sm:p-5 bg-slate-50/70 space-y-3">
          <div className="text-xs font-semibold text-navy-950">{meta.addLabel}</div>
          {section === 'bulkEmail' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Email Subject *</label>
                  <input
                    type="text"
                    value={fieldA}
                    onChange={(e) => setFieldA(e.target.value)}
                    placeholder="e.g., Important F&O Expiry & Margin Notice"
                    className="admin-input w-full px-3 py-2 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Target Audience *</label>
                  <select
                    value={fieldB || 'All Active Clients'}
                    onChange={(e) => setFieldB(e.target.value)}
                    className="admin-input w-full px-3 py-2 text-xs font-medium"
                  >
                    <option value="All Active Clients">All Active Clients</option>
                    <option value="Approved Demat Clients">Approved Demat Clients</option>
                    <option value="Pending KYC Clients">Pending KYC Clients</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Email Message *</label>
                <textarea
                  rows={4}
                  value={fieldC}
                  onChange={(e) => setFieldC(e.target.value)}
                  placeholder="Write your announcement or update for clients..."
                  className="admin-input w-full px-3 py-2 text-xs"
                  required
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={fieldA}
                onChange={(e) => setFieldA(e.target.value)}
                placeholder={
                  section === 'closure'
                    ? 'Client Name & Code *'
                    : section === 'tax'
                    ? 'Plan Name *'
                    : 'Title / Topic *'
                }
                className="admin-input px-3 py-2 text-xs"
                required
              />
              <input
                type="text"
                value={fieldB}
                onChange={(e) => setFieldB(e.target.value)}
                placeholder={
                  section === 'promotions'
                    ? 'Placement (e.g., Dashboard Banner)'
                    : section === 'insights'
                    ? 'Category (e.g., Index Research)'
                    : section === 'tax'
                    ? 'Annual AMC (e.g., ₹499 / year)'
                    : section === 'notifications'
                    ? 'Channel (In-App / SMS / Push)'
                    : section === 'closure'
                    ? 'Closure Reason'
                    : 'Client Name / Details'
                }
                className="admin-input px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={fieldC}
                onChange={(e) => setFieldC(e.target.value)}
                placeholder={
                  section === 'promotions'
                    ? 'Button CTA (e.g., Open Now)'
                    : section === 'insights'
                    ? 'Target / View'
                    : section === 'tax'
                    ? 'Brokerage Slab'
                    : 'Priority / Notes (Optional)'
                }
                className="admin-input px-3 py-2 text-xs"
              />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-finblue-600 hover:bg-finblue-700 disabled:opacity-60 text-white text-xs font-semibold"
            >
              {saving ? 'Sending...' : section === 'bulkEmail' ? 'Send Campaign' : 'Save & Apply'}
            </button>
          </div>
        </form>
      )}

      {/* Records List */}
      <div className="admin-card overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">Loading records from database...</div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No records found.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredItems.map((item) => (
              <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-navy-950">{item.title}</span>
                    {(item.extra?.ticket || item.extra?.requestId) && (
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-finblue-700 border border-blue-200 text-[10.5px] font-semibold tabular-nums">
                        {item.extra.ticket || item.extra.requestId}
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        ['ACTIVE', 'PUBLISHED', 'SENT', 'DELIVERED', 'RESOLVED', 'REVIEWED', 'APPROVED'].includes(item.status)
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : ['PAUSED', 'DRAFT', 'ON_HOLD', 'IN_PROGRESS', 'PENDING', 'NEW', 'OPEN'].includes(item.status)
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500">
                    {section === 'promotions' && `${item.subtitle || 'Banner'} · CTA: "${item.meta_value || 'Explore'}" · ${item.extra?.clicks || 0} clicks`}
                    {section === 'insights' && `${item.subtitle || 'Research'} · Target/View: ${item.meta_value || '—'} · ${item.extra?.date || ''}`}
                    {section === 'tax' && `AMC: ${item.subtitle || '—'} · Brokerage: ${item.meta_value || '—'} · ${item.extra?.gst || '18% GST + STT'}`}
                    {section === 'bulkEmail' && `Audience: ${item.subtitle || 'All Clients'} · Sent to ${item.extra?.sentCount ?? item.meta_value ?? 0} clients · ${item.extra?.date || ''}`}
                    {section === 'notifications' && `Channel: ${item.subtitle || 'In-App'} · Audience: ${item.meta_value || 'All Clients'} · ${item.extra?.date || ''}`}
                    {section === 'support' && `Client: ${item.subtitle || 'Client'} · Priority: ${item.meta_value || 'MEDIUM'}`}
                    {section === 'feedback' && `Client: ${item.subtitle || 'Client'} · Rating: ${item.meta_value || '5/5'}`}
                    {section === 'closure' && `Reason: ${item.subtitle || 'Client request'} · Open Positions: ${item.extra?.openPositions ?? 0} · Wallet: ${item.meta_value || '₹0'}`}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {section === 'promotions' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(item.id, item.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE')}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-navy-950"
                    >
                      {item.status === 'ACTIVE' ? 'Pause' : 'Activate'}
                    </button>
                  )}
                  {section === 'insights' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(item.id, item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED')}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-navy-950"
                    >
                      {item.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                    </button>
                  )}
                  {section === 'support' && item.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(item.id, 'RESOLVED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                    </button>
                  )}
                  {section === 'feedback' && item.status !== 'REVIEWED' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(item.id, 'REVIEWED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-finblue-600 hover:bg-finblue-700 text-white text-xs font-semibold"
                    >
                      <BadgeCheck className="w-3.5 h-3.5" /> Mark Reviewed
                    </button>
                  )}
                  {section === 'closure' && item.status !== 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(item.id, 'APPROVED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                    >
                      Approve Closure
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteRow(item.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
