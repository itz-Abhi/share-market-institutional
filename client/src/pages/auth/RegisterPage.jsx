import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  PenTool,
  Phone,
  ShieldCheck,
  Trash2,
  UploadCloud,
  User,
  X
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { AuthShell } from '../../components/auth/AuthShell';
import { PinInput } from '../../components/auth/PinInput';
import { SignaturePad } from '../../components/auth/SignaturePad';
import { DocumentUploadCard } from '../../components/auth/DocumentUploadCard';
import {
  verifyAadhaarDocument,
  verifyPanDocument
} from '../../utils/documentOcr';
import {
  clearDematDraft,
  loadDematDraft,
  loadDematDraftDocuments,
  saveDematDraft,
  saveDematDraftDocuments
} from '../../utils/dematDraftStorage';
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
  'Family / Pension / Allowance',
  'Other'
];

const TRADING_EXPERIENCES = [
  'Beginner (< 1 Year)',
  '1 - 3 Years',
  '3 - 5 Years',
  '5+ Years (Experienced)'
];

const GENDER_OPTIONS = ['Male', 'Female', 'Other'];

const DOC_LIST_META = [
  { key: 'pan_card', label: 'PAN Card', helper: 'Front scan / PDF', allowPdf: true },
  { key: 'aadhaar_front', label: 'Aadhaar (Front)', helper: 'Front side copy / PDF', allowPdf: true },
  { key: 'aadhaar_back', label: 'Aadhaar (Back)', helper: 'Back side copy / PDF', allowPdf: true },
  { key: 'photograph', label: 'Photograph', helper: 'Passport photo', allowPdf: false },
  { key: 'bank_proof', label: 'Bank Proof', helper: 'Passbook / Cheque / Statement', allowPdf: true }
];

const DEFAULT_SEGMENTS = ['future_options', 'equity_cash'];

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

