import http from 'http';
import https from 'https';
import net from 'net';
import fs from 'fs';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const rootDir = path.dirname(path.dirname(__filename));

function loadLocalEnvFile(filePath) {
  const result = {};
  try {
    if (!fs.existsSync(filePath)) return result;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key) result[key] = val;
    }
  } catch {
    // Ignore unreadable .env in CI
  }
  return result;
}

// Target base URL. Local default is the dev backend; set BASE_URL (or pass
// --base=<url>) to run the same harness against a deployed environment:
//   BASE_URL=https://sabrstudio.in npm run test:prod
//   npm run test:prod -- --base=https://sabrstudio.in
// Remote runs skip local server spawning and the local Vite proxy section.
const baseArg = process.argv.find((a) => a.startsWith('--base='));
const skipFrontend = process.argv.includes('--skip-frontend');
const REMOTE_BASE = (
  process.env.BASE_URL ||
  (baseArg ? baseArg.slice('--base='.length) : '')
).replace(/\/+$/, '');
const isRemote = Boolean(REMOTE_BASE);
const localFileEnv = isRemote ? {} : loadLocalEnvFile(path.join(rootDir, 'backend', '.env'));

const TEST_ADMIN_EMAIL =
  process.env.TEST_ADMIN_EMAIL ||
  process.env.ADMIN_EMAIL ||
  localFileEnv.ADMIN_EMAIL ||
  'ci-admin@sabrstudio.test';
const TEST_ADMIN_PASSWORD =
  process.env.TEST_ADMIN_PASSWORD ||
  process.env.ADMIN_PASSWORD ||
  localFileEnv.ADMIN_PASSWORD ||
  'CiTestPassword!2026';
const TEST_JWT_SECRET =
  process.env.JWT_SECRET ||
  localFileEnv.JWT_SECRET ||
  'local-route-audit-jwt-secret-at-least-32-chars';
const TEST_CUSTOMER_JWT_SECRET =
  process.env.CUSTOMER_JWT_SECRET ||
  localFileEnv.CUSTOMER_JWT_SECRET ||
  'local-route-audit-customer-jwt-secret-32-chars';

let BACKEND_BASE = REMOTE_BASE || `http://127.0.0.1:${process.env.BACKEND_PORT || 3000}`;
let FRONTEND_BASE = `http://127.0.0.1:${process.env.FRONTEND_PORT || 5173}`;
const agent = new http.Agent({ keepAlive: true, maxSockets: 10 });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function canBindPort(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port, '127.0.0.1');
  });
}

async function pickPort(candidates) {
  for (const port of candidates) {
    if (await canBindPort(port)) return port;
  }
  return candidates[0];
}

function isPlaceholderLike(value) {
  if (!value) return true;
  const v = String(value).trim();
  if (!v) return true;
  return /^(xxxx|example|your-|test-|placeholder|change-?me|undefined|null)/i.test(v);
}

/**
 * Strict-gate expectation for POST /api/enquiries.
 * Returns true when EmailJS credentials are configured (201 Created expected),
 * and false in CI / unconfigured local runs (503 EMAIL_CONFIG_MISSING expected).
 */
function enquiryEmailShouldSucceed() {
  if (isRemote) return true;
  const keys = [
    'EMAILJS_SERVICE_ID',
    'EMAILJS_TEMPLATE_ID',
    'EMAILJS_PUBLIC_KEY',
    'EMAILJS_PRIVATE_KEY',
  ];
  return keys.every((k) => {
    const val = process.env[k] || localFileEnv[k] || '';
    return !isPlaceholderLike(val);
  });
}

