const { body, validationResult } = require('express-validator');

/**
 * Middleware that inspects express-validator results
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      message: 'Validation failed. Please verify input fields.',
      errors: errors.array().map(e => ({ field: e.path, message: e.msg }))
    });
  }
  next();
};

const normalizeIndianMobile10 = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2, 12);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1, 11);
  }
  return digits;
};

const registerValidator = [
  body('full_name')
    .trim()
    .notEmpty().withMessage('Full name is required')
    .isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters')
    .matches(/^[A-Za-z][A-Za-z\s.'-]{1,99}$/).withMessage('Name may only contain letters, spaces, dots, or hyphens'),
  body('email')
    .trim()
    .isLength({ max: 191 }).withMessage('Email address is too long')
    .isEmail().withMessage('Please provide a valid email address')
    .matches(/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/).withMessage('Please provide a valid email domain')
    .normalizeEmail(),
  body('mobile_number')
    .customSanitizer(normalizeIndianMobile10)
    .matches(/^[6-9]\d{9}$/).withMessage('Mobile number must be exactly 10 valid Indian digits (starting with 6-9)'),
  body('password').isLength({ min: 8, max: 64 }).withMessage('Password must be between 8 and 64 characters')
    .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter')
    .matches(/[a-z]/).withMessage('Password must contain at least one lowercase letter')
    .matches(/[0-9]/).withMessage('Password must contain at least one number')
    .matches(/[^A-Za-z0-9]/).withMessage('Password must contain at least one special character'),
  body('confirm_password').custom((value, { req }) => {
    if (value !== req.body.password) {
      throw new Error('Passwords do not match');
    }
    return true;
  }),
  body('security_pin').trim().matches(/^\d{6}$/).withMessage('Security PIN must be exactly 6 digits'),
  body('confirm_security_pin').trim().custom((value, { req }) => {
    if (value !== String(req.body.security_pin || '').trim()) {
      throw new Error('Security PIN and Confirm PIN do not match');
    }
    return true;
  }),
  body('email_verification_token').trim().notEmpty().withMessage('Email OTP verification is required'),
  body('aadhaar_number')
    .customSanitizer(v => String(v || '').replace(/\D/g, ''))
    .matches(/^[2-9]\d{11}$/).withMessage('Aadhaar number must be 12 valid digits (cannot start with 0 or 1)'),
  body('pan_number')
    .trim().toUpperCase()
    .matches(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/).withMessage('PAN number must follow valid 10-character format (e.g., ABCDE1234F)'),
  body('date_of_birth')
    .trim().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Valid Date of Birth is required (YYYY-MM-DD)')
    .custom(val => {
      const cutoff = new Date();
      cutoff.setFullYear(cutoff.getFullYear() - 18);
      if (val < '1925-01-01' || val > cutoff.toISOString().split('T')[0]) {
        throw new Error('Applicant must be at least 18 years old');
      }
      return true;
    }),
  body('gender').trim().isIn(['Male', 'Female', 'Other']).withMessage('Please select a valid gender'),
  body('address').trim().isLength({ min: 5, max: 350 }).withMessage('Residential address is required (5-350 chars)'),
  body('city').trim().isLength({ min: 2, max: 100 }).withMessage('City is required'),
  body('state').trim().isLength({ min: 2, max: 100 }).withMessage('State is required'),
  body('pincode').trim().matches(/^[1-9]\d{5}$/).withMessage('PIN Code must be 6 valid Indian digits'),
  body('occupation').trim().notEmpty().withMessage('Occupation is required'),
  body('income_range').trim().notEmpty().withMessage('Annual income slab is required'),
  body('source_of_income').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('trading_experience').trim().notEmpty().withMessage('Trading experience is required'),
  body('bank_name').trim().notEmpty().withMessage('Bank name is required').isLength({ min: 2, max: 120 }).withMessage('Enter a valid bank name'),
  body('bank_account_number').trim().matches(/^\d{9,18}$/).withMessage('Bank Account Number must be 9-18 digits'),
  body('bank_ifsc').trim().toUpperCase().matches(/^[A-Z]{4}0[A-Z0-9]{6}$/).withMessage('IFSC code must be 11 valid characters (e.g. HDFC0001234)'),
  body('terms_accepted').custom(value => {
    if (value !== true && value !== 'true') {
      throw new Error('You must accept the Terms & Conditions and Privacy Policy');
    }
    return true;
  }),
  validate
];

const sendOtpValidator = [
  body('email').trim().isEmail().withMessage('Valid email address is required').normalizeEmail(),
  validate
];

const verifyOtpValidator = [
  body('email').trim().isEmail().withMessage('Valid email address is required').normalizeEmail(),
  body('otp').trim().matches(/^\d{6}$/).withMessage('OTP must be exactly 6 digits'),
  validate
];

const verifyKycCredentialsValidator = [
  body('aadhaar_number')
    .customSanitizer(v => String(v || '').replace(/\D/g, ''))
    .matches(/^[2-9]\d{11}$/).withMessage('Aadhaar number must be 12 valid digits (cannot start with 0 or 1)'),
  body('pan_number')
    .trim().toUpperCase()
    .matches(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/).withMessage('PAN number must follow valid 10-character format (e.g., ABCDE1234F)'),
  validate
];

const loginValidator = [
  body('identifier').optional({ checkFalsy: true }).trim().isLength({ min: 3, max: 191 }).withMessage('Enter a valid Email or Client ID'),
  body('email').optional({ checkFalsy: true }).trim().isLength({ min: 3, max: 191 }).withMessage('Enter a valid Email or Client ID'),
  body().custom((_, { req }) => {
    const id = String(req.body.identifier || req.body.email || '').trim();
    if (!id) {
      throw new Error('Email or Client ID is required');
    }
    const hasPassword = Boolean(String(req.body.password || '').trim());
    const hasPin = Boolean(String(req.body.security_pin || '').trim());
    if (!hasPassword && !hasPin) {
      throw new Error('Please enter either your Password or Security PIN');
    }
    return true;
  }),
  body('security_pin')
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Security PIN must be exactly 6 digits'),
  validate
];

const enquiryValidator = [
  body('stock_id').isInt({ min: 1 }).withMessage('Valid stock ID is required'),
  body('enquiry_type').isIn(['BUY', 'SELL']).withMessage('Enquiry type must be BUY or SELL'),
  body('full_name')
    .trim()
    .notEmpty().withMessage('Full name is required')
    .isLength({ min: 2, max: 100 })
    .matches(/^[A-Za-z][A-Za-z\s.'-]{1,99}$/).withMessage('Please enter a valid full name'),
  body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('mobile_number')
    .customSanitizer(normalizeIndianMobile10)
    .matches(/^[6-9]\d{9}$/).withMessage('Mobile number must be exactly 10 digits (starting with 6-9)'),
  body('quantity').optional({ nullable: true }).isInt({ min: 0, max: 10000000 }).withMessage('Quantity must be a valid non-negative integer'),
  body('message').optional().trim().isLength({ max: 1000 }).withMessage('Message must not exceed 1000 characters'),
  body('consent_given').custom(val => {
    if (val !== true && val !== 'true') {
      throw new Error('You must confirm consent that this is a broker enquiry and not a trade order.');
    }
    return true;
  }),
  validate
];

const contactValidator = [
  body('full_name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 100 })
    .matches(/^[A-Za-z][A-Za-z\s.'-]{1,99}$/).withMessage('Please enter a valid name'),
  body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('mobile_number')
    .optional({ checkFalsy: true })
    .customSanitizer(normalizeIndianMobile10)
    .matches(/^[6-9]\d{9}$/).withMessage('Mobile number must be exactly 10 digits (starting with 6-9)'),
  body('subject').trim().notEmpty().withMessage('Subject is required').isLength({ min: 3, max: 200 }),
  body('message').trim().notEmpty().withMessage('Message content is required').isLength({ min: 10, max: 2000 }).withMessage('Message must be between 10 and 2000 characters'),
  body('consent_given').custom(val => {
    if (val !== true && val !== 'true') {
      throw new Error('Consent is required to submit message');
    }
    return true;
  }),
  validate
];

const stockManageValidator = [
  body('symbol').trim().toUpperCase().notEmpty().withMessage('Stock symbol is required'),
  body('name').trim().notEmpty().withMessage('Company name is required'),
  body('category').isIn(['Large Cap', 'Mid Cap', 'Small Cap', 'Index', 'Sectoral']).withMessage('Invalid market category'),
  body('sector').trim().notEmpty().withMessage('Sector is required'),
  body('current_price').isFloat({ min: 0 }).withMessage('Current price must be a positive number'),
  body('previous_close').isFloat({ min: 0 }).withMessage('Previous close must be a positive number'),
  body('day_high').isFloat({ min: 0 }).withMessage('Day high must be positive'),
  body('day_low').isFloat({ min: 0 }).withMessage('Day low must be positive'),
  body('year_high').isFloat({ min: 0 }).withMessage('52-week high must be positive'),
  body('year_low').isFloat({ min: 0 }).withMessage('52-week low must be positive'),
  validate
];

const fundRequestValidator = [
  body('txn_type').trim().toUpperCase().isIn(['PAYIN', 'PAYOUT']).withMessage('Transaction type must be PAYIN or PAYOUT'),
  body('amount').isFloat({ min: 1, max: 100000000 }).withMessage('Amount must be between ₹1 and ₹10,00,00,000'),
  body('payment_method').optional({ checkFalsy: true }).trim().isLength({ max: 60 }),
  body('utr_reference').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('upi_id').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('bank_name').optional({ checkFalsy: true }).trim().isLength({ max: 120 }),
  body('bank_account_number').optional({ checkFalsy: true }).trim().isLength({ max: 40 }),
  body('bank_ifsc').optional({ checkFalsy: true }).trim().isLength({ max: 20 }),
  body('bank_account_holder').optional({ checkFalsy: true }).trim().isLength({ max: 120 }),
  body('user_note').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
  validate
];

const adminFundAdjustValidator = [
  body('user_id').isInt({ min: 1 }).withMessage('Valid client account is required'),
  body('txn_type').trim().toUpperCase().isIn(['PAYIN', 'PAYOUT']).withMessage('Transaction type must be PAYIN or PAYOUT'),
  body('amount').isFloat({ min: 1, max: 100000000 }).withMessage('Amount must be between ₹1 and ₹10,00,00,000'),
  body('payment_method').optional({ checkFalsy: true }).trim().isLength({ max: 60 }),
  body('utr_reference').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('admin_note').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
  validate
];

const adminPlaceTradeValidator = [
  body('user_id').isInt({ min: 1 }).withMessage('Valid client account is required'),
  body('exchange').trim().toUpperCase().isIn(['NSE', 'BSE', 'NFO', 'MCX']).withMessage('Exchange must be NSE, BSE, NFO, or MCX'),
  body('instrument_type').trim().toUpperCase().isIn(['EQUITY', 'FUTURES', 'OPTIONS']).withMessage('Instrument type must be EQUITY, FUTURES, or OPTIONS'),
  body('position_type').optional().trim().toUpperCase().isIn(['POSITION', 'HOLDING']).withMessage('Position type must be POSITION or HOLDING'),
  body('symbol').trim().notEmpty().withMessage('Symbol / contract name is required').isLength({ max: 60 }),
  body('side').trim().toUpperCase().isIn(['BUY', 'SELL']).withMessage('Side must be BUY or SELL'),
  body('lots').isInt({ min: 1, max: 100000 }).withMessage('Lots / quantity must be at least 1'),
  body('lot_size').optional().isInt({ min: 1, max: 100000 }).withMessage('Lot size must be at least 1'),
  body('entry_price').isFloat({ min: 0.01 }).withMessage('Entry price must be greater than 0'),
  body('exit_price').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0.01 }).withMessage('Exit / LTP price must be greater than 0'),
  body('charges').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }).withMessage('Charges cannot be negative'),
  body('status').optional().trim().toUpperCase().isIn(['OPEN', 'CLOSED']).withMessage('Status must be OPEN or CLOSED'),
  validate
];

const adminOpenDematValidator = [
  body('full_name')
    .trim()
    .notEmpty().withMessage('Full name is required')
    .isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters')
    .matches(/^[A-Za-z][A-Za-z\s.'-]{1,99}$/).withMessage('Name may only contain letters, spaces, dots, or hyphens'),
  body('email')
    .trim()
    .isLength({ max: 191 }).withMessage('Email address is too long')
    .isEmail().withMessage('Please provide a valid email address')
    .matches(/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/).withMessage('Please provide a valid email domain')
    .normalizeEmail(),
  body('mobile_number')
    .customSanitizer(normalizeIndianMobile10)
    .matches(/^[6-9]\d{9}$/).withMessage('Mobile number must be exactly 10 valid Indian digits (starting with 6-9)'),
  body('password').isLength({ min: 8, max: 64 }).withMessage('Password must be between 8 and 64 characters')
    .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter')
    .matches(/[a-z]/).withMessage('Password must contain at least one lowercase letter')
    .matches(/[0-9]/).withMessage('Password must contain at least one number')
    .matches(/[^A-Za-z0-9]/).withMessage('Password must contain at least one special character'),
  body('security_pin').trim().matches(/^\d{6}$/).withMessage('Security PIN must be exactly 6 digits'),
  body('aadhaar_number')
    .customSanitizer(v => String(v || '').replace(/\D/g, ''))
    .matches(/^[2-9]\d{11}$/).withMessage('Aadhaar number must be 12 valid digits (cannot start with 0 or 1)'),
  body('pan_number')
    .trim().toUpperCase()
    .matches(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/).withMessage('PAN number must follow valid 10-character format (e.g., ABCDE1234F)'),
  body('date_of_birth')
    .trim().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Valid Date of Birth is required (YYYY-MM-DD)')
    .custom(val => {
      const cutoff = new Date();
      cutoff.setFullYear(cutoff.getFullYear() - 18);
      if (val < '1925-01-01' || val > cutoff.toISOString().split('T')[0]) {
        throw new Error('Applicant must be at least 18 years old');
      }
      return true;
    }),
  body('gender').trim().isIn(['Male', 'Female', 'Other']).withMessage('Please select a valid gender'),
  body('address').trim().isLength({ min: 5, max: 350 }).withMessage('Residential address is required (5-350 chars)'),
  body('city').trim().isLength({ min: 2, max: 100 }).withMessage('City is required'),
  body('state').trim().isLength({ min: 2, max: 100 }).withMessage('State is required'),
  body('pincode').trim().matches(/^[1-9]\d{5}$/).withMessage('PIN Code must be 6 valid Indian digits'),
  body('occupation').trim().notEmpty().withMessage('Occupation is required'),
  body('income_range').trim().notEmpty().withMessage('Annual income slab is required'),
  body('source_of_income').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('trading_experience').trim().notEmpty().withMessage('Trading experience is required'),
  body('bank_name').trim().notEmpty().withMessage('Bank name is required').isLength({ min: 2, max: 120 }).withMessage('Enter a valid bank name'),
  body('bank_account_number').trim().matches(/^\d{9,18}$/).withMessage('Bank Account Number must be 9-18 digits'),
  body('bank_ifsc').trim().toUpperCase().matches(/^[A-Z]{4}0[A-Z0-9]{6}$/).withMessage('IFSC code must be 11 valid characters (e.g. HDFC0001234)'),
  validate
];

const brokerManageValidator = [
  body('broker_code')
    .trim()
    .toUpperCase()
    .notEmpty().withMessage('Broker ID is required')
    .isLength({ min: 2, max: 40 }).withMessage('Broker ID must be 2-40 characters')
    .matches(/^[A-Z0-9_-]+$/).withMessage('Broker ID may only contain letters, numbers, hyphens, and underscores'),
  body('broker_name')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 100 }).withMessage('Broker name must not exceed 100 characters'),
  body('mobile_number')
    .customSanitizer(normalizeIndianMobile10)
    .matches(/^[6-9]\d{9}$/).withMessage('Mobile number must be exactly 10 digits (starting with 6-9)'),
  body('email')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 191 }).withMessage('Email address is too long')
    .isEmail().withMessage('Please provide a valid broker login email')
    .normalizeEmail(),
  body('password')
    .optional({ checkFalsy: true })
    .isLength({ min: 8, max: 64 }).withMessage('Broker password must be between 8 and 64 characters'),
  body('security_pin')
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^\d{6}$/).withMessage('Broker Security PIN must be exactly 6 digits'),
  body('is_active').optional().isBoolean(),
  validate
];

module.exports = {
  validate,
  sendOtpValidator,
  verifyOtpValidator,
  verifyKycCredentialsValidator,
  registerValidator,
  adminOpenDematValidator,
  loginValidator,
  enquiryValidator,
  contactValidator,
  stockManageValidator,
  fundRequestValidator,
  adminFundAdjustValidator,
  adminPlaceTradeValidator,
  brokerManageValidator
};
