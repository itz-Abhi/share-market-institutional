import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { MessageSquare, Mail, Phone } from 'lucide-react';

export const AdminMessagesPage = () => {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  useEffect(() => {
    fetchMessages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchMessages = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/contact-messages');
      if (res.success && res.data?.messages) {
        setMessages(res.data.messages);
      }
    } catch (err) {
      addToast(err.message || 'Error fetching contact messages', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await api.patch(`/admin/contact-messages/${id}/status`, { status });
      addToast(`Message marked as ${status}`, 'success');
      fetchMessages();
    } catch (err) {
      addToast(err.message || 'Failed to update status', 'error');
    }
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      <div className="admin-card p-4 sm:p-5">
        <h1 className="text-base sm:text-lg font-semibold text-navy-950 flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-finblue-600" />
          Contact &amp; Inbound Support Inquiries ({messages.length})
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Review messages sent via the public contact desk and update resolution status.
        </p>
      </div>

      {loading ? (
        <div className="admin-card p-12 text-center text-slate-500 text-sm">Loading contact submissions...</div>
      ) : messages.length === 0 ? (
        <div className="admin-card p-12 text-center text-slate-400 text-xs">
          No contact messages received yet.
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className="admin-card p-4 sm:p-5 space-y-2.5 hover:border-slate-300 transition-all text-xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div>
                  <h3 className="font-semibold text-navy-950 text-sm">{msg.subject}</h3>
                  <p className="text-slate-500 text-[11px] flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-0.5">
                    <span>Sender: <strong className="font-semibold text-slate-800">{msg.full_name}</strong></span>
                    <span className="flex items-center gap-1"><Mail className="w-3 h-3 text-slate-400" /> {msg.email}</span>
                    {msg.mobile_number && (
                      <span className="flex items-center gap-1 tabular-nums"><Phone className="w-3 h-3 text-slate-400" /> {msg.mobile_number}</span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {new Date(msg.created_at).toLocaleDateString()}
                  </span>
                  <select
                    value={msg.status}
                    onChange={(e) => handleStatusChange(msg.id, e.target.value)}
                    className="admin-input text-slate-800 font-semibold rounded-lg py-1 px-2.5 text-[11px]"
                  >
                    <option value="NEW">NEW</option>
                    <option value="IN_REVIEW">IN_REVIEW</option>
                    <option value="RESOLVED">RESOLVED</option>
                  </select>
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200/70 text-slate-700 leading-relaxed">
                {msg.message}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
