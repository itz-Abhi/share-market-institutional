/**
 * Shared input sanitizers and Indian financial/KYC credential validators.
 */

/**
 * Normalize Indian mobile input to strictly at most 10 numeric digits.
 * Strips leading +91 / 91 or 0 country prefix when pasted.
 */
export const sanitizeMobile10 = (raw = '') => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2, 12);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1, 11);
  }
  return digits.slice(0, 10);
};

export const isValidMobile10 = (val = '') => /^[6-9]\d{9}$/.test(String(val || '').trim());

/**
 * Strip whitespace and lowercase email cleanly up to RFC-safe 191 chars.
 */
export const sanitizeEmail = (raw = '') =>
  String(raw || '').replace(/\s+/g, '').slice(0, 191);

export const isValidEmail = (val = '') =>
  /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(String(val || '').trim());

export const sanitizeName = (raw = '') =>
  String(raw || '').replace(/[^A-Za-z\s.'-]/g, '').slice(0, 100);

export const isValidPersonName = (val = '') =>
  /^[A-Za-z][A-Za-z\s.'-]{1,99}$/.test(String(val || '').trim());

/**
 * Enforce PAN character positions as user types:
 * 1-5: Letters (A-Z), 6-9: Digits (0-9), 10: Letter (A-Z).
 */
export const sanitizePan = (raw = '') => {
  const cleaned = String(raw || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  let result = '';
  for (let i = 0; i < cleaned.length && result.length < 10; i++) {
    const ch = cleaned[i];
    const pos = result.length;
    if (pos < 5 || pos === 9) {
      if (/[A-Z]/.test(ch)) result += ch;
    } else if (/[0-9]/.test(ch)) {
      result += ch;
    }
  }
  return result;
};

export const isValidPan = (val = '') => /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(String(val || '').trim());

/**
 * Enforce RBI IFSC positions as user types:
 * 1-4: Letters (Bank Code), 5: '0', 6-11: Alphanumeric (Branch Code).
 */
export const sanitizeIfsc = (raw = '') => {
  const cleaned = String(raw || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  let result = '';
  for (let i = 0; i < cleaned.length && result.length < 11; i++) {
    const ch = cleaned[i];
    const pos = result.length;
    if (pos < 4) {
      if (/[A-Z]/.test(ch)) result += ch;
    } else if (pos === 4) {
      if (ch === '0') result += ch;
    } else {
      result += ch;
    }
  }
  return result;
};

export const isValidIfsc = (val = '') => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(val || '').trim());

export const sanitizeBankAccount = (raw = '') =>
  String(raw || '').replace(/\D/g, '').slice(0, 18);

export const isValidBankAccount = (val = '') => /^\d{9,18}$/.test(String(val || '').trim());

export const MIN_ADULT_DOB = '1925-01-01';
export const MIN_NOMINEE_DOB = '1920-01-01';

export const getMaxAdultDob = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 18);
  return d.toISOString().split('T')[0];
};

export const getTodayIsoDate = () => new Date().toISOString().split('T')[0];

export const isAdultDob = (dobStr = '') => {
  if (!dobStr) return true;
  return dobStr >= MIN_ADULT_DOB && dobStr <= getMaxAdultDob();
};

export const isValidPastDob = (dobStr = '') => {
  if (!dobStr) return true;
  return dobStr >= MIN_NOMINEE_DOB && dobStr <= getTodayIsoDate();
};

/**
 * Demat / Depository credential sanitizers & validators (CDSL / NSDL).
 */
export const sanitizeDpId = (raw = '', depository = 'CDSL') => {
  if (depository === 'NSDL') {
    const cleaned = String(raw || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    let res = '';
    for (let i = 0; i < cleaned.length && res.length < 8; i++) {
      const ch = cleaned[i];
      if (res.length === 0 && ch === 'I') res += ch;
      else if (res.length === 1 && ch === 'N') res += ch;
      else if (res.length >= 2 && /[0-9]/.test(ch)) res += ch;
    }
    return res;
  }
  return String(raw || '').replace(/\D/g, '').slice(0, 8);
};

export const isValidDpId = (val = '', depository = 'CDSL') => {
  const clean = String(val || '').trim().toUpperCase();
  return depository === 'NSDL' ? /^IN\d{6}$/.test(clean) : /^\d{8}$/.test(clean);
};

export const sanitizeBoId = (raw = '') =>
  String(raw || '').replace(/\D/g, '').slice(0, 16);

export const isValidBoId = (val = '') => /^\d{8}(\d{8})?$/.test(String(val || '').trim());

export const sanitizeDematAccNo = (raw = '', depository = 'CDSL') => {
  if (depository === 'NSDL') {
    const cleaned = String(raw || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    let res = '';
    for (let i = 0; i < cleaned.length && res.length < 16; i++) {
      const ch = cleaned[i];
      if (res.length === 0 && ch === 'I') res += ch;
      else if (res.length === 1 && ch === 'N') res += ch;
      else if (res.length >= 2 && /[0-9]/.test(ch)) res += ch;
    }
    return res;
  }
  return String(raw || '').replace(/\D/g, '').slice(0, 16);
};

export const isValidDematAccNo = (val = '', depository = 'CDSL') => {
  const clean = String(val || '').trim().toUpperCase();
  return depository === 'NSDL' ? /^IN\d{14}$/.test(clean) : /^\d{16}$/.test(clean);
};

export const sanitizeAadhaar = (raw = '') =>
  String(raw || '').replace(/\D/g, '').slice(0, 12);

export const formatAadhaarDisplay = (raw = '') => {
  const digits = sanitizeAadhaar(raw);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
};

export const isValidAadhaar = (val = '') =>
  /^[2-9]\d{11}$/.test(sanitizeAadhaar(val));

export const maskAadhaarDisplay = (val = '') => {
  const digits = sanitizeAadhaar(val);
  return digits.length === 12 ? `XXXX XXXX ${digits.slice(8)}` : '—';
};

export const sanitizePincode = (raw = '') =>
  String(raw || '').replace(/\D/g, '').slice(0, 6);

export const isValidPincode = (val = '') =>
  /^[1-9]\d{5}$/.test(String(val || '').trim());
