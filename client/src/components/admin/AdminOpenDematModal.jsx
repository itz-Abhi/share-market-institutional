import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  Mail,
  PenTool,
  Phone,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  User,
  UserPlus,
  X
} from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { PinInput } from '../auth/PinInput';
import { useAuth } from '../../context/AuthContext';
import { DocumentUploadCard } from '../auth/DocumentUploadCard';
import { SignaturePad } from '../auth/SignaturePad';
import { verifyAadhaarDocument, verifyPanDocument } from '../../utils/documentOcr';
import {
  formatAadhaarDisplay,
  isAdultDob,
  isValidAadhaar,
  isValidBankAccount,
  isValidEmail,
  isValidIfsc,
  isValidMobile10,
  isValidPan,
  isValidPersonName,
  isValidPincode,
  maskAadhaarDisplay,
  sanitizeAadhaar,
  sanitizeBankAccount,
  sanitizeEmail,
  sanitizeIfsc,
  sanitizeMobile10,
  sanitizeName,
  sanitizePan,
  sanitizePincode
} from '../../utils/validators';

const STEPS = [
  { id: 1, title: 'Contact' },
  { id: 2, title: 'Basic Info' },
  { id: 3, title: 'Documents' },
  { id: 4, title: 'Security' },
  { id: 5, title: 'Review' }
];

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Delhi (NCT)', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand',
  'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Chandigarh', 'Jammu & Kashmir', 'Ladakh', 'Puducherry'
];

const OCCUPATIONS = [
  'Private Sector',
  'Government Sector',
  'Self-Employed',
  'Student',
  'Farmer'
];

const INCOME_SLABS = [
  'Below ₹1 Lakh',
  '₹1 Lakh – ₹5 Lakhs',
  '₹5 Lakhs – ₹10 Lakhs',
  '₹10 Lakhs – ₹25 Lakhs',
  '₹25 Lakhs – ₹1 Crore',
  'Above ₹1 Crore'
];

const INCOME_SOURCES = [
  'Salary',
  'Business Profit / Trade',
  'Investments & Capital Gains',
  'Rental / Property Income',
  'Agriculture',
  'Pension / Family Support'
];

const TRADING_EXPERIENCE = [
  'Beginner (< 1 Year)',
  '1 – 3 Years',
  '3 – 5 Years',
  '5+ Years (Active Trader)'
];

const DOC_CONFIG = [
  { key: 'pan_card', label: 'PAN Card', helper: 'Front scan / PDF', allowPdf: true },
  { key: 'aadhaar_front', label: 'Aadhaar (Front)', helper: 'Front side copy / PDF', allowPdf: true },
  { key: 'aadhaar_back', label: 'Aadhaar (Back)', helper: 'Back side copy / PDF', allowPdf: true },
  { key: 'photograph', label: 'Photograph', helper: 'Passport photo', allowPdf: false },
  { key: 'bank_proof', label: 'Bank Proof', helper: 'Passbook / Cheque / Statement', allowPdf: true }
];

const TRADING_SEGMENTS = [
  { key: 'future_options', label: 'Future & Options' },
  { key: 'equity_cash', label: 'Equity & Cash' },
  { key: 'mutual_funds', label: 'Mutual Funds' },
  { key: 'commodity', label: 'Commodity' }
];

const FNO_PROOF_OPTIONS = [
  { key: '6_month_bank_statement', label: '6 Months Bank Statement' },
  { key: '3_month_salary_slip', label: 'Current 3 Months Salary Slip' },
  { key: '1_year_latest_itr', label: '1 Year Latest ITR' }
];

function evaluatePasswordStrength(pwd = '') {
  const rules = {
    minLen: pwd.length >= 8,
    upper: /[A-Z]/.test(pwd),
    lower: /[a-z]/.test(pwd),
    number: /[0-9]/.test(pwd),
    special: /[^A-Za-z0-9]/.test(pwd)
  };
  const score = Object.values(rules).filter(Boolean).length;
  let label = 'Too Weak';
  let color = 'bg-rose-500';
  let textColor = 'text-rose-600';

  if (score === 2) {
    label = 'Weak';
    color = 'bg-orange-500';
    textColor = 'text-orange-600';
  } else if (score === 3) {
    label = 'Fair';
    color = 'bg-amber-500';
    textColor = 'text-amber-600';
  } else if (score === 4) {
    label = 'Good';
    color = 'bg-finblue-600';
    textColor = 'text-finblue-700';
  } else if (score === 5) {
    label = 'Strong';
    color = 'bg-emerald-500';
    textColor = 'text-emerald-700';
  }

  return { rules, score, label, color, textColor, isValid: score === 5 };
}

function generateStrongPassword() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const nums = '23456789';
  const special = '@#$%&*!';
  const pick = (str) => str[Math.floor(Math.random() * str.length)];
  const chars = [
    pick(upper), pick(upper),
    pick(lower), pick(lower), pick(lower),
    pick(nums), pick(nums),
    pick(special),
    pick(lower), pick(nums)
  ];
  return chars.sort(() => Math.random() - 0.5).join('');
}

function generatePin() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

