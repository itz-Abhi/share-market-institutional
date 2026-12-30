import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  User, Lock, Save, ShieldCheck, Landmark, IdCard,
  Mail, Phone, MapPin, Calendar, FileText, Users,
  UserPlus, Trash2, Briefcase, CheckCircle2, X, FileSpreadsheet,
  ArrowLeft, PieChart, Star, Info, ChevronRight, ChevronDown, ShieldAlert,
  CalendarClock, PauseCircle, XCircle, Layers, ArrowRightLeft,
  QrCode, ClipboardCheck, IndianRupee, HelpCircle, LogOut,
  Camera, Loader2
} from 'lucide-react';
import api from '../../services/api';
import {
  sanitizeMobile10, isValidMobile10, sanitizeName, isValidPersonName,
  sanitizePan, isValidPan, sanitizeIfsc, isValidIfsc,
  sanitizeBankAccount, isValidBankAccount, getMaxAdultDob,
  getTodayIsoDate, isAdultDob, isValidPastDob,
  MIN_ADULT_DOB, MIN_NOMINEE_DOB,
  sanitizeDpId, isValidDpId, sanitizeBoId, isValidBoId,
  sanitizeDematAccNo, isValidDematAccNo
} from '../../utils/validators';

const formatINR = (val) => '₹' + Math.round(Number(val) || 0).toLocaleString('en-IN');

