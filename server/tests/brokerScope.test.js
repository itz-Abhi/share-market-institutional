/**
 * FINVEXA Broker Login & Client Scoping Verification Test
 */
process.env.NODE_ENV = 'test';
const http = require('http');
const app = require('../app');

let server;
let baseUrl = '';
let passed = 0;
let failed = 0;

function request(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      url,
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(data) });
          } catch {
            resolve({ status: res.statusCode, body: data });
          }
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function assert(cond, label) {
  if (cond) {
    console.log(`  ✓ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label}`);
    failed++;
  }
}

async function run() {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Super Admin login
    const adminLogin = await request('POST', '/api/auth/admin-login', {
      email: 'admin@growsmart.internal',
      password: 'GrowSmart@2026!',
      security_pin: '202600',
    });
    assert(adminLogin.status === 200, 'Super Admin logs in via /api/auth/admin-login');
    const adminToken = adminLogin.body?.data?.token;

    // 2. Super Admin creates Broker A & Broker B with login credentials
    const brkA = await request(
      'POST',
      '/api/admin/brokers',
      {
        broker_code: 'BRK-201',
        broker_name: 'Alpha Desk',
        mobile_number: '9876501201',
        email: 'broker201@growsmart.test',
        password: 'Broker@2026!',
        security_pin: '432100',
        is_active: true,
      },
      adminToken
    );
    assert(brkA.status === 201 && brkA.body?.data?.broker?.has_login === true, 'Super Admin creates Broker A with login credentials');
    const brokerAId = brkA.body?.data?.broker?.id;

    const brkB = await request(
      'POST',
      '/api/admin/brokers',
      {
        broker_code: 'BRK-202',
        broker_name: 'Beta Desk',
        mobile_number: '9876501202',
        email: 'broker202@growsmart.test',
        password: 'Broker@2026!',
        security_pin: '567800',
        is_active: true,
      },
      adminToken
    );
    assert(brkB.status === 201, 'Super Admin creates Broker B with login credentials');

    // 3. Super Admin assigns Demo Investor (id: 2) to Broker A
    const assignRes = await request(
      'PATCH',
      '/api/admin/users/2/broker',
      { broker_id: brokerAId },
      adminToken
    );
    assert(assignRes.status === 200 && assignRes.body?.data?.broker_code === 'BRK-201', 'Super Admin assigns Demo Investor to BRK-201');

    // 4. Broker A logs in via /api/auth/admin-login (same Admin Panel)
    const loginA = await request('POST', '/api/auth/admin-login', {
      email: 'broker201@growsmart.test',
      password: 'Broker@2026!',
      security_pin: '432100',
    });
    assert(
      loginA.status === 200 &&
        loginA.body?.data?.user?.roles?.includes('BROKER') &&
        loginA.body?.data?.user?.managed_broker_code === 'BRK-201',
      'Broker A authenticates via /api/auth/admin-login with BROKER role & managed_broker_code'
    );
    const tokenA = loginA.body?.data?.token;

    // 5. Broker A blocked from public investor login & Super-Admin-only endpoints
    const publicLoginA = await request('POST', '/api/auth/login', {
      email: 'broker201@growsmart.test',
      password: 'Broker@2026!',
      security_pin: '432100',
    });
    assert(publicLoginA.status === 403, 'Broker A is blocked from public /api/auth/login (403)');

    const brokersListAsA = await request('GET', '/api/admin/brokers', null, tokenA);
    assert(brokersListAsA.status === 403, 'Broker A is blocked from Super-Admin-only /api/admin/brokers (403)');

    const logsAsA = await request('GET', '/api/admin/activity-logs', null, tokenA);
    assert(logsAsA.status === 403, 'Broker A is blocked from Super-Admin-only /api/admin/activity-logs (403)');

    // 6. Broker A sees ONLY their assigned client (Demo Investor id: 2)
    const usersAsA = await request('GET', '/api/admin/users', null, tokenA);
    assert(
      usersAsA.status === 200 &&
        usersAsA.body?.data?.users?.length === 1 &&
        usersAsA.body?.data?.users?.[0]?.id === 2,
      'Broker A /api/admin/users returns only their assigned client (Demo Investor)'
    );

    const dashAsA = await request('GET', '/api/admin/dashboard', null, tokenA);
    assert(dashAsA.status === 200 && dashAsA.body?.data?.stats?.totalClients === 1, 'Broker A dashboard stats scoped to 1 client');

    // 7. Broker B logs in and sees 0 clients + gets 403 trying to access Demo Investor (id: 2)
    const loginB = await request('POST', '/api/auth/admin-login', {
      email: 'broker202@growsmart.test',
      password: 'Broker@2026!',
      security_pin: '567800',
    });
    assert(loginB.status === 200, 'Broker B logs in via /api/auth/admin-login');
    const tokenB = loginB.body?.data?.token;

    const usersAsB = await request('GET', '/api/admin/users', null, tokenB);
    assert(usersAsB.status === 200 && usersAsB.body?.data?.users?.length === 0, 'Broker B sees 0 clients (cannot see Broker A clients)');

    const fundAdjustAsB = await request(
      'POST',
      '/api/admin/funds/adjust',
      { user_id: 2, txn_type: 'PAYIN', amount: 1000 },
      tokenB
    );
    assert(fundAdjustAsB.status === 403, 'Broker B gets 403 when trying to adjust funds for Broker A client');

    const statusAsB = await request('PATCH', '/api/admin/users/2/status', { status: 'BLOCKED' }, tokenB);
    assert(statusAsB.status === 403, 'Broker B gets 403 when trying to block Broker A client');

    // 8. Broker A CAN adjust funds for their own client (id: 2)
    const fundAdjustAsA = await request(
      'POST',
      '/api/admin/funds/adjust',
      { user_id: 2, txn_type: 'PAYIN', amount: 1000 },
      tokenA
    );
    assert(fundAdjustAsA.status === 201, 'Broker A can execute PayIn for their assigned client');
  } finally {
    server.close();
  }

  console.log(`\nBROKER SCOPE TESTS: ${passed} PASSED, ${failed} FAILED`);
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error(err);
  if (server) server.close();
  process.exit(1);
});
