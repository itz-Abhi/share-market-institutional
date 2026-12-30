/**
 * Automated End-to-End Integration Test Suite for FINVEXA API
 */
const http = require('http');
const app = require('../app');

let server;
let port;
let baseUrl;

function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const reqHeaders = {
      'Content-Type': 'application/json',
      ...headers
    };

    const req = http.request(url, { method, headers: reqHeaders }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch (e) {
          json = data;
        }
        resolve({ status: res.statusCode, headers: res.headers, body: json });
      });
    });

    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('\n======================================================');
  console.log('  STARTING FINVEXA E2E INTEGRATION & SECURITY TESTS');
  console.log('======================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`  ✓ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${testName}`);
      failed++;
    }
  }

  // Start test server on dynamic port
  server = http.createServer(app);
  await new Promise(r => server.listen(0, r));
  port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health Check & Clean Guest Session Bootstrap
    const health = await request('GET', '/api/health');
    assert(health.status === 200 && health.body.status === 'HEALTHY', 'Health check endpoint returns 200 HEALTHY');

    const guestSession = await request('GET', '/api/auth/session');
    assert(
      guestSession.status === 200 && guestSession.body.data.authenticated === false && guestSession.body.data.user === null,
      'Guest session check returns 200 without 401 console errors'
    );

    // 2. Stocks Listing
    const stocksRes = await request('GET', '/api/stocks');
    assert(stocksRes.status === 200 && stocksRes.body.data.stocks.length >= 10 && stocksRes.body.data.feedMeta, 'Get stocks returns active securities directory with feedMeta');

    // 2b. Benchmark Market Indices
    const indicesRes = await request('GET', '/api/stocks/indices');
    assert(
      indicesRes.status === 200 &&
      Array.isArray(indicesRes.body.data.indices) &&
      indicesRes.body.data.indices.length === 4 &&
      indicesRes.body.data.feedMeta,
      'Get market indices returns NIFTY 50, SENSEX, BANK NIFTY & NIFTY IT with feedMeta'
    );

    // 3. Stock Details & TradingView Chart Data
    const stockDetail = await request('GET', '/api/stocks/1');
    assert(
      stockDetail.status === 200 &&
      stockDetail.body.data.stock.symbol === 'RELIANCE' &&
      stockDetail.body.data.historicalData.length > 50,
      'Get stock detail returns security metrics and 60-day historical chart data'
    );

    // 4. Stock Search Autocomplete
    const searchRes = await request('GET', '/api/stocks/search?q=TCS');
    assert(searchRes.status === 200 && searchRes.body.data.results.length > 0, 'Stock search autocomplete finds matching ticker');

    // 5. Auth: Login as Investor (Password + 6-Digit Security PIN)
    const investorLogin = await request('POST', '/api/auth/login', {
      email: 'investor@growsmart.demo',
      password: 'GrowSmart@2026!',
      security_pin: '202600'
    });
    assert(investorLogin.status === 200 && investorLogin.body.data.token, 'Investor login generates JWT and user session');
    const investorToken = investorLogin.body.data.token;

    // 6. Auth Portal Isolation: Public login rejects Admin; Dedicated /admin-login rejects User & authenticates Admin
    const adminBlockedOnPublic = await request('POST', '/api/auth/login', {
      email: 'admin@growsmart.internal',
      password: 'GrowSmart@2026!',
      security_pin: '202600'
    });
    assert(adminBlockedOnPublic.status === 403, 'Public /api/auth/login blocks Administrator account (403)');

    const userBlockedOnAdmin = await request('POST', '/api/auth/admin-login', {
      email: 'investor@growsmart.demo',
      password: 'GrowSmart@2026!',
      security_pin: '202600'
    });
    assert(userBlockedOnAdmin.status === 403, 'Isolated /api/auth/admin-login rejects non-admin investor (403)');

    const adminLogin = await request('POST', '/api/auth/admin-login', {
      email: 'admin@growsmart.internal',
      password: 'GrowSmart@2026!',
      security_pin: '202600'
    });
    assert(adminLogin.status === 200 && adminLogin.body.data.user.roles.includes('ADMIN'), 'Isolated /api/auth/admin-login authenticates ADMIN role cleanly');
    const adminToken = adminLogin.body.data.token;

    // 7. Security: Invalid Password & Invalid PIN Handling
    const badLogin = await request('POST', '/api/auth/login', {
      email: 'investor@growsmart.demo',
      password: 'WrongPassword99!',
      security_pin: '202600'
    });
    assert(badLogin.status === 401 && badLogin.body.success === false, 'Bad password rejects authentication with 401');

    const badPinLogin = await request('POST', '/api/auth/login', {
      email: 'investor@growsmart.demo',
      password: 'GrowSmart@2026!',
      security_pin: '999999'
    });
    assert(badPinLogin.status === 401 && badPinLogin.body.success === false, 'Wrong 6-digit Security PIN rejects authentication with 401');

    // 8. Watchlist Operations
    const wlGet = await request('GET', '/api/watchlist', null, { Authorization: `Bearer ${investorToken}` });
    assert(wlGet.status === 200 && Array.isArray(wlGet.body.data.items), 'Investor watchlist retrieved');

    const wlAdd = await request('POST', '/api/watchlist', { stock_id: 2 }, { Authorization: `Bearer ${investorToken}` });
    assert(wlAdd.status === 200, 'Add stock to watchlist succeeds');

    const wlDel = await request('DELETE', '/api/watchlist/2', null, { Authorization: `Bearer ${investorToken}` });
    assert(wlDel.status === 200, 'Remove stock from watchlist succeeds');

    // 9. CORE BUSINESS WORKFLOW: Submit Buy Broker Enquiry
    const enquiryRes = await request('POST', '/api/enquiries', {
      stock_id: 1,
      enquiry_type: 'BUY',
      full_name: 'Test Investor',
      email: 'test.investor@example.com',
      mobile_number: '+91 98765 11223',
      quantity: 25,
      message: 'Looking to purchase 25 shares through partner broker',
      consent_given: true
    }, { Authorization: `Bearer ${investorToken}` });

    assert(
      enquiryRes.status === 201 &&
      enquiryRes.body.data.enquiry.reference_id.startsWith('ENQ-') &&
      enquiryRes.body.data.enquiry.status === 'NEW',
      'Buy Broker Enquiry creates record with unique reference ID and NEW status'
    );
    const newRefId = enquiryRes.body.data.enquiry.reference_id;

    // 10. Core Business Workflow: Validate Consent Requirement
    const noConsentEnquiry = await request('POST', '/api/enquiries', {
      stock_id: 1,
      enquiry_type: 'BUY',
      full_name: 'Test Investor',
      email: 'test@example.com',
      mobile_number: '+91 98765 11223',
      quantity: 10,
      consent_given: false
    });
    assert(noConsentEnquiry.status === 422, 'Enquiry without broker consent is rejected (422)');

    // 11. My Enquiries & Reports
    const myEnq = await request('GET', '/api/enquiries/my', null, { Authorization: `Bearer ${investorToken}` });
    assert(myEnq.status === 200 && myEnq.body.data.enquiries.some(e => e.reference_id === newRefId), 'Submitted enquiry appears in user My Enquiries list');

    const myReports = await request('GET', '/api/reports/my', null, { Authorization: `Bearer ${investorToken}` });
    assert(
      myReports.status === 200 &&
      myReports.body.data.ledger_reports.length >= 5 &&
      myReports.body.data.trade_charges.summary.total_charges === 1450 &&
      myReports.body.data.trade_reports.length >= 5 &&
      myReports.body.data.pnl_summary.overview.net_pnl === 38450,
      'Client Reports return reconciled Ledger, Trade & Charge, Tradebook, and P&L Summary'
    );

    // 12. Public Contact Form
    const contactRes = await request('POST', '/api/contact', {
      full_name: 'Dr. Anand',
      email: 'anand@hospital.org',
      mobile_number: '+91 98765 44332',
      subject: 'Inquiry regarding corporate subscription',
      message: 'We are interested in market discovery tools for our investment club.',
      consent_given: true
    });
    assert(contactRes.status === 201, 'Contact message submission accepted with 201');

    // 13. Security: RBAC Protection - Standard User blocked from Admin routes
    const userAsAdmin = await request('GET', '/api/admin/dashboard', null, { Authorization: `Bearer ${investorToken}` });
    assert(userAsAdmin.status === 403, 'RBAC check blocks standard user from accessing /api/admin/dashboard (403)');

    // 14. Admin Console Access & 5 Client KPIs
    const adminDash = await request('GET', '/api/admin/dashboard', null, { Authorization: `Bearer ${adminToken}` });
    assert(
      adminDash.status === 200 &&
      adminDash.body.data.stats.totalEnquiries >= 1 &&
      typeof adminDash.body.data.stats.totalClients === 'number' &&
      typeof adminDash.body.data.stats.approvedClients === 'number' &&
      typeof adminDash.body.data.stats.pendingClients === 'number' &&
      typeof adminDash.body.data.stats.rejectedClients === 'number' &&
      typeof adminDash.body.data.stats.blockedClients === 'number',
      'Admin dashboard returns platform KPIs and 5 client status counts'
    );

    // 14b. Blocked User Flow & Contact Admin Payload
    const investorMeBeforeBlock = await request('GET', '/api/auth/me', null, { Authorization: `Bearer ${investorToken}` });
    const investorId = investorMeBeforeBlock.body.data.user.id;
    const blockRes = await request('PATCH', `/api/admin/users/${investorId}/status`, { status: 'BLOCKED' }, { Authorization: `Bearer ${adminToken}` });
    assert(blockRes.status === 200, 'Admin can block investor account');

    const blockedLoginRes = await request('POST', '/api/auth/login', {
      email: 'investor@growsmart.demo',
      password: 'GrowSmart@2026!',
      security_pin: '202600'
    });
    assert(
      blockedLoginRes.status === 403 && blockedLoginRes.body.data?.account_blocked === true,
      'Blocked user login returns 403 with account_blocked flag for Contact Admin screen'
    );

    const blockedSessionRes = await request('GET', '/api/auth/session', null, { Authorization: `Bearer ${investorToken}` });
    assert(
      blockedSessionRes.status === 200 && blockedSessionRes.body.data?.blocked === true,
      'Blocked user active session check flags blocked state cleanly'
    );

    const unblockRes = await request('PATCH', `/api/admin/users/${investorId}/status`, { status: 'ACTIVE' }, { Authorization: `Bearer ${adminToken}` });
    assert(unblockRes.status === 200, 'Admin can unblock investor account back to ACTIVE');

    // 14c. Client PayIn / Payout Request + Admin Approval & Direct Adjust
    const reqPayIn = await request('POST', '/api/funds/request', {
      txn_type: 'PAYIN',
      amount: 10000,
      payment_method: 'UPI',
      utr_reference: 'UTR-TEST-9901',
      user_note: 'E2E PayIn test'
    }, { Authorization: `Bearer ${investorToken}` });
    assert(
      reqPayIn.status === 201 && reqPayIn.body.data.transaction.status === 'PENDING',
      'Client PayIn request creates PENDING request without directly altering balance'
    );
    const testPayInId = reqPayIn.body.data.transaction.id;

    const approvePayIn = await request('PATCH', `/api/admin/funds/${testPayInId}/review`, {
      decision: 'APPROVE',
      admin_note: 'E2E Verified'
    }, { Authorization: `Bearer ${adminToken}` });
    assert(
      approvePayIn.status === 200 && approvePayIn.body.data.transaction.status === 'APPROVED',
      'Admin approves client PayIn request'
    );

    const directPayout = await request('POST', '/api/admin/funds/adjust', {
      user_id: investorId,
      txn_type: 'PAYOUT',
      amount: 10000,
      payment_method: 'ADMIN_ADJUSTMENT',
      admin_note: 'E2E revert test deposit'
    }, { Authorization: `Bearer ${adminToken}` });
    assert(
      directPayout.status === 201 && directPayout.body.data.transaction.initiated_by === 'ADMIN_DIRECT',
      'Admin directly executes Payout entry for client'
    );

    const excessivePayout = await request('POST', '/api/funds/request', {
      txn_type: 'PAYOUT',
      amount: 99999999,
      payment_method: 'IMPS'
    }, { Authorization: `Bearer ${investorToken}` });
    assert(excessivePayout.status === 422, 'Client Payout request exceeding withdrawable balance is rejected (422)');

    // Restore exact seeded balances & remove synthetic test fund transactions
    const dbClean = require('../config/db');
    if (dbClean.isMySQLConnected()) {
      await dbClean.query('DELETE FROM fund_transactions WHERE id IN (?, ?)', [testPayInId, directPayout.body.data.transaction.id]);
      await dbClean.query('UPDATE users SET total_deposit = 250000.00, total_withdrawn = 45000.00 WHERE id = ?', [investorId]);
    } else {
      const storeClean = dbClean.getFallbackStore();
      storeClean.fund_transactions = storeClean.fund_transactions.filter(
        t => t.id !== testPayInId && t.id !== directPayout.body.data.transaction.id
      );
      const inv = storeClean.users.find(u => u.id === investorId);
      if (inv) {
        inv.total_deposit = 250000;
        inv.total_withdrawn = 45000;
      }
    }

    // 14d. Derivatives Catalog (NFO F&O + MCX Options/Futures) & Admin-Only Client Trades
    const derivRes = await request('GET', '/api/stocks/derivatives');
    assert(
      derivRes.status === 200 &&
      derivRes.body.data.contracts.some(c => c.exchange === 'MCX' && c.instrument_type === 'OPTIONS') &&
      derivRes.body.data.contracts.some(c => c.exchange === 'NFO' && c.instrument_type === 'FUTURES'),
      'Derivatives endpoint returns MCX Options/Futures and NFO Future/Options contracts'
    );

    const placeMcxTrade = await request('POST', '/api/admin/trades', {
      user_id: investorId,
      exchange: 'MCX',
      instrument_type: 'OPTIONS',
      position_type: 'POSITION',
      symbol: 'GOLDM 78000 CE',
      contract_name: 'MCX Gold Mini 78000 Call Option',
      expiry_date: '2026-12-24',
      strike_price: 78000,
      option_type: 'CE',
      side: 'BUY',
      lots: 1,
      lot_size: 10,
      entry_price: 900,
      charges: 50,
      status: 'OPEN'
    }, { Authorization: `Bearer ${adminToken}` });
    assert(
      placeMcxTrade.status === 201 &&
      placeMcxTrade.body.data.trade.exchange === 'MCX' &&
      placeMcxTrade.body.data.trade.quantity === 10 &&
      placeMcxTrade.body.data.trade.position_type === 'POSITION',
      'Admin places MCX Option trade for client cleanly'
    );
    const placedTradeId = placeMcxTrade.body.data.trade.id;

    const convertTradeRes = await request('PATCH', `/api/admin/trades/${placedTradeId}/convert`, {
      position_type: 'HOLDING'
    }, { Authorization: `Bearer ${adminToken}` });
    assert(
      convertTradeRes.status === 200 && convertTradeRes.body.data.trade.position_type === 'HOLDING',
      'Admin converts Open Position to Holding Position cleanly'
    );

    const myTradesRes = await request('GET', '/api/trades/my', null, { Authorization: `Bearer ${investorToken}` });
    assert(
      myTradesRes.status === 200 &&
      myTradesRes.body.data.trades.some(t => t.id === placedTradeId),
      'Client views Admin-placed MCX Option trade in My Trades'
    );

    const closeMcxTrade = await request('PATCH', `/api/admin/trades/${placedTradeId}/close`, {
      exit_price: 1050,
      charges: 50,
      admin_note: 'E2E profit booking'
    }, { Authorization: `Bearer ${adminToken}` });
    assert(
      closeMcxTrade.status === 200 &&
      closeMcxTrade.body.data.trade.status === 'CLOSED' &&
      closeMcxTrade.body.data.trade.realized_pnl === 1450,
      'Admin closes MCX Option trade and computes exact realized P&L ((1050-900)*10 - 50 = 1450)'
    );

    if (dbClean.isMySQLConnected()) {
      await dbClean.query('DELETE FROM client_trades WHERE id = ?', [placedTradeId]);
      await dbClean.query('UPDATE users SET net_profit = 38450.00 WHERE id = ?', [investorId]);
    } else {
      const storeClean = dbClean.getFallbackStore();
      storeClean.client_trades = storeClean.client_trades.filter(t => t.id !== placedTradeId);
      const inv = storeClean.users.find(u => u.id === investorId);
      if (inv) inv.net_profit = 38450;
    }

    // 15. Admin Enquiry Management: Status Update & Add Internal Note
    const adminEnqList = await request('GET', '/api/admin/enquiries', null, { Authorization: `Bearer ${adminToken}` });
    const targetEnq = adminEnqList.body.data.enquiries[0];

    const statusUpdate = await request('PATCH', `/api/admin/enquiries/${targetEnq.id}/status`, { status: 'CONTACTED' }, { Authorization: `Bearer ${adminToken}` });
    assert(statusUpdate.status === 200, 'Admin can update enquiry status to CONTACTED');

    const noteAdd = await request('POST', `/api/admin/enquiries/${targetEnq.id}/notes`, { note: 'Dispatched contact via partner broker Desk.' }, { Authorization: `Bearer ${adminToken}` });
    assert(noteAdd.status === 201, 'Admin can attach internal audit notes to enquiry');

    // 16. Admin CSV Export
    const csvExport = await request('GET', '/api/admin/enquiries/export-csv', null, { Authorization: `Bearer ${adminToken}` });
    assert(csvExport.status === 200 && csvExport.headers['content-type'].includes('text/csv'), 'Admin CSV export streams valid text/csv data');

    // 17. 5-Step Open Demat KYC Flow + Email OTP + 3-Attempt Login Rate Limit
    const kycEmail = `kyc.${Date.now()}@growsmart.test`;
    const sendOtpRes = await request('POST', '/api/auth/send-email-otp', { email: kycEmail });
    assert(sendOtpRes.status === 200 && /^\d{6}$/.test(sendOtpRes.body.data.devOtp), 'Email OTP dispatch returns 6-digit sandbox OTP');

    const verifyOtpRes = await request('POST', '/api/auth/verify-email-otp', {
      email: kycEmail,
      otp: sendOtpRes.body.data.devOtp
    });
    assert(verifyOtpRes.status === 200 && verifyOtpRes.body.data.emailVerificationToken, 'Email OTP verification issues signed token');

    const samplePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    // Also generate a >250KB base64 PNG payload to ensure 150kb global parser limit never rejects KYC uploads
    const largePad = Buffer.alloc(220 * 1024, 0x41).toString('base64');
    const largeSamplePng = `data:image/png;base64,${largePad}`;
    const docStub = (name, mode, useLarge = false) => ({
      fileName: name,
      mimeType: 'image/png',
      dataUrl: useLarge ? largeSamplePng : samplePng,
      ...(mode ? { signatureMode: mode } : {})
    });

    const kycRegRes = await request('POST', '/api/auth/register', {
      full_name: 'Rohan Kulkarni',
      email: kycEmail,
      mobile_number: '9876501234',
      email_verification_token: verifyOtpRes.body.data.emailVerificationToken,
      aadhaar_number: '987654329012',
      pan_number: 'ABCDE1234F',
      date_of_birth: '1994-06-15',
      gender: 'Male',
      address: 'Flat 201, Marine Drive Apartments',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400001',
      occupation: 'Salaried - Private Sector',
      income_range: '₹5 Lakhs – ₹10 Lakhs',
      source_of_income: 'Salary',
      trading_experience: '1 - 3 Years',
      documents: {
        pan_card: docStub('pan.png', undefined, true),
        address_proof: docStub('address.png'),
        aadhaar_card: docStub('aadhaar.png'),
        signature: docStub('digital-signature.png', 'digital'),
        photograph: docStub('photo.png'),
        bank_proof: docStub('cheque.png')
      },
      password: 'GrowSmart@2026!',
      confirm_password: 'GrowSmart@2026!',
      security_pin: '454500',
      confirm_security_pin: '454500',
      terms_accepted: true
    });

    assert(
      kycRegRes.status === 201 &&
      kycRegRes.body.data.user.aadhaar_number === 'XXXX XXXX 9012' &&
      kycRegRes.body.data.user.email_verified === true,
      '5-step Open Demat KYC registration saves docs & returns masked Aadhaar'
    );

    const fail1 = await request('POST', '/api/auth/login', { email: kycEmail, password: 'WrongPassword@1', security_pin: '454500' });
    const fail2 = await request('POST', '/api/auth/login', { email: kycEmail, password: 'WrongPassword@1', security_pin: '454500' });
    const fail3 = await request('POST', '/api/auth/login', { email: kycEmail, password: 'WrongPassword@1', security_pin: '454500' });
    assert(
      fail1.status === 401 &&
      fail2.status === 401 &&
      fail3.status === 429 &&
      fail3.body.data.locked === true,
      'Login enforces 3-attempt account rate limit (401 -> 401 -> 429 lockout)'
    );

    // 18. Smart Lookup APIs: Address -> PIN & Account -> IFSC
    const pinLookup = await request('GET', '/api/auth/lookup-pincode?q=Bandra%20West%2C%20Mumbai');
    assert(
      pinLookup.status === 200 && pinLookup.body.data.matched && pinLookup.body.data.pincode === '400050',
      'Smart address lookup auto-resolves Mumbai Bandra West PIN Code (400050)'
    );

    const bankLookup = await request('GET', '/api/auth/lookup-bank?accountNumber=50100012345678&city=Pune');
    assert(
      bankLookup.status === 200 && bankLookup.body.data.matched && bankLookup.body.data.ifsc.startsWith('HDFC'),
      'Smart bank lookup suggests HDFC IFSC code from Account Number + City'
    );

    // 19. Admin KYC Queue, Document Viewer & Demat Approval
    const kycApplicantId = kycRegRes.body.data.user.id;
    const kycQueueRes = await request('GET', '/api/admin/kyc?filter=PENDING', null, { Authorization: `Bearer ${adminToken}` });
    assert(
      kycQueueRes.status === 200 && kycQueueRes.body.data.applications.some(a => a.id === kycApplicantId),
      'Admin KYC Queue lists newly submitted 5-step Open Demat applicant'
    );

    const kycDocRes = await request('GET', `/api/admin/kyc/${kycApplicantId}/document/pan_card`, null, { Authorization: `Bearer ${adminToken}` });
    assert(
      kycDocRes.status === 200 && String(kycDocRes.headers['content-type']).includes('image/png'),
      'Admin KYC document stream endpoint serves uploaded PAN image securely'
    );

    const kycApproveRes = await request('PATCH', `/api/admin/kyc/${kycApplicantId}/review`, {
      decision: 'APPROVE',
      depository: 'CDSL'
    }, { Authorization: `Bearer ${adminToken}` });
    assert(
      kycApproveRes.status === 200 &&
      kycApproveRes.body.data.demat_status === 'Active (Partner Linked)' &&
      kycApproveRes.body.data.demat_details.demat_account_no.length >= 16,
      'Admin KYC approval activates Demat status and assigns partner CDSL Demat IDs'
    );

    // Clean up synthetic KYC test user & uploaded folder
    const db = require('../config/db');
    const fs = require('fs');
    const path = require('path');
    if (db.isMySQLConnected()) {
      await db.query('DELETE FROM users WHERE email = ?', [kycEmail]);
    }
    const createdDocs = kycRegRes.body?.data?.user?.kyc_documents;
    if (createdDocs?.pan_card?.storagePath) {
      const uploadDir = path.dirname(path.resolve(__dirname, '..', createdDocs.pan_card.storagePath));
      if (fs.existsSync(uploadDir)) {
        fs.rmSync(uploadDir, { recursive: true, force: true });
      }
    }

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  } finally {
    await new Promise((resolve, reject) => {
      server.close((err) => err ? reject(err) : resolve());
    });
    const db = require('../config/db');
    const pool = db.getPool();
    if (pool) {
      await pool.end();
    }
  }

  console.log('\n======================================================');
  console.log(`  TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
