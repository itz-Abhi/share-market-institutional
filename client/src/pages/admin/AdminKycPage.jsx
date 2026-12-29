import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  BadgeCheck,
  CheckCircle2,
  Eye,
  FileCheck2,
  FileText,
  Search,
  ShieldCheck,
  UserPlus,
  X,
  XCircle
} from 'lucide-react';
import { AdminOpenDematModal } from '../../components/admin/AdminOpenDematModal';

const DOC_LABELS = [
  { key: 'pan_card', label: 'PAN Card' },
  { key: 'aadhaar_front', label: 'Aadhaar (Front)' },
  { key: 'aadhaar_back', label: 'Aadhaar (Back)' },
  { key: 'signature', label: 'Signature' },
  { key: 'photograph', label: 'Photograph' },
  { key: 'bank_proof', label: 'Bank Proof' }
];

function getStatusStyle(status = '') {
  if (status.startsWith('Active')) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (status.startsWith('KYC Rejected')) {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  return 'bg-amber-50 text-amber-800 border-amber-200';
}

export const AdminKycPage = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Inspection & Review Modal state
  const [selected, setSelected] = useState(null);
  const [decisionTab, setDecisionTab] = useState('APPROVE');
  const [rejectionReason, setRejectionReason] = useState('');
  const [depository, setDepository] = useState('CDSL');
  const [dpName, setDpName] = useState('GrowSmart Partner CDSL Desk');
  const [dpId, setDpId] = useState('');
  const [boId, setBoId] = useState('');
  const [dematAccountNo, setDematAccountNo] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Authenticated Document Preview state
  const [docPreview, setDocPreview] = useState(null);
  const [loadingDocKey, setLoadingDocKey] = useState('');
  const [showOpenDematModal, setShowOpenDematModal] = useState(false);

  const { isSuperAdmin } = useAuth();
  const { addToast } = useToast();

  useEffect(() => {
    fetchApplications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set('filter', filter);
      if (search.trim()) params.set('search', search.trim());

      const res = await api.get(`/admin/kyc?${params.toString()}`);
      if (res.success && res.data?.applications) {
        setApplications(res.data.applications);
      }
    } catch (err) {
      addToast(err.message || 'Unable to load KYC verification queue', 'error');
    } finally {
      setLoading(false);
    }
  };

  const buildAutoDematFields = (userId, dep) => {
    const cleanDep = dep === 'NSDL' ? 'NSDL' : 'CDSL';
    const nextDpId = cleanDep === 'CDSL' ? '12081600' : 'IN300214';
    const nextBoId = String(10000000 + Number(userId || 1)).slice(-8);
    const nextDematNo = cleanDep === 'CDSL' ? `${nextDpId}${nextBoId}` : `${nextDpId}${nextBoId}`;
    return {
      depository: cleanDep,
      dp_name: `GrowSmart Partner ${cleanDep} Desk`,
      dp_id: nextDpId,
      bo_id: nextBoId,
      demat_account_no: nextDematNo
    };
  };

  const openInspector = (app) => {
    setSelected(app);
    setDecisionTab(app.demat_status?.startsWith('KYC Rejected') ? 'REJECT' : 'APPROVE');
    setRejectionReason('');
    const dep = app.depository || 'CDSL';
    const auto = buildAutoDematFields(app.id, dep);
    setDepository(auto.depository);
    setDpName(app.dp_name || auto.dp_name);
    setDpId(app.dp_id || auto.dp_id);
    setBoId(app.bo_id || auto.bo_id);
    setDematAccountNo(app.demat_account_no || auto.demat_account_no);
    closeDocPreview();
  };

  const closeDocPreview = () => {
    if (docPreview?.url) {
      URL.revokeObjectURL(docPreview.url);
    }
    setDocPreview(null);
  };

  const handlePreviewDocument = async (appId, docKey, label, meta) => {
    try {
      setLoadingDocKey(docKey);
      closeDocPreview();
      const token = localStorage.getItem('finvexa_token');
      const baseUrl = api.defaults.baseURL || '/api';
      const res = await fetch(`${baseUrl}/admin/kyc/${appId}/document/${docKey}`, {
        method: 'GET',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.message || 'Unable to load KYC document');
      }

      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      setDocPreview({
        label,
        fileName: meta?.fileName || docKey,
        mimeType: meta?.mimeType || blob.type,
        url: objectUrl
      });
    } catch (err) {
      addToast(err.message || 'Failed to inspect document', 'error');
    } finally {
      setLoadingDocKey('');
    }
  };

  const handleSubmitDecision = async (e) => {
    e.preventDefault();
    if (!selected) return;

    if (decisionTab === 'REJECT' && rejectionReason.trim().length < 5) {
      addToast('Please provide a clear rejection reason (at least 5 characters).', 'warning');
      return;
    }

    try {
      setSubmittingReview(true);
      const payload =
        decisionTab === 'APPROVE'
          ? {
              decision: 'APPROVE',
              depository,
              dp_name: dpName,
              dp_id: dpId,
              bo_id: boId,
              demat_account_no: dematAccountNo
            }
          : {
              decision: 'REJECT',
              reason: rejectionReason.trim()
            };

      const res = await api.patch(`/admin/kyc/${selected.id}/review`, payload);
      addToast(res.message || 'KYC decision recorded', 'success');
      closeDocPreview();
      setSelected(null);
      fetchApplications();
    } catch (err) {
      addToast(err.message || 'Unable to submit KYC review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const filteredApps = applications.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      a.full_name?.toLowerCase().includes(q) ||
      a.email?.toLowerCase().includes(q) ||
      a.client_code?.toLowerCase().includes(q) ||
      a.pan_number?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Header + Filters */}
      <div className="admin-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-base sm:text-lg font-semibold text-navy-950 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-finblue-600" />
            Demat KYC Verification Queue ({filteredApps.length})
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Inspect 5-step Open Demat submissions, preview uploaded proofs, and activate or reject partner Demat profiles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, PAN, code..."
              className="admin-input w-full pl-9 pr-3 py-2 text-xs placeholder:text-slate-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200/70">
            {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  filter === tab
                    ? 'bg-navy-950 text-white shadow-xs'
                    : 'text-slate-600 hover:text-navy-950'
                }`}
              >
                {tab === 'ALL' ? 'All' : tab === 'PENDING' ? 'Pending' : tab === 'APPROVED' ? 'Approved' : 'Rejected'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowOpenDematModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-finblue-600 hover:bg-finblue-700 text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Open Demat Registration
          </button>
        </div>
      </div>

      {/* Applications Grid */}
      {loading ? (
        <div className="admin-card p-12 text-center text-slate-500 text-sm">Loading KYC applications...</div>
      ) : filteredApps.length === 0 ? (
        <div className="admin-card p-12 text-center space-y-2">
          <FileCheck2 className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-navy-950">No KYC applications found under &quot;{filter}&quot;</p>
          <p className="text-xs text-slate-500">New 5-step Open Demat applicants will appear here for inspection.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredApps.map((app) => {
            const uploadedCount = DOC_LABELS.filter((d) => app.kyc_documents?.[d.key]?.storagePath).length;
            return (
              <div
                key={app.id}
                className="admin-card p-4 sm:p-5 space-y-3.5 hover:border-slate-300 transition-all"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold text-navy-950">{app.full_name}</h3>
                      {app.client_code && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-finblue-700 text-[10.5px] font-semibold tabular-nums">
                          {app.client_code}
                        </span>
                      )}
                      {app.kyc_documents?._onboarding_channel === 'ADMIN_BROKER_ASSISTED' && (
                        <span className="px-2 py-0.5 rounded-md bg-purple-50 border border-purple-200 text-purple-700 text-[10px] font-semibold">
                          Broker Assisted
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{app.email} · +91 {app.mobile_number}</p>
                  </div>

                  <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${getStatusStyle(app.demat_status)}`}>
                    {app.demat_status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider block">PAN</span>
                    <span className="font-semibold text-navy-950 tabular-nums">{app.pan_number || '—'}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider block">Aadhaar</span>
                    <span className="font-semibold text-navy-950 tabular-nums">{app.aadhaar_number || '—'}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider block">KYC Docs</span>
                    <span className="font-semibold text-emerald-700 tabular-nums">{uploadedCount} / 6 Files</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-500 pt-0.5">
                  <span>
                    {app.city ? `${app.city}, ${app.state}` : 'Profile KYC'} · {app.occupation || 'Investor'}
                  </span>
                  <button
                    type="button"
                    onClick={() => openInspector(app)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white font-semibold text-xs transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {isSuperAdmin ? 'Inspect & Verify KYC' : 'View KYC Details'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* KYC Inspection & Approval Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 bg-navy-950 text-white border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div>
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <BadgeCheck className="w-5 h-5 text-emerald-400" />
                  KYC Review · {selected.full_name} ({selected.client_code})
                </h2>
                <p className="text-[11.5px] text-slate-300">{selected.email} · Current Status: {selected.demat_status}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  closeDocPreview();
                  setSelected(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <p className="font-semibold text-finblue-700 uppercase text-[10.5px] tracking-wider">Identity &amp; Address</p>
                  <p className="text-slate-600">DOB: <strong className="font-semibold text-navy-950">{selected.date_of_birth || '—'}</strong> ({selected.gender || '—'})</p>
                  <p className="text-slate-600">PAN: <strong className="font-semibold text-navy-950 tabular-nums">{selected.pan_number || '—'}</strong></p>
                  <p className="text-slate-600">Aadhaar: <strong className="font-semibold text-navy-950 tabular-nums">{selected.aadhaar_number || '—'}</strong></p>
                  <p className="text-slate-500 leading-snug pt-1">{selected.address || '—'}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <p className="font-semibold text-finblue-700 uppercase text-[10.5px] tracking-wider">Financial &amp; Experience</p>
                  <p className="text-slate-600">Occupation: <strong className="font-semibold text-navy-950">{selected.occupation || '—'}</strong></p>
                  <p className="text-slate-600">Income: <strong className="font-semibold text-navy-950">{selected.income_range || '—'}</strong></p>
                  <p className="text-slate-600">Source: <strong className="font-semibold text-navy-950">{selected.source_of_income || '—'}</strong></p>
                  <p className="text-slate-600">Experience: <strong className="font-semibold text-navy-950">{selected.trading_experience || '—'}</strong></p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <p className="font-semibold text-finblue-700 uppercase text-[10.5px] tracking-wider">Bank &amp; Demat</p>
                  <p className="text-slate-600">Bank: <strong className="font-semibold text-navy-950">{selected.bank_name || 'Via Bank Proof'}</strong></p>
                  <p className="text-slate-600">A/C: <strong className="font-semibold text-navy-950 tabular-nums">{selected.bank_account_masked || '—'}</strong></p>
                  <p className="text-slate-600">IFSC: <strong className="font-semibold text-navy-950 tabular-nums">{selected.bank_ifsc || '—'}</strong></p>
                  <p className="text-slate-600">Demat No: <strong className="font-semibold text-emerald-700 tabular-nums">{selected.demat_account_no || 'Pending Assignment'}</strong></p>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-finblue-600" />
                  Uploaded KYC Documents (Click to Inspect)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {DOC_LABELS.map((doc) => {
                    const meta = selected.kyc_documents?.[doc.key];
                    const available = Boolean(meta?.storagePath);
                    return (
                      <button
                        key={doc.key}
                        type="button"
                        disabled={!available || loadingDocKey === doc.key}
                        onClick={() => handlePreviewDocument(selected.id, doc.key, doc.label, meta)}
                        className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                          available
                            ? 'bg-white border-slate-200 hover:border-finblue-500 text-navy-950 shadow-xs'
                            : 'bg-slate-50 border-slate-200/60 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{doc.label}</p>
                          <p className="text-[10.5px] text-slate-500 truncate">
                            {loadingDocKey === doc.key
                              ? 'Loading file...'
                              : available
                              ? meta.fileName
                              : 'Not uploaded'}
                          </p>
                        </div>
                        {available && <Eye className="w-4 h-4 text-finblue-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {docPreview && (
                <div className="rounded-xl border border-finblue-200 bg-finblue-50/40 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-navy-950">
                      Previewing: {docPreview.label} ({docPreview.fileName})
                    </span>
                    <button
                      type="button"
                      onClick={closeDocPreview}
                      className="text-xs text-slate-600 hover:text-navy-950 px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-medium"
                    >
                      Close Preview
                    </button>
                  </div>
                  <div className="flex flex-col items-center justify-center bg-slate-100 rounded-lg p-3 max-h-[320px] overflow-auto">
                    {docPreview.mimeType === 'application/pdf' ? (
                      <>
                        <iframe title={docPreview.label} src={docPreview.url} className="w-full h-60 rounded bg-white" />
                        <a
                          href={docPreview.url}
                          download={docPreview.fileName}
                          className="mt-2 px-3 py-1.5 rounded-lg bg-navy-950 text-white font-semibold"
                        >
                          Download PDF
                        </a>
                      </>
                    ) : (
                      <img src={docPreview.url} alt={docPreview.label} className="max-h-68 rounded bg-white object-contain shadow" />
                    )}
                  </div>
                </div>
              )}

              {isSuperAdmin ? (
                <form onSubmit={handleSubmitDecision} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3.5">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setDecisionTab('APPROVE')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold transition-colors ${
                      decisionTab === 'APPROVE'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white text-slate-600 hover:text-navy-950 border border-slate-200'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve &amp; Activate Demat
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecisionTab('REJECT')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold transition-colors ${
                      decisionTab === 'REJECT'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'bg-white text-slate-600 hover:text-navy-950 border border-slate-200'
                    }`}
                  >
                    <XCircle className="w-4 h-4" /> Reject / Request Resubmission
                  </button>
                </div>

                {decisionTab === 'APPROVE' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Depository</label>
                      <select
                        value={depository}
                        onChange={(e) => {
                          const auto = buildAutoDematFields(selected?.id, e.target.value);
                          setDepository(auto.depository);
                          setDpName(auto.dp_name);
                          setDpId(auto.dp_id);
                          setBoId(auto.bo_id);
                          setDematAccountNo(auto.demat_account_no);
                        }}
                        className="admin-input w-full px-3 py-2 text-navy-950 font-semibold bg-white"
                      >
                        <option value="CDSL">CDSL</option>
                        <option value="NSDL">NSDL</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 mb-1">DP ID (Optional Auto)</label>
                      <input
                        type="text"
                        value={dpId}
                        onChange={(e) => setDpId(e.target.value.toUpperCase())}
                        placeholder="Auto e.g. 12081600"
                        className="admin-input w-full px-3 py-2 text-navy-950 bg-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 mb-1">BO ID (Optional Auto)</label>
                      <input
                        type="text"
                        value={boId}
                        onChange={(e) => setBoId(e.target.value.replace(/\D/g, ''))}
                        placeholder="Auto 8-digit BO"
                        className="admin-input w-full px-3 py-2 text-navy-950 bg-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 mb-1">DP Partner Name</label>
                      <input
                        type="text"
                        value={dpName}
                        onChange={(e) => setDpName(e.target.value)}
                        placeholder="GrowSmart Partner CDSL"
                        className="admin-input w-full px-3 py-2 text-navy-950 bg-white"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Rejection Reason *
                    </label>
                    <textarea
                      rows={2}
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="e.g., PAN card scan blurry or signature mismatch with PAN..."
                      className="admin-input w-full px-3 py-2 text-navy-950 bg-white"
                    />
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      closeDocPreview();
                      setSelected(null);
                    }}
                    className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className={`px-5 py-2 rounded-lg font-semibold text-white transition-colors disabled:opacity-50 ${
                      decisionTab === 'APPROVE'
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-rose-600 hover:bg-rose-700'
                    }`}
                  >
                    {submittingReview
                      ? 'Saving Decision...'
                      : decisionTab === 'APPROVE'
                      ? 'Confirm & Activate Demat'
                      : 'Confirm Rejection'}
                  </button>
                </div>
              </form>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between gap-3">
                  <p className="text-xs font-medium text-slate-600">
                    Read-Only View: Only Administrators have authority to Approve or Reject Demat KYC.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      closeDocPreview();
                      setSelected(null);
                    }}
                    className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold text-xs shrink-0"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Broker-Assisted Open Demat Registration Modal */}
      {showOpenDematModal && (
        <AdminOpenDematModal
          onClose={() => setShowOpenDematModal(false)}
          onSuccess={fetchApplications}
        />
      )}
    </div>
  );
};