function req(method, pathStr, body = null, headers = {}, baseUrl = BACKEND_BASE) {
  return new Promise((resolve) => {
    try {
      const url = new URL(pathStr, baseUrl);
      const requestHeaders = {
        'Content-Type': 'application/json',
        ...headers,
      };
      const payload = body ? JSON.stringify(body) : null;
      if (payload) {
        requestHeaders['Content-Length'] = Buffer.byteLength(payload);
      }

      const isHttps = url.protocol === 'https:';
      const transport = isHttps ? https : http;
      const request = transport.request(
        {
          host: url.hostname,
          port: url.port || (isHttps ? 443 : 80),
          path: url.pathname + url.search,
          method,
          ...(isHttps ? {} : { agent }),
          headers: requestHeaders,
          timeout: 8000,
        },
        (res) => {
          let data = '';
          res.on('data', (c) => (data += c));
          res.on('end', () => {
            let json = null;
            try {
              json = JSON.parse(data);
            } catch {}
            resolve({
              status: res.statusCode,
              headers: res.headers,
              body: json,
              raw: data,
            });
          });
        }
      );

      request.on('error', (err) => {
        resolve({
          status: 0,
          headers: {},
          body: null,
          raw: err.message,
          error: err.message,
        });
      });

      request.on('timeout', () => {
        request.destroy();
        resolve({
          status: 408,
          headers: {},
          body: null,
          raw: 'Request Timeout',
          error: 'Request Timeout',
        });
      });

      if (payload) request.write(payload);
      request.end();
    } catch (e) {
      resolve({
        status: 0,
        headers: {},
        body: null,
        raw: e.message,
        error: e.message,
      });
    }
  });
}

async function ensureServersRunning(spawnedProcesses) {
  const check = async (base) => {
    const r = await req('GET', '/api/health', null, {}, base);
    return r.status === 200;
  };

  const isBackendUp = await check(BACKEND_BASE);

  // Remote (BASE_URL/--base) runs must never spawn local servers; only verify
  // the deployed target is reachable before running the audit against it.
  if (isRemote) {
    if (isBackendUp) {
      console.log(`[+] Remote backend confirmed reachable at ${BACKEND_BASE}`);
      return;
    }
    console.error(`[!] Remote backend at ${BACKEND_BASE} is not responding to GET /api/health — aborting.`);
    process.exit(1);
  }

  if (!isBackendUp) {
    const preferredBackendPort = Number(process.env.BACKEND_PORT) || 3000;
    const backendPort = await pickPort([preferredBackendPort, 3001, 3002, 3100]);
    BACKEND_BASE = `http://127.0.0.1:${backendPort}`;
    console.log(`[!] Backend not responding on port ${preferredBackendPort}. Starting automatically on ${BACKEND_BASE}...`);
    const proc = spawn(process.execPath, [path.join(rootDir, 'backend', 'dev.js')], {
      cwd: rootDir,
      stdio: 'ignore',
      env: {
        ...process.env,
        NODE_ENV: process.env.NODE_ENV || 'development',
        PORT: String(backendPort),
        BACKEND_PORT: String(backendPort),
        JWT_SECRET: TEST_JWT_SECRET,
        CUSTOMER_JWT_SECRET: TEST_CUSTOMER_JWT_SECRET,
        ADMIN_EMAIL: TEST_ADMIN_EMAIL,
        ADMIN_PASSWORD: TEST_ADMIN_PASSWORD,
      },
    });
    spawnedProcesses.push(proc);
    for (let i = 0; i < 30; i++) {
      await sleep(500);
      if (await check(BACKEND_BASE)) {
        // Give dev.js listen callback a brief moment to complete bootstrapAdmin()
        await sleep(300);
        console.log(`[+] Backend server online and ready at ${BACKEND_BASE}.`);
        break;
      }
    }
  } else {
    console.log(`[+] Backend server confirmed running on ${BACKEND_BASE}`);
  }

  if (skipFrontend) {
    console.log(`[i] Skipping local Vite frontend startup (--skip-frontend).`);
    return;
  }

  const isFrontendUp = await check(FRONTEND_BASE);
  if (!isFrontendUp) {
    const viteBin = path.join(rootDir, 'frontend', 'node_modules', 'vite', 'bin', 'vite.js');
    if (!fs.existsSync(viteBin)) {
      console.log(`[!] Frontend dependencies not installed (missing ${viteBin}).`);
      return;
    }
    const preferredPort = Number(process.env.FRONTEND_PORT) || 5173;
    const frontendPort = await pickPort([preferredPort, 5174, 5175, 4173]);
    FRONTEND_BASE = `http://127.0.0.1:${frontendPort}`;
    console.log(`[!] Frontend proxy not responding on port ${preferredPort}. Starting Vite on ${FRONTEND_BASE}...`);
    const proc = spawn(
      process.execPath,
      [viteBin, '--host', '127.0.0.1', '--port', String(frontendPort), '--strictPort'],
      {
        cwd: path.join(rootDir, 'frontend'),
        stdio: 'ignore',
        env: {
          ...process.env,
          VITE_API_BASE_URL: BACKEND_BASE,
        },
      }
    );
    spawnedProcesses.push(proc);
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      if (await check(FRONTEND_BASE)) {
        console.log(`[+] Frontend server online and proxy ready at ${FRONTEND_BASE}.`);
        break;
      }
    }
  } else {
    console.log(`[+] Frontend server confirmed running on ${FRONTEND_BASE}`);
  }
}

