const fs = require('fs');
const path = require('path');
const { maskAadhaar } = require('./kycOnboardingService');

const KYC_UPLOAD_ROOT = path.resolve(__dirname, '../uploads/kyc');
const ALLOWED_DOC_KEYS = [
  'pan_card',
  'aadhaar_front',
  'aadhaar_back',
  'aadhaar_card',
  'address_proof',
  'signature',
  'photograph',
  'bank_proof',
  'fno_statement'
];

function parseKycDocs(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function maskBankAccount(acc = '') {
  const digits = String(acc || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length <= 4) return digits;
  return `•••• •••• ${digits.slice(-4)}`;
}

/**
 * Shape a user record for Admin KYC / Account review without leaking secrets or raw full Aadhaar.
 */
function formatAdminKycApplicant(row) {
  const docs = parseKycDocs(row.kyc_documents);
  return {
    id: row.id,
    client_code: row.client_code || '',
    full_name: row.full_name,
    email: row.email,
    email_verified: !!row.email_verified,
    mobile_number: row.mobile_number,
    pan_number: row.pan_number || '',
    aadhaar_number: maskAadhaar(row.aadhaar_number),
    date_of_birth: row.date_of_birth || '',
    gender: row.gender || '',
    address: row.address || '',
    city: row.city || '',
    state: row.state || '',
    pincode: row.pincode || '',
    occupation: row.occupation || '',
    income_range: row.income_range || '',
    source_of_income: row.source_of_income || '',
    trading_experience: row.trading_experience || '',
    bank_name: row.bank_name || '',
    bank_account_masked: maskBankAccount(row.bank_account_number),
    bank_ifsc: row.bank_ifsc || '',
    demat_status: row.demat_status || 'Not Linked',
    depository: row.depository || 'CDSL',
    dp_name: row.dp_name || '',
    dp_id: row.dp_id || '',
    bo_id: row.bo_id || '',
    demat_account_no: row.demat_account_no || '',
    kyc_documents: docs,
    status: row.status || 'ACTIVE',
    created_at: row.created_at
  };
}

/**
 * Safely resolve an uploaded KYC document path on disk (traversal protected).
 */
function resolveSafeKycDoc(userRow, docKey) {
  if (!ALLOWED_DOC_KEYS.includes(docKey)) {
    const err = new Error('Unsupported KYC document type requested.');
    err.statusCode = 400;
    throw err;
  }

  const docs = parseKycDocs(userRow?.kyc_documents);
  const entry = docs?.[docKey];
  if (!entry || !entry.storagePath) {
    const err = new Error('Requested KYC document has not been uploaded.');
    err.statusCode = 404;
    throw err;
  }

  const relativePath = String(entry.storagePath).replace(/^uploads[/\\]kyc[/\\]?/, '');
  const resolvedPath = path.resolve(KYC_UPLOAD_ROOT, relativePath);

  if (!resolvedPath.startsWith(KYC_UPLOAD_ROOT + path.sep) && resolvedPath !== KYC_UPLOAD_ROOT) {
    const err = new Error('Forbidden document path.');
    err.statusCode = 403;
    throw err;
  }

  if (!fs.existsSync(resolvedPath)) {
    const err = new Error('KYC document file not found on storage volume.');
    err.statusCode = 404;
    throw err;
  }

  return {
    absolutePath: resolvedPath,
    mimeType: entry.mimeType || 'application/octet-stream',
    fileName: entry.fileName || `${docKey}`
  };
}

/**
 * Generate default partner Demat identifiers when approving a KYC application.
 */
function buildApprovedDematDetails(userId, input = {}) {
  const depository = ['CDSL', 'NSDL'].includes(String(input.depository || '').toUpperCase())
    ? String(input.depository).toUpperCase()
    : 'CDSL';
  const dpName = String(input.dp_name || '').trim() || `FINVEXA Partner ${depository} Desk`;
  const defaultDp = depository === 'CDSL' ? '12081600' : 'IN300214';
  const dpId = String(input.dp_id || '').trim().toUpperCase() || defaultDp;
  const boSuffix = String(10000000 + Number(userId || 1)).slice(-8);
  const boId = String(input.bo_id || '').replace(/\D/g, '') || boSuffix;
  const dematAccNo =
    String(input.demat_account_no || '').trim().toUpperCase() ||
    (depository === 'CDSL' ? `${dpId}${boId}` : `IN${dpId.replace(/^IN/, '')}${boId}`);

  return {
    depository,
    dp_name: dpName,
    dp_id: dpId,
    bo_id: boId,
    demat_account_no: dematAccNo
  };
}

module.exports = {
  formatAdminKycApplicant,
  resolveSafeKycDoc,
  buildApprovedDematDetails
};