const inputClass =
  'w-full h-[42px] px-3.5 rounded-xl border border-slate-200 bg-slate-50/70 text-[13px] font-poppins text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-finblue-500 focus:ring-2 focus:ring-finblue-500/15 focus:outline-none transition-all';
const labelClass = 'block text-[11.5px] font-semibold text-slate-700 mb-1.5';

export const AdminOpenDematModal = ({ onClose, onSuccess }) => {
  const { addToast } = useToast();
  const { user, isSuperAdmin, isBroker } = useAuth();
  const [brokers, setBrokers] = useState([]);
  const [selectedBrokerId, setSelectedBrokerId] = useState('');
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [checkingKyc, setCheckingKyc] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Step 1: Contact
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');

  // Step 2: Basic Info
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [showAadhaar, setShowAadhaar] = useState(false);
  const [panNumber, setPanNumber] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('Male');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Maharashtra');
  const [pincode, setPincode] = useState('');
  const [occupation, setOccupation] = useState('Private Sector');
  const [incomeRange, setIncomeRange] = useState('₹1 Lakh – ₹5 Lakhs');
  const [sourceOfIncome, setSourceOfIncome] = useState('Salary');
  const [tradingExperience, setTradingExperience] = useState('Beginner (< 1 Year)');
  const [bankName, setBankName] = useState('');
  const [ifscAutoHint, setIfscAutoHint] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');

  // Step 3: Documents & Segments
  const [documents, setDocuments] = useState({
    pan_card: null,
    aadhaar_front: null,
    aadhaar_back: null,
    signature: null,
    photograph: null,
    bank_proof: null,
    fno_statement: null
  });
  const [docVerification, setDocVerification] = useState({});
  const [signatureMode, setSignatureMode] = useState('upload');
  const [selectedSegments, setSelectedSegments] = useState(['future_options', 'equity_cash']);
  const [fnoProofType, setFnoProofType] = useState('6_month_bank_statement');
  const [previewDoc, setPreviewDoc] = useState(null);

  // Step 4: Security
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [securityPin, setSecurityPin] = useState('');
  const [confirmSecurityPin, setConfirmSecurityPin] = useState('');
  const [mustChangePassword, setMustChangePassword] = useState(true);

  // Step 5: Review & Admin Demat Activation
  const [autoApprove, setAutoApprove] = useState(!isBroker);
  const [depository, setDepository] = useState('CDSL');
  const [dpName, setDpName] = useState('GrowSmart Partner CDSL Desk');
  const [dpId, setDpId] = useState('');
  const [boId, setBoId] = useState('');
  const [dematAccountNo, setDematAccountNo] = useState('');
  const [brokerConfirmed, setBrokerConfirmed] = useState(true);

  const [createdResult, setCreatedResult] = useState(null);

  useEffect(() => {
    if (!isSuperAdmin) return;
    api.get('/enquiries/brokers')
      .then((res) => {
        if (res?.success && Array.isArray(res.data?.brokers)) {
          setBrokers(res.data.brokers);
        }
      })
      .catch(() => {});
  }, [isSuperAdmin]);

  useEffect(() => {
    const cleanPin = String(pincode || '').trim();
    if (!/^[1-9]\d{5}$/.test(cleanPin)) return;
    let cancelled = false;
    api
      .get(`/auth/lookup-pincode?pincode=${cleanPin}`)
      .then((res) => {
        if (cancelled || !res?.success || !res?.data) return;
        if (res.data.city) setCity(res.data.city);
        if (res.data.state && INDIAN_STATES.includes(res.data.state)) {
          setStateName(res.data.state);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pincode]);

  useEffect(() => {
    const cleanIfsc = String(bankIfsc || '').trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      setIfscAutoHint('');
      return;
    }
    let cancelled = false;
    api
      .get(`/auth/lookup-bank?ifsc=${encodeURIComponent(cleanIfsc)}`)
      .then((res) => {
        if (cancelled || !res?.success || !res?.data) return;
        const resolvedName = res.data.bankName || res.data.bank_name;
        if (resolvedName) {
          const fullLabel = res.data.branch ? `${resolvedName} (${res.data.branch})` : resolvedName;
          setBankName(resolvedName);
          setIfscAutoHint(fullLabel);
        } else {
          setIfscAutoHint('');
        }
      })
      .catch(() => {
        if (!cancelled) setIfscAutoHint('');
      });
    return () => {
      cancelled = true;
    };
  }, [bankIfsc]);

  // Automatic PAN OCR verification (matches RegisterPage)
  useEffect(() => {
    const panDoc = documents.pan_card;
    const cleanPan = String(panNumber || '').trim().toUpperCase();
    if (!panDoc || !isValidPan(cleanPan)) {
      setDocVerification((prev) => ({ ...prev, pan_card: { status: 'idle', message: '' } }));
      return;
    }
    let cancelled = false;
    setDocVerification((prev) => ({
      ...prev,
      pan_card: { status: 'checking', message: 'Scanning PAN Card...' }
    }));
    verifyPanDocument(panDoc, cleanPan)
      .then((res) => {
        if (cancelled) return;
        setDocVerification((prev) => ({
          ...prev,
          pan_card: {
            status: res.matched ? 'matched' : 'mismatch',
            message: res.message
          }
        }));
      })
      .catch(() => {
        if (cancelled) return;
        setDocVerification((prev) => ({
          ...prev,
          pan_card: {
            status: 'mismatch',
            message: 'Unable to scan PAN Card. Please upload a clearer image or PDF.'
          }
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [documents.pan_card, panNumber]);

  // Automatic Aadhaar OCR verification (matches RegisterPage)
  useEffect(() => {
    const frontDoc = documents.aadhaar_front;
    const backDoc = documents.aadhaar_back;
    const cleanAadhaar = sanitizeAadhaar(aadhaarNumber);
    if ((!frontDoc && !backDoc) || !isValidAadhaar(cleanAadhaar)) {
      setDocVerification((prev) => ({ ...prev, aadhaar: { status: 'idle', message: '' } }));
      return;
    }
    let cancelled = false;
    setDocVerification((prev) => ({
      ...prev,
      aadhaar: { status: 'checking', message: 'Scanning Aadhaar Card...' }
    }));
    verifyAadhaarDocument(frontDoc, backDoc, cleanAadhaar)
      .then((res) => {
        if (cancelled) return;
        setDocVerification((prev) => ({
          ...prev,
          aadhaar: {
            status: res.matched ? 'matched' : 'mismatch',
            message: res.message
          }
        }));
      })
      .catch(() => {
        if (cancelled) return;
        setDocVerification((prev) => ({
          ...prev,
          aadhaar: {
            status: 'mismatch',
            message: 'Unable to scan Aadhaar Card. Please upload a clearer image or PDF.'
          }
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [documents.aadhaar_front, documents.aadhaar_back, aadhaarNumber]);

  const pwdEval = evaluatePasswordStrength(password);

  const toggleSegment = (segKey) => {
    setSelectedSegments((prev) =>
      prev.includes(segKey) ? prev.filter((k) => k !== segKey) : [...prev, segKey]
    );
  };

  const handleDocumentChange = (docKey, docValue) => {
    setDocuments((prev) => ({ ...prev, [docKey]: docValue }));
    if (errorMsg) setErrorMsg('');
  };

  const validateStep = (targetStep) => {
    setErrorMsg('');

    if (targetStep === 1) {
      if (!isValidPersonName(fullName)) {
        setErrorMsg('Please enter a valid client full name (letters, spaces, dots, or hyphens).');
        return false;
      }
      if (!isValidEmail(email)) {
        setErrorMsg('Please enter a valid client email address.');
        return false;
      }
      if (!isValidMobile10(mobileNumber)) {
        setErrorMsg('Mobile number must be 10 valid Indian digits starting with 6-9.');
        return false;
      }
      return true;
    }

    if (targetStep === 2) {
      if (!isValidAadhaar(aadhaarNumber)) {
        setErrorMsg('Aadhaar number must be 12 valid digits (cannot start with 0 or 1).');
        return false;
      }
      if (!isValidPan(panNumber)) {
        setErrorMsg('PAN number must follow valid 10-character format (e.g., ABCDE1234F).');
        return false;
      }
      if (!dateOfBirth || !isAdultDob(dateOfBirth)) {
        setErrorMsg('Applicant must be at least 18 years old.');
        return false;
      }
      if (!address || address.trim().length < 5) {
        setErrorMsg('Residential address is required (at least 5 characters).');
        return false;
      }
      if (!city || city.trim().length < 2) {
        setErrorMsg('City is required.');
        return false;
      }
      if (!isValidPincode(pincode)) {
        setErrorMsg('PIN Code must be 6 valid Indian digits.');
        return false;
      }
      if (!bankName || bankName.trim().length < 2) {
        setErrorMsg('Bank name is required.');
        return false;
      }
      if (!isValidBankAccount(bankAccountNumber)) {
        setErrorMsg('Bank Account Number must be 9-18 digits.');
        return false;
      }
      if (!isValidIfsc(bankIfsc)) {
        setErrorMsg('Bank IFSC code must be 11 valid characters (e.g., HDFC0001234).');
        return false;
      }
      return true;
    }

    if (targetStep === 3) {
      for (const item of DOC_CONFIG) {
        if (!documents[item.key]?.dataUrl) {
          setErrorMsg(`Please upload ${item.label}.`);
          return false;
        }
      }
      if (!documents.signature?.dataUrl) {
        setErrorMsg('Please upload or draw the client signature.');
        return false;
      }
      return true;
    }

    if (targetStep === 4) {
      if (!pwdEval.isValid) {
        setErrorMsg('Password must meet all 5 strength requirements (8+ chars, upper, lower, number, special).');
        return false;
      }
      if (password !== confirmPassword) {
        setErrorMsg('New Password and Confirm Password do not match.');
        return false;
      }
      if (!/^\d{6}$/.test(securityPin)) {
        setErrorMsg('Security PIN must be exactly 6 digits.');
        return false;
      }
      if (securityPin !== confirmSecurityPin) {
        setErrorMsg('Security PIN and Confirm PIN do not match.');
        return false;
      }
      return true;
    }

    return true;
  };

  const handleNext = async () => {
    if (!validateStep(step)) return;

    if (step === 2) {
      try {
        setCheckingKyc(true);
        await api.post('/auth/verify-kyc-credentials', {
          aadhaar_number: aadhaarNumber,
          pan_number: panNumber
        });
      } catch (err) {
        setErrorMsg(err.message || 'Aadhaar or PAN already registered or invalid.');
        setCheckingKyc(false);
        return;
      } finally {
        setCheckingKyc(false);
      }
    }

    if (step === 3) {
      try {
        setCheckingKyc(true);
        let panOk = docVerification.pan_card?.status === 'matched';
        let panMsg = docVerification.pan_card?.message || '';
        if (!panOk) {
          const panRes = await verifyPanDocument(documents.pan_card, String(panNumber || '').trim().toUpperCase());
          panOk = panRes.matched;
          panMsg = panRes.message;
          setDocVerification((prev) => ({
            ...prev,
            pan_card: { status: panRes.matched ? 'matched' : 'mismatch', message: panRes.message }
          }));
        }
        if (!panOk) {
          setErrorMsg(panMsg || 'Uploaded PAN Card does not match entered PAN number.');
          return;
        }

        let aadhaarOk = docVerification.aadhaar?.status === 'matched';
        let aadhaarMsg = docVerification.aadhaar?.message || '';
        if (!aadhaarOk) {
          const aadhaarRes = await verifyAadhaarDocument(
            documents.aadhaar_front,
            documents.aadhaar_back,
            sanitizeAadhaar(aadhaarNumber)
          );
          aadhaarOk = aadhaarRes.matched;
          aadhaarMsg = aadhaarRes.message;
          setDocVerification((prev) => ({
            ...prev,
            aadhaar: { status: aadhaarRes.matched ? 'matched' : 'mismatch', message: aadhaarRes.message }
          }));
        }
        if (!aadhaarOk) {
          setErrorMsg(aadhaarMsg || 'Uploaded Aadhaar Card does not match entered Aadhaar number.');
          return;
        }
      } catch (err) {
        setErrorMsg(err.message || 'Unable to verify uploaded PAN/Aadhaar documents.');
        return;
      } finally {
        setCheckingKyc(false);
      }
    }

    setStep((s) => Math.min(5, s + 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateStep(1) || !validateStep(2) || !validateStep(3) || !validateStep(4)) return;
    if (!brokerConfirmed) {
      setErrorMsg('Please confirm that client KYC documents were collected and verified at the broker desk.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg('');
      const payload = {
        full_name: fullName.trim(),
        email: email.trim(),
        mobile_number: mobileNumber,
        password,
        security_pin: securityPin,
        aadhaar_number: aadhaarNumber,
        pan_number: panNumber,
        date_of_birth: dateOfBirth,
        gender,
        address: address.trim(),
        city: city.trim(),
        state: stateName,
        pincode,
        occupation,
        income_range: incomeRange,
        source_of_income: sourceOfIncome,
        trading_experience: tradingExperience,
        bank_name: bankName.trim(),
        bank_account_number: bankAccountNumber,
        bank_ifsc: bankIfsc,
        documents,
        segments: selectedSegments,
        fno_proof_type: selectedSegments.includes('future_options') ? fnoProofType : '',
        auto_approve: autoApprove,
        must_change_password: mustChangePassword,
        depository,
        dp_name: dpName,
        dp_id: dpId,
        bo_id: boId,
        demat_account_no: dematAccountNo,
        ...(isSuperAdmin && selectedBrokerId ? { broker_id: Number(selectedBrokerId) } : {})
      };

      const res = await api.post('/admin/kyc/register', payload);
      if (res.success) {
        addToast(res.message || 'Client Open Demat account registered.', 'success');
        setCreatedResult({
          applicant: res.data?.applicant,
          demat_details: res.data?.demat_details,
          password,
          security_pin: securityPin
        });
        onSuccess?.();
      }
    } catch (err) {
      const msg = err.message || 'Failed to register client Demat account.';
      setErrorMsg(msg);
      addToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const copyCredentials = () => {
    if (!createdResult?.applicant) return;
    const text = [
      'GrowSmart Demat Account Credentials',
      `Client Name: ${createdResult.applicant.full_name}`,
      `Client Code: ${createdResult.applicant.client_code}`,
      `Email: ${createdResult.applicant.email}`,
      `Password: ${createdResult.password}`,
      `Security PIN: ${createdResult.security_pin}`,
      `Demat Status: ${createdResult.applicant.demat_status}`,
      createdResult.demat_details?.demat_account_no
        ? `Demat A/C No: ${createdResult.demat_details.demat_account_no}`
        : ''
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard?.writeText(text);
    addToast('Client credentials copied to clipboard', 'success');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 font-poppins">
      <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col font-poppins">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
              <UserPlus className="w-4 h-4 text-finblue-300" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold tracking-tight">Open Demat Account — Broker-Assisted KYC</h3>
              <p className="text-[11px] text-slate-300">
                {isBroker
                  ? '5-step Broker-assisted onboarding — submitted to Admin KYC Queue for approval'
                  : '5-step Admin-assisted Demat onboarding on behalf of client'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Success Screen */}
        {createdResult ? (
          <div className="p-6 overflow-y-auto space-y-5">
            <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-base font-semibold text-emerald-950">
                  Client Demat Account Registered Successfully
                </h4>
                <p className="text-xs text-emerald-800 mt-1">
                  Share the login credentials below with <strong>{createdResult.applicant?.full_name}</strong>.
                  {mustChangePassword ? ' The client will be prompted to update their password on first login.' : ''}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Client Code</span>
                <span className="text-sm font-bold text-navy-950 tabular-nums">{createdResult.applicant?.client_code}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Demat Status</span>
                <span className="text-sm font-semibold text-emerald-700">{createdResult.applicant?.demat_status}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Login Email</span>
                <span className="text-sm font-semibold text-navy-950">{createdResult.applicant?.email}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Password &amp; Security PIN</span>
                <span className="text-sm font-semibold text-navy-950 font-poppins">
                  {createdResult.password} · PIN: {createdResult.security_pin}
                </span>
              </div>
              {createdResult.demat_details?.demat_account_no && (
                <div className="sm:col-span-2 p-3.5 rounded-xl bg-blue-50 border border-blue-200">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-finblue-700 block">
                    Activated Demat Account ({createdResult.demat_details.depository})
                  </span>
                  <span className="text-sm font-bold text-navy-950 tabular-nums">
                    {createdResult.demat_details.demat_account_no} · {createdResult.demat_details.dp_name}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={copyCredentials}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-navy-950 text-xs font-semibold"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy Credentials
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white text-xs font-semibold"
              >
                Done &amp; Return to Queue
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* 5-Step Progress Bar */}
            <div className="bg-slate-50/90 border-b border-slate-200 shrink-0">
              <div className="px-6 py-3 grid grid-cols-5 gap-2">
                {STEPS.map((s) => {
                  const active = step === s.id;
                  const done = step > s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        if (s.id < step) setStep(s.id);
                      }}
                      className={`flex items-center justify-center sm:justify-start gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                        active
                          ? 'bg-navy-950 text-white shadow-sm'
                          : done
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-white/70 text-slate-400 border border-slate-200/70 cursor-default'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                          active
                            ? 'bg-white/15 text-white'
                            : done
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        {done ? '✓' : s.id}
                      </span>
                      <span className="hidden sm:inline truncate">{s.title}</span>
                    </button>
                  );
                })}
              </div>
              <div className="h-1 w-full bg-slate-200/70">
                <div
                  className="h-full bg-finblue-600 transition-all duration-300"
                  style={{ width: `${(step / STEPS.length) * 100}%` }}
                />
              </div>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* STEP 1: Contact */}
              {step === 1 && (
                <div className="space-y-3.5">
                  <div>
                    <label className={labelClass}>Full Name (as per PAN) *</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(sanitizeName(e.target.value))}
                        placeholder="e.g., Rahul Sharma"
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>Email Address *</label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(sanitizeEmail(e.target.value))}
                          placeholder="client@example.com"
                          className={`${inputClass} pl-9`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={labelClass}>Mobile Number (10 digits) *</label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          value={mobileNumber}
                          onChange={(e) => setMobileNumber(sanitizeMobile10(e.target.value))}
                          placeholder="9876543210"
                          maxLength={10}
                          className={`${inputClass} pl-9 tabular-nums`}
                        />
                      </div>
                    </div>
                  </div>

                  {isSuperAdmin && brokers.length > 0 && (
                    <div>
                      <label className={labelClass}>Assign to Broker (Optional)</label>
                      <select
                        value={selectedBrokerId}
                        onChange={(e) => setSelectedBrokerId(e.target.value)}
                        className={inputClass}
                      >
                        <option value="">Direct Client (No Broker)</option>
                        {brokers.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.broker_code} — {b.broker_name || 'Partner Desk'} ({b.mobile_number})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-950 flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      {isBroker && (
                        <p className="font-semibold text-navy-950">
                          Assigned Broker ID:{' '}
                          <span className="font-mono text-finblue-700">{user?.managed_broker_code || 'Partner'}</span>
                        </p>
                      )}
                      <p className="text-[11.5px] text-emerald-800">
                        Broker-assisted onboarding verifies the client&apos;s email automatically (no OTP wait needed).
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: Basic Info */}
              {step === 2 && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>Aadhaar Number (12 digits) *</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={formatAadhaarDisplay(aadhaarNumber)}
                        onChange={(e) => setAadhaarNumber(sanitizeAadhaar(e.target.value))}
                        placeholder="1234 5678 9012"
                        maxLength={14}
                        className={`${inputClass} font-mono tabular-nums`}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>PAN Number *</label>
                      <input
                        type="text"
                        value={panNumber}
                        onChange={(e) => setPanNumber(sanitizePan(e.target.value))}
                        placeholder="ABCDE1234F"
                        maxLength={10}
                        className={`${inputClass} uppercase tabular-nums`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>Date of Birth *</label>
                      <input
                        type="date"
                        value={dateOfBirth}
                        onChange={(e) => setDateOfBirth(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Gender *</label>
                      <select value={gender} onChange={(e) => setGender(e.target.value)} className={inputClass}>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className={labelClass}>Residential Address *</label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House / Flat No., Building, Street, Locality"
                      className={inputClass}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelClass}>City *</label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Mumbai"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>State *</label>
                      <select value={stateName} onChange={(e) => setStateName(e.target.value)} className={inputClass}>
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>PIN Code *</label>
                      <input
                        type="text"
                        value={pincode}
                        onChange={(e) => setPincode(sanitizePincode(e.target.value))}
                        placeholder="400001"
                        maxLength={6}
                        className={`${inputClass} tabular-nums`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className={labelClass}>Occupation *</label>
                      <select value={occupation} onChange={(e) => setOccupation(e.target.value)} className={inputClass}>
                        {OCCUPATIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Annual Income *</label>
                      <select value={incomeRange} onChange={(e) => setIncomeRange(e.target.value)} className={inputClass}>
                        {INCOME_SLABS.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Income Source</label>
                      <select value={sourceOfIncome} onChange={(e) => setSourceOfIncome(e.target.value)} className={inputClass}>
                        {INCOME_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Trading Experience *</label>
                      <select value={tradingExperience} onChange={(e) => setTradingExperience(e.target.value)} className={inputClass}>
                        {TRADING_EXPERIENCE.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-navy-950">Primary Bank Account Details *</span>
                      {ifscAutoHint && (
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                          Verified: {ifscAutoHint}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className={labelClass}>Account Number *</label>
                        <input
                          type="text"
                          value={bankAccountNumber}
                          onChange={(e) => setBankAccountNumber(sanitizeBankAccount(e.target.value))}
                          placeholder="9-18 digits"
                          className={`${inputClass} tabular-nums`}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>IFSC Code *</label>
                        <input
                          type="text"
                          value={bankIfsc}
                          onChange={(e) => setBankIfsc(sanitizeIfsc(e.target.value))}
                          placeholder="HDFC0001234"
                          maxLength={11}
                          className={`${inputClass} uppercase tabular-nums`}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Bank &amp; Branch Name *</label>
                        <input
                          type="text"
                          value={bankName}
                          onChange={(e) => setBankName(e.target.value)}
                          placeholder="Auto-fills from IFSC"
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: Documents & Segments */}
              {step === 3 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {DOC_CONFIG.map((item) => (
                      <DocumentUploadCard
                        key={item.key}
                        id={`admin_${item.key}`}
                        label={item.label}
                        helper={item.helper}
                        allowPdf={item.allowPdf}
                        value={documents[item.key]}
                        onChange={(doc) => handleDocumentChange(item.key, doc)}
                        onPreview={(doc) => setPreviewDoc({ label: item.label, ...doc })}
                        verification={
                          item.key === 'pan_card'
                            ? docVerification.pan_card
                            : item.key === 'aadhaar_front' || item.key === 'aadhaar_back'
                            ? docVerification.aadhaar
                            : undefined
                        }
                      />
                    ))}

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col justify-between gap-2">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-navy-950">Signature *</span>
                        <div className="inline-flex bg-white p-0.5 rounded-lg border border-slate-200">
                          <button
                            type="button"
                            onClick={() => setSignatureMode('upload')}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                              signatureMode === 'upload' ? 'bg-navy-950 text-white' : 'text-slate-600'
                            }`}
                          >
                            <UploadCloud className="w-3 h-3" />
                            Upload
                          </button>
                          <button
                            type="button"
                            onClick={() => setSignatureMode('digital')}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                              signatureMode === 'digital' ? 'bg-navy-950 text-white' : 'text-slate-600'
                            }`}
                          >
                            <PenTool className="w-3 h-3" />
                            Draw
                          </button>
                        </div>
                      </div>

                      {signatureMode === 'upload' ? (
                        <DocumentUploadCard
                          id="admin_signature"
                          label="Signature Scan"
                          helper="JPG, PNG, WEBP"
                          allowPdf={false}
                          value={documents.signature}
                          onChange={(doc) => handleDocumentChange('signature', doc)}
                          onPreview={(doc) => setPreviewDoc({ label: 'Signature', ...doc })}
                        />
                      ) : (
                        <SignaturePad
                          value={documents.signature}
                          onChange={(doc) => handleDocumentChange('signature', doc)}
                        />
                      )}
                    </div>
                  </div>

                  {/* Manage Segments (matches RegisterPage) */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          Manage Segments <span className="text-slate-400 font-medium">(Optional)</span>
                        </p>
                        <p className="text-[11px] text-slate-500">Select the trading segments to activate for this client</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedSegments(
                            selectedSegments.length === TRADING_SEGMENTS.length
                              ? []
                              : TRADING_SEGMENTS.map((s) => s.key)
                          )
                        }
                        className="text-[11px] font-semibold text-finblue-600 hover:underline"
                      >
                        {selectedSegments.length === TRADING_SEGMENTS.length ? 'Clear All' : 'Select All'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {TRADING_SEGMENTS.map((seg) => {
                        const active = selectedSegments.includes(seg.key);
                        return (
                          <button
                            key={seg.key}
                            type="button"
                            onClick={() => toggleSegment(seg.key)}
                            className={`px-3 py-2 rounded-xl border text-xs font-semibold text-left flex items-center justify-between transition-all ${
                              active
                                ? 'bg-finblue-50 border-finblue-500 text-finblue-800'
                                : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                            }`}
                          >
                            <span>{seg.label}</span>
                            {active && <CheckCircle2 className="w-3.5 h-3.5 text-finblue-600 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {selectedSegments.includes('future_options') && (
                      <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                        <div>
                          <label className={labelClass}>F&amp;O Income Proof Type</label>
                          <select
                            value={fnoProofType}
                            onChange={(e) => setFnoProofType(e.target.value)}
                            className={inputClass}
                          >
                            {FNO_PROOF_OPTIONS.map((opt) => (
                              <option key={opt.key} value={opt.key}>{opt.label}</option>
                            ))}
                          </select>
                        </div>
                        <DocumentUploadCard
                          id="admin_fno_statement"
                          label="F&O Income Proof (Optional)"
                          helper="PDF / Image (Max 2 MB)"
                          allowPdf
                          value={documents.fno_statement}
                          onChange={(doc) => handleDocumentChange('fno_statement', doc)}
                          onPreview={(doc) => setPreviewDoc({ label: 'F&O Income Proof', ...doc })}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 4: Security */}
              {step === 4 && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-navy-950">Set Client Password &amp; 6-Digit Security PIN</span>
                    <button
                      type="button"
                      onClick={() => {
                        const pwd = generateStrongPassword();
                        const pin = generatePin();
                        setPassword(pwd);
                        setConfirmPassword(pwd);
                        setSecurityPin(pin);
                        setConfirmSecurityPin(pin);
                        setShowPassword(true);
                        setShowConfirmPassword(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-finblue-600 hover:text-finblue-700"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Auto-Generate Both
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>New Password *</label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Min 8 chars"
                          className={`${inputClass} pl-9 pr-9`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className={labelClass}>Confirm Password *</label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className={`${inputClass} pl-9 pr-9`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-600">Password Strength Indicator</span>
                      <span className={`font-bold ${password ? pwdEval.textColor : 'text-slate-400'}`}>
                        {password ? `${pwdEval.label} (${pwdEval.score}/5)` : 'Enter password'}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 4, 5].map((bar) => (
                        <div
                          key={bar}
                          className={`h-1.5 rounded-full transition-all ${
                            pwdEval.score >= bar ? pwdEval.color : 'bg-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] font-semibold">
                      {[
                        { ok: pwdEval.rules.minLen, label: '8+ Chars' },
                        { ok: pwdEval.rules.upper, label: 'Uppercase (A-Z)' },
                        { ok: pwdEval.rules.lower, label: 'Lowercase (a-z)' },
                        { ok: pwdEval.rules.number, label: 'Number (0-9)' },
                        { ok: pwdEval.rules.special, label: 'Special (!@#$)' }
                      ].map((r) => (
                        <span key={r.label} className={r.ok ? 'text-emerald-700' : 'text-slate-400'}>
                          ✓ {r.label}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <PinInput
                      value={securityPin}
                      onChange={setSecurityPin}
                      label="Create 6-Digit Security PIN *"
                      idPrefix="admin-create-pin"
                    />
                    <PinInput
                      value={confirmSecurityPin}
                      onChange={setConfirmSecurityPin}
                      label="Confirm 6-Digit PIN *"
                      idPrefix="admin-confirm-pin"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={mustChangePassword}
                      onChange={(e) => setMustChangePassword(e.target.checked)}
                      className="rounded border-slate-300 text-finblue-600"
                    />
                    Require client to change password on first login
                  </label>
                </div>
              )}

              {/* STEP 5: Review (2x3 summary + Admin Demat Activation) */}
              {step === 5 && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 flex justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Contact</p>
                        <p className="font-semibold text-navy-950 mt-0.5">{fullName}</p>
                        <p className="text-slate-600">{email} · +91 {mobileNumber}</p>
                      </div>
                      <button type="button" onClick={() => setStep(1)} className="text-finblue-600 hover:underline self-start inline-flex items-center gap-1 text-[11px] font-semibold">
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 flex justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">KYC &amp; Identity</p>
                        <p className="font-semibold text-navy-950 mt-0.5">PAN: {panNumber}</p>
                        <p className="text-slate-600">Aadhaar: {maskAadhaarDisplay(aadhaarNumber)} · DOB: {dateOfBirth}</p>
                      </div>
                      <button type="button" onClick={() => setStep(2)} className="text-finblue-600 hover:underline self-start inline-flex items-center gap-1 text-[11px] font-semibold">
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 flex justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Address &amp; Profile</p>
                        <p className="font-semibold text-navy-950 mt-0.5">{city}, {stateName} - {pincode}</p>
                        <p className="text-slate-600">{occupation} · {incomeRange}</p>
                      </div>
                      <button type="button" onClick={() => setStep(2)} className="text-finblue-600 hover:underline self-start inline-flex items-center gap-1 text-[11px] font-semibold">
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 flex justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Bank Account</p>
                        <p className="font-semibold text-navy-950 mt-0.5">{bankName}</p>
                        <p className="text-slate-600">A/C: ••••{bankAccountNumber.slice(-4)} · IFSC: {bankIfsc}</p>
                      </div>
                      <button type="button" onClick={() => setStep(2)} className="text-finblue-600 hover:underline self-start inline-flex items-center gap-1 text-[11px] font-semibold">
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 flex justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Documents &amp; Segments</p>
                        <p className="font-semibold text-emerald-700 mt-0.5">6 / 6 Mandatory KYC Files Uploaded</p>
                        <p className="text-slate-600">Segments: {selectedSegments.length ? selectedSegments.join(', ') : 'Equity'}</p>
                      </div>
                      <button type="button" onClick={() => setStep(3)} className="text-finblue-600 hover:underline self-start inline-flex items-center gap-1 text-[11px] font-semibold">
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 flex justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Security</p>
                        <p className="font-semibold text-navy-950 mt-0.5">Password &amp; 6-Digit PIN Configured</p>
                        <p className="text-slate-600">{mustChangePassword ? 'Force password change on 1st login' : 'Direct login enabled'}</p>
                      </div>
                      <button type="button" onClick={() => setStep(4)} className="text-finblue-600 hover:underline self-start inline-flex items-center gap-1 text-[11px] font-semibold">
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
                    </div>
                  </div>

                  {/* Admin Demat Activation Mode */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  {isSuperAdmin ? (
                    <>
                    <span className="text-xs font-semibold text-navy-950 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      Admin Demat Activation Option
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setAutoApprove(true)}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          autoApprove ? 'bg-emerald-50 border-emerald-400 text-emerald-950' : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <div className="text-xs font-semibold flex items-center gap-1.5">
                          <BadgeCheck className="w-4 h-4 text-emerald-600" />
                          Approve &amp; Activate Immediately
                        </div>
                        <p className="text-[11px] mt-0.5 opacity-80">Assign DP/BO IDs &amp; activate Demat right away.</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAutoApprove(false)}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          !autoApprove ? 'bg-amber-50 border-amber-400 text-amber-950' : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <div className="text-xs font-semibold">Submit to KYC Queue (Pending)</div>
                        <p className="text-[11px] mt-0.5 opacity-80">Review and approve later from the KYC queue.</p>
                      </button>
                    </div>
                    </>
                  ) : (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                      Application will be submitted to the Admin KYC Queue (Pending) for final Admin approval.
                    </div>
                  )}

                    {autoApprove && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <div>
                          <label className={labelClass}>Depository</label>
                          <select
                            value={depository}
                            onChange={(e) => {
                              const dep = e.target.value;
                              setDepository(dep);
                              setDpName(`GrowSmart Partner ${dep} Desk`);
                            }}
                            className={inputClass}
                          >
                            <option value="CDSL">CDSL</option>
                            <option value="NSDL">NSDL</option>
                          </select>
                        </div>
                        <div>
                          <label className={labelClass}>DP Name</label>
                          <input type="text" value={dpName} onChange={(e) => setDpName(e.target.value)} className={inputClass} />
                        </div>
                        <div>
                          <label className={labelClass}>DP ID (Optional)</label>
                          <input type="text" value={dpId} onChange={(e) => setDpId(e.target.value)} placeholder="Auto-assigned if blank" className={`${inputClass} tabular-nums`} />
                        </div>
                        <div>
                          <label className={labelClass}>Demat Account / BO ID (Optional)</label>
                          <input type="text" value={dematAccountNo} onChange={(e) => setDematAccountNo(e.target.value)} placeholder="Auto-generated if blank" className={`${inputClass} tabular-nums`} />
                        </div>
                      </div>
                    )}
                  </div>

                  <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={brokerConfirmed}
                      onChange={(e) => setBrokerConfirmed(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-finblue-600"
                    />
                    <span>
                      I confirm that all KYC documents and client consent were collected by the broker desk for this Open Demat registration.
                    </span>
                  </label>
                </div>
              )}

              </div>
              {/* Sticky Modal Footer */}
              <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={() => setStep((s) => Math.max(1, s - 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back
                  </button>
                ) : (
                  <div />
                )}

                {step < 5 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={checkingKyc}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-navy-950 hover:bg-finblue-600 disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition-colors"
                  >
                    {checkingKyc ? 'Checking KYC...' : 'Continue'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition-colors"
                  >
                    <BadgeCheck className="w-4 h-4" />
                    {submitting ? 'Submitting...' : 'Complete Open Demat Registration'}
                  </button>
                )}
              </div>
            </form>
          </>
        )}
      </div>

      {/* Inline Document Preview Overlay */}
      {previewDoc && (
        <div className="fixed inset-0 z-[60] bg-slate-950/80 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white overflow-hidden shadow-2xl">
            <div className="px-4 py-3 bg-navy-950 text-white flex items-center justify-between">
              <span className="text-xs font-semibold">{previewDoc.label} — {previewDoc.fileName}</span>
              <button type="button" onClick={() => setPreviewDoc(null)} className="p-1 rounded hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 max-h-[75vh] overflow-auto flex justify-center">
              {previewDoc.mimeType === 'application/pdf' ? (
                <iframe src={previewDoc.dataUrl} title={previewDoc.label} className="w-full h-[65vh] rounded border" />
              ) : (
                <img src={previewDoc.dataUrl} alt={previewDoc.label} className="max-h-[65vh] object-contain rounded" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
