/**
 * Stock Company Logo Proxy & SVG Fallback Service
 * Fetches genuine company logos server-side with caching and returns
 * a crisp SVG monogram on fallback — preventing any 404 errors in the browser console.
 */

const LOGO_CACHE = new Map();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const COMPANY_DOMAINS = {
  RELIANCE: 'ril.com',
  TCS: 'tcs.com',
  HDFCBANK: 'hdfcbank.com',
  INFY: 'infosys.com',
  ICICIBANK: 'icicibank.com',
  SBIN: 'bank.sbi',
  BHARTIARTL: 'airtel.in',
  ITC: 'itcportal.com',
  LT: 'larsentoubro.com',
  TATAMOTORS: 'tatamotors.com',
  SUNPHARMA: 'sunpharma.com',
  CIPLA: 'cipla.com',
  TITAN: 'titan.co.in',
  WIPRO: 'wipro.com',
  HCLTECH: 'hcltech.com',
  BAJFINANCE: 'bajajfinserv.in',
  BAJAJFINSV: 'bajajfinserv.in',
  MARUTI: 'marutisuzuki.com',
  AXISBANK: 'axisbank.com',
  KOTAKBANK: 'kotak.com',
  HAL: 'hal-india.co.in',
  BEL: 'bel-india.in',
  NTPC: 'ntpc.co.in',
  SUZLON: 'www.suzlon.com',
  ETERNAL: 'zomato.com',
  ZOMATO: 'zomato.com',
  PERSISTENT: 'persistent.com',
  ASIANPAINT: 'asianpaints.com',
  ULTRACEMCO: 'ultratechcement.com',
  NESTLEIND: 'nestle.in',
  ONGC: 'ongcindia.com',
  POWERGRID: 'powergrid.in',
  ADANIENT: 'adani.com',
  ADANIPORTS: 'adaniports.com',
  JSWSTEEL: 'jsw.in',
  TATASTEEL: 'tatasteel.com',
  MM: 'mahindra.com',
  DRREDDY: 'drreddys.com',
  COALINDIA: 'coalindia.in',
  INDUSINDBK: 'indusind.com',
  TECHM: 'techmahindra.com',
  HINDUNILVR: 'hul.co.in',
  BAJAJAUTO: 'bajajauto.com',
  EICHERMOT: 'eichermotors.com',
  HEROMOTOCO: 'heromotocorp.com',
  BPCL: 'bharatpetroleum.in',
  IOC: 'iocl.com',
  DIVISLAB: 'divislabs.com',
  APOLLOHOSP: 'apollohospitals.com',
  TRENT: 'trentlimited.com',
  DMART: 'dmartindia.com',
  PAYTM: 'paytm.com',
  NYKAA: 'nykaa.com',
  POLYCAB: 'polycab.com',
  DIXON: 'dixoninfo.com',
  IRCTC: 'irctc.co.in',
  COFORGE: 'coforge.com',
  KPITTECH: 'kpit.com',
  INDIGO: 'goindigo.in',
  IREDA: 'ireda.in',
  CGPOWER: 'cgglobal.com',
  TATATECH: 'tatatechnologies.com',
  VEDL: 'vedantalimited.com',
  HINDALCO: 'hindalco.com',
  GAIL: 'gailonline.com',
  BHEL: 'bhel.com',
  SAIL: 'sail.co.in',
  PNB: 'pnbindia.in',
  BANKBARODA: 'bankofbaroda.in',
  CANBK: 'canarabank.com',
  YESBANK: 'yesbank.in',
  IDFCFIRSTB: 'idfcfirstbank.com',
  IDEA: 'myvi.in',
  NHPC: 'nhpcindia.com',
  PFC: 'pfcindia.com',
  RECLTD: 'recindia.nic.in',
  DLF: 'dlf.in',
  GODREJCP: 'godrejcp.com',
  DABUR: 'dabur.com',
  MARICO: 'marico.com',
  BRITANNIA: 'britannia.co.in',
  LTIM: 'ltimindtree.com',
  MPHASIS: 'mphasis.com'
};

const PALETTE = [
  ['#2563eb', '#4338ca'],
  ['#059669', '#0f766e'],
  ['#7c3aed', '#6d28d9'],
  ['#d97706', '#ea580c'],
  ['#e11d48', '#db2777'],
  ['#0891b2', '#1d4ed8']
];

const buildSvgFallback = (symbol) => {
  const clean = String(symbol || 'STK').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const label = (clean.length <= 4 ? clean : clean.slice(0, 3)) || 'STK';
  const idx = clean.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % PALETTE.length;
  const [c1, c2] = PALETTE[idx];

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="32" fill="url(#g)"/>
  <text x="50%" y="53%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,-apple-system,sans-serif" font-weight="800" font-size="18" letter-spacing="-0.5">${label}</text>
</svg>`;

  return {
    buffer: Buffer.from(svg, 'utf8'),
    contentType: 'image/svg+xml'
  };
};

const tryFetchImage = async (url) => {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4000),
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || 'image/png';
    if (!contentType.startsWith('image/')) return null;
    const arr = await res.arrayBuffer();
    const buffer = Buffer.from(arr);
    // Reject tiny 1x1 or default 16x16 placeholder favicons (< 200 bytes)
    if (buffer.length < 200) return null;
    return { buffer, contentType };
  } catch {
    return null;
  }
};

const getStockLogo = async (symbol) => {
  const cleanSym = String(symbol || '').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'STK';
  const cached = LOGO_CACHE.get(cleanSym);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached;
  }

  const domain = COMPANY_DOMAINS[cleanSym];
  let result = null;

  if (domain) {
    const candidates = [
      `https://www.google.com/s2/favicons?domain_url=https://${domain}&sz=128`,
      ...(domain.startsWith('www.') ? [] : [`https://www.google.com/s2/favicons?domain_url=https://www.${domain}&sz=128`]),
      `https://icons.duckduckgo.com/ip3/${domain}.ico`
    ];

    for (const url of candidates) {
      result = await tryFetchImage(url);
      if (result) break;
    }
  }

  if (!result) {
    result = buildSvgFallback(cleanSym);
  }

  const entry = { ...result, ts: Date.now() };
  LOGO_CACHE.set(cleanSym, entry);
  return entry;
};

module.exports = {
  getStockLogo
};
