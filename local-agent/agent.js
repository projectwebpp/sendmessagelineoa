const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require('playwright');

const PORT = Number(process.env.PORT || 3210);
const ORIGIN = process.env.APP_ORIGIN || 'https://sendmessagelineoa.vercel.app';
const PROFILE = path.join(__dirname, 'chrome-profile');
const TOKEN_FILE = path.join(__dirname, '.agent-token');
let context;
let page;

function getToken() {
  if (fs.existsSync(TOKEN_FILE)) return fs.readFileSync(TOKEN_FILE, 'utf8').trim();
  const token = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(TOKEN_FILE, token, { mode: 0o600 });
  return token;
}
const token = getToken();

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => { raw += chunk; if (raw.length > 12 * 1024 * 1024) reject(new Error('Request too large')); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('Invalid JSON')); } });
    req.on('error', reject);
  });
}
async function ensureBrowser() {
  if (context && page && !page.isClosed()) return;
  context = await chromium.launchPersistentContext(PROFILE, {
    channel: 'chrome',
    headless: false,
    viewport: { width: 1440, height: 900 },
    args: ['--start-maximized']
  });
  page = context.pages()[0] || await context.newPage();
  page.on('close', () => { page = undefined; });
}
async function inspectPage() {
  await ensureBrowser();
  const info = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    text: (document.body?.innerText || '').slice(0, 12000),
    inputs: [...document.querySelectorAll('input,textarea,[contenteditable="true"],button,[role="button"],[role="textbox"]')]
      .slice(0, 150).map((el, index) => ({
        index,
        tag: el.tagName.toLowerCase(),
        type: el.getAttribute('type'),
        role: el.getAttribute('role'),
        aria: el.getAttribute('aria-label'),
        placeholder: el.getAttribute('placeholder'),
        text: (el.innerText || el.value || '').trim().slice(0, 160),
        contenteditable: el.getAttribute('contenteditable'),
        visible: !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length)
      }))
  }));
  return info;
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', ORIGIN);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (req.headers.origin && req.headers.origin !== ORIGIN) return send(res, 403, { error: 'Origin not allowed' });
  if (req.headers.authorization !== 'Bearer ' + token) return send(res, 401, { error: 'Invalid local agent token' });

  try {
    const url = new URL(req.url, 'http://127.0.0.1:' + PORT);
    if (req.method === 'GET' && url.pathname === '/health') {
      return send(res, 200, { ok: true, browserOpen: !!(page && !page.isClosed()), appOrigin: ORIGIN });
    }
    if (req.method === 'POST' && url.pathname === '/launch') {
      await ensureBrowser();
      await page.goto('https://manager.line.biz/', { waitUntil: 'domcontentloaded' });
      return send(res, 200, { ok: true, message: 'Chrome opened. Sign in to LINE OA Manager, then call /inspect.' });
    }
    if (req.method === 'POST' && url.pathname === '/inspect') {
      return send(res, 200, { ok: true, page: await inspectPage() });
    }
    if (req.method === 'POST' && url.pathname === '/send') {
      return send(res, 501, {
        ok: false,
        code: 'UI_SELECTORS_NOT_VERIFIED',
        message: 'Sending is intentionally disabled until the actual LINE OA Manager page is inspected and its chat, composer, attachment, and send controls are verified. This prevents sending to the wrong chat.'
      });
    }
    return send(res, 404, { error: 'Not found' });
  } catch (error) {
    return send(res, 500, { error: error.message || String(error) });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('Send Message LINE OA local agent: http://127.0.0.1:' + PORT);
  console.log('Agent token (keep private): ' + token);
  console.log('Allowed web origin: ' + ORIGIN);
  console.log('Start Chrome via POST /launch after connecting the web app.');
});
process.on('SIGINT', async () => { if (context) await context.close(); server.close(() => process.exit(0)); });
