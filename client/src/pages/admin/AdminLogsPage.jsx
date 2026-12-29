import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { FileText, Monitor, Smartphone, Tablet } from 'lucide-react';

const parseAuditDetails = (rawDetails = '') => {
  const str = String(rawDetails || '');
  const match = str.match(/\s*\[Device:\s*([^\]]+)\]\s*$/i);
  if (!match) {
    return { text: str, device: null, kind: 'unknown' };
  }
  const device = match[1].trim();
  const text = str.slice(0, match.index).trim();
  const lower = device.toLowerCase();
  const kind = lower.includes('mobile') ? 'mobile' : lower.includes('tablet') ? 'tablet' : 'desktop';
  return { text, device, kind };
};

const formatIpAddress = (rawIp = '') => {
  let ip = String(rawIp || '').trim();
  if (!ip) return '—';
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip === '::1') return '127.0.0.1 (Localhost)';
  return ip;
};

export const AdminLogsPage = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  useEffect(() => {
    fetchLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/activity-logs');
      if (res.success && res.data?.logs) {
        setLogs(res.data.logs);
      }
    } catch (err) {
      addToast(err.message || 'Error fetching audit logs', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      <div className="admin-card p-4 sm:p-5">
        <h1 className="text-base sm:text-lg font-semibold text-navy-950 flex items-center gap-2">
          <FileText className="w-5 h-5 text-finblue-600" />
          Administrative Security Audit Logs ({logs.length})
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Immutable log of Admin logins, KYC verifications, enquiry transitions, and security interventions.
        </p>
      </div>

      {loading ? (
        <div className="admin-card p-12 text-center text-slate-500 text-sm">Loading audit records...</div>
      ) : logs.length === 0 ? (
        <div className="admin-card p-12 text-center text-slate-400 text-xs">
          No audit entries recorded.
        </div>
      ) : (
        <div className="admin-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Entity</th>
                  <th className="py-3 px-4">Administrator</th>
                  <th className="py-3 px-4">Details</th>
                  <th className="py-3 px-4">Device</th>
                  <th className="py-3 px-4 text-right">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {logs.map((log) => {
                  const parsed = parseAuditDetails(log.details);
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap text-slate-500 text-[11px] tabular-nums">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-semibold text-finblue-700 tabular-nums">
                        {log.action}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-slate-100 border border-slate-200 text-slate-700 tabular-nums">
                          {log.entity_type} #{log.entity_id}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-navy-950 font-semibold">
                        {log.admin_name || 'System Admin'}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {parsed.text}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {parsed.device ? (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10.5px] font-semibold border ${
                              parsed.kind === 'mobile'
                                ? 'bg-amber-50 border-amber-200 text-amber-800'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            {parsed.kind === 'mobile' ? (
                              <Smartphone className="w-3 h-3 shrink-0" />
                            ) : parsed.kind === 'tablet' ? (
                              <Tablet className="w-3 h-3 shrink-0" />
                            ) : (
                              <Monitor className="w-3 h-3 shrink-0" />
                            )}
                            <span>{parsed.device}</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-500 font-mono text-[11px] tabular-nums whitespace-nowrap">
                        {formatIpAddress(log.ip_address)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