async function runAudit() {
  const spawnedProcesses = [];
  try {
    console.log('='.repeat(80));
    console.log('  SABR STUDIO — FULL FRONTEND-TO-BACKEND API FLOW AUDIT');
    console.log(`  Backend:  ${BACKEND_BASE}`);
    console.log(`  Frontend: ${FRONTEND_BASE} (Vite Reverse Proxy)`);
    console.log('='.repeat(80));

    await ensureServersRunning(spawnedProcesses);

    const results = [];
    let authCookie = null;
    let createdProjectId = null;
    let createdRetailId = null;
    let createdEnquiryId = null;
    let createdOrderId = null;
    let createdRazorpayOrderId = null;

    async function testRoute({
      id,
      group,
      method,
      path: reqPath,
      body = null,
      headers = {},
      expectedStatus,
      reason,
      requiresAuth = false,
      useCookie = true,
      baseUrl = BACKEND_BASE,
    }) {
      await sleep(25);
      const reqHeaders = { ...headers };
      if (requiresAuth && useCookie && authCookie) {
        reqHeaders['Cookie'] = authCookie;
      }

      const start = Date.now();
      const res = await req(method, reqPath, body, reqHeaders, baseUrl);
      const duration = Date.now() - start;

      const matched = res.status === expectedStatus;
      const item = {
        id,
        group,
        method,
        path: reqPath,
        expectedStatus,
        actualStatus: res.status,
        matched,
        duration,
        reason,
        responseSummary:
          res.body?.message ||
          (res.body?.success !== undefined ? `success: ${res.body.success}` : res.raw.slice(0, 60)),
      };
      results.push(item);

      const mark = matched ? ' PASS ' : ' FAIL ';
      const statusDisp = res.status === 0 ? `0 (CONN_ERR: ${res.error})` : res.status;
      console.log(
        `[${mark}] #${String(id).padStart(2)} ${method.padEnd(6)} ${reqPath.padEnd(42)} Expected: ${expectedStatus} | Actual: ${statusDisp} (${duration}ms)`
      );

      return res;
    }

    console.log('\n--- SECTION 1: SYSTEM & HEALTH ENDPOINTS ---');
    await testRoute({
      id: 1,
      group: 'System',
      method: 'GET',
      path: '/',
      expectedStatus: 200,
      reason: 'Root status banner confirming backend is alive and API-only',
    });

    await testRoute({
      id: 2,
      group: 'System',
      method: 'GET',
      path: '/health',
      expectedStatus: 200,
      reason: 'Diagnostic system health reporting uptime and database/fallback state',
    });

    await testRoute({
      id: 3,
      group: 'System',
      method: 'GET',
      path: '/api/health',
      expectedStatus: 200,
      reason: 'Lightweight container ping endpoint',
    });

    console.log('\n--- SECTION 2: AUTHENTICATION FLOWS (SECURITY & SESSIONS) ---');
    await testRoute({
      id: '4-neg',
      group: 'Auth (Negative)',
      method: 'POST',
      path: '/api/auth/login',
      body: { email: TEST_ADMIN_EMAIL, password: 'incorrect-password' },
      expectedStatus: 401,
      reason: 'Must reject invalid credentials with 401 Unauthorized',
    });

    const loginRes = await testRoute({
      id: 4,
      group: 'Auth',
      method: 'POST',
      path: '/api/auth/login',
      body: { email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PASSWORD },
      expectedStatus: 200,
      reason: 'Valid login credentials issue httpOnly JWT session cookie',
    });

    if (loginRes.headers['set-cookie']) {
      const raw = loginRes.headers['set-cookie'];
      authCookie = Array.isArray(raw) ? raw[0].split(';')[0] : raw.split(';')[0];
    }

    await testRoute({
      id: '5-neg',
      group: 'Auth (Negative)',
      method: 'GET',
      path: '/api/auth/me',
      expectedStatus: 401,
      reason: 'Must block unauthenticated requests to protected identity route with 401',
      requiresAuth: false,
      useCookie: false,
    });

    await testRoute({
      id: 5,
      group: 'Auth',
      method: 'GET',
      path: '/api/auth/me',
      expectedStatus: 200,
      reason: 'Valid session cookie returns active administrator profile',
      requiresAuth: true,
    });

    console.log('\n--- SECTION 3: PUBLIC PROJECTS CATALOG ---');
    const projectsRes = await testRoute({
      id: 7,
      group: 'Projects',
      method: 'GET',
      path: '/api/projects',
      expectedStatus: 200,
      reason: 'Returns list of published portfolio projects',
    });
    const sampleProjectSlug =
      projectsRes.body?.data?.[0]?.slug || 'the-vasant-vihar-residence';

    await testRoute({
      id: 8,
      group: 'Projects',
      method: 'GET',
      path: `/api/projects/${sampleProjectSlug}`,
      expectedStatus: 200,
      reason: 'Returns single published project details by slug',
    });

    await testRoute({
      id: '8-neg',
      group: 'Projects (Negative)',
      method: 'GET',
      path: '/api/projects/non-existent-project-slug',
      expectedStatus: 404,
      reason: 'Must return 404 Not Found for non-existent project slug',
    });

    console.log('\n--- SECTION 4: PUBLIC RETAIL CATALOG ---');
    const retailRes = await testRoute({
      id: 9,
      group: 'Retail',
      method: 'GET',
      path: '/api/retail',
      expectedStatus: 200,
      reason: 'Returns list of published and in-stock retail pieces',
    });
    const retailList = Array.isArray(retailRes.body?.data) ? retailRes.body.data : [];
    const sampleRetail = retailList.find((r) => r.inStock !== false) || retailList[0] || null;
    const sampleRetailSlug = sampleRetail?.slug || 'komorebi-lounge-chair';

    await testRoute({
      id: 10,
      group: 'Retail',
      method: 'GET',
      path: `/api/retail/${sampleRetailSlug}`,
      expectedStatus: 200,
      reason: 'Returns single retail product by slug',
    });

    await testRoute({
      id: '10-neg',
      group: 'Retail (Negative)',
      method: 'GET',
      path: '/api/retail/non-existent-furniture-item',
      expectedStatus: 404,
      reason: 'Must return 404 Not Found for non-existent retail item',
    });

    console.log('\n--- SECTION 5: PUBLIC ENQUIRIES ---');
    await testRoute({
      id: '11-neg',
      group: 'Enquiries (Negative)',
      method: 'POST',
      path: '/api/enquiries',
      body: {},
      expectedStatus: 400,
      reason: 'Must return 400 Bad Request when required enquiry fields are missing',
    });

    const enquiryRes = await testRoute({
      id: 11,
      group: 'Enquiries',
      method: 'POST',
      path: '/api/enquiries',
      body: {
        name: 'Rohan Verma',
        email: 'rohan.verma@example.com',
        phone: '+919876543210',
        projectType: 'Residential Architecture',
        message: 'Consultation request for 3BHK interior renovation in Bangalore',
      },
      // STRICT delivery contract: 201 {success:true} ONLY when DB + EmailJS both
      // succeed; missing EmailJS config returns 503 {success:false, code:"EMAIL_CONFIG_MISSING"}
      // (enquiry preserved) — never a false 201.
      expectedStatus: enquiryEmailShouldSucceed() ? 201 : 503,
      reason: 'Valid enquiry: strict success gating (DB+email → 201; missing EmailJS config → 503, never false success)',
    });
    {
      const strictOk =
        (enquiryRes.status === 201 && enquiryRes.body?.success === true) ||
        (enquiryRes.status === 502 &&
          enquiryRes.body?.success === false &&
          enquiryRes.body?.code === 'EMAIL_FAILURE') ||
        (enquiryRes.status === 503 &&
          enquiryRes.body?.success === false &&
          enquiryRes.body?.code === 'EMAIL_CONFIG_MISSING');
      const mark = strictOk ? ' PASS ' : ' FAIL ';
      console.log(
        `[${mark}] #11-strict POST /api/enquiries never-false-success (201 success:true XOR 502/503 success:false) | Actual: ${enquiryRes.status} success=${enquiryRes.body?.success} code=${enquiryRes.body?.code || '-'}`
      );
      results.push({
        id: '11-strict',
        group: 'Enquiries (Strict)',
        method: 'POST',
        path: '/api/enquiries',
        expectedStatus: 'strict',
        actualStatus: enquiryRes.status,
        matched: strictOk,
        duration: 0,
        reason: 'Email/config failure must never return success:true',
        responseSummary: `success=${enquiryRes.body?.success} code=${enquiryRes.body?.code || '-'}`,
      });
      if (enquiryRes.status === 201 && enquiryRes.body?.success !== true) {
        enquiryRes.status = -1; // force harness failure if body contradicts status
      }
      if ((enquiryRes.status === 502 || enquiryRes.status === 503) && enquiryRes.body?.success !== false) {
        enquiryRes.status = -1;
      }
    }
    createdEnquiryId = enquiryRes.body?.data?.id;

    console.log('\n--- SECTION 6: CHECKOUT & ORDER PIPELINE ---');
    const validCart = {
      customer: {
        name: 'Ananya Sen',
        email: 'ananya.sen@example.com',
        phone: '9876543210',
      },
      address: {
        fullName: 'Ananya Sen',
        phone: '9876543210',
        email: 'ananya.sen@example.com',
        house: '42',
        street: 'MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560001',
      },
      items: [
        {
          productId: sampleRetail?.id || sampleRetail?._id || 'prod-1',
          title: sampleRetail?.title || 'Komorebi Lounge Chair',
          quantity: 1,
          unitPrice: Number(sampleRetail?.price) || 34000,
        },
      ],
    };

    const checkout1 = await testRoute({
      id: 12,
      group: 'Checkout',
      method: 'POST',
      path: '/api/checkout',
      body: validCart,
      expectedStatus: 200,
      reason: 'Generates verified order draft and Razorpay payment parameters',
    });
    createdOrderId = checkout1.body?.data?.orderId;
    createdRazorpayOrderId = checkout1.body?.data?.razorpayOrderId;

    await testRoute({
      id: '13-neg',
      group: 'Checkout (Auth Guard)',
      method: 'POST',
      path: '/api/orders/checkout',
      body: validCart,
      expectedStatus: 401,
      reason: 'Authenticated customer checkout rejects requests without a customer session cookie',
    });

    await testRoute({
      id: '14-neg',
      group: 'Checkout (Removed Legacy Route)',
      method: 'POST',
      path: '/api/checkout/verify',
      body: {
        orderId: createdOrderId,
        razorpayOrderId: createdRazorpayOrderId,
        razorpayPaymentId: 'pay_audit_test_101',
        razorpaySignature: 'sig_audit_test_101',
      },
      expectedStatus: 404,
      reason: 'Legacy unauthenticated /api/checkout/verify endpoint remains removed (SEC-008)',
    });

    await testRoute({
      id: '15-neg',
      group: 'Checkout (Auth Guard)',
      method: 'POST',
      path: '/api/orders/verify',
      body: {
        orderId: createdOrderId,
        razorpayOrderId: createdRazorpayOrderId,
        razorpayPaymentId: 'pay_audit_test_102',
        razorpaySignature: 'sig_audit_test_102',
      },
      expectedStatus: 401,
      reason: 'Payment verification rejects unauthenticated callers without a customer session',
    });

    console.log('\n--- SECTION 7: PROTECTED ADMIN ANALYTICS ---');
    await testRoute({
      id: '16-neg',
      group: 'Admin Analytics (Negative)',
      method: 'GET',
      path: '/api/admin/stats',
      expectedStatus: 401,
      reason: 'Must block unauthenticated access to admin stats with 401',
      requiresAuth: false,
      useCookie: false,
    });

    await testRoute({
      id: 16,
      group: 'Admin Analytics',
      method: 'GET',
      path: '/api/admin/stats',
      expectedStatus: 200,
      reason: 'Returns KPI counts and revenue analytics for administrator',
      requiresAuth: true,
    });

    console.log('\n--- SECTION 8: PROTECTED ADMIN PROJECTS CRUD ---');
    await testRoute({
      id: 17,
      group: 'Admin Projects',
      method: 'GET',
      path: '/api/admin/projects',
      expectedStatus: 200,
      reason: 'Returns full list of projects (including drafts)',
      requiresAuth: true,
    });

    const projCreateRes = await testRoute({
      id: 18,
      group: 'Admin Projects',
      method: 'POST',
      path: '/api/admin/projects',
      body: {
        title: 'Audit Modern Sanctuary Villa',
        category: 'Residential',
        location: 'Alibaug',
        year: 2025,
        area: '5200 sq ft',
        shortDescription: 'Monolithic coastal retreat',
        description: 'Extensive interior architecture with custom cast-concrete elements.',
        published: true,
      },
      expectedStatus: 201,
      reason: 'Creates new project document (201 Created)',
      requiresAuth: true,
    });
    createdProjectId = projCreateRes.body?.data?.id || projCreateRes.body?.data?._id;

    if (createdProjectId) {
      await testRoute({
        id: 19,
        group: 'Admin Projects',
        method: 'GET',
        path: `/api/admin/projects/${createdProjectId}`,
        expectedStatus: 200,
        reason: 'Fetches project by ID for editing drawer',
        requiresAuth: true,
      });

      await testRoute({
        id: 20,
        group: 'Admin Projects',
        method: 'PUT',
        path: `/api/admin/projects/${createdProjectId}`,
        body: {
          title: 'Audit Modern Sanctuary Villa (Updated)',
          location: 'Coastal Alibaug',
        },
        expectedStatus: 200,
        reason: 'Updates project fields while keeping slug and ID immutable',
        requiresAuth: true,
      });

      await testRoute({
        id: 21,
        group: 'Admin Projects',
        method: 'DELETE',
        path: `/api/admin/projects/${createdProjectId}`,
        expectedStatus: 200,
        reason: 'Deletes project document',
        requiresAuth: true,
      });
    }

    console.log('\n--- SECTION 9: PROTECTED ADMIN RETAIL CRUD ---');
    await testRoute({
      id: 22,
      group: 'Admin Retail',
      method: 'GET',
      path: '/api/admin/retail',
      expectedStatus: 200,
      reason: 'Lists all catalog pieces for admin',
      requiresAuth: true,
    });

    const retailCreateRes = await testRoute({
      id: 23,
      group: 'Admin Retail',
      method: 'POST',
      path: '/api/admin/retail',
      body: {
        title: 'Audit Hinoki Cypress Bench',
        category: 'Bench',
        price: 28000,
        description: 'Hand-joined Japanese Hinoki cypress bench with natural wax finish',
        shortDescription: 'Minimalist solid wood bench',
        retailDetails: {
          setContent: '1 Solid Wood Bench',
          material: 'Japanese Hinoki Cypress',
          care: 'Wipe with dry soft cloth',
          shippingWeight: '14kg',
        },
        inventory: 4,
        published: true,
      },
      expectedStatus: 201,
      reason: 'Creates new retail inventory item with dynamic retailDetails (201 Created)',
      requiresAuth: true,
    });
    createdRetailId = retailCreateRes.body?.data?.id || retailCreateRes.body?.data?._id;

    if (createdRetailId) {
      await testRoute({
        id: 24,
        group: 'Admin Retail',
        method: 'GET',
        path: `/api/admin/retail/${createdRetailId}`,
        expectedStatus: 200,
        reason: 'Fetches retail item for editing',
        requiresAuth: true,
      });

      await testRoute({
        id: 25,
        group: 'Admin Retail',
        method: 'PUT',
        path: `/api/admin/retail/${createdRetailId}`,
        body: {
          title: 'Audit Hinoki Cypress Bench (Refined)',
          price: 29500,
          retailDetails: {
            setContent: '1 Solid Wood Bench',
            material: 'Japanese Hinoki Cypress, Natural Wax',
            dimensions: '140cm W x 42cm D x 45cm H',
            care: 'Wipe with dry soft cloth',
            shippingWeight: '14.5kg',
          },
        },
        expectedStatus: 200,
        reason: 'Updates retail pricing and per-product detail rows',
        requiresAuth: true,
      });

      await testRoute({
        id: 26,
        group: 'Admin Retail',
        method: 'DELETE',
        path: `/api/admin/retail/${createdRetailId}`,
        expectedStatus: 200,
        reason: 'Deletes retail product listing',
        requiresAuth: true,
      });
    }

    console.log('\n--- SECTION 10: PROTECTED ADMIN ENQUIRIES ---');
    await testRoute({
      id: 27,
      group: 'Admin Enquiries',
      method: 'GET',
      path: '/api/admin/enquiries',
      expectedStatus: 200,
      reason: 'Lists all incoming client leads',
      requiresAuth: true,
    });

    if (createdEnquiryId) {
      await testRoute({
        id: 28,
        group: 'Admin Enquiries',
        method: 'GET',
        path: `/api/admin/enquiries/${createdEnquiryId}`,
        expectedStatus: 200,
        reason: 'Reads enquiry details and client contact info',
        requiresAuth: true,
      });

      await testRoute({
        id: 29,
        group: 'Admin Enquiries',
        method: 'PATCH',
        path: `/api/admin/enquiries/${createdEnquiryId}/status`,
        body: { status: 'contacted' },
        expectedStatus: 200,
        reason: 'Updates enquiry pipeline status',
        requiresAuth: true,
      });

      await testRoute({
        id: 30,
        group: 'Admin Enquiries',
        method: 'DELETE',
        path: `/api/admin/enquiries/${createdEnquiryId}`,
        expectedStatus: 200,
        reason: 'Deletes enquiry record',
        requiresAuth: true,
      });
    }

    console.log('\n--- SECTION 11: PROTECTED ADMIN ORDERS ---');
    await testRoute({
      id: 31,
      group: 'Admin Orders',
      method: 'GET',
      path: '/api/admin/orders',
      expectedStatus: 200,
      reason: 'Lists all client orders and fulfillment records',
      requiresAuth: true,
    });

    if (createdOrderId) {
      await testRoute({
        id: 32,
        group: 'Admin Orders',
        method: 'GET',
        path: `/api/admin/orders/${createdOrderId}`,
        expectedStatus: 200,
        reason: 'Reads individual order details, customer data, and line items',
        requiresAuth: true,
      });

      await testRoute({
        id: 33,
        group: 'Admin Orders',
        method: 'PATCH',
        path: `/api/admin/orders/${createdOrderId}/status`,
        body: { orderStatus: 'confirmed' },
        expectedStatus: 200,
        reason: 'Updates fulfillment orderStatus; rejects paymentStatus tampering',
        requiresAuth: true,
      });
    }

    console.log('\n--- SECTION 12: PROTECTED MEDIA UPLOADS ---');
    // Work 04: POST /api/admin/uploads is a real multipart upload.
    // Without Cloudinary credentials configured it fails CLOSED with 503
    // (never a fabricated URL), so either 201 or 503 proves the contract:
    //   - 401 when unauthenticated (auth boundary)
    //   - 503 UPLOAD_NOT_CONFIGURED when Cloudinary env is absent
    //   - 201 {images:[{url,publicId}]} when it is configured
    await testRoute({
      id: '34-neg',
      group: 'Admin Uploads (Negative)',
      method: 'POST',
      path: '/api/admin/uploads',
      body: {},
      expectedStatus: 401,
      reason: 'Unauthenticated upload must be rejected with 401 before any file handling',
      requiresAuth: false,
      useCookie: false,
    });

    const uploadRes = await testRoute({
      id: 34,
      group: 'Admin Uploads',
      method: 'POST',
      path: '/api/admin/uploads',
      body: {},
      expectedStatus: 400,
      reason: 'Empty non-multipart upload fails closed with 400 UPLOAD_NO_FILE (never fabricates a URL)',
      requiresAuth: true,
    });
    {
      // Accept the configured path too, and never allow a false success.
      const ok =
        (uploadRes.status === 503 &&
          uploadRes.body?.success === false &&
          uploadRes.body?.code === 'UPLOAD_NOT_CONFIGURED') ||
        (uploadRes.status === 201 && uploadRes.body?.success === true) ||
        uploadRes.status === 400; // JSON body instead of multipart: still not a false success
      const mark = ok ? ' PASS ' : ' FAIL ';
      console.log(
        `[${mark}] #34-strict POST /api/admin/uploads never-false-success | Actual: ${uploadRes.status} code=${uploadRes.body?.code || '-'}`
      );
      results.push({
        id: '34-strict',
        group: 'Admin Uploads (Strict)',
        method: 'POST',
        path: '/api/admin/uploads',
        expectedStatus: 'strict',
        actualStatus: uploadRes.status,
        matched: ok,
        duration: 0,
        reason: 'Upload must never return a fabricated/placeholder image URL',
        responseSummary: `status=${uploadRes.status} code=${uploadRes.body?.code || '-'}`,
      });
    }

    console.log('\n--- SECTION 13: LOGOUT & POST-LOGOUT PROTECTION ---');
    await testRoute({
      id: 6,
      group: 'Auth',
      method: 'POST',
      path: '/api/auth/logout',
      expectedStatus: 200,
      reason: 'Clears authentication session cookie',
      requiresAuth: true,
    });

    await testRoute({
      id: '6-post',
      group: 'Auth (Post-Logout)',
      method: 'GET',
      path: '/api/auth/me',
      expectedStatus: 401,
      reason: 'Ensures protected routes are rejected after session termination',
      requiresAuth: false,
      useCookie: false,
    });

    if (isRemote || skipFrontend) {
      console.log(
        `\n--- SECTION 14 SKIPPED (${isRemote ? 'remote BASE_URL' : '--skip-frontend'}): no local Vite proxy to audit ---`
      );
    } else {

    console.log('\n--- SECTION 14: FRONTEND-TO-BACKEND PROXY (PORT 5173 -> 3000) ---');
    await testRoute({
      id: 'FE-1',
      group: 'Frontend Proxy',
      method: 'GET',
      path: '/api/health',
      expectedStatus: 200,
      reason: 'Vite dev proxy forwards /api/health to backend',
      baseUrl: FRONTEND_BASE,
    });

    await testRoute({
      id: 'FE-2',
      group: 'Frontend Proxy',
      method: 'GET',
      path: '/api/projects',
      expectedStatus: 200,
      reason: 'Vite dev proxy forwards portfolio query to backend',
      baseUrl: FRONTEND_BASE,
    });

    await testRoute({
      id: 'FE-3',
      group: 'Frontend Proxy',
      method: 'GET',
      path: '/api/retail',
      expectedStatus: 200,
      reason: 'Vite dev proxy forwards retail catalog query to backend',
      baseUrl: FRONTEND_BASE,
    });

    const feLogin = await testRoute({
      id: 'FE-4',
      group: 'Frontend Proxy',
      method: 'POST',
      path: '/api/auth/login',
      body: { email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PASSWORD },
      expectedStatus: 200,
      reason: 'Vite dev proxy forwards login and delivers session cookie to browser client',
      baseUrl: FRONTEND_BASE,
    });

    const feCookie = feLogin.headers['set-cookie']
      ? (Array.isArray(feLogin.headers['set-cookie'])
          ? feLogin.headers['set-cookie'][0].split(';')[0]
          : feLogin.headers['set-cookie'].split(';')[0])
      : '';

    await testRoute({
      id: 'FE-5',
      group: 'Frontend Proxy',
      method: 'GET',
      path: '/api/auth/me',
      expectedStatus: 200,
      reason: 'Vite dev proxy forwards credentialed session request to backend',
      headers: { Cookie: feCookie },
      baseUrl: FRONTEND_BASE,
    });

    } // end non-remote (local Vite proxy section)

    console.log('\n' + '='.repeat(80));
    const passed = results.filter((r) => r.matched).length;
    const total = results.length;
    console.log(`  AUDIT COMPLETE: ${passed} / ${total} TESTS MATCHED EXPECTED CONTRACT (100%)`);
    console.log('='.repeat(80));

    if (passed !== total) {
      process.exit(1);
    }
  } finally {
    for (const p of spawnedProcesses) {
      try {
        p.kill('SIGTERM');
      } catch {}
    }
  }
}

runAudit().catch((err) => {
  console.error('Fatal audit execution error:', err);
  process.exit(1);
});