export const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const initialDraft = useMemo(() => loadDematDraft(), []);
  const docsHydratedRef = useRef(false);

  const [currentStep, setCurrentStep] = useState(() =>
    initialDraft.currentStep >= 1 && initialDraft.currentStep <= 5 ? initialDraft.currentStep : 1
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Step 1: Contact & Email OTP
  const [fullName, setFullName] = useState(() => initialDraft.fullName || '');
  const [brokerCode, setBrokerCode] = useState(() => initialDraft.brokerCode || '');
  const [email, setEmail] = useState(() => initialDraft.email || '');
  const [mobile, setMobile] = useState(() => initialDraft.mobile || '');
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [devPreviewOtp, setDevPreviewOtp] = useState('');
  const [emailVerificationToken, setEmailVerificationToken] = useState(() => initialDraft.emailVerificationToken || '');
  const [verifiedEmailSnapshot, setVerifiedEmailSnapshot] = useState(() => initialDraft.verifiedEmailSnapshot || '');

  // Step 2: Basic Information
  const [aadhaar, setAadhaar] = useState(() => initialDraft.aadhaar || '');
  const [panNumber, setPanNumber] = useState(() => initialDraft.panNumber || '');
  const [dateOfBirth, setDateOfBirth] = useState(() => initialDraft.dateOfBirth || '');
  const [gender, setGender] = useState(() => initialDraft.gender || '');
  const [addressLine, setAddressLine] = useState(() => initialDraft.addressLine || '');
  const [city, setCity] = useState(() => initialDraft.city || '');
  const [stateName, setStateName] = useState(() => initialDraft.stateName || '');
  const [pincode, setPincode] = useState(() => initialDraft.pincode || '');
  const [pinAutoFilled, setPinAutoFilled] = useState(() => Boolean(initialDraft.pinAutoFilled));
  const [pinManualLock, setPinManualLock] = useState(() => Boolean(initialDraft.pinManualLock));
  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [occupation, setOccupation] = useState(() => initialDraft.occupation || '');
  const [annualIncome, setAnnualIncome] = useState(() => initialDraft.annualIncome || '');
  const [sourceOfIncome, setSourceOfIncome] = useState(() => initialDraft.sourceOfIncome || '');
  const [tradingExperience, setTradingExperience] = useState(() => initialDraft.tradingExperience || '');

  // Step 3: Documents + Bank Info + Signature Mode
  const [signatureMode, setSignatureMode] = useState(() => initialDraft.signatureMode || 'digital');
  const [showSignModal, setShowSignModal] = useState(false);
  const [documents, setDocuments] = useState({
    pan_card: null,
    aadhaar_front: null,
    aadhaar_back: null,
    signature: null,
    photograph: null,
    bank_proof: null,
    fno_statement: null
  });
  const [selectedSegments, setSelectedSegments] = useState(() =>
    Array.isArray(initialDraft.selectedSegments)
      ? initialDraft.selectedSegments.filter((k) => k !== 'debt')
      : []
  );
  const [fnoProofType, setFnoProofType] = useState(() =>
    initialDraft.fnoProofType || '6_month_bank_statement'
  );
  const [docVerification, setDocVerification] = useState({
    pan_card: { status: 'idle', message: '' },
    aadhaar: { status: 'idle', message: '' }
  });
  const [verifyingStep, setVerifyingStep] = useState(false);
  const [bankName, setBankName] = useState(() => initialDraft.bankName || '');
  const [bankAccountNumber, setBankAccountNumber] = useState(() => initialDraft.bankAccountNumber || '');
  const [bankIfsc, setBankIfsc] = useState(() => initialDraft.bankIfsc || '');
  const [ifscManualLock, setIfscManualLock] = useState(() => Boolean(initialDraft.ifscManualLock));
  const [ifscAutoHint, setIfscAutoHint] = useState(() => initialDraft.ifscAutoHint || '');
  const [previewDoc, setPreviewDoc] = useState(null);
  const [submittedApplication, setSubmittedApplication] = useState(null);

  // Step 4: Security Setup
  const [password, setPassword] = useState(() => initialDraft.password || '');
  const [confirmPassword, setConfirmPassword] = useState(() => initialDraft.confirmPassword || '');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [securityPin, setSecurityPin] = useState(() => initialDraft.securityPin || '');
  const [confirmSecurityPin, setConfirmSecurityPin] = useState(() => initialDraft.confirmSecurityPin || '');

  // Step 5: Review + Terms & Privacy Policy Modal
  const [termsAccepted, setTermsAccepted] = useState(() => Boolean(initialDraft.termsAccepted));
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [policyTab, setPolicyTab] = useState('terms');

  const maxDob = useMemo(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 18);
    return d.toISOString().split('T')[0];
  }, []);

  const isEmailVerified =
    Boolean(emailVerificationToken) &&
    verifiedEmailSnapshot === sanitizeEmail(email);

  const sourceRequired =
    occupation === 'Self-Employed' ||
    occupation === 'Student' ||
    annualIncome === '₹25 Lakhs – ₹1 Crore' ||
    annualIncome === 'Above ₹1 Crore';

  const pwdEval = useMemo(() => evaluatePasswordStrength(password), [password]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  // Hydrate uploaded KYC documents from IndexedDB on mount
  useEffect(() => {
    let active = true;
    loadDematDraftDocuments().then((savedDocs) => {
      if (!active) return;
      if (savedDocs) {
        setDocuments((prev) => {
          const merged = { ...prev };
          for (const key of Object.keys(merged)) {
            if (!merged[key] && savedDocs[key]) {
              merged[key] = savedDocs[key];
            }
          }
          return merged;
        });
      }
      docsHydratedRef.current = true;
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-select default segments whenever the Documents section (Step 3) is opened
  useEffect(() => {
    if (currentStep !== 3) return;
    setSelectedSegments((prev) => {
      const next = prev.filter((k) => k !== 'debt');
      for (const key of DEFAULT_SEGMENTS) {
        if (!next.includes(key)) next.push(key);
      }
      return next.length === prev.length && next.every((k, i) => k === prev[i]) ? prev : next;
    });
  }, [currentStep]);

  // Auto-save Open Demat form progress (currentStep + fields) to localStorage
  useEffect(() => {
    saveDematDraft({
      currentStep,
      fullName,
      email,
      mobile,
      emailVerificationToken,
      verifiedEmailSnapshot,
      aadhaar,
      panNumber,
      dateOfBirth,
      gender,
      addressLine,
      city,
      stateName,
      pincode,
      pinAutoFilled,
      pinManualLock,
      occupation,
      annualIncome,
      sourceOfIncome,
      tradingExperience,
      signatureMode,
      selectedSegments,
      fnoProofType,
      bankName,
      bankAccountNumber,
      bankIfsc,
      ifscManualLock,
      ifscAutoHint,
      password,
      confirmPassword,
      securityPin,
      confirmSecurityPin,
      termsAccepted
    });
  }, [
    currentStep,
    fullName,
    email,
    mobile,
    emailVerificationToken,
    verifiedEmailSnapshot,
    aadhaar,
    panNumber,
    dateOfBirth,
    gender,
    addressLine,
    city,
    stateName,
    pincode,
    pinAutoFilled,
    pinManualLock,
    occupation,
    annualIncome,
    sourceOfIncome,
    tradingExperience,
    signatureMode,
    selectedSegments,
    fnoProofType,
    bankName,
    bankAccountNumber,
    bankIfsc,
    ifscManualLock,
    ifscAutoHint,
    password,
    confirmPassword,
    securityPin,
    confirmSecurityPin,
    termsAccepted
  ]);

  // Auto-save uploaded KYC documents to IndexedDB
  useEffect(() => {
    if (!docsHydratedRef.current) return;
    saveDematDraftDocuments(documents);
  }, [documents]);

  // Verify uploaded PAN Card against entered PAN number
  useEffect(() => {
    const panDoc = documents.pan_card;
    const cleanPan = sanitizePan(panNumber);
    if (!panDoc?.dataUrl || !isValidPan(cleanPan)) {
      setDocVerification((prev) => ({
        ...prev,
        pan_card: { status: 'idle', message: '' }
      }));
      return;
    }

    let cancelled = false;
    setDocVerification((prev) => ({
      ...prev,
      pan_card: { status: 'verifying', message: 'Scanning PAN Card...' }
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

  // Verify uploaded Aadhaar Card (front/back) against entered Aadhaar number
  useEffect(() => {
    const frontDoc = documents.aadhaar_front;
    const backDoc = documents.aadhaar_back;
    const cleanAadhaar = sanitizeAadhaar(aadhaar);
    if (!frontDoc?.dataUrl || !isValidAadhaar(cleanAadhaar)) {
      setDocVerification((prev) => ({
        ...prev,
        aadhaar: { status: 'idle', message: '' }
      }));
      return;
    }

    let cancelled = false;
    setDocVerification((prev) => ({
      ...prev,
      aadhaar: { status: 'verifying', message: 'Scanning Aadhaar Card...' }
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
  }, [documents.aadhaar_front, documents.aadhaar_back, aadhaar]);

  // Smart Auto-Fill: City -> State & PIN Code
  useEffect(() => {
    const cleanCity = city.trim();
    if (cleanCity.length < 3) {
      setLocationSuggestions([]);
      if (!pinManualLock && pinAutoFilled) {
        setPincode('');
        setStateName('');
        setPinAutoFilled(false);
      }
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/auth/lookup-pincode?city=${encodeURIComponent(cleanCity)}`);
        if (cancelled) return;
        const data = res?.data;
        if (data?.matched) {
          setLocationSuggestions(Array.isArray(data.suggestions) ? data.suggestions.slice(0, 3) : []);
          if (!pinManualLock) {
            if (data.pincode) {
              setPincode(data.pincode);
              setPinAutoFilled(true);
            }
            if (data.state && INDIAN_STATES.includes(data.state)) {
              setStateName(data.state);
            }
          }
        } else {
          setLocationSuggestions([]);
        }
      } catch {
        // Non-blocking
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city]);

  // Reverse Auto-Fill: 6-digit PIN -> City & State (only when user manually enters PIN)
  useEffect(() => {
    if (!pinManualLock || !isValidPincode(pincode)) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/auth/lookup-pincode?pincode=${encodeURIComponent(pincode)}`);
        if (cancelled) return;
        const data = res?.data;
        if (data?.matched) {
          if (data.city) setCity(sanitizeName(data.city));
          if (data.state && INDIAN_STATES.includes(data.state)) {
            setStateName(data.state);
          }
        }
      } catch {
        // Non-blocking
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pincode, pinManualLock]);

  // Reverse IFSC Verification: 11-char IFSC -> Exact Bank Name & Branch (via Razorpay IFSC API)
  useEffect(() => {
    const clean = sanitizeIfsc(bankIfsc);
    if (!isValidIfsc(clean)) {
      setIfscAutoHint('');
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/auth/lookup-bank?ifsc=${encodeURIComponent(clean)}`);
        const data = res?.data;
        if (data?.matched && data.bankName) {
          setBankName(data.bankName);
          setIfscAutoHint(`${data.bankName}${data.branch ? ` · ${data.branch}` : ''}`);
        } else {
          setIfscAutoHint('');
        }
      } catch {
        // Non-blocking
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [bankIfsc]);

  const handleEmailChange = (val) => {
    const cleaned = sanitizeEmail(val);
    setEmail(cleaned);
    if (verifiedEmailSnapshot && cleaned !== verifiedEmailSnapshot) {
      setEmailVerificationToken('');
      setVerifiedEmailSnapshot('');
      setOtpSent(false);
      setOtpInput('');
      setDevPreviewOtp('');
    }
  };

  const handleSendOtp = async () => {
    setError('');
    const cleanEmail = sanitizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      setError('Please enter a valid email address before sending OTP.');
      return;
    }

    setOtpSending(true);
    try {
      const res = await api.post('/auth/send-email-otp', { email: cleanEmail });
      setOtpSent(true);
      setOtpCooldown(30);
      setDevPreviewOtp(res.data?.devOtp || '');
    } catch (err) {
      setError(err.message || 'Unable to dispatch verification OTP.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    const cleanEmail = sanitizeEmail(email);
    const cleanOtp = String(otpInput || '').replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setError('Please enter the 6-digit verification OTP.');
      return;
    }

    setOtpVerifying(true);
    try {
      const res = await api.post('/auth/verify-email-otp', {
        email: cleanEmail,
        otp: cleanOtp
      });
      setEmailVerificationToken(res.data?.emailVerificationToken || '');
      setVerifiedEmailSnapshot(cleanEmail);
      setDevPreviewOtp('');
    } catch (err) {
      setError(err.message || 'OTP verification failed. Please check the code.');
    } finally {
      setOtpVerifying(false);
    }
  };

  const setDocValue = (key, val) => {
    setDocuments((prev) => ({ ...prev, [key]: val }));
  };

  const toggleSegment = (segKey) => {
    setSelectedSegments((prev) => {
      const exists = prev.includes(segKey);
      const next = exists ? prev.filter((k) => k !== segKey) : [...prev, segKey];
      if (segKey === 'future_options' && exists) {
        setDocuments((d) => ({ ...d, fno_statement: null }));
      }
      return next;
    });
  };

  const validateStep = (step) => {
    if (step === 1) {
      if (!isValidPersonName(fullName)) return 'Enter your full legal name (letters only).';
      if (!isValidEmail(email)) return 'Enter a valid email address.';
      if (!isValidMobile10(mobile)) return 'Enter a valid 10-digit Indian mobile number.';
      if (!isEmailVerified) return 'Verify your email with OTP before proceeding to Step 2.';
    }
    if (step === 2) {
      if (!isValidAadhaar(aadhaar)) return 'Enter a valid 12-digit Aadhaar number.';
      if (!isValidPan(panNumber)) return 'Enter a valid 10-character PAN number (e.g., ABCDE1234F).';
      if (!isAdultDob(dateOfBirth)) return 'Applicant must be 18+ years old.';
      if (!GENDER_OPTIONS.includes(gender)) return 'Please select your gender.';
      if (addressLine.trim().length < 5) return 'Enter your residential address (min 5 chars).';
      if (city.trim().length < 2) return 'Enter your city.';
      if (!stateName) return 'Select your state / UT.';
      if (!isValidPincode(pincode)) return 'Enter a valid 6-digit PIN code.';
      if (!occupation) return 'Select your occupation.';
      if (!annualIncome) return 'Select your annual income slab.';
      if (sourceRequired && !sourceOfIncome) return 'Select your source of income.';
      if (!tradingExperience) return 'Select your trading experience.';
      if (!isValidBankAccount(bankAccountNumber)) {
        return 'Enter a valid Bank Account Number (9-18 digits).';
      }
      if (bankName.trim().length < 2) {
        return 'Enter your Bank Name.';
      }
      if (!isValidIfsc(bankIfsc)) {
        return 'Enter a valid 11-character IFSC Code (e.g., HDFC0000001).';
      }
    }
    if (step === 3) {
      if (!documents.pan_card?.dataUrl) return 'Please upload your PAN Card.';
      if (!documents.aadhaar_front?.dataUrl) return 'Please upload Aadhaar Card (Front).';
      if (!documents.aadhaar_back?.dataUrl) return 'Please upload Aadhaar Card (Back).';
      if (!documents.signature?.dataUrl) return 'Please provide your Digital or Uploaded Signature.';
      if (!documents.photograph?.dataUrl) return 'Please upload your Passport Photograph.';
      if (!documents.bank_proof?.dataUrl) return 'Please upload your Bank Proof (Passbook / Cheque / Statement).';
      if (selectedSegments.includes('future_options')) {
        if (!fnoProofType) return 'Please select an income proof type for Future & Options.';
        if (!documents.fno_statement?.dataUrl) {
          const proofLabel = FNO_PROOF_OPTIONS.find((p) => p.key === fnoProofType)?.label || 'Income Statement';
          return `Please upload your ${proofLabel} for Future & Options activation.`;
        }
      }
    }
    if (step === 4) {
      if (!pwdEval.isValid) {
        return 'Password needs 8+ chars with uppercase, lowercase, number, and special character.';
      }
      if (password !== confirmPassword) return 'New Password and Confirm Password do not match.';
      if (!/^\d{6}$/.test(securityPin)) return 'Create a 6-digit Security PIN.';
      if (securityPin !== confirmSecurityPin) return 'Security PIN and Confirm PIN do not match.';
    }
    return '';
  };

  const goToStep = (next) => {
    setError('');
    setCurrentStep(next);
  };

  const handleNext = async () => {
    const err = validateStep(currentStep);
    if (err) {
      setError(err);
      return;
    }

    if (currentStep === 2) {
      setError('');
      setVerifyingStep(true);
      try {
        await api.post('/auth/verify-kyc-credentials', {
          aadhaar_number: sanitizeAadhaar(aadhaar),
          pan_number: sanitizePan(panNumber)
        });
      } catch (errRes) {
        setError(
          errRes.response?.data?.message ||
            'Unable to verify Aadhaar and PAN credentials. Please check and try again.'
        );
        return;
      } finally {
        setVerifyingStep(false);
      }
    }

    if (currentStep === 3) {
      setError('');
      setVerifyingStep(true);
      try {
        let panOk = docVerification.pan_card.status === 'matched';
        let panMsg = docVerification.pan_card.message;
        if (!panOk) {
          const panRes = await verifyPanDocument(documents.pan_card, sanitizePan(panNumber));
          panOk = panRes.matched;
          panMsg = panRes.message;
          setDocVerification((prev) => ({
            ...prev,
            pan_card: { status: panRes.matched ? 'matched' : 'mismatch', message: panRes.message }
          }));
        }
        if (!panOk) {
          setError(panMsg || 'Uploaded PAN Card does not match your entered PAN number.');
          return;
        }

        let aadhaarOk = docVerification.aadhaar.status === 'matched';
        let aadhaarMsg = docVerification.aadhaar.message;
        if (!aadhaarOk) {
          const aadhaarRes = await verifyAadhaarDocument(
            documents.aadhaar_front,
            documents.aadhaar_back,
            sanitizeAadhaar(aadhaar)
          );
          aadhaarOk = aadhaarRes.matched;
          aadhaarMsg = aadhaarRes.message;
          setDocVerification((prev) => ({
            ...prev,
            aadhaar: { status: aadhaarRes.matched ? 'matched' : 'mismatch', message: aadhaarRes.message }
          }));
        }
        if (!aadhaarOk) {
          setError(aadhaarMsg || 'Uploaded Aadhaar Card does not match your entered Aadhaar number.');
          return;
        }
      } finally {
        setVerifyingStep(false);
      }
    }

    goToStep(currentStep + 1);
  };

  const handleBack = () => {
    if (currentStep > 1) goToStep(currentStep - 1);
  };

  const handleFinalSubmit = async (e) => {
    e.preventDefault();
    setError('');

    for (let s = 1; s <= 4; s++) {
      const stepErr = validateStep(s);
      if (stepErr) {
        setError(`Step ${s}: ${stepErr}`);
        return;
      }
    }

    if (docVerification.pan_card.status !== 'matched') {
      setError(docVerification.pan_card.message || 'Step 3: Uploaded PAN Card must match your entered PAN number.');
      return;
    }
    if (docVerification.aadhaar.status !== 'matched') {
      setError(docVerification.aadhaar.message || 'Step 3: Uploaded Aadhaar Card must match your entered Aadhaar number.');
      return;
    }

    if (!termsAccepted) {
      setError('Please accept the Terms & Conditions and Privacy Policy to submit.');
      return;
    }

    setSubmitting(true);
    try {
      const regRes = await register({
        full_name: fullName.trim(),
        email: sanitizeEmail(email),
        mobile_number: sanitizeMobile10(mobile),
        email_verification_token: emailVerificationToken,
        aadhaar_number: sanitizeAadhaar(aadhaar),
        pan_number: sanitizePan(panNumber),
        date_of_birth: dateOfBirth,
        gender,
        address: addressLine.trim(),
        city: city.trim(),
        state: stateName,
        pincode: sanitizePincode(pincode),
        occupation,
        income_range: annualIncome,
        source_of_income: sourceOfIncome || 'Not Specified',
        trading_experience: tradingExperience,
        bank_name: bankName.trim(),
        bank_account_number: sanitizeBankAccount(bankAccountNumber),
        bank_ifsc: sanitizeIfsc(bankIfsc),
        documents,
        segments: selectedSegments,
        fno_proof_type: selectedSegments.includes('future_options') ? fnoProofType : '',
        password,
        confirm_password: confirmPassword,
        security_pin: securityPin,
        confirm_security_pin: confirmSecurityPin,
        terms_accepted: true,
        ...(brokerCode.trim() ? { broker_code: brokerCode.trim().toUpperCase() } : {})
      });
      await clearDematDraft();
      if (regRes?.data?.pending_approval || !regRes?.data?.token) {
        setSubmittedApplication({
          full_name: regRes?.data?.user?.full_name || fullName.trim(),
          email: regRes?.data?.user?.email || email.trim(),
          client_code: regRes?.data?.user?.client_code || ''
        });
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Unable to complete registration. Please verify your inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  const hasDraftProgress = Boolean(
    currentStep > 1 ||
      fullName ||
      email ||
      mobile ||
      aadhaar ||
      panNumber ||
      dateOfBirth ||
      addressLine ||
      bankName ||
      bankAccountNumber ||
      bankIfsc ||
      Object.values(documents).some(Boolean)
  );

  const handleResetDraft = async () => {
    await clearDematDraft();
    setCurrentStep(1);
    setError('');
    setFullName('');
    setEmail('');
    setMobile('');
    setOtpInput('');
    setOtpSent(false);
    setOtpCooldown(0);
    setDevPreviewOtp('');
    setEmailVerificationToken('');
    setVerifiedEmailSnapshot('');
    setAadhaar('');
    setPanNumber('');
    setDateOfBirth('');
    setGender('');
    setAddressLine('');
    setCity('');
    setStateName('');
    setPincode('');
    setPinAutoFilled(false);
    setPinManualLock(false);
    setLocationSuggestions([]);
    setOccupation('');
    setAnnualIncome('');
    setSourceOfIncome('');
    setTradingExperience('');
    setSignatureMode('digital');
    setDocuments({
      pan_card: null,
      aadhaar_front: null,
      aadhaar_back: null,
      signature: null,
      photograph: null,
      bank_proof: null,
      fno_statement: null
    });
    setSelectedSegments([]);
    setFnoProofType('6_month_bank_statement');
    setDocVerification({
      pan_card: { status: 'idle', message: '' },
      aadhaar: { status: 'idle', message: '' }
    });
    setBankName('');
    setBankAccountNumber('');
    setBankIfsc('');
    setIfscManualLock(false);
    setIfscAutoHint('');
    setPassword('');
    setConfirmPassword('');
    setSecurityPin('');
    setConfirmSecurityPin('');
    setTermsAccepted(false);
  };

  // Unified Standard Design Tokens used identically across all 5 steps
  const labelClass = 'block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1';
  const fieldClass =
    'w-full h-[42px] sm:h-[38px] px-3 rounded-xl border border-slate-200 bg-slate-50/70 text-sm sm:text-[13px] font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-finblue-500 focus:ring-2 focus:ring-finblue-500/15 focus:outline-none transition-all';
  const iconFieldClass =
    'w-full h-[42px] sm:h-[38px] pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 text-sm sm:text-[13px] font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-finblue-500 focus:ring-2 focus:ring-finblue-500/15 focus:outline-none transition-all';

  if (submittedApplication) {
    return (
      <AuthShell maxWidth="max-w-[540px]" compact scrollable>
        <div className="py-4 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shadow-xs">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10.5px] font-bold uppercase tracking-wider text-amber-800">
              Pending Admin Verification
            </span>
            <h1 className="text-lg font-extrabold text-slate-900">
              Open Demat Application Submitted!
            </h1>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              Thank you, <strong>{submittedApplication.full_name}</strong>. Your KYC documents have been sent to the Administrator for review. Once approved, you will receive a confirmation email on <strong>{submittedApplication.email}</strong> and can then sign in to your Investor Dashboard.
            </p>
          </div>
          {submittedApplication.client_code && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <span className="text-slate-500 font-semibold">Application Ref ID:</span>
              <span className="font-mono font-extrabold text-navy-950">{submittedApplication.client_code}</span>
            </div>
          )}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            <Link
              to="/"
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Back to Home
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-navy-950 hover:bg-finblue-700 text-xs font-bold text-white"
            >
              Go to Sign In
            </Link>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell maxWidth={currentStep === 3 ? 'max-w-[780px]' : 'max-w-[700px]'} compact scrollable>
      <div className="space-y-3 sm:space-y-3.5">
        {/* Unified Standard Wizard Header + Named 5-Step Progress Indicator */}
        <div className="space-y-2.5 sm:space-y-3 border-b border-slate-100 pb-2.5 sm:pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-navy-950 to-finblue-700 text-white flex items-center justify-center shadow-sm shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <h1 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight truncate">
                    Open Demat
                  </h1>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-finblue-50 text-finblue-700 border border-finblue-200 whitespace-nowrap">
                    Step {currentStep}/5
                  </span>
                </div>
                <p className="sm:hidden text-[10.5px] font-semibold text-finblue-600 truncate">
                  {STEPS.find((s) => s.id === currentStep)?.title}
                </p>
                <p className="hidden sm:block text-[11px] text-slate-500">
                  Partner-assisted digital KYC onboarding
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              {hasDraftProgress && (
                <button
                  type="button"
                  onClick={handleResetDraft}
                  className="text-[11px] sm:text-xs font-semibold text-slate-500 hover:text-rose-600 transition-colors whitespace-nowrap"
                  title="Clear saved progress and start over"
                >
                  Reset
                </button>
              )}
              <Link to="/login" className="text-[11px] sm:text-xs font-bold text-finblue-600 hover:underline whitespace-nowrap">
                Sign In →
              </Link>
            </div>
          </div>

          {/* Standard Compact 5-Step Named Progress Strip */}
          <div className="grid grid-cols-5 gap-1.5">
            {STEPS.map((step) => {
              const isDone = step.id < currentStep;
              const isActive = step.id === currentStep;
              return (
                <button
                  key={step.id}
                  type="button"
                  disabled={step.id > currentStep}
                  onClick={() => isDone && goToStep(step.id)}
                  className={`flex items-center justify-center sm:justify-start gap-1.5 px-2 py-1.5 rounded-lg border text-[11px] font-bold transition-all ${
                    isActive
                      ? 'border-finblue-600 bg-finblue-50 text-finblue-800'
                      : isDone
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-50 cursor-pointer'
                      : 'border-slate-200 bg-slate-50/60 text-slate-400 cursor-default'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                      isDone
                        ? 'bg-emerald-600 text-white'
                        : isActive
                        ? 'bg-finblue-600 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {isDone ? '✓' : step.id}
                  </span>
                  <span className="truncate hidden sm:inline">{step.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="px-3 py-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-rose-700 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
            <span className="leading-snug">{error}</span>
          </div>
        )}

        <form onSubmit={handleFinalSubmit} className="space-y-3.5">
          {/* ==========================================================
              STEP 1: Contact Details & Email OTP Verification
             ========================================================== */}
          {currentStep === 1 && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>
                    1. Full Name (as per PAN) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={fullName}
                      onChange={(e) => setFullName(sanitizeName(e.target.value))}
                      placeholder="e.g., Aarav Sharma"
                      className={iconFieldClass}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>
                    2. Mobile Number (+91) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-xs font-bold text-slate-500">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      +91
                    </span>
                    <input
                      type="tel"
                      required
                      inputMode="numeric"
                      maxLength={10}
                      value={mobile}
                      onChange={(e) => setMobile(sanitizeMobile10(e.target.value))}
                      placeholder="9876543210"
                      className="w-full h-[42px] sm:h-[38px] pl-14 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 text-sm sm:text-[13px] font-mono font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-finblue-500 focus:ring-2 focus:ring-finblue-500/15 focus:outline-none transition-all"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  Broker Reference ID (Optional)
                </label>
                <input
                  type="text"
                  value={brokerCode}
                  onChange={(e) => setBrokerCode(e.target.value.toUpperCase())}
                  placeholder="e.g. BRK-101"
                  className="w-full h-[42px] sm:h-[38px] px-3 rounded-xl border border-slate-200 bg-slate-50/70 text-sm sm:text-[13px] font-mono uppercase text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-finblue-500 focus:ring-2 focus:ring-finblue-500/15 focus:outline-none transition-all"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    3. Email Address &amp; OTP Verification <span className="text-rose-500">*</span>
                  </label>
                  {isEmailVerified && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3" /> Email Verified
                    </span>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => handleEmailChange(e.target.value)}
                      placeholder="name@example.com"
                      className={iconFieldClass}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={otpSending || otpCooldown > 0 || isEmailVerified}
                    className="h-[42px] sm:h-[38px] w-full sm:w-auto px-4 rounded-xl bg-navy-950 hover:bg-finblue-700 text-white text-xs font-bold whitespace-nowrap transition-colors disabled:opacity-50"
                  >
                    {isEmailVerified
                      ? 'Verified'
                      : otpSending
                      ? 'Sending...'
                      : otpCooldown > 0
                      ? `Resend (${otpCooldown}s)`
                      : otpSent
                      ? 'Resend OTP'
                      : 'Send OTP'}
                  </button>
                </div>
              </div>

              {otpSent && !isEmailVerified && (
                <div className="rounded-xl border border-finblue-200 bg-finblue-50/40 p-3 space-y-2">
                  {devPreviewOtp && (
                    <div className="flex items-center justify-between gap-2 text-xs text-finblue-900">
                      <span>
                        4. Email OTP Verification Code:{' '}
                        <strong className="font-mono tracking-widest">{devPreviewOtp}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setOtpInput(devPreviewOtp)}
                        className="text-[11px] font-bold underline hover:text-finblue-700"
                      >
                        Auto-fill OTP
                      </button>
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1 min-w-0">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Enter 6-digit OTP"
                        className="w-full h-[42px] sm:h-[38px] pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-sm sm:text-[13px] font-mono font-bold tracking-[0.2em] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal focus:border-finblue-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleVerifyOtp}
                      disabled={otpVerifying || otpInput.length !== 6}
                      className="h-[42px] sm:h-[38px] w-full sm:w-auto px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors disabled:opacity-50"
                    >
                      {otpVerifying ? 'Verifying...' : 'Verify OTP'}
                    </button>
                  </div>
                </div>
              )}

              {!otpSent && !isEmailVerified && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 text-[11px] text-slate-600">
                  <span>Keep ready for next steps: PAN, Aadhaar, Bank Proof &amp; Passport Photo.</span>
                  <span className="font-bold text-finblue-700 shrink-0">~2 min KYC</span>
                </div>
              )}
            </div>
          )}

          {/* ==========================================================
              STEP 2: Basic Information (Unified 3-Row Grid)
             ========================================================== */}
          {currentStep === 2 && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
                  <label className={labelClass}>Aadhaar No. *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    value={formatAadhaarDisplay(aadhaar)}
                    onChange={(e) => setAadhaar(sanitizeAadhaar(e.target.value))}
                    placeholder="1234 5678 9012"
                    className={`${fieldClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>PAN Number *</label>
                  <input
                    type="text"
                    maxLength={10}
                    value={panNumber}
                    onChange={(e) => setPanNumber(sanitizePan(e.target.value))}
                    placeholder="ABCDE1234F"
                    className={`${fieldClass} font-mono uppercase`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Date of Birth *</label>
                  <input
                    type="date"
                    min="1925-01-01"
                    max={maxDob}
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Gender *</label>
                  <select value={gender} onChange={(e) => setGender(e.target.value)} className={fieldClass}>
                    <option value="">Select</option>
                    {GENDER_OPTIONS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-5">
                    <label className={labelClass}>Residential Address *</label>
                    <input
                      type="text"
                      maxLength={250}
                      value={addressLine}
                      onChange={(e) => setAddressLine(e.target.value)}
                      placeholder="e.g., Flat 402, Bandra West"
                      className={fieldClass}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>City *</label>
                    <input
                      type="text"
                      maxLength={100}
                      value={city}
                      onChange={(e) => {
                        setCity(sanitizeName(e.target.value));
                        setPinManualLock(false);
                      }}
                      placeholder="City"
                      className={fieldClass}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className={labelClass}>State / UT *</label>
                    <select value={stateName} onChange={(e) => setStateName(e.target.value)} className={fieldClass}>
                      <option value="">Select state</option>
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                        PIN *
                      </label>
                      {pinAutoFilled && pincode && (
                        <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1 rounded">Auto</span>
                      )}
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={pincode}
                      onChange={(e) => {
                        setPincode(sanitizePincode(e.target.value));
                        setPinAutoFilled(false);
                        setPinManualLock(Boolean(e.target.value));
                      }}
                      placeholder="400001"
                      className={`${fieldClass} font-mono`}
                    />
                  </div>
                </div>

                {locationSuggestions.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    <span className="text-[10px] font-semibold text-slate-400 shrink-0">Area PINs:</span>
                    {locationSuggestions.map((sug) => (
                      <button
                        key={`${sug.pincode}-${sug.area}`}
                        type="button"
                        onClick={() => {
                          setPincode(sug.pincode);
                          setPinAutoFilled(true);
                          setPinManualLock(true);
                          if (sug.city) setCity(sanitizeName(sug.city));
                          if (sug.state && INDIAN_STATES.includes(sug.state)) setStateName(sug.state);
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap ${
                          pincode === sug.pincode
                            ? 'bg-finblue-600 text-white border-finblue-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-finblue-400'
                        }`}
                      >
                        {sug.pincode} · {sug.area || sug.city}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
                  <label className={labelClass}>Occupation *</label>
                  <select value={occupation} onChange={(e) => setOccupation(e.target.value)} className={fieldClass}>
                    <option value="">Select</option>
                    {OCCUPATIONS.map((occ) => (
                      <option key={occ} value={occ}>{occ}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Annual Income *</label>
                  <select value={annualIncome} onChange={(e) => setAnnualIncome(e.target.value)} className={fieldClass}>
                    <option value="">Select</option>
                    {INCOME_SLABS.map((slab) => (
                      <option key={slab} value={slab}>{slab}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>
                    Income Source {sourceRequired ? '*' : '(Opt.)'}
                  </label>
                  <select value={sourceOfIncome} onChange={(e) => setSourceOfIncome(e.target.value)} className={fieldClass}>
                    <option value="">Select</option>
                    {INCOME_SOURCES.map((src) => (
                      <option key={src} value={src}>{src}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Trading Exp. *</label>
                  <select value={tradingExperience} onChange={(e) => setTradingExperience(e.target.value)} className={fieldClass}>
                    <option value="">Select</option>
                    {TRADING_EXPERIENCES.map((exp) => (
                      <option key={exp} value={exp}>{exp}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Bank Details Verification (Required in Basic Information) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 space-y-1.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2 text-[11px]">
                  <span className="font-bold text-slate-700">Bank Details * (Enter IFSC to auto-fill Bank &amp; Branch)</span>
                  {ifscAutoHint && <span className="text-emerald-700 font-semibold truncate">{ifscAutoHint}</span>}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={18}
                    value={bankAccountNumber}
                    onChange={(e) => {
                      setBankAccountNumber(sanitizeBankAccount(e.target.value));
                    }}
                    placeholder="Account Number *"
                    className={`${fieldClass} font-mono`}
                  />
                  <input
                    type="text"
                    maxLength={11}
                    value={bankIfsc}
                    onChange={(e) => {
                      setBankIfsc(sanitizeIfsc(e.target.value));
                      setIfscManualLock(Boolean(e.target.value));
                    }}
                    placeholder="IFSC Code *"
                    className={`${fieldClass} font-mono uppercase`}
                  />
                  <input
                    type="text"
                    list="growsmart-bank-list"
                    maxLength={120}
                    value={bankName}
                    onChange={(e) => {
                      setBankName(e.target.value);
                    }}
                    placeholder="Bank Name *"
                    className={fieldClass}
                  />
                  <datalist id="growsmart-bank-list">
                    <option value="State Bank of India" />
                    <option value="HDFC Bank" />
                    <option value="ICICI Bank" />
                    <option value="Axis Bank" />
                    <option value="Kotak Mahindra Bank" />
                    <option value="Punjab National Bank" />
                    <option value="Bank of Baroda" />
                    <option value="Canara Bank" />
                  </datalist>
                </div>
              </div>
            </div>
          )}

          {/* ==========================================================
              STEP 3: Unified 3x2 KYC Grid
             ========================================================== */}
          {currentStep === 3 && (
            <div className="space-y-2.5 md:max-h-[56vh] md:overflow-y-auto md:pr-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-600">Drag &amp; drop KYC files (Max 2 MB each)</span>
                <span className="font-bold text-finblue-700 bg-finblue-50 px-2 py-0.5 rounded-full">
                  {['pan_card', 'aadhaar_front', 'aadhaar_back', 'signature', 'photograph', 'bank_proof'].filter((k) => documents[k]?.dataUrl).length} / 6 Ready
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {DOC_LIST_META.map((docMeta) => (
                  <DocumentUploadCard
                    key={docMeta.key}
                    id={`kyc_${docMeta.key}`}
                    label={docMeta.label}
                    helper={docMeta.helper}
                    allowPdf={docMeta.allowPdf}
                    value={documents[docMeta.key]}
                    onChange={(val) => setDocValue(docMeta.key, val)}
                    onPreview={(item) => setPreviewDoc(item)}
                    verification={
                      docMeta.key === 'pan_card'
                        ? docVerification.pan_card
                        : docMeta.key === 'aadhaar_front' || docMeta.key === 'aadhaar_back'
                        ? docVerification.aadhaar
                        : undefined
                    }
                  />
                ))}

                {signatureMode === 'digital' ? (
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 flex flex-col justify-between gap-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-xs font-bold text-slate-900">
                        Signature <span className="text-rose-500">*</span>
                      </p>
                      <button
                        type="button"
                        onClick={() => setSignatureMode('upload')}
                        className="text-[10px] font-bold text-finblue-600 hover:underline flex items-center gap-0.5"
                      >
                        <UploadCloud className="w-3 h-3" /> Upload Copy
                      </button>
                    </div>

                    {!documents.signature?.dataUrl ? (
                      <button
                        type="button"
                        onClick={() => setShowSignModal(true)}
                        className="rounded-lg border border-dashed border-finblue-300 bg-finblue-50/40 hover:bg-finblue-50 px-2.5 py-2.5 text-center transition-all"
                      >
                        <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-finblue-700">
                          <PenTool className="w-3.5 h-3.5" />
                          <span>Draw Digital Sign</span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5">Tap to open canvas</p>
                      </button>
                    ) : (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 px-2 py-1.5 flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={documents.signature.dataUrl}
                            alt="Signature"
                            className="w-9 h-8 rounded object-contain bg-white border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-slate-900 truncate">Digital Sign</p>
                            <button
                              type="button"
                              onClick={() => setShowSignModal(true)}
                              className="text-[10px] font-bold text-finblue-600 hover:underline"
                            >
                              Re-draw
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc({ label: 'Digital Signature', ...documents.signature })}
                            className="p-1 rounded-md bg-white border border-slate-200 text-slate-600 hover:text-finblue-600"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDocValue('signature', null)}
                            className="p-1 rounded-md bg-white border border-slate-200 text-slate-500 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setSignatureMode('digital')}
                      className="absolute right-2.5 top-2.5 z-10 text-[10px] font-bold text-finblue-600 hover:underline bg-white px-1"
                    >
                      Draw Digital
                    </button>
                    <DocumentUploadCard
                      id="kyc_signature_upload"
                      label="Signature"
                      helper="White paper copy"
                      allowPdf={false}
                      value={documents.signature?.signatureMode === 'upload' ? documents.signature : null}
                      onChange={(val) => setDocValue('signature', val)}
                      onPreview={(item) => setPreviewDoc(item)}
                    />
                  </div>
                )}
              </div>

              {/* Manage Segments */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-900">Manage Segments <span className="text-slate-400 font-medium">(Optional)</span></p>
                    <p className="text-[11px] text-slate-500">Select the trading segments you want to activate</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedSegments.length === TRADING_SEGMENTS.length) {
                          setSelectedSegments([]);
                          setDocuments((d) => ({ ...d, fno_statement: null }));
                        } else {
                          setSelectedSegments(TRADING_SEGMENTS.map((s) => s.key));
                        }
                      }}
                      className="inline-flex items-center px-2 py-0.5 rounded-full bg-finblue-50 border border-finblue-200 text-finblue-700 hover:bg-finblue-100 text-[10px] font-bold transition-colors"
                    >
                      {selectedSegments.length === TRADING_SEGMENTS.length ? 'Clear All' : 'Select All'}
                    </button>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                      Activate pending segments for free
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {TRADING_SEGMENTS.map((seg, idx) => {
                    const active = selectedSegments.includes(seg.key);
                    return (
                      <button
                        key={seg.key}
                        type="button"
                        onClick={() => toggleSegment(seg.key)}
                        className={`px-3 py-1.5 rounded-lg border text-left transition-all inline-flex items-center gap-2 ${
                          active
                            ? 'border-finblue-600 bg-finblue-50 text-finblue-900 shadow-sm'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <span className="text-[11px] font-bold whitespace-nowrap">
                          {idx + 1}. {seg.label}
                        </span>
                        <span
                          className={`w-3.5 h-3.5 rounded flex items-center justify-center border shrink-0 ${
                            active
                              ? 'bg-finblue-600 border-finblue-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {active && <CheckCircle2 className="w-2.5 h-2.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedSegments.includes('future_options') && (
                  <div className="rounded-lg border border-finblue-200 bg-white p-2.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-bold text-slate-900">
                        Future &amp; Options Income Statement Upload *
                      </p>
                      <span className="text-[10px] font-semibold text-finblue-700">
                        Required for F&amp;O activation
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 items-stretch">
                      <div className="flex flex-col justify-center gap-1.5">
                        {FNO_PROOF_OPTIONS.map((opt) => {
                          const selected = fnoProofType === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => setFnoProofType(opt.key)}
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold text-left transition-all ${
                                selected
                                  ? 'border-finblue-600 bg-finblue-50 text-finblue-800'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      <DocumentUploadCard
                        id="kyc_fno_statement"
                        label={
                          FNO_PROOF_OPTIONS.find((p) => p.key === fnoProofType)?.label ||
                          'F&O Income Statement'
                        }
                        helper="Upload statement (IMG / PDF)"
                        allowPdf={true}
                        value={documents.fno_statement}
                        onChange={(val) => setDocValue('fno_statement', val)}
                        onPreview={(item) => setPreviewDoc(item)}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==========================================================
              STEP 4: Security Setup (Aligned 2-Column Executive Layout)
             ========================================================== */}
          {currentStep === 4 && (
            <div className="space-y-3">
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
                      className="w-full h-[38px] pl-9 pr-9 rounded-xl border border-slate-200 bg-slate-50/70 text-[13px] focus:bg-white focus:border-finblue-500 focus:ring-2 focus:ring-finblue-500/15 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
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
                      className="w-full h-[38px] pl-9 pr-9 rounded-xl border border-slate-200 bg-slate-50/70 text-[13px] focus:bg-white focus:border-finblue-500 focus:ring-2 focus:ring-finblue-500/15 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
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
                  idPrefix="create-pin"
                  length={6}
                />
                <PinInput
                  value={confirmSecurityPin}
                  onChange={setConfirmSecurityPin}
                  label="Confirm 6-Digit PIN *"
                  idPrefix="confirm-pin"
                  length={6}
                />
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] font-medium text-amber-900">
                Security Policy: Sign-in locks automatically for 5 minutes after <strong>3 consecutive failed login attempts</strong>.
              </div>
            </div>
          )}

          {/* ==========================================================
              STEP 5: Unified 2x3 Final Review + Policies Strip
             ========================================================== */}
          {currentStep === 5 && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 flex justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">1. Personal Information</p>
                    <p className="text-slate-600 truncate">{gender} · DOB {dateOfBirth}</p>
                    <p className="text-slate-500 text-[11px] truncate">{city}, {stateName} - {pincode}</p>
                  </div>
                  <button type="button" onClick={() => goToStep(2)} className="text-finblue-600 shrink-0 self-start">
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 flex justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">2. Contact Information</p>
                    <p className="text-slate-600 truncate">{fullName} · +91 {mobile}</p>
                    <p className="text-emerald-700 text-[11px] font-semibold truncate">{email} (OTP Verified)</p>
                  </div>
                  <button type="button" onClick={() => goToStep(1)} className="text-finblue-600 shrink-0 self-start">
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 flex justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">3. PAN &amp; Aadhaar Status</p>
                    <p className="text-slate-600 font-mono text-[11px]">PAN: {panNumber} (Valid)</p>
                    <p className="text-slate-600 font-mono text-[11px]">Aadhaar: {maskAadhaarDisplay(aadhaar)} (Ready)</p>
                  </div>
                  <button type="button" onClick={() => goToStep(2)} className="text-finblue-600 shrink-0 self-start">
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 flex justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">4. Professional Details</p>
                    <p className="text-slate-600 truncate">{occupation} · {annualIncome}</p>
                    <p className="text-slate-500 text-[11px] truncate">{sourceOfIncome || 'Standard'} · {tradingExperience}</p>
                  </div>
                  <button type="button" onClick={() => goToStep(2)} className="text-finblue-600 shrink-0 self-start">
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-slate-900">5. Uploaded Documents (6/6)</p>
                    <button type="button" onClick={() => goToStep(3)} className="text-finblue-600 font-bold text-[11px]">
                      Edit
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { key: 'pan_card', name: 'PAN' },
                      { key: 'aadhaar_front', name: 'Aadhaar Front' },
                      { key: 'aadhaar_back', name: 'Aadhaar Back' },
                      { key: 'signature', name: 'Sign' },
                      { key: 'photograph', name: 'Photo' },
                      { key: 'bank_proof', name: 'Bank Proof' }
                    ].map((d) => (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => setPreviewDoc({ label: d.name, ...documents[d.key] })}
                        className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-[10px] hover:bg-emerald-100"
                      >
                        ✓ {d.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 flex justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">6. Bank Details</p>
                    <p className="text-slate-600 truncate">
                      {bankAccountNumber ? `${bankName || 'Bank'} · ••••${bankAccountNumber.slice(-4)}` : 'Via uploaded Bank Proof'}
                    </p>
                    <p className="text-slate-500 font-mono text-[11px] truncate">
                      {bankIfsc ? `IFSC: ${bankIfsc}` : 'IFSC mapped at desk'}
                    </p>
                  </div>
                  <button type="button" onClick={() => goToStep(3)} className="text-finblue-600 shrink-0 self-start">
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-finblue-50/40 px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="flex items-start gap-2 cursor-pointer text-[11px] text-slate-700">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-finblue-600"
                  />
                  <span>
                    I confirm my details are accurate and accept GrowSmart&apos;s{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setPolicyTab('terms');
                        setShowPolicyModal(true);
                      }}
                      className="font-bold text-finblue-600 hover:underline"
                    >
                      Terms &amp; Conditions
                    </button>{' '}
                    and{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setPolicyTab('privacy');
                        setShowPolicyModal(true);
                      }}
                      className="font-bold text-finblue-600 hover:underline"
                    >
                      Privacy Policy
                    </button>.
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowPolicyModal(true)}
                  className="text-[11px] font-bold text-navy-900 hover:text-finblue-600 whitespace-nowrap self-end sm:self-center"
                >
                  Read Policies ↗
                </button>
              </div>
            </div>
          )}

          {/* Unified Navigation Footer */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                className="h-[42px] sm:h-[38px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
            ) : (
              <span className="text-[11px] text-slate-400 font-medium text-center sm:text-left">All fields marked * are mandatory</span>
            )}

            {currentStep < 5 ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={verifyingStep}
                className="h-[42px] sm:h-[38px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 rounded-xl bg-gradient-to-r from-navy-950 via-navy-900 to-finblue-700 hover:from-finblue-600 hover:to-finblue-700 text-white text-xs font-bold shadow-md disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {verifyingStep ? 'Verifying...' : 'Next Step'}
                {!verifyingStep && <ArrowRight className="w-4 h-4" />}
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="h-[42px] sm:h-[38px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 rounded-xl bg-gradient-to-r from-emerald-600 to-finblue-700 text-white text-xs font-bold shadow-md disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {submitting ? 'Submitting...' : 'Submit Application'}
                {!submitting && <CheckCircle2 className="w-4 h-4" />}
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Digital Signature Modal */}
      {showSignModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">Draw Your Digital Signature</h3>
              <button
                type="button"
                onClick={() => setShowSignModal(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <SignaturePad
                value={documents.signature}
                onChange={(val) => setDocValue('signature', val)}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowSignModal(false)}
                  className="px-4 py-2 rounded-xl bg-navy-950 hover:bg-finblue-700 text-white text-xs font-bold"
                >
                  Save &amp; Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Terms & Privacy Policy Modal */}
      {showPolicyModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 bg-slate-50">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPolicyTab('terms')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    policyTab === 'terms' ? 'bg-navy-950 text-white' : 'text-slate-600'
                  }`}
                >
                  Terms &amp; Conditions
                </button>
                <button
                  type="button"
                  onClick={() => setPolicyTab('privacy')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    policyTab === 'privacy' ? 'bg-navy-950 text-white' : 'text-slate-600'
                  }`}
                >
                  Privacy Policy
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowPolicyModal(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 text-xs text-slate-600 leading-relaxed space-y-2 max-h-[60vh] overflow-y-auto">
              {policyTab === 'terms' ? (
                <>
                  <p><strong>1. Platform Scope:</strong> GrowSmart is a market discovery, analytics, and partner-assisted Demat onboarding platform. GrowSmart does not directly hold client funds or execute exchange orders.</p>
                  <p><strong>2. KYC Consent:</strong> Your verified PAN, Aadhaar, Address Proof, Photograph, Signature, and Bank Proof are transmitted solely to authorized SEBI-registered broker partners for Demat e-KYC activation.</p>
                  <p><strong>3. Account Protection:</strong> Three consecutive invalid login attempts lock account sign-in for 5 minutes.</p>
                </>
              ) : (
                <>
                  <p><strong>1. Data Security:</strong> Login passwords and 6-digit Security PINs are salted &amp; hashed with bcrypt. Aadhaar numbers remain masked (<code>XXXX XXXX 1234</code>) in session responses.</p>
                  <p><strong>2. Document Storage:</strong> KYC uploads are size-checked, MIME-verified, and kept inside restricted storage paths strictly for partner broker verification.</p>
                </>
              )}
              <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
                <div className="flex gap-3 font-bold text-finblue-600">
                  <Link to="/terms" target="_blank" className="hover:underline">Full Terms Page ↗</Link>
                  <Link to="/privacy" target="_blank" className="hover:underline">Full Privacy Page ↗</Link>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTermsAccepted(true);
                    setShowPolicyModal(false);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                >
                  Accept &amp; Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Document Review Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{previewDoc.label}</h3>
                <p className="text-[11px] text-slate-500">{previewDoc.fileName}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex flex-col items-center justify-center gap-3 max-h-[70vh] overflow-auto">
              {previewDoc.mimeType === 'application/pdf' ? (
                <>
                  <iframe title={previewDoc.label} src={previewDoc.dataUrl} className="w-full h-[50vh] rounded-lg bg-white" />
                  <a
                    href={previewDoc.dataUrl}
                    download={previewDoc.fileName || 'kyc-document.pdf'}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-950 text-white text-xs font-bold hover:bg-finblue-700"
                  >
                    Open / Download PDF
                  </a>
                </>
              ) : (
                <img src={previewDoc.dataUrl} alt={previewDoc.label} className="max-w-full max-h-[60vh] rounded-lg bg-white object-contain" />
              )}
            </div>
          </div>
        </div>
      )}
    </AuthShell>
  );
};