const CompactSelect = ({ value, onChange, options, placeholder = 'Select', className = '', disabled = false }) => {
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const normalized = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );
  const selected = normalized.find((opt) => opt.value === value);

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium text-left flex items-center justify-between gap-2 focus:outline-none ${
          disabled
            ? 'bg-slate-100 text-slate-600 cursor-not-allowed'
            : 'bg-slate-50/70 hover:bg-white focus:bg-white focus:ring-2 focus:ring-finblue-500'
        }`}
      >
        <span className={`truncate ${selected ? 'text-navy-950' : 'text-slate-400'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1 z-40 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto py-1 text-xs sm:text-sm">
          {placeholder && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className={`w-full text-left px-3 py-1.5 hover:bg-slate-50 ${
                !value ? 'bg-blue-50 text-finblue-700 font-bold' : 'text-slate-400'
              }`}
            >
              {placeholder}
            </button>
          )}
          {normalized.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-1.5 hover:bg-slate-50 ${
                  active ? 'bg-blue-50 text-finblue-700 font-bold' : 'text-slate-700 font-medium'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const incomeSlabs = [
  'Below ₹1 Lakh',
  '₹1 Lakh – ₹5 Lakhs',
  '₹5 Lakhs – ₹10 Lakhs',
  '₹10 Lakhs – ₹25 Lakhs',
  '₹25 Lakhs – ₹1 Crore',
  'Above ₹1 Crore',
];

const normalizeIncomeSlab = (val = '') => {
  const s = String(val || '').trim();
  if (s === '₹1 Lakh – ₹5 Lakh') return '₹1 Lakh – ₹5 Lakhs';
  if (s === '₹5 Lakh – ₹10 Lakh') return '₹5 Lakhs – ₹10 Lakhs';
  if (s === '₹10 Lakh – ₹25 Lakh') return '₹10 Lakhs – ₹25 Lakhs';
  if (s === '₹25 Lakh – ₹1 Crore') return '₹25 Lakhs – ₹1 Crore';
  return s;
};

const occupations = [
  'Private Sector',
  'Government Sector',
  'Self-Employed',
  'Student',
  'Farmer',
];

const normalizeOccupation = (val = '') => {
  const s = String(val || '').trim();
  if (s === 'Salaried Professional' || s === 'Salaried - Private Sector') return 'Private Sector';
  if (s === 'Salaried - Govt / PSU') return 'Government Sector';
  if (s === 'Business Owner' || s === 'Business / Self-Employed') return 'Self-Employed';
  if (s === 'Farmer / Agriculturist') return 'Farmer';
  return s;
};

const nomineeRelations = [
  'Spouse',
  'Son',
  'Daughter',
  'Father',
  'Mother',
  'Sibling',
  'Other',
];

export const ProfilePage = () => {
  const { user, updateProfile, uploadAvatar, updateSessionToken, logout } = useAuth();
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef(null);
  const { addToast } = useToast();
  const navigate = useNavigate();

  // Mobile-only profile navigation state ('HOME' | 'PERSONAL' | 'DEMAT')
  const [mobileSection, setMobileSection] = useState('HOME');
  const [segmentsOpen, setSegmentsOpen] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [accountInfoModal, setAccountInfoModal] = useState(null);
  const [settlementFreq, setSettlementFreq] = useState(() => {
    try {
      return localStorage.getItem('finvexa_settlement_freq') || 'Quarterly';
    } catch {
      return 'Quarterly';
    }
  });
  const [ddpiEnabled, setDdpiEnabled] = useState(() => {
    try {
      return localStorage.getItem('finvexa_ddpi_enabled') === 'true';
    } catch {
      return false;
    }
  });
  const [mtfEnabled, setMtfEnabled] = useState(() => {
    try {
      return localStorage.getItem('finvexa_mtf_enabled') === 'true';
    } catch {
      return false;
    }
  });
  const [mandateUpi, setMandateUpi] = useState(() => {
    try {
      return localStorage.getItem('finvexa_asba_upi') || '';
    } catch {
      return '';
    }
  });
  const [freezeDuration, setFreezeDuration] = useState('7 Days');
  const [freezeReason, setFreezeReason] = useState('');
  const [closureReason, setClosureReason] = useState('Not Trading Anymore');
  const [profileRequests, setProfileRequests] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('finvexa_profile_requests') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const recordProfileRequest = (type, detail, status = 'SUBMITTED') => {
    const entry = {
      id: `REQ-${Math.floor(100000 + Math.random() * 900000)}`,
      type,
      detail,
      status,
      date: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    };
    const next = [entry, ...profileRequests].slice(0, 20);
    setProfileRequests(next);
    try {
      localStorage.setItem('finvexa_profile_requests', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    return entry;
  };
  const [rmRating, setRmRating] = useState(() => {
    try {
      return Number(localStorage.getItem('finvexa_rm_rating') || 0);
    } catch {
      return 0;
    }
  });
  const [draftRating, setDraftRating] = useState(5);

  // 1. Personal & KYC Details
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [mobileNumber, setMobileNumber] = useState(sanitizeMobile10(user?.mobile_number || ''));
  const [address, setAddress] = useState(user?.address || '');
  const [dateOfBirth, setDateOfBirth] = useState(user?.date_of_birth || '');
  const [panNumber, setPanNumber] = useState(user?.pan_number || '');
  const [savingPersonal, setSavingPersonal] = useState(false);

  // 2. Income Details
  const [annualIncome, setAnnualIncome] = useState(normalizeIncomeSlab(user?.income_details?.annual_income || ''));
  const [occupation, setOccupation] = useState(normalizeOccupation(user?.income_details?.occupation || ''));
  const [savingIncome, setSavingIncome] = useState(false);

  // 3. Nominee Details + Add Nominee
  const [nominees, setNominees] = useState(Array.isArray(user?.nominees) ? user.nominees : []);
  const [showAddNominee, setShowAddNominee] = useState(false);
  const [newNominee, setNewNominee] = useState({
    full_name: '',
    relationship: 'Spouse',
    date_of_birth: '',
    allocation_percent: '100',
  });
  const [savingNominees, setSavingNominees] = useState(false);

  // 4. Banking Details
  const [bankName, setBankName] = useState(user?.banking_details?.bank_name || '');
  const [accountNumber, setAccountNumber] = useState(user?.banking_details?.account_number || '');
  const [ifscCode, setIfscCode] = useState(user?.banking_details?.ifsc_code || '');
  const [branchName, setBranchName] = useState(user?.banking_details?.branch_name || '');
  const [savingBank, setSavingBank] = useState(false);

  // 5. Demat Account Details
  const [depository, setDepository] = useState(user?.demat_details?.depository || 'CDSL');
  const [dpName, setDpName] = useState(user?.demat_details?.dp_name || '');
  const [dpId, setDpId] = useState(user?.demat_details?.dp_id || '');
  const [boId, setBoId] = useState(user?.demat_details?.bo_id || '');
  const [dematAccountNo, setDematAccountNo] = useState(user?.demat_details?.demat_account_no || '');
  const [savingDemat, setSavingDemat] = useState(false);

  // 6. Security Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name || '');
    setMobileNumber(sanitizeMobile10(user.mobile_number || ''));
    setAddress(user.address || '');
    setDateOfBirth(user.date_of_birth || '');
    setPanNumber(sanitizePan(user.pan_number || ''));
    setAnnualIncome(normalizeIncomeSlab(user.income_details?.annual_income || ''));
    setOccupation(normalizeOccupation(user.income_details?.occupation || ''));
    setNominees(Array.isArray(user.nominees) ? user.nominees : []);
    setBankName(user.banking_details?.bank_name || '');
    setAccountNumber(sanitizeBankAccount(user.banking_details?.account_number || ''));
    setIfscCode(sanitizeIfsc(user.banking_details?.ifsc_code || ''));
    setBranchName(user.banking_details?.branch_name || '');
    const dep = user.demat_details?.depository || 'CDSL';
    setDepository(dep);
    setDpName(String(user.demat_details?.dp_name || '').replace(/FINVEXA/gi, 'GrowSmart'));
    setDpId(sanitizeDpId(user.demat_details?.dp_id || '', dep));
    setBoId(sanitizeBoId(user.demat_details?.bo_id || ''));
    setDematAccountNo(sanitizeDematAccNo(user.demat_details?.demat_account_no || '', dep));
  }, [user]);

  const isPanValid = !panNumber || isValidPan(panNumber);
  const isKycLocked = Boolean(
    user?.kyc_documents?.pan_card ||
    /^(Active|Verified|Approved|KYC Submitted|Pending Verification)/i.test(String(user?.demat_status || ''))
  );
  const isPanLocked = Boolean(user?.pan_number && isKycLocked);
  const totalAllocation = nominees.reduce((sum, n) => sum + (Number(n.allocation_percent) || 0), 0);
  const remainingShare = Math.max(0, 100 - totalAllocation);

  const handlePersonalSubmit = async (e) => {
    e.preventDefault();
    if (!isValidPersonName(fullName)) {
      addToast('Please enter a valid full name (letters only).', 'warning');
      return;
    }
    if (!isValidMobile10(mobileNumber)) {
      addToast('Mobile number must be exactly 10 valid Indian digits (starting with 6-9).', 'warning');
      return;
    }
    if (dateOfBirth && !isAdultDob(dateOfBirth)) {
      addToast('Account holder must be between 18 and 100 years old.', 'warning');
      return;
    }
    if (panNumber && !isPanValid) {
      addToast('PAN must be 10 characters (5 letters, 4 digits, 1 letter).', 'warning');
      return;
    }
    if (address.trim() && address.trim().length < 10) {
      addToast('Please enter a complete address (at least 10 characters).', 'warning');
      return;
    }
    try {
      setSavingPersonal(true);
      await updateProfile({
        full_name: fullName,
        mobile_number: mobileNumber,
        address,
        date_of_birth: dateOfBirth,
        pan_number: panNumber,
      });
      addToast('Personal details updated successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to update personal details', 'error');
    } finally {
      setSavingPersonal(false);
    }
  };

  const handleIncomeSubmit = async (e) => {
    e.preventDefault();
    try {
      setSavingIncome(true);
      await updateProfile({
        income_details: {
          annual_income: annualIncome,
          occupation,
        },
      });
      addToast('Income details updated successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to update income details', 'error');
    } finally {
      setSavingIncome(false);
    }
  };

  const handleOpenAddNominee = () => {
    setNewNominee({
      full_name: '',
      relationship: 'Spouse',
      date_of_birth: '',
      allocation_percent: String(remainingShare > 0 ? remainingShare : 10),
    });
    setShowAddNominee(true);
  };

  const handleAddNomineeSubmit = async (e) => {
    e.preventDefault();
    const share = Number(newNominee.allocation_percent) || 0;
    if (!isValidPersonName(newNominee.full_name)) {
      addToast('Please enter a valid nominee full name (letters only).', 'warning');
      return;
    }
    if (newNominee.date_of_birth && !isValidPastDob(newNominee.date_of_birth)) {
      addToast('Nominee date of birth cannot be in the future.', 'warning');
      return;
    }
    if (share <= 0 || totalAllocation + share > 100) {
      addToast(`Nominee share must be between 1% and ${remainingShare}%.`, 'warning');
      return;
    }

    const updatedList = [
      ...nominees,
      {
        id: Date.now(),
        full_name: newNominee.full_name.trim(),
        relationship: newNominee.relationship,
        date_of_birth: newNominee.date_of_birth,
        allocation_percent: share,
      },
    ];

    try {
      setSavingNominees(true);
      await updateProfile({ nominees: updatedList });
      setNominees(updatedList);
      setShowAddNominee(false);
      addToast('Nominee added successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to add nominee', 'error');
    } finally {
      setSavingNominees(false);
    }
  };

  const handleRemoveNominee = async (nomineeId) => {
    const updatedList = nominees.filter((n) => n.id !== nomineeId);
    try {
      setSavingNominees(true);
      await updateProfile({ nominees: updatedList });
      setNominees(updatedList);
      addToast('Nominee removed.', 'info');
    } catch (err) {
      addToast(err.message || 'Failed to remove nominee', 'error');
    } finally {
      setSavingNominees(false);
    }
  };

  const handleBankingSubmit = async (e) => {
    e.preventDefault();
    if (accountNumber && !isValidBankAccount(accountNumber)) {
      addToast('Bank account number must be between 9 and 18 digits.', 'warning');
      return;
    }
    if (ifscCode && !isValidIfsc(ifscCode)) {
      addToast('IFSC code must be 11 characters (e.g. HDFC0000240).', 'warning');
      return;
    }
    try {
      setSavingBank(true);
      await updateProfile({
        banking_details: {
          bank_name: bankName,
          account_number: accountNumber,
          ifsc_code: ifscCode,
          branch_name: branchName,
        },
      });
      addToast('Banking details saved successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to update banking details', 'error');
    } finally {
      setSavingBank(false);
    }
  };

  const handleDematSubmit = async (e) => {
    e.preventDefault();
    if (dpId && !isValidDpId(dpId, depository)) {
      addToast(
        depository === 'CDSL'
          ? 'CDSL DP ID must be exactly 8 numeric digits (e.g. 12081600).'
          : 'NSDL DP ID must start with IN followed by 6 digits (e.g. IN300214).',
        'warning'
      );
      return;
    }
    if (boId && !isValidBoId(boId)) {
      addToast('BO ID must be 8 or 16 digits.', 'warning');
      return;
    }
    if (dematAccountNo && !isValidDematAccNo(dematAccountNo, depository)) {
      addToast(
        depository === 'CDSL'
          ? 'CDSL Demat Account No must be exactly 16 digits.'
          : 'NSDL Demat Account No must start with IN followed by 14 digits.',
        'warning'
      );
      return;
    }
    try {
      setSavingDemat(true);
      await updateProfile({
        demat_details: {
          depository,
          dp_name: dpName,
          dp_id: dpId,
          bo_id: boId,
          demat_account_no: dematAccountNo,
        },
      });
      addToast('Demat account details saved successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to update Demat details', 'error');
    } finally {
      setSavingDemat(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      addToast('New passwords do not match', 'error');
      return;
    }
    if (
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      addToast('New password must be 8+ chars with uppercase, lowercase, number, and special character.', 'error');
      return;
    }

    try {
      setSavingPassword(true);
      const res = await api.put('/users/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      if (res?.data?.token) {
        updateSessionToken(res.data.token);
      }
      addToast(res.message || 'Password changed successfully', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      addToast(err.message || 'Failed to change password', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const rawProfilePhotoUrl =
    user?.avatar_url ||
    user?.profile_image ||
    user?.kyc_documents?.photograph?.url ||
    user?.kyc_documents?.photograph?.data_url ||
    '';

  const apiBase = import.meta.env.VITE_API_BASE_URL || '/api';
  const profilePhotoUrl = rawProfilePhotoUrl.startsWith('/api/')
    ? `${apiBase.replace(/\/$/, '')}${rawProfilePhotoUrl.slice(4)}`
    : rawProfilePhotoUrl;

  const triggerAvatarPicker = () => {
    if (uploadingAvatar) return;
    avatarInputRef.current?.click();
  };

  const handleAvatarFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      addToast('Please choose a PNG, JPG, or WebP image.', 'error');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      addToast('Profile image must be smaller than 3 MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      const isValidImage = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
        img.onerror = () => resolve(false);
        img.src = dataUrl;
      });
      if (!isValidImage) {
        addToast('Invalid or corrupted image file. Please select a genuine PNG, JPG, or WebP image.', 'error');
        return;
      }
      try {
        setUploadingAvatar(true);
        await uploadAvatar(dataUrl);
        addToast('Profile photo updated!', 'success');
      } catch (err) {
        addToast(err.message || 'Could not update profile photo.', 'error');
      } finally {
        setUploadingAvatar(false);
      }
    };
    reader.onerror = () => {
      addToast('Failed to read selected image file.', 'error');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveRating = () => {
    setRmRating(draftRating);
    try {
      localStorage.setItem('finvexa_rm_rating', String(draftRating));
    } catch {
      // ignore storage errors
    }
    setRatingOpen(false);
    addToast(`Thank you for rating your Relationship Manager (${draftRating}★)!`, 'success');
  };

  return (
    <div className="space-y-6 md:space-y-8 max-w-6xl mx-auto pb-8">
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleAvatarFileChange}
        className="hidden"
      />
      {/* Mobile-Only My Profile Home Screen (< md, matches reference screenshot) */}
      <div className="md:hidden space-y-4">
        {/* Top Bar */}
        <div className="flex items-center justify-between py-1">
          <button
            type="button"
            onClick={() => (mobileSection === 'HOME' ? navigate('/dashboard') : setMobileSection('HOME'))}
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 hover:text-navy-950"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <h1 className="text-sm font-extrabold text-navy-950">
            {mobileSection === 'PERSONAL'
              ? 'Personal & KYC'
              : mobileSection === 'DEMAT'
              ? 'Demat & Banking'
              : 'My Profile'}
          </h1>
          <span className="w-12" />
        </div>

        {mobileSection === 'HOME' && (
          <div className="space-y-4">
            {/* Executive Dark Navy Identity Hero + Integrated 4-Action Dock */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#070E1D] via-[#0F1E3A] to-[#152E5C] text-white p-4 shadow-lg shadow-navy-950/15 space-y-4">
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={triggerAvatarPicker}
                  disabled={uploadingAvatar}
                  aria-label="Upload profile photo"
                  title="Upload profile photo"
                  className="relative w-14 h-14 rounded-full p-[2px] bg-gradient-to-tr from-emerald-400 to-finblue-400 shrink-0 group focus:outline-none"
                >
                  <div className="w-full h-full rounded-full overflow-hidden bg-[#0B1528] text-white flex items-center justify-center font-extrabold text-lg">
                    {profilePhotoUrl ? (
                      <img src={profilePhotoUrl} alt={user?.full_name || 'User'} className="w-full h-full object-cover" />
                    ) : (
                      <span>{user?.full_name?.charAt(0).toUpperCase() || 'U'}</span>
                    )}
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-finblue-500 text-white border-2 border-[#0F1E3A] flex items-center justify-center shadow-xs group-hover:bg-finblue-400 transition-colors">
                    {uploadingAvatar ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Camera className="w-2.5 h-2.5" />}
                  </span>
                </button>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold uppercase tracking-tight truncate">
                    {user?.full_name || 'Investor'}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">{user?.email || ''}</p>
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10.5px] font-bold text-blue-200 tabular-nums">
                      ID: {user?.client_code || 'GS-1000'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Active
                    </span>
                  </div>
                </div>
              </div>

              {/* 4-Column Quick Dock */}
              <div className="grid grid-cols-4 gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setMobileSection('PERSONAL')}
                  className="rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 py-2.5 px-1 flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <IdCard className="w-4 h-4 text-blue-300" />
                  <span className="text-[10.5px] font-bold text-white">Personal</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSegmentsOpen(true)}
                  className="rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 py-2.5 px-1 flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <PieChart className="w-4 h-4 text-indigo-300" />
                  <span className="text-[10.5px] font-bold text-white">Segments</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMobileSection('DEMAT')}
                  className="rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 py-2.5 px-1 flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <Briefcase className="w-4 h-4 text-emerald-300" />
                  <span className="text-[10.5px] font-bold text-white">Demat</span>
                </button>

                <Link
                  to="/dashboard/reports"
                  className="rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 py-2.5 px-1 flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <FileText className="w-4 h-4 text-amber-300" />
                  <span className="text-[10.5px] font-bold text-white">Reports</span>
                </Link>
              </div>
            </div>

            {/* Track Requests & Brokerage Charges (Side-by-Side Quick Cards) */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setAccountInfoModal('TRACK')}
                className="text-left bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs flex flex-col justify-between gap-2 active:scale-[0.98] transition-transform"
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#0D52F4] flex items-center justify-center">
                    <ClipboardCheck className="w-4 h-4" />
                  </div>
                  {profileRequests.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[#0D52F4] text-[10px] font-extrabold tabular-nums">
                      {profileRequests.length}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-xs font-extrabold text-navy-950 block">Track Requests</span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">Modification status</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setAccountInfoModal('BROKERAGE')}
                className="text-left bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs flex flex-col justify-between gap-2 active:scale-[0.98] transition-transform"
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <IndianRupee className="w-4 h-4" />
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <div>
                  <span className="text-xs font-extrabold text-navy-950 block">Brokerage Charges</span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">Applicable rate &amp; fees</span>
                </div>
              </button>
            </div>

            {/* Relationship Manager Card */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
                  Relationship Manager
                </span>
                <Link to="/contact" className="text-slate-400 hover:text-finblue-600" aria-label="RM Info">
                  <Info className="w-4 h-4" />
                </Link>
              </div>

              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-navy-950 text-white flex items-center justify-center font-extrabold text-xs shrink-0">
                    RM
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-navy-950 truncate">Basic Plan Representative</p>
                    <p className="text-[10.5px] text-slate-500 truncate">GrowSmart Support Desk</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-xs font-bold text-navy-950 shrink-0 tabular-nums">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  {rmRating}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/contact?subject=Relationship+Manager+Callback"
                  className="py-2 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-navy-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Call Now</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setDraftRating(rmRating || 5);
                    setRatingOpen(true);
                  }}
                  className="py-2 px-3 rounded-xl bg-[#0D52F4] hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                >
                  <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                  <span>Add Rating</span>
                </button>
              </div>
            </div>

            {/* Account Management 2-Column Tile Grid */}
            <div className="space-y-2">
              <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 px-1">
                Account Management
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  {
                    key: 'BANK',
                    title: 'Bank Account',
                    sub: 'Edit bank details',
                    icon: Landmark,
                    tone: 'bg-blue-50 text-[#0D52F4]',
                    onClick: () => setMobileSection('DEMAT')
                  },
                  {
                    key: 'DDPI',
                    title: 'DDPI Status',
                    sub: ddpiEnabled ? 'Active · e-Sign' : 'Pledge & debit',
                    icon: ShieldCheck,
                    tone: 'bg-emerald-50 text-emerald-600',
                    onClick: () => setAccountInfoModal('DDPI')
                  },
                  {
                    key: 'SETTLEMENT',
                    title: 'Fund Settlement',
                    sub: settlementFreq,
                    icon: CalendarClock,
                    tone: 'bg-indigo-50 text-indigo-600',
                    onClick: () => setAccountInfoModal('SETTLEMENT')
                  },
                  {
                    key: 'FREEZE',
                    title: 'Temporary Freeze',
                    sub: 'Block trading',
                    icon: PauseCircle,
                    tone: 'bg-amber-50 text-amber-600',
                    onClick: () => setAccountInfoModal('FREEZE')
                  },
                  {
                    key: 'MTF',
                    title: 'MTF',
                    sub: mtfEnabled ? 'Active · 4× Margin' : 'Margin facility',
                    icon: Layers,
                    tone: 'bg-blue-50 text-finblue-600',
                    onClick: () => setAccountInfoModal('MTF')
                  },
                  {
                    key: 'UPI_MANDATE',
                    title: 'UPI Mandate',
                    sub: mandateUpi ? 'Linked' : 'ASBA delivery',
                    icon: QrCode,
                    tone: 'bg-emerald-50 text-emerald-600',
                    onClick: () => setAccountInfoModal('UPI_MANDATE')
                  },
                  {
                    key: 'TRANSFER',
                    title: 'Transfer Stocks',
                    sub: 'Unavailable',
                    icon: ArrowRightLeft,
                    tone: 'bg-slate-100 text-slate-500',
                    onClick: () => setAccountInfoModal('TRANSFER')
                  },
                  {
                    key: 'CLOSE',
                    title: 'Close Account',
                    sub: 'Close demat',
                    icon: XCircle,
                    tone: 'bg-rose-50 text-rose-600',
                    onClick: () => setAccountInfoModal('CLOSE')
                  }
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={item.onClick}
                      className="text-left bg-white rounded-2xl border border-slate-200/90 p-3 shadow-2xs flex items-center gap-2.5 active:scale-[0.98] transition-transform"
                    >
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${item.tone}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[11.5px] font-bold text-navy-950 block truncate">{item.title}</span>
                        <span className="text-[10px] text-slate-500 block truncate">{item.sub}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Help & Support (2-Column Cards) */}
            <div className="space-y-2">
              <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 px-1">
                Help &amp; Support
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to="/contact"
                  className="bg-white rounded-2xl border border-slate-200/90 p-3 shadow-2xs flex items-center gap-2.5 active:scale-[0.98] transition-transform"
                >
                  <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#0D52F4] flex items-center justify-center shrink-0">
                    <HelpCircle className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11.5px] font-bold text-navy-950 block truncate">Ask Support</span>
                    <span className="text-[10px] text-slate-500 block truncate">Fast answers</span>
                  </div>
                </Link>

                <Link
                  to="/contact?subject=Speak+with+Agent"
                  className="bg-white rounded-2xl border border-slate-200/90 p-3 shadow-2xs flex items-center gap-2.5 active:scale-[0.98] transition-transform"
                >
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11.5px] font-bold text-navy-950 block truncate">Call Us</span>
                    <span className="text-[10px] text-slate-500 block truncate">Talk to agent</span>
                  </div>
                </Link>
              </div>
            </div>

            {/* Log Out of All Devices Separate Card */}
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
              className="w-full bg-rose-50/70 hover:bg-rose-50 rounded-2xl border border-rose-200/90 px-4 py-3 shadow-2xs flex items-center justify-center gap-2 text-rose-600 font-extrabold text-xs active:scale-[0.99] transition-all"
            >
              <LogOut className="w-4 h-4" />
              <span>Log Out of All Devices</span>
            </button>
          </div>
        )}
      </div>

      {/* Desktop Header & Capital Snapshot (>= md unchanged) */}
      <div className="hidden md:block space-y-8">
      {/* Header */}
      <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={triggerAvatarPicker}
            disabled={uploadingAvatar}
            aria-label="Upload profile photo"
            title="Upload profile photo"
            className="relative w-12 h-12 rounded-full p-[2px] bg-gradient-to-tr from-navy-950 to-finblue-600 shrink-0 group focus:outline-none"
          >
            <div className="w-full h-full rounded-full overflow-hidden bg-gradient-to-tr from-navy-950 to-finblue-600 text-white flex items-center justify-center font-extrabold text-base">
              {profilePhotoUrl ? (
                <img src={profilePhotoUrl} alt={user?.full_name || 'User'} className="w-full h-full object-cover" />
              ) : (
                <span>{user?.full_name?.charAt(0).toUpperCase() || 'U'}</span>
              )}
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-finblue-600 text-white border-2 border-white flex items-center justify-center shadow-xs group-hover:bg-finblue-700 transition-colors">
              {uploadingAvatar ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Camera className="w-2.5 h-2.5" />}
            </span>
          </button>
          <div>
            <h1 className="text-2xl font-extrabold text-navy-950 flex items-center gap-2">
              Personal Details, Nominee &amp; Account Settings
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Manage your KYC profile, contact &amp; address, PAN details, income slab, nominees, banking, and password.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white border border-slate-200 shadow-2xs text-xs font-extrabold text-navy-950 tabular-nums self-start sm:self-auto">
          <IdCard className="w-4 h-4 text-finblue-600" />
          <span>Client Code: {user?.client_code || 'GS-1000'}</span>
        </div>
      </div>

      {/* Client Capital Snapshot Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Client Name</p>
          <p className="text-sm font-extrabold text-navy-950 mt-1 truncate">{user?.full_name}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Deposit</p>
          <p className="text-sm font-extrabold text-navy-950 mt-1 tabular-nums">{formatINR(user?.total_deposit)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Withdrawn</p>
          <p className="text-sm font-extrabold text-navy-950 mt-1 tabular-nums">{formatINR(user?.total_withdrawn)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Net Profit</p>
          <p className={`text-sm font-extrabold mt-1 tabular-nums ${Number(user?.net_profit || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {Number(user?.net_profit || 0) > 0 ? `+${formatINR(user?.net_profit)}` : formatINR(user?.net_profit)}
          </p>
        </div>
      </div>
      </div>

      {/* ROW 1: Personal Details (1-6) | Income Details + Nominee Details (7-9) */}
      <div className={`${mobileSection === 'PERSONAL' ? 'grid' : 'hidden md:grid'} grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start`}>
        {/* LEFT: Personal & KYC Details (Name, Contact, Email, DOB, PAN, Address) */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3.5 min-w-0">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <h2 className="text-sm sm:text-base font-extrabold text-navy-950 flex items-center gap-2 whitespace-nowrap">
              <FileText className="w-4 h-4 text-finblue-600 shrink-0" />
              Personal &amp; KYC Details
            </h2>
            {isPanValid && panNumber && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700 whitespace-nowrap shrink-0">
                <CheckCircle2 className="w-3 h-3" /> PAN Verified
              </span>
            )}
          </div>

          <form onSubmit={handlePersonalSubmit} className="space-y-3">
            {/* Name & Contact Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    maxLength={100}
                    disabled={isKycLocked}
                    readOnly={isKycLocked}
                    value={fullName}
                    onChange={(e) => {
                      if (!isKycLocked) setFullName(sanitizeName(e.target.value));
                    }}
                    className={`w-full pl-9 pr-3 py-2 rounded-lg border text-sm font-medium focus:outline-none ${
                      isKycLocked
                        ? 'border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed'
                        : 'border-slate-200 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-finblue-500'
                    }`}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Mobile Number *
                  </label>
                  <span className="text-[10px] font-bold text-slate-400 tabular-nums">
                    {mobileNumber.length}/10
                  </span>
                </div>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-xs font-extrabold text-slate-500 select-none">+91</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    disabled={isKycLocked}
                    readOnly={isKycLocked}
                    value={mobileNumber}
                    onChange={(e) => {
                      if (!isKycLocked) setMobileNumber(sanitizeMobile10(e.target.value));
                    }}
                    placeholder="9876543210"
                    className={`w-full pl-10 pr-3 py-2 rounded-lg border text-sm font-medium tabular-nums focus:outline-none ${
                      isKycLocked
                        ? 'border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed'
                        : 'border-slate-200 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-finblue-500'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Primary Email */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Email Address (Primary Identity)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-500 text-sm cursor-not-allowed"
                />
              </div>
            </div>

            {/* Date of Birth & PAN Number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Date of Birth
                  </label>
                  <span className="text-[10px] font-semibold text-slate-400">18+ Years</span>
                </div>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="date"
                    min={MIN_ADULT_DOB}
                    max={getMaxAdultDob()}
                    disabled={isKycLocked}
                    readOnly={isKycLocked}
                    value={dateOfBirth}
                    onChange={(e) => {
                      if (!isKycLocked) setDateOfBirth(e.target.value);
                    }}
                    className={`w-full pl-9 pr-3 py-2 rounded-lg border text-sm font-medium tabular-nums focus:outline-none ${
                      isKycLocked
                        ? 'bg-slate-100 border-slate-200 text-slate-600 cursor-not-allowed'
                        : dateOfBirth && !isAdultDob(dateOfBirth)
                        ? 'bg-slate-50/70 border-rose-300 focus:bg-white focus:ring-2 focus:ring-rose-500'
                        : 'bg-slate-50/70 border-slate-200 focus:bg-white focus:ring-2 focus:ring-finblue-500'
                    }`}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">
                    PAN Number
                  </label>
                  <span className={`text-[10px] font-bold tabular-nums ${
                    panNumber.length === 10 && isPanValid ? 'text-emerald-600' : 'text-slate-400'
                  }`}>
                    {panNumber.length}/10
                  </span>
                </div>
                <div className="relative">
                  <IdCard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    maxLength={10}
                    value={panNumber}
                    disabled={isPanLocked}
                    readOnly={isPanLocked}
                    onChange={(e) => {
                      if (!isPanLocked) setPanNumber(sanitizePan(e.target.value));
                    }}
                    placeholder="e.g. ABCDE1234F"
                    className={`w-full pl-9 pr-3 py-2 rounded-lg border text-sm font-bold uppercase tabular-nums focus:outline-none ${
                      isPanLocked
                        ? 'bg-slate-100 border-slate-200 text-slate-600 cursor-not-allowed'
                        : panNumber && !isPanValid
                        ? 'bg-slate-50/70 border-rose-300 focus:bg-white focus:ring-2 focus:ring-rose-500'
                        : 'bg-slate-50/70 border-slate-200 focus:bg-white focus:ring-2 focus:ring-finblue-500'
                    }`}
                  />
                </div>
                <p className={`text-[10px] font-semibold mt-1 ${
                  isPanLocked ? 'text-slate-500' : panNumber && !isPanValid ? 'text-rose-600' : 'text-slate-400'
                }`}>
                  {isPanLocked
                    ? 'Locked after KYC submission. Contact Support to request a PAN update.'
                    : 'Format: 5 letters • 4 digits • 1 letter'}
                </p>
              </div>
            </div>

            {/* Address */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">
                  Residential / Correspondence Address
                </label>
                <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                  {address.length}/500
                </span>
              </div>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <textarea
                  rows={2}
                  maxLength={500}
                  disabled={isKycLocked}
                  readOnly={isKycLocked}
                  value={address}
                  onChange={(e) => {
                    if (!isKycLocked) setAddress(e.target.value);
                  }}
                  placeholder="House/Flat No., Street, City, State & Pincode"
                  className={`w-full pl-9 pr-3 py-2 rounded-lg border text-sm font-medium focus:outline-none resize-none ${
                    isKycLocked
                      ? 'border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed'
                      : 'border-slate-200 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-finblue-500'
                  }`}
                />
              </div>
            </div>

            {isKycLocked ? (
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-600 flex items-center justify-between gap-2">
                <span>Locked after KYC submission.</span>
                <Link to="/contact?subject=Update+Personal+KYC+Details" className="text-finblue-600 hover:underline font-bold shrink-0">
                  Contact Support →
                </Link>
              </div>
            ) : (
              <button
                type="submit"
                disabled={savingPersonal}
                className="w-full py-2.5 rounded-lg bg-finblue-600 hover:bg-finblue-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {savingPersonal ? 'Saving Personal Details...' : 'Save Personal Details'}
              </button>
            )}
          </form>
        </div>

        {/* RIGHT: Nominee Details (+ Add Nominee) & Income Details */}
        <div className="lg:col-span-6 space-y-4 sm:space-y-5">
          {/* Nominee Details + Add Nominee */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-navy-950 flex items-center gap-2">
                  <Users className="w-4 h-4 text-finblue-600" />
                  Nominee Details
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Allocated Share: <strong className="text-navy-950">{totalAllocation}%</strong> / 100% ({nominees.length}/3)
                </p>
              </div>

              {nominees.length < 3 && remainingShare > 0 && !showAddNominee && (
                <button
                  type="button"
                  onClick={handleOpenAddNominee}
                  className="px-3 py-1.5 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Nominee</span>
                </button>
              )}
            </div>

            {/* Existing Nominees List */}
            {nominees.length === 0 && !showAddNominee ? (
              <p className="text-xs text-slate-500 py-1">
                No nominee added yet. Click <strong className="text-navy-950">Add Nominee</strong> to add one.
              </p>
            ) : (
              <div className="space-y-2">
                {nominees.map((nominee) => (
                  <div
                    key={nominee.id}
                    className="px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-extrabold text-navy-950 truncate">{nominee.full_name}</p>
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200/80 text-[10px] font-bold text-finblue-700">
                          {nominee.relationship}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        DOB: {nominee.date_of_birth || 'Not provided'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-emerald-700 tabular-nums">
                        {nominee.allocation_percent}% Share
                      </span>
                      <button
                        type="button"
                        disabled={savingNominees}
                        onClick={() => handleRemoveNominee(nominee.id)}
                        title="Remove nominee"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Add Nominee Inline Form */}
            {showAddNominee && (
              <form
                onSubmit={handleAddNomineeSubmit}
                className="p-4 rounded-2xl bg-blue-50/50 border border-blue-200/90 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-navy-950 inline-flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5 text-finblue-600" />
                    Add New Nominee
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAddNominee(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Nominee Name *</label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={newNominee.full_name}
                      onChange={(e) => setNewNominee({ ...newNominee, full_name: sanitizeName(e.target.value) })}
                      placeholder="Full legal name"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium focus:ring-2 focus:ring-finblue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Relationship *</label>
                    <CompactSelect
                      value={newNominee.relationship}
                      onChange={(val) => setNewNominee({ ...newNominee, relationship: val })}
                      options={nomineeRelations}
                      placeholder=""
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Nominee DOB</label>
                    <input
                      type="date"
                      min={MIN_NOMINEE_DOB}
                      max={getTodayIsoDate()}
                      value={newNominee.date_of_birth}
                      onChange={(e) => setNewNominee({ ...newNominee, date_of_birth: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium tabular-nums focus:ring-2 focus:ring-finblue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Allocation % (Max {remainingShare}%)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max={remainingShare || 100}
                      required
                      value={newNominee.allocation_percent}
                      onChange={(e) => setNewNominee({ ...newNominee, allocation_percent: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold tabular-nums focus:ring-2 focus:ring-finblue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddNominee(false)}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingNominees}
                    className="px-4 py-2 rounded-xl bg-finblue-600 hover:bg-finblue-700 text-white text-xs font-bold shadow-sm disabled:opacity-50"
                  >
                    {savingNominees ? 'Saving...' : 'Save Nominee'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Income Details */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <h2 className="text-sm sm:text-base font-extrabold text-navy-950 flex items-center gap-2 pb-2.5 border-b border-slate-100">
              <Briefcase className="w-4 h-4 text-emerald-600" />
              Income Details
            </h2>

            <form onSubmit={handleIncomeSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Annual Income Slab
                  </label>
                  <CompactSelect
                    value={annualIncome}
                    onChange={setAnnualIncome}
                    options={incomeSlabs}
                    placeholder="Select Income Range"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Occupation Type
                  </label>
                  <CompactSelect
                    value={occupation}
                    onChange={setOccupation}
                    options={occupations}
                    placeholder="Select Occupation"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingIncome}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {savingIncome ? 'Saving Income Details...' : 'Save Income Details'}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* ROW 2: Banking Details & Update Password */}
      <div className={`${mobileSection === 'DEMAT' ? 'grid' : 'hidden md:grid'} grid-cols-1 lg:grid-cols-2 gap-6 items-start`}>
        {/* Linked Banking Details */}
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm space-y-4">
          <h2 className="text-base font-extrabold text-navy-950 flex items-center gap-2 pb-3 border-b border-slate-100">
            <Landmark className="w-4 h-4 text-finblue-600" />
            Banking Details
          </h2>

          <form onSubmit={handleBankingSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Bank Name</label>
                <input
                  type="text"
                  disabled={isKycLocked}
                  readOnly={isKycLocked}
                  value={bankName}
                  onChange={(e) => {
                    if (!isKycLocked) setBankName(e.target.value);
                  }}
                  placeholder="e.g. HDFC Bank Ltd."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${
                    isKycLocked
                      ? 'border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed'
                      : 'border-slate-200 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-finblue-500'
                  }`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">Account Number</label>
                  <span className={`text-[10px] font-bold tabular-nums ${
                    accountNumber && isValidBankAccount(accountNumber) ? 'text-emerald-600' : 'text-slate-400'
                  }`}>
                    {accountNumber.length}/18
                  </span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={18}
                  disabled={isKycLocked}
                  readOnly={isKycLocked}
                  value={accountNumber}
                  onChange={(e) => {
                    if (!isKycLocked) setAccountNumber(sanitizeBankAccount(e.target.value));
                  }}
                  placeholder="9 to 18 digits"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm tabular-nums focus:outline-none ${
                    isKycLocked
                      ? 'border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed'
                      : 'border-slate-200 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-finblue-500'
                  }`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">IFSC Code</label>
                  <span className={`text-[10px] font-bold tabular-nums ${
                    ifscCode.length === 11 && isValidIfsc(ifscCode) ? 'text-emerald-600' : 'text-slate-400'
                  }`}>
                    {ifscCode.length}/11
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={11}
                  disabled={isKycLocked}
                  readOnly={isKycLocked}
                  value={ifscCode}
                  onChange={(e) => {
                    if (!isKycLocked) setIfscCode(sanitizeIfsc(e.target.value));
                  }}
                  placeholder="e.g. HDFC0000240"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm uppercase tabular-nums focus:outline-none ${
                    isKycLocked
                      ? 'border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed'
                      : 'border-slate-200 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-finblue-500'
                  }`}
                />
                <p className="text-[10px] text-slate-400 mt-1">4 letters • 0 • 6 branch chars</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Branch Name</label>
                <input
                  type="text"
                  disabled={isKycLocked}
                  readOnly={isKycLocked}
                  value={branchName}
                  onChange={(e) => {
                    if (!isKycLocked) setBranchName(e.target.value);
                  }}
                  placeholder="e.g. BKC Mumbai"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${
                    isKycLocked
                      ? 'border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed'
                      : 'border-slate-200 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-finblue-500'
                  }`}
                />
              </div>
            </div>

            {isKycLocked ? (
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-600 flex items-center justify-between gap-2">
                <span>Banking details locked after KYC submission.</span>
                <Link to="/contact?subject=Update+Banking+Details" className="text-finblue-600 hover:underline font-bold shrink-0">
                  Contact Support →
                </Link>
              </div>
            ) : (
              <button
                type="submit"
                disabled={savingBank}
                className="w-full py-2.5 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white font-bold text-xs shadow-md transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {savingBank ? 'Saving Bank Details...' : 'Save Banking Details'}
              </button>
            )}
          </form>
        </div>

        {/* Linked Demat Account Details */}
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="text-base font-extrabold text-navy-950 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              Demat Account Details
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200/80 text-[10px] font-extrabold text-finblue-700">
              {depository}
            </span>
          </div>

          <form onSubmit={handleDematSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Depository</label>
                <CompactSelect
                  value={depository}
                  disabled={isKycLocked}
                  onChange={(nextDep) => {
                    if (isKycLocked) return;
                    setDepository(nextDep);
                    setDpId('');
                    setDematAccountNo('');
                  }}
                  options={['CDSL', 'NSDL']}
                  placeholder=""
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Depository Participant (DP)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  disabled={isKycLocked}
                  readOnly={isKycLocked}
                  value={dpName}
                  onChange={(e) => {
                    if (!isKycLocked) setDpName(e.target.value);
                  }}
                  placeholder="e.g. GrowSmart Partner CDSL Desk"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${
                    isKycLocked
                      ? 'border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed'
                      : 'border-slate-200 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-finblue-500'
                  }`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">DP ID</label>
                  <span className={`text-[10px] font-bold tabular-nums ${
                    dpId && isValidDpId(dpId, depository) ? 'text-emerald-600' : 'text-slate-400'
                  }`}>
                    {dpId.length}/8
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={8}
                  disabled={isKycLocked}
                  readOnly={isKycLocked}
                  value={dpId}
                  onChange={(e) => {
                    if (!isKycLocked) setDpId(sanitizeDpId(e.target.value, depository));
                  }}
                  placeholder={depository === 'CDSL' ? 'e.g. 12081600' : 'e.g. IN300214'}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm uppercase tabular-nums focus:outline-none ${
                    isKycLocked
                      ? 'border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed'
                      : 'border-slate-200 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-finblue-500'
                  }`}
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  {depository === 'CDSL' ? '8 numeric digits' : 'IN + 6 digits'}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">BO ID (BOI/ID)</label>
                  <span className={`text-[10px] font-bold tabular-nums ${
                    boId && isValidBoId(boId) ? 'text-emerald-600' : 'text-slate-400'
                  }`}>
                    {boId.length}/16
                  </span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  disabled={isKycLocked}
                  readOnly={isKycLocked}
                  value={boId}
                  onChange={(e) => {
                    if (!isKycLocked) setBoId(sanitizeBoId(e.target.value));
                  }}
                  placeholder="8 or 16 digit BO ID"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm tabular-nums focus:outline-none ${
                    isKycLocked
                      ? 'border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed'
                      : 'border-slate-200 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-finblue-500'
                  }`}
                />
                <p className="text-[10px] text-slate-400 mt-1">8-digit Client ID or 16-digit BO ID</p>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">Demat Account No</label>
                <span className={`text-[10px] font-bold tabular-nums ${
                  dematAccountNo && isValidDematAccNo(dematAccountNo, depository) ? 'text-emerald-600' : 'text-slate-400'
                }`}>
                  {dematAccountNo.length}/16
                </span>
              </div>
              <input
                type="text"
                maxLength={16}
                disabled={isKycLocked}
                readOnly={isKycLocked}
                value={dematAccountNo}
                onChange={(e) => {
                  if (!isKycLocked) setDematAccountNo(sanitizeDematAccNo(e.target.value, depository));
                }}
                placeholder={depository === 'CDSL' ? '16-digit Demat No (e.g. 1208160048291042)' : 'IN + 14 digits'}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm uppercase tabular-nums focus:outline-none ${
                  isKycLocked
                    ? 'border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed'
                    : 'border-slate-200 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-finblue-500'
                }`}
              />
            </div>

            {isKycLocked ? (
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-600 flex items-center justify-between gap-2">
                <span>Demat details are system-verified and locked.</span>
                <Link to="/contact?subject=Demat+Account+Support" className="text-finblue-600 hover:underline font-bold shrink-0">
                  Contact Support →
                </Link>
              </div>
            ) : (
              <button
                type="submit"
                disabled={savingDemat}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {savingDemat ? 'Saving Demat Details...' : 'Save Demat Details'}
              </button>
            )}
          </form>
        </div>
      </div>

      {/* ROW 3: Update Password */}
      <div className={`${mobileSection === 'PERSONAL' ? 'grid' : 'hidden md:grid'} grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-start`}>
        {/* Change Password */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <h2 className="text-sm sm:text-base font-extrabold text-navy-950 flex items-center gap-2 pb-2.5 border-b border-slate-100">
            <Lock className="w-4 h-4 text-slate-500" />
            Update Password
          </h2>

          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/70 text-sm focus:bg-white focus:ring-2 focus:ring-finblue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">New Password (Min 8)</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/70 text-sm focus:bg-white focus:ring-2 focus:ring-finblue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Confirm New Password</label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/70 text-sm focus:bg-white focus:ring-2 focus:ring-finblue-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="w-full py-2.5 rounded-lg bg-navy-950 hover:bg-navy-900 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              {savingPassword ? 'Changing Password...' : 'Update Password'}
            </button>
          </form>
        </div>

        {/* Account Readiness & Partner Compliance Checklist */}
        <div className="bg-gradient-to-br from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white rounded-3xl p-6 shadow-xl border border-finblue-500/30 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-base font-extrabold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Account KYC &amp; Demat Readiness
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold text-blue-200 tabular-nums">
                {user?.client_code || 'GS-1000'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {[
                { label: 'PAN & Personal KYC', ready: Boolean(panNumber && isPanValid && dateOfBirth) },
                { label: 'Linked Bank Account', ready: Boolean(bankName && accountNumber && ifscCode) },
                { label: 'Demat & BO ID', ready: Boolean(dematAccountNo && dpId && boId) },
                { label: 'Nominee Added', ready: nominees.length > 0 },
                { label: 'Income Declaration', ready: Boolean(annualIncome && occupation) },
                { label: '2-Step PIN + Password', ready: true },
              ].map((item) => (
                <div
                  key={item.label}
                  className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                >
                  <span className="text-slate-200 font-semibold">{item.label}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      item.ready
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                    }`}
                  >
                    {item.ready ? 'Verified' : 'Pending'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-slate-300 leading-relaxed pt-2 border-t border-white/10">
            GrowSmart maintains your KYC, Banking &amp; Demat reference safely for partner broker assistance. Custody and exchange settlements remain directly with your SEBI-registered partner Depository Participant ({depository}).
          </p>
        </div>
      </div>

      {/* Trading Segments Modal */}
      {segmentsOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSegmentsOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-navy-950">Trading Segments</h3>
              <button
                type="button"
                onClick={() => setSegmentsOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 divide-y divide-slate-100 text-xs">
              {[
                { seg: 'NSE Equity (Cash)', desc: 'Delivery & Intraday equities' },
                { seg: 'BSE Equity (Cash)', desc: 'BSE listed securities & ETFs' },
                { seg: 'NFO Futures & Options', desc: 'NIFTY, BANKNIFTY & Stock F&O' },
                { seg: 'MCX Commodities', desc: 'Gold, Silver, Crude Oil & Natural Gas' }
              ].map((s) => (
                <div key={s.seg} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-navy-950">{s.seg}</p>
                    <p className="text-[10.5px] text-slate-500">{s.desc}</p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                    Active
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add Rating Modal */}
      {ratingOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRatingOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-sm p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-navy-950">Rate Relationship Manager</h3>
              <button
                type="button"
                onClick={() => setRatingOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setDraftRating(star)}
                  className="p-1 active:scale-95 transition-transform"
                >
                  <Star
                    className={`w-8 h-8 ${
                      star <= draftRating ? 'text-amber-400 fill-amber-400' : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleSaveRating}
              className="w-full py-2.5 rounded-xl bg-[#0D52F4] text-white text-xs font-bold"
            >
              Submit Rating ({draftRating}★)
            </button>
          </div>
        </div>
      )}
      {/* Account Management & Brokerage Info Modal */}
      {accountInfoModal && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAccountInfoModal(null)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-navy-950">
                {accountInfoModal === 'DDPI' && 'DDPI Status'}
                {accountInfoModal === 'SETTLEMENT' && 'Fund Settlement Cycle'}
                {accountInfoModal === 'FREEZE' && 'Temporary Freeze'}
                {accountInfoModal === 'CLOSE' && 'Close Demat & Trading Account'}
                {accountInfoModal === 'MTF' && 'Margin Trading Facility (MTF)'}
                {accountInfoModal === 'TRANSFER' && 'Transfer Stocks'}
                {accountInfoModal === 'UPI_MANDATE' && 'UPI Block Mandate (ASBA)'}
                {accountInfoModal === 'BROKERAGE' && 'Brokerage & Statutory Charges'}
                {accountInfoModal === 'TRACK' && 'Track Profile Requests'}
              </h3>
              <button
                type="button"
                onClick={() => setAccountInfoModal(null)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs text-slate-600">
              {accountInfoModal === 'DDPI' && (
                <>
                  <p>
                    Demat Debit and Pledge Instruction (DDPI) authorizes your partner Depository Participant ({depository}) for seamless delivery settlement &amp; margin pledging.
                  </p>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <span className="font-bold text-navy-950">Current Status</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full border font-bold text-[10.5px] ${
                        ddpiEnabled
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {ddpiEnabled ? 'Active (e-Sign)' : 'Not Activated'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !ddpiEnabled;
                      setDdpiEnabled(next);
                      try {
                        localStorage.setItem('finvexa_ddpi_enabled', String(next));
                      } catch {}
                      recordProfileRequest('DDPI Status', next ? 'DDPI e-Sign Activation' : 'DDPI Revocation', 'COMPLETED');
                      addToast(next ? 'DDPI activated for delivery & pledging.' : 'DDPI deactivated.', 'success');
                      setAccountInfoModal(null);
                    }}
                    className={`w-full py-2.5 rounded-xl font-bold text-white ${
                      ddpiEnabled ? 'bg-rose-600' : 'bg-[#0D52F4]'
                    }`}
                  >
                    {ddpiEnabled ? 'Revoke DDPI' : 'Activate DDPI via e-Sign'}
                  </button>
                </>
              )}

              {accountInfoModal === 'SETTLEMENT' && (
                <>
                  <p>Choose how frequently unused running account funds are settled back to your linked bank account:</p>
                  <div className="grid grid-cols-2 gap-2">
                    {['Monthly', 'Quarterly'].map((freq) => (
                      <button
                        key={freq}
                        type="button"
                        onClick={() => {
                          setSettlementFreq(freq);
                          try {
                            localStorage.setItem('finvexa_settlement_freq', freq);
                          } catch {}
                          recordProfileRequest('Fund Settlement', `Changed cycle to ${freq}`, 'COMPLETED');
                          addToast(`Fund settlement frequency set to ${freq}`, 'success');
                          setAccountInfoModal(null);
                        }}
                        className={`py-2.5 rounded-xl font-bold border ${
                          settlementFreq === freq
                            ? 'bg-[#0D52F4] text-white border-[#0D52F4]'
                            : 'bg-slate-50 text-navy-950 border-slate-200'
                        }`}
                      >
                        {freq}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {accountInfoModal === 'FREEZE' && (
                <>
                  <p>Temporarily pause trading &amp; investing activity on your account. Select duration:</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {['24 Hours', '7 Days', '30 Days'].map((dur) => (
                      <button
                        key={dur}
                        type="button"
                        onClick={() => setFreezeDuration(dur)}
                        className={`py-2 rounded-xl text-[11px] font-bold border ${
                          freezeDuration === dur
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-slate-50 text-navy-950 border-slate-200'
                        }`}
                      >
                        {dur}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={freezeReason}
                    onChange={(e) => setFreezeReason(e.target.value)}
                    placeholder="Reason (optional)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      recordProfileRequest(
                        'Temporary Freeze',
                        `Duration: ${freezeDuration}${freezeReason ? ` · ${freezeReason}` : ''}`,
                        'IN REVIEW'
                      );
                      setFreezeReason('');
                      addToast(`Temporary freeze request (${freezeDuration}) submitted.`, 'success');
                      setAccountInfoModal(null);
                    }}
                    className="w-full py-2.5 rounded-xl bg-amber-600 text-white font-bold"
                  >
                    Submit Freeze Request
                  </button>
                </>
              )}

              {accountInfoModal === 'CLOSE' && (
                <>
                  <p>Ensure all open positions are squared off and wallet balance is settled before requesting Demat &amp; Trading account closure.</p>
                  <CompactSelect
                    value={closureReason}
                    onChange={setClosureReason}
                    options={[
                      'Not Trading Anymore',
                      'Switching Broker',
                      'Consolidating Accounts',
                      'Other',
                    ]}
                    placeholder=""
                  />
                  <button
                    type="button"
                    onClick={() => {
                      recordProfileRequest('Account Closure', `Reason: ${closureReason}`, 'IN REVIEW');
                      addToast('Account closure request logged. Track status in Track Requests.', 'info');
                      setAccountInfoModal(null);
                    }}
                    className="w-full py-2.5 rounded-xl bg-rose-600 text-white font-bold"
                  >
                    Submit Closure Request
                  </button>
                </>
              )}

              {accountInfoModal === 'MTF' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-blue-950 space-y-1">
                    <p className="font-bold">Margin Trading Facility (Up to 4× Leverage)</p>
                    <p className="text-[11px] text-slate-600">Available on approved NSE/BSE stocks with transparent daily interest (0.04%/day) &amp; pledge support.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !mtfEnabled;
                      setMtfEnabled(next);
                      try {
                        localStorage.setItem('finvexa_mtf_enabled', String(next));
                      } catch {}
                      recordProfileRequest('MTF Facility', next ? 'Enabled Margin Trading Facility' : 'Disabled MTF', 'COMPLETED');
                      addToast(next ? 'MTF activated on your account!' : 'MTF deactivated.', 'success');
                      setAccountInfoModal(null);
                    }}
                    className={`w-full py-2.5 rounded-xl font-bold text-white ${
                      mtfEnabled ? 'bg-slate-700' : 'bg-[#0D52F4]'
                    }`}
                  >
                    {mtfEnabled ? 'Deactivate MTF' : 'Activate MTF'}
                  </button>
                </div>
              )}

              {accountInfoModal === 'TRANSFER' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
                    Off-market / CDSL Easiest stock transfer facility is currently unavailable online. Contact partner support for DIS slip assistance.
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      addToast('We will notify you once online Stock Transfer is enabled.', 'info');
                      setAccountInfoModal(null);
                    }}
                    className="w-full py-2.5 rounded-xl bg-navy-950 text-white font-bold"
                  >
                    Notify Me When Available
                  </button>
                </div>
              )}

              {accountInfoModal === 'UPI_MANDATE' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-950 space-y-1">
                    <p className="font-bold">ASBA / UPI Block Mandate</p>
                    <p className="text-[11px] text-slate-600">Block funds directly in your bank account via UPI mandate for delivery trades and IPO applications.</p>
                  </div>
                  <input
                    type="text"
                    value={mandateUpi}
                    onChange={(e) => setMandateUpi(e.target.value)}
                    placeholder="Enter UPI ID (e.g. name@okaxis)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-navy-950"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = mandateUpi.trim();
                      if (!/^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{2,}$/.test(clean)) {
                        addToast('Please enter a valid UPI ID (e.g. name@okaxis).', 'warning');
                        return;
                      }
                      try {
                        localStorage.setItem('finvexa_asba_upi', clean);
                      } catch {}
                      recordProfileRequest('UPI Block Mandate', `Linked ASBA UPI: ${clean}`, 'ACTIVE');
                      addToast(`ASBA UPI Mandate linked (${clean}).`, 'success');
                      setAccountInfoModal(null);
                    }}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold"
                  >
                    Save UPI Mandate
                  </button>
                </div>
              )}

              {accountInfoModal === 'BROKERAGE' && (
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-slate-50/60">
                  {[
                    { head: 'Equity Delivery', rate: '₹0 / Zero Brokerage' },
                    { head: 'Equity Intraday', rate: '₹10 or 0.03% (whichever lower)' },
                    { head: 'Futures & Options (NFO/MCX)', rate: 'Flat ₹10 per executed order' },
                    { head: 'STT / Exchange / SEBI / Stamp', rate: 'As per statutory exchange slabs' },
                    { head: 'GST on Brokerage & Txn', rate: '18%' },
                    { head: 'Account Maintenance (AMC)', rate: '₹0 (Basic Plan)' }
                  ].map((r) => (
                    <div key={r.head} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700">{r.head}</span>
                      <span className="font-extrabold text-navy-950 text-right">{r.rate}</span>
                    </div>
                  ))}
                </div>
              )}

              {accountInfoModal === 'TRACK' && (
                <div className="space-y-3">
                  {profileRequests.length === 0 ? (
                    <div className="py-6 text-center text-slate-500">
                      No profile modification requests submitted yet.
                    </div>
                  ) : (
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 rounded-2xl border border-slate-200/80">
                      {profileRequests.map((req) => (
                        <div key={req.id} className="p-3 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10px] font-bold text-[#0D52F4]">{req.id}</span>
                              <span className="text-xs font-bold text-navy-950">{req.type}</span>
                            </div>
                            <p className="text-[11px] text-slate-600 mt-0.5">{req.detail}</p>
                            <span className="text-[10px] text-slate-400">{req.date}</span>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9.5px] font-bold shrink-0">
                            {req.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <Link
                    to="/dashboard/enquiries"
                    onClick={() => setAccountInfoModal(null)}
                    className="block w-full text-center py-2.5 rounded-xl bg-navy-950 text-white font-bold"
                  >
                    View Order &amp; Broker Enquiries
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
