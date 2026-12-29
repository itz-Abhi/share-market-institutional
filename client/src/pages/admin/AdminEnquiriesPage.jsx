import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { downloadEnquiriesCsv, downloadEnquiriesPdf } from '../../utils/adminDownload';
import { useToast } from '../../context/ToastContext';
import {
  Inbox, Search, Download, FileText, MessageSquare,
  X, Send, Phone, Mail
} from 'lucide-react';

export const AdminEnquiriesPage = () => {
  const { isBroker } = useAuth();
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');

  // Note Modal state
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const { addToast } = useToast();

  useEffect(() => {
    fetchEnquiries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, typeFilter]);

  const fetchEnquiries = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (statusFilter !== 'All') params.append('status', statusFilter);
      if (typeFilter !== 'All') params.append('enquiry_type', typeFilter);
      if (search.trim()) params.append('search', search.trim());

      const res = await api.get(`/admin/enquiries?${params.toString()}`);
      if (res.success && res.data?.enquiries) {
        setEnquiries(res.data.enquiries);
      }
    } catch (err) {
      addToast(err.message || 'Error fetching enquiries', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await api.patch(`/admin/enquiries/${id}/status`, { status });
      addToast(`Enquiry status changed to ${status}`, 'success');
      fetchEnquiries();
    } catch (err) {
      addToast(err.message || 'Failed to update status', 'error');
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteContent.trim() || !selectedEnquiry) return;

    try {
      setSavingNote(true);
      await api.post(`/admin/enquiries/${selectedEnquiry.id}/notes`, { note: noteContent.trim() });
      addToast('Internal admin note recorded!', 'success');
      setNoteContent('');
      setSelectedEnquiry(null);
      fetchEnquiries();
    } catch (err) {
      addToast(err.message || 'Failed to save note', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const filtered = enquiries.filter((e) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      e.reference_id.toLowerCase().includes(q) ||
      e.full_name.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      e.stock_symbol.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Header & Controls */}
      <div className="admin-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-semibold text-navy-950 flex items-center gap-2">
            <Inbox className="w-5 h-5 text-finblue-600 shrink-0" />
            <span className="truncate">{isBroker ? `Enquiries (${filtered.length})` : `Broker Enquiry Desk (${filtered.length})`}</span>
          </h1>
          <p className={`${isBroker ? 'hidden sm:block' : ''} text-xs text-slate-500 mt-0.5`}>
            Manage incoming Buy/Sell expressions of interest, record follow-up notes, and export CSV records.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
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
            className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white font-semibold text-xs transition-colors shadow-xs"
          >
            <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              downloadEnquiriesPdf(enquiries);
              addToast('Enquiries PDF downloaded', 'success');
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors shadow-xs"
          >
            <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="admin-card p-3.5 sm:p-4 flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isBroker ? 'Search ticket, client, stock...' : 'Search reference, client name, symbol...'}
            className="admin-input w-full pl-9 pr-3 py-2 text-xs placeholder:text-slate-400"
          />
        </div>

        <div className={`${isBroker ? 'grid grid-cols-2 gap-2 md:flex md:items-center md:gap-2.5' : 'flex flex-wrap items-center gap-2.5'} w-full md:w-auto text-xs`}>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-semibold hidden sm:inline">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="admin-input w-full md:w-auto py-2 px-3 text-navy-950 font-semibold text-xs"
            >
              <option value="All">All Statuses</option>
              <option value="NEW">NEW</option>
              <option value="CONTACTED">CONTACTED</option>
              <option value="CLOSED">CLOSED</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-semibold hidden sm:inline">Type:</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="admin-input w-full md:w-auto py-2 px-3 text-navy-950 font-semibold text-xs"
            >
              <option value="All">All Types</option>
              <option value="BUY">BUY</option>
              <option value="SELL">SELL</option>
            </select>
          </div>
        </div>
      </div>

      {/* Enquiries Table */}
      {loading ? (
        <div className="admin-card p-12 text-center text-slate-500 text-sm">Loading enquiries...</div>
      ) : filtered.length === 0 ? (
        <div className="admin-card p-12 text-center text-slate-500 space-y-1">
          <p className="font-semibold text-navy-950">No enquiries match your search query.</p>
          <p className="text-xs">Try resetting your status or search terms.</p>
        </div>
      ) : (
        <>
          <div className="md:hidden space-y-3">
              {filtered.map((enq) => (
                <div
                  key={`mob-e-${enq.id}`}
                  className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-finblue-700 tabular-nums">{enq.reference_id}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase border ${
                            enq.enquiry_type === 'BUY'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {enq.enquiry_type}
                        </span>
                        <span className="text-xs font-bold text-navy-950">{enq.stock_symbol}</span>
                      </div>
                      <p className="text-xs font-semibold text-navy-950 mt-1">{enq.full_name}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {enq.mobile_number} · Qty: {enq.quantity > 0 ? enq.quantity : 'Flexible'}
                      </p>
                    </div>
                    <span className="text-[10.5px] text-slate-400 tabular-nums shrink-0">
                      {new Date(enq.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <select
                      value={enq.status}
                      onChange={(e) => handleStatusChange(enq.id, e.target.value)}
                      className={`text-[11px] font-semibold rounded-xl py-1.5 px-2.5 border focus:outline-none ${
                        enq.status === 'NEW'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : enq.status === 'CONTACTED'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      <option value="NEW">NEW</option>
                      <option value="CONTACTED">CONTACTED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setSelectedEnquiry(enq)}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-finblue-50 text-finblue-700 font-semibold text-[11px] inline-flex items-center gap-1.5"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Add Note
                    </button>
                  </div>
                </div>
              ))}
            </div>

          <div className="hidden md:block admin-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Ticket</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Security</th>
                  <th className="py-3 px-4">Client Contact</th>
                  <th className="py-3 px-4 text-center">Qty</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filtered.map((enq) => (
                  <tr key={enq.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-semibold text-finblue-700 whitespace-nowrap tabular-nums">
                      {enq.reference_id}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-md font-semibold text-[10px] uppercase border ${
                          enq.enquiry_type === 'BUY'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {enq.enquiry_type}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <strong className="font-semibold text-navy-950 block">{enq.stock_symbol}</strong>
                      <span className="text-[11px] text-slate-500 truncate max-w-[150px] block">{enq.stock_name}</span>
                    </td>
                    <td className="py-3 px-4 space-y-0.5">
                      <div className="font-semibold text-navy-950">{enq.full_name}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Mail className="w-3 h-3 text-slate-400" /> {enq.email}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 tabular-nums">
                        <Phone className="w-3 h-3 text-slate-400" /> {enq.mobile_number}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center font-semibold text-navy-950 tabular-nums">
                      {enq.quantity > 0 ? enq.quantity : 'Flexible'}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={enq.status}
                        onChange={(e) => handleStatusChange(enq.id, e.target.value)}
                        className={`text-[11px] font-semibold rounded-lg py-1 px-2 border focus:outline-none ${
                          enq.status === 'NEW'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : enq.status === 'CONTACTED'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        <option value="NEW">NEW</option>
                        <option value="CONTACTED">CONTACTED</option>
                        <option value="CLOSED">CLOSED</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                      {new Date(enq.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setSelectedEnquiry(enq)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-finblue-50 text-finblue-700 font-semibold text-[11px] inline-flex items-center gap-1 transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> Note
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* Internal Admin Note Modal */}
      {selectedEnquiry && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex justify-between items-start pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-semibold text-navy-950 text-base">Record Follow-Up Note</h3>
                <p className="text-xs text-finblue-600 font-semibold tabular-nums">Ticket: {selectedEnquiry.reference_id}</p>
              </div>
              <button
                onClick={() => setSelectedEnquiry(null)}
                className="text-slate-400 hover:text-navy-950"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-1">
              <p>Client: <strong className="font-semibold text-navy-950">{selectedEnquiry.full_name}</strong></p>
              <p>Security: <strong className="font-semibold text-navy-950">{selectedEnquiry.stock_name} ({selectedEnquiry.stock_symbol})</strong></p>
            </div>

            <form onSubmit={handleAddNote} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Internal Follow-up Details / Partner Broker Disposition:
                </label>
                <textarea
                  rows="3"
                  required
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="e.g. Spoke with client. Forwarded KYC link from Partner Broker..."
                  className="admin-input w-full p-3 text-xs resize-none"
                ></textarea>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedEnquiry(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNote}
                  className="px-5 py-2 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white font-semibold text-xs shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  {savingNote ? 'Saving...' : 'Record Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
