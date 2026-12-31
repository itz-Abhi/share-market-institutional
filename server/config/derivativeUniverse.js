/**
 * Curated NFO (Future & Options) & MCX (Commodity Options & Futures) Contract Catalog
 * Used by Markets Discovery (/markets) and Admin Trade Placement Desk (/admin/trades).
 */

const DERIVATIVE_CONTRACTS = [
  // ---- NFO FUTURES ----
  {
    code: 'NIFTY-FUT',
    symbol: 'NIFTY 50 FUT',
    name: 'NIFTY 50 Index Current Month Future',
    exchange: 'NFO',
    instrument_type: 'FUTURES',
    sector: 'Index Derivatives',
    underlying: 'NIFTY 50',
    expiry_date: '2026-12-31',
    strike_price: null,
    option_type: null,
    lot_size: 75,
    current_price: 24385.50,
    previous_close: 24240.00,
    open_interest: '1,48,20,000'
  },
  {
    code: 'BANKNIFTY-FUT',
    symbol: 'BANKNIFTY FUT',
    name: 'NIFTY Bank Index Future',
    exchange: 'NFO',
    instrument_type: 'FUTURES',
    sector: 'Index Derivatives',
    underlying: 'BANKNIFTY',
    expiry_date: '2026-12-31',
    strike_price: null,
    option_type: null,
    lot_size: 30,
    current_price: 52290.00,
    previous_close: 52365.00,
    open_interest: '32,45,000'
  },
  {
    code: 'FINNIFTY-FUT',
    symbol: 'FINNIFTY FUT',
    name: 'NIFTY Financial Services Future',
    exchange: 'NFO',
    instrument_type: 'FUTURES',
    sector: 'Index Derivatives',
    underlying: 'FINNIFTY',
    expiry_date: '2026-12-29',
    strike_price: null,
    option_type: null,
    lot_size: 65,
    current_price: 23940.25,
    previous_close: 23810.00,
    open_interest: '14,80,000'
  },
  {
    code: 'RELIANCE-FUT',
    symbol: 'RELIANCE FUT',
    name: 'Reliance Industries Equity Future',
    exchange: 'NFO',
    instrument_type: 'FUTURES',
    sector: 'Stock Derivatives',
    underlying: 'RELIANCE',
    expiry_date: '2026-12-31',
    strike_price: null,
    option_type: null,
    lot_size: 500,
    current_price: 1354.80,
    previous_close: 1368.50,
    open_interest: '4,12,60,000'
  },
  {
    code: 'HDFCBANK-FUT',
    symbol: 'HDFCBANK FUT',
    name: 'HDFC Bank Equity Future',
    exchange: 'NFO',
    instrument_type: 'FUTURES',
    sector: 'Stock Derivatives',
    underlying: 'HDFCBANK',
    expiry_date: '2026-12-31',
    strike_price: null,
    option_type: null,
    lot_size: 550,
    current_price: 859.20,
    previous_close: 867.90,
    open_interest: '8,45,10,000'
  },

  // ---- NFO OPTIONS (CE / PE) ----
  {
    code: 'NIFTY-24500-CE',
    symbol: 'NIFTY 24500 CE',
    name: 'NIFTY 50 24500 Call Option',
    exchange: 'NFO',
    instrument_type: 'OPTIONS',
    sector: 'Index Derivatives',
    underlying: 'NIFTY 50',
    expiry_date: '2026-12-31',
    strike_price: 24500,
    option_type: 'CE',
    lot_size: 75,
    current_price: 196.00,
    previous_close: 172.40,
    open_interest: '74,20,500'
  },
  {
    code: 'NIFTY-24200-PE',
    symbol: 'NIFTY 24200 PE',
    name: 'NIFTY 50 24200 Put Option',
    exchange: 'NFO',
    instrument_type: 'OPTIONS',
    sector: 'Index Derivatives',
    underlying: 'NIFTY 50',
    expiry_date: '2026-12-31',
    strike_price: 24200,
    option_type: 'PE',
    lot_size: 75,
    current_price: 148.50,
    previous_close: 168.00,
    open_interest: '89,15,000'
  },
  {
    code: 'BANKNIFTY-52500-CE',
    symbol: 'BANKNIFTY 52500 CE',
    name: 'BANKNIFTY 52500 Call Option',
    exchange: 'NFO',
    instrument_type: 'OPTIONS',
    sector: 'Index Derivatives',
    underlying: 'BANKNIFTY',
    expiry_date: '2026-12-31',
    strike_price: 52500,
    option_type: 'CE',
    lot_size: 30,
    current_price: 412.25,
    previous_close: 438.00,
    open_interest: '21,60,000'
  },
  {
    code: 'BANKNIFTY-52000-PE',
    symbol: 'BANKNIFTY 52000 PE',
    name: 'BANKNIFTY 52000 Put Option',
    exchange: 'NFO',
    instrument_type: 'OPTIONS',
    sector: 'Index Derivatives',
    underlying: 'BANKNIFTY',
    expiry_date: '2026-12-31',
    strike_price: 52000,
    option_type: 'PE',
    lot_size: 30,
    current_price: 365.80,
    previous_close: 342.10,
    open_interest: '28,90,000'
  },
  {
    code: 'RELIANCE-1360-CE',
    symbol: 'RELIANCE 1360 CE',
    name: 'Reliance Industries 1360 Call Option',
    exchange: 'NFO',
    instrument_type: 'OPTIONS',
    sector: 'Stock Derivatives',
    underlying: 'RELIANCE',
    expiry_date: '2026-12-31',
    strike_price: 1360,
    option_type: 'CE',
    lot_size: 500,
    current_price: 28.40,
    previous_close: 33.10,
    open_interest: '38,40,000'
  },

  // ---- MCX COMMODITY FUTURES ----
  {
    code: 'MCX-GOLD-FUT',
    symbol: 'GOLD FUT',
    name: 'MCX Gold Standard (1 Kg) Future',
    exchange: 'MCX',
    instrument_type: 'FUTURES',
    sector: 'MCX Bullion',
    underlying: 'GOLD',
    expiry_date: '2027-02-05',
    strike_price: null,
    option_type: null,
    lot_size: 100,
    current_price: 77420.00,
    previous_close: 76980.00,
    open_interest: '14,650'
  },
  {
    code: 'MCX-GOLDM-FUT',
    symbol: 'GOLDM FUT',
    name: 'MCX Gold Mini (100 Gm) Future',
    exchange: 'MCX',
    instrument_type: 'FUTURES',
    sector: 'MCX Bullion',
    underlying: 'GOLDM',
    expiry_date: '2027-01-05',
    strike_price: null,
    option_type: null,
    lot_size: 10,
    current_price: 77350.00,
    previous_close: 76910.00,
    open_interest: '22,400'
  },
  {
    code: 'MCX-SILVER-FUT',
    symbol: 'SILVER FUT',
    name: 'MCX Silver (30 Kg) Future',
    exchange: 'MCX',
    instrument_type: 'FUTURES',
    sector: 'MCX Bullion',
    underlying: 'SILVER',
    expiry_date: '2027-03-05',
    strike_price: null,
    option_type: null,
    lot_size: 30,
    current_price: 91850.00,
    previous_close: 91120.00,
    open_interest: '24,180'
  },
  {
    code: 'MCX-CRUDEOIL-FUT',
    symbol: 'CRUDEOIL FUT',
    name: 'MCX Crude Oil (100 BBL) Future',
    exchange: 'MCX',
    instrument_type: 'FUTURES',
    sector: 'MCX Energy',
    underlying: 'CRUDEOIL',
    expiry_date: '2026-12-19',
    strike_price: null,
    option_type: null,
    lot_size: 100,
    current_price: 6185.00,
    previous_close: 6110.00,
    open_interest: '18,920'
  },
  {
    code: 'MCX-NATURALGAS-FUT',
    symbol: 'NATURALGAS FUT',
    name: 'MCX Natural Gas (1250 mmBtu) Future',
    exchange: 'MCX',
    instrument_type: 'FUTURES',
    sector: 'MCX Energy',
    underlying: 'NATURALGAS',
    expiry_date: '2026-12-26',
    strike_price: null,
    option_type: null,
    lot_size: 1250,
    current_price: 254.60,
    previous_close: 259.10,
    open_interest: '31,400'
  },
  {
    code: 'MCX-COPPER-FUT',
    symbol: 'COPPER FUT',
    name: 'MCX Copper (2500 Kg) Future',
    exchange: 'MCX',
    instrument_type: 'FUTURES',
    sector: 'MCX Base Metals',
    underlying: 'COPPER',
    expiry_date: '2026-12-31',
    strike_price: null,
    option_type: null,
    lot_size: 2500,
    current_price: 824.50,
    previous_close: 819.20,
    open_interest: '11,250'
  },

  // ---- MCX COMMODITY OPTIONS (CE / PE) ----
  {
    code: 'MCX-GOLDM-78000-CE',
    symbol: 'GOLDM 78000 CE',
    name: 'MCX Gold Mini 78000 Call Option',
    exchange: 'MCX',
    instrument_type: 'OPTIONS',
    sector: 'MCX Bullion',
    underlying: 'GOLDM',
    expiry_date: '2026-12-24',
    strike_price: 78000,
    option_type: 'CE',
    lot_size: 10,
    current_price: 945.00,
    previous_close: 815.00,
    open_interest: '8,420'
  },
  {
    code: 'MCX-GOLDM-77000-PE',
    symbol: 'GOLDM 77000 PE',
    name: 'MCX Gold Mini 77000 Put Option',
    exchange: 'MCX',
    instrument_type: 'OPTIONS',
    sector: 'MCX Bullion',
    underlying: 'GOLDM',
    expiry_date: '2026-12-24',
    strike_price: 77000,
    option_type: 'PE',
    lot_size: 10,
    current_price: 780.00,
    previous_close: 890.00,
    open_interest: '6,910'
  },
  {
    code: 'MCX-CRUDEOIL-6200-CE',
    symbol: 'CRUDEOIL 6200 CE',
    name: 'MCX Crude Oil 6200 Call Option',
    exchange: 'MCX',
    instrument_type: 'OPTIONS',
    sector: 'MCX Energy',
    underlying: 'CRUDEOIL',
    expiry_date: '2026-12-19',
    strike_price: 6200,
    option_type: 'CE',
    lot_size: 100,
    current_price: 162.50,
    previous_close: 145.00,
    open_interest: '15,300'
  },
  {
    code: 'MCX-CRUDEOIL-6000-PE',
    symbol: 'CRUDEOIL 6000 PE',
    name: 'MCX Crude Oil 6000 Put Option',
    exchange: 'MCX',
    instrument_type: 'OPTIONS',
    sector: 'MCX Energy',
    underlying: 'CRUDEOIL',
    expiry_date: '2026-12-19',
    strike_price: 6000,
    option_type: 'PE',
    lot_size: 100,
    current_price: 118.00,
    previous_close: 136.50,
    open_interest: '19,840'
  },
  {
    code: 'MCX-SILVERM-92000-CE',
    symbol: 'SILVERM 92000 CE',
    name: 'MCX Silver Mini 92000 Call Option',
    exchange: 'MCX',
    instrument_type: 'OPTIONS',
    sector: 'MCX Bullion',
    underlying: 'SILVERM',
    expiry_date: '2026-12-24',
    strike_price: 92000,
    option_type: 'CE',
    lot_size: 5,
    current_price: 1640.00,
    previous_close: 1480.00,
    open_interest: '5,120'
  },
  {
    code: 'MCX-NATURALGAS-260-CE',
    symbol: 'NATURALGAS 260 CE',
    name: 'MCX Natural Gas 260 Call Option',
    exchange: 'MCX',
    instrument_type: 'OPTIONS',
    sector: 'MCX Energy',
    underlying: 'NATURALGAS',
    expiry_date: '2026-12-23',
    strike_price: 260,
    option_type: 'CE',
    lot_size: 1250,
    current_price: 12.40,
    previous_close: 14.10,
    open_interest: '14,750'
  },
  // ---- ADDITIONAL POPULAR NFO FUTURES & OPTIONS ----
  {
    code: 'MIDCPNIFTY-FUT',
    symbol: 'MIDCPNIFTY FUT',
    name: 'NIFTY Midcap Select Index Future',
    exchange: 'NFO',
    instrument_type: 'FUTURES',
    sector: 'Index Derivatives',
    underlying: 'MIDCPNIFTY',
    expiry_date: '2026-12-31',
    strike_price: null,
    option_type: null,
    lot_size: 50,
    current_price: 12680.00,
    previous_close: 12595.00,
    open_interest: '19,40,000'
  },
  {
    code: 'TCS-FUT',
    symbol: 'TCS FUT',
    name: 'Tata Consultancy Services Future',
    exchange: 'NFO',
    instrument_type: 'FUTURES',
    sector: 'Stock Derivatives',
    underlying: 'TCS',
    expiry_date: '2026-12-31',
    strike_price: null,
    option_type: null,
    lot_size: 175,
    current_price: 4135.50,
    previous_close: 4160.00,
    open_interest: '1,24,50,000'
  },
  {
    code: 'INFY-FUT',
    symbol: 'INFY FUT',
    name: 'Infosys Limited Equity Future',
    exchange: 'NFO',
    instrument_type: 'FUTURES',
    sector: 'Stock Derivatives',
    underlying: 'INFY',
    expiry_date: '2026-12-31',
    strike_price: null,
    option_type: null,
    lot_size: 400,
    current_price: 1862.40,
    previous_close: 1845.10,
    open_interest: '3,18,20,000'
  },
  {
    code: 'SBIN-FUT',
    symbol: 'SBIN FUT',
    name: 'State Bank of India Equity Future',
    exchange: 'NFO',
    instrument_type: 'FUTURES',
    sector: 'Stock Derivatives',
    underlying: 'SBIN',
    expiry_date: '2026-12-31',
    strike_price: null,
    option_type: null,
    lot_size: 750,
    current_price: 834.25,
    previous_close: 826.90,
    open_interest: '9,65,00,000'
  },
  {
    code: 'ICICIBANK-FUT',
    symbol: 'ICICIBANK FUT',
    name: 'ICICI Bank Equity Future',
    exchange: 'NFO',
    instrument_type: 'FUTURES',
    sector: 'Stock Derivatives',
    underlying: 'ICICIBANK',
    expiry_date: '2026-12-31',
    strike_price: null,
    option_type: null,
    lot_size: 700,
    current_price: 1294.60,
    previous_close: 1281.40,
    open_interest: '6,82,10,000'
  },
  {
    code: 'BANKNIFTY-52500-CE',
    symbol: 'BANKNIFTY 52500 CE',
    name: 'BANKNIFTY 52500 Call Option',
    exchange: 'NFO',
    instrument_type: 'OPTIONS',
    sector: 'Index Derivatives',
    underlying: 'BANKNIFTY',
    expiry_date: '2026-12-31',
    strike_price: 52500,
    option_type: 'CE',
    lot_size: 30,
    current_price: 385.40,
    previous_close: 342.10,
    open_interest: '42,10,000'
  },
  {
    code: 'BANKNIFTY-52000-PE',
    symbol: 'BANKNIFTY 52000 PE',
    name: 'BANKNIFTY 52000 Put Option',
    exchange: 'NFO',
    instrument_type: 'OPTIONS',
    sector: 'Index Derivatives',
    underlying: 'BANKNIFTY',
    expiry_date: '2026-12-31',
    strike_price: 52000,
    option_type: 'PE',
    lot_size: 30,
    current_price: 298.75,
    previous_close: 325.00,
    open_interest: '38,90,000'
  },
  {
    code: 'FINNIFTY-24000-CE',
    symbol: 'FINNIFTY 24000 CE',
    name: 'FINNIFTY 24000 Call Option',
    exchange: 'NFO',
    instrument_type: 'OPTIONS',
    sector: 'Index Derivatives',
    underlying: 'FINNIFTY',
    expiry_date: '2026-12-29',
    strike_price: 24000,
    option_type: 'CE',
    lot_size: 65,
    current_price: 142.30,
    previous_close: 129.80,
    open_interest: '18,60,000'
  },
  {
    code: 'RELIANCE-1360-CE',
    symbol: 'RELIANCE 1360 CE',
    name: 'Reliance Industries 1360 Call Option',
    exchange: 'NFO',
    instrument_type: 'OPTIONS',
    sector: 'Stock Derivatives',
    underlying: 'RELIANCE',
    expiry_date: '2026-12-31',
    strike_price: 1360,
    option_type: 'CE',
    lot_size: 500,
    current_price: 28.90,
    previous_close: 31.40,
    open_interest: '64,20,000'
  },
  {
    code: 'SBIN-840-CE',
    symbol: 'SBIN 840 CE',
    name: 'State Bank of India 840 Call Option',
    exchange: 'NFO',
    instrument_type: 'OPTIONS',
    sector: 'Stock Derivatives',
    underlying: 'SBIN',
    expiry_date: '2026-12-31',
    strike_price: 840,
    option_type: 'CE',
    lot_size: 750,
    current_price: 19.45,
    previous_close: 16.80,
    open_interest: '1,12,40,000'
  },
  // ---- ADDITIONAL POPULAR MCX FUTURES & OPTIONS ----
  {
    code: 'ALUMINIUM-FUT',
    symbol: 'ALUMINIUM FUT',
    name: 'MCX Aluminium Mini Future',
    exchange: 'MCX',
    instrument_type: 'FUTURES',
    sector: 'Base Metals',
    underlying: 'ALUMINIUM',
    expiry_date: '2026-12-31',
    strike_price: null,
    option_type: null,
    lot_size: 1000,
    current_price: 241.80,
    previous_close: 239.50,
    open_interest: '4,820'
  },
  {
    code: 'LEAD-FUT',
    symbol: 'LEAD FUT',
    name: 'MCX Lead Mini Future',
    exchange: 'MCX',
    instrument_type: 'FUTURES',
    sector: 'Base Metals',
    underlying: 'LEAD',
    expiry_date: '2026-12-31',
    strike_price: null,
    option_type: null,
    lot_size: 1000,
    current_price: 184.60,
    previous_close: 185.10,
    open_interest: '3,190'
  },
  {
    code: 'GOLD-78500-PE',
    symbol: 'GOLD 78500 PE',
    name: 'MCX Gold 78500 Put Option',
    exchange: 'MCX',
    instrument_type: 'OPTIONS',
    sector: 'Precious Metals',
    underlying: 'GOLD',
    expiry_date: '2026-12-26',
    strike_price: 78500,
    option_type: 'PE',
    lot_size: 100,
    current_price: 920.00,
    previous_close: 985.50,
    open_interest: '8,450'
  },
  {
    code: 'SILVER-93000-CE',
    symbol: 'SILVER 93000 CE',
    name: 'MCX Silver 93000 Call Option',
    exchange: 'MCX',
    instrument_type: 'OPTIONS',
    sector: 'Precious Metals',
    underlying: 'SILVER',
    expiry_date: '2026-12-26',
    strike_price: 93000,
    option_type: 'CE',
    lot_size: 30,
    current_price: 1640.00,
    previous_close: 1490.00,
    open_interest: '6,120'
  },
  {
    code: 'CRUDEOIL-6300-PE',
    symbol: 'CRUDEOIL 6300 PE',
    name: 'MCX Crude Oil 6300 Put Option',
    exchange: 'MCX',
    instrument_type: 'OPTIONS',
    sector: 'Energy',
    underlying: 'CRUDEOIL',
    expiry_date: '2026-12-19',
    strike_price: 6300,
    option_type: 'PE',
    lot_size: 100,
    current_price: 158.40,
    previous_close: 172.00,
    open_interest: '21,300'
  },
  {
    code: 'NATURALGAS-270-PE',
    symbol: 'NATURALGAS 270 PE',
    name: 'MCX Natural Gas 270 Put Option',
    exchange: 'MCX',
    instrument_type: 'OPTIONS',
    sector: 'Energy',
    underlying: 'NATURALGAS',
    expiry_date: '2026-12-24',
    strike_price: 270,
    option_type: 'PE',
    lot_size: 1250,
    current_price: 10.85,
    previous_close: 9.60,
    open_interest: '13,900'
  }
];

const DERIVATIVE_UNDERLYING_YAHOO = {
  'NIFTY 50': { yahooSymbol: '^NSEI', streamKey: 'NIFTY50', unitScale: 1, isUsdCommodity: false, step: 50, futPremiumPct: 0.0025 },
  NIFTY: { yahooSymbol: '^NSEI', streamKey: 'NIFTY50', unitScale: 1, isUsdCommodity: false, step: 50, futPremiumPct: 0.0025 },
  BANKNIFTY: { yahooSymbol: '^NSEBANK', streamKey: 'BANKNIFTY', unitScale: 1, isUsdCommodity: false, step: 100, futPremiumPct: 0.0028 },
  FINNIFTY: { yahooSymbol: 'NIFTY_FIN_SERVICE.NS', streamKey: 'FINNIFTY', unitScale: 1, isUsdCommodity: false, step: 50, futPremiumPct: 0.0025 },
  MIDCPNIFTY: { yahooSymbol: 'NIFTY_MID_SELECT.NS', streamKey: 'MIDCPNIFTY', unitScale: 1, isUsdCommodity: false, step: 25, futPremiumPct: 0.0025 },
  RELIANCE: { yahooSymbol: 'RELIANCE.NS', streamKey: 'RELIANCE', unitScale: 1, isUsdCommodity: false, step: 20, futPremiumPct: 0.003 },
  HDFCBANK: { yahooSymbol: 'HDFCBANK.NS', streamKey: 'HDFCBANK', unitScale: 1, isUsdCommodity: false, step: 10, futPremiumPct: 0.003 },
  TCS: { yahooSymbol: 'TCS.NS', streamKey: 'TCS', unitScale: 1, isUsdCommodity: false, step: 50, futPremiumPct: 0.003 },
  INFY: { yahooSymbol: 'INFY.NS', streamKey: 'INFY', unitScale: 1, isUsdCommodity: false, step: 20, futPremiumPct: 0.003 },
  SBIN: { yahooSymbol: 'SBIN.NS', streamKey: 'SBIN', unitScale: 1, isUsdCommodity: false, step: 10, futPremiumPct: 0.003 },
  ICICIBANK: { yahooSymbol: 'ICICIBANK.NS', streamKey: 'ICICIBANK', unitScale: 1, isUsdCommodity: false, step: 20, futPremiumPct: 0.003 },
  GOLD: { yahooSymbol: 'GC=F', streamKey: 'MCX_GOLD', unitScale: 10 / 31.1034768, isUsdCommodity: true, step: 500, futPremiumPct: 0.001 },
  GOLDM: { yahooSymbol: 'GC=F', streamKey: 'MCX_GOLD', unitScale: 10 / 31.1034768, isUsdCommodity: true, step: 500, futPremiumPct: 0.001 },
  SILVER: { yahooSymbol: 'SI=F', streamKey: 'MCX_SILVER', unitScale: 1000 / 31.1034768, isUsdCommodity: true, step: 1000, futPremiumPct: 0.001 },
  SILVERM: { yahooSymbol: 'SI=F', streamKey: 'MCX_SILVER', unitScale: 1000 / 31.1034768, isUsdCommodity: true, step: 1000, futPremiumPct: 0.001 },
  CRUDEOIL: { yahooSymbol: 'CL=F', streamKey: 'MCX_CRUDEOIL', unitScale: 1, isUsdCommodity: true, step: 100, futPremiumPct: 0.0015 },
  NATURALGAS: { yahooSymbol: 'NG=F', streamKey: 'MCX_NATURALGAS', unitScale: 1, isUsdCommodity: true, step: 10, futPremiumPct: 0.0015 },
  COPPER: { yahooSymbol: 'HG=F', streamKey: 'MCX_COPPER', unitScale: 2.20462, isUsdCommodity: true, step: 10, futPremiumPct: 0.001 },
  ALUMINIUM: { yahooSymbol: 'ALI=F', streamKey: 'MCX_ALUMINIUM', unitScale: 1 / 1000, isUsdCommodity: true, step: 5, futPremiumPct: 0.001 }
};

function computeOptionPremium(spot, strike, optionType, step = 50, isMcx = false) {
  const s = Number(spot);
  const k = Number(strike);
  if (!Number.isFinite(s) || s <= 0 || !Number.isFinite(k) || k <= 0) return 0;
  const timeValueAtAtm = Math.max(2, s * (isMcx ? 0.012 : 0.0085));
  const distRatio = Math.abs(k - s) / Math.max(s * 0.03, step || 10);
  const timeValue = Math.max(0.5, timeValueAtAtm * Math.exp(-distRatio * 0.85));
  const intrinsic = optionType === 'CE' ? Math.max(0, s - k) : Math.max(0, k - s);
  return Math.max(0.5, Math.round((intrinsic + timeValue) * 100) / 100);
}

function getDerivativeContracts({ exchange, instrument_type, search } = {}) {
  const seenCodes = new Set();
  let list = [];
  for (const item of DERIVATIVE_CONTRACTS) {
    if (seenCodes.has(item.code)) continue;
    seenCodes.add(item.code);
    const meta = DERIVATIVE_UNDERLYING_YAHOO[String(item.underlying || '').toUpperCase()] || null;
    const day_change = Math.round((item.current_price - item.previous_close) * 100) / 100;
    const day_change_percent =
      item.previous_close > 0 ? Math.round((day_change / item.previous_close) * 10000) / 100 : 0;
    list.push({
      ...item,
      stream_key: meta?.streamKey || null,
      unit_scale: meta?.unitScale || 1,
      is_usd_commodity: Boolean(meta?.isUsdCommodity),
      strike_step: meta?.step || 50,
      fut_premium_pct: meta?.futPremiumPct || 0.0025,
      day_change,
      day_change_percent
    });
  }

  if (exchange && exchange !== 'ALL') {
    const ex = String(exchange).toUpperCase();
    list = list.filter((c) => c.exchange === ex);
  }
  if (instrument_type && instrument_type !== 'ALL') {
    const it = String(instrument_type).toUpperCase();
    list = list.filter((c) => c.instrument_type === it);
  }
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    list = list.filter(
      (c) =>
        c.symbol.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.underlying.toLowerCase().includes(q) ||
        c.sector.toLowerCase().includes(q)
    );
  }
  return list;
}

function getNextMonthlyExpiry(referenceDate = new Date()) {
  const ref = new Date(referenceDate);
  const lastThursdayOfMonth = (year, month) => {
    const d = new Date(Date.UTC(year, month + 1, 0));
    const day = d.getUTCDay(); // 0=Sun..4=Thu..6=Sat
    const diff = (day - 4 + 7) % 7;
    d.setUTCDate(d.getUTCDate() - diff);
    return d;
  };
  let expiry = lastThursdayOfMonth(ref.getUTCFullYear(), ref.getUTCMonth());
  const todayUtc = Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), ref.getUTCDate());
  if (expiry.getTime() < todayUtc) {
    expiry = lastThursdayOfMonth(ref.getUTCFullYear(), ref.getUTCMonth() + 1);
  }
  return expiry.toISOString().slice(0, 10);
}

function normalizeUnderlyingKey(rawSymbol) {
  const clean = String(rawSymbol || '')
    .trim()
    .toUpperCase()
    .replace(/\.(NS|BO)$/i, '')
    .replace(/\s+/g, ' ');
  if (clean === 'NIFTY50' || clean === 'NIFTY 50') return 'NIFTY';
  if (clean === 'BANK NIFTY') return 'BANKNIFTY';
  return clean;
}

function findContractsForUnderlying(rawSymbol) {
  const target = normalizeUnderlyingKey(rawSymbol);
  if (!target) return [];
  return DERIVATIVE_CONTRACTS.filter((c) => {
    const underlying = normalizeUnderlyingKey(c.underlying);
    const symHead = normalizeUnderlyingKey(String(c.symbol || '').split(' ')[0]);
    return underlying === target || symHead === target;
  });
}

function getLotSizeForUnderlying(rawSymbol, fallback = null) {
  const matches = findContractsForUnderlying(rawSymbol);
  if (matches.length > 0 && Number(matches[0].lot_size) > 0) {
    return Number(matches[0].lot_size);
  }
  const clean = normalizeUnderlyingKey(rawSymbol);
  const nonDerivativeLotMap = {
    SENSEX: 10,
    BANKEX: 15,
    NIFTYNXT50: 10,
    NIFTYIT: 25,
    NIFTYAUTO: 25,
    NIFTYPHARMA: 25,
    INDIAVIX: 1
  };
  if (nonDerivativeLotMap[clean]) return nonDerivativeLotMap[clean];
  return fallback;
}

function getExpiryForUnderlying(rawSymbol) {
  const matches = findContractsForUnderlying(rawSymbol);
  if (matches.length > 0 && matches[0].expiry_date) {
    return matches[0].expiry_date;
  }
  return getNextMonthlyExpiry();
}

const INDEX_BLUEPRINTS = [
  { symbol: 'NIFTY', indexKey: 'NIFTY50', name: 'NIFTY 50', exchange: 'NFO', defaultInstrument: 'OPTIONS', step: 50, tag: 'NSE Benchmark' },
  { symbol: 'BANKNIFTY', indexKey: 'BANKNIFTY', name: 'NIFTY BANK (Bank Nifty)', exchange: 'NFO', defaultInstrument: 'OPTIONS', step: 100, tag: 'Banking Index' },
  { symbol: 'FINNIFTY', indexKey: 'FINNIFTY', name: 'NIFTY FIN SERVICE (FinNifty)', exchange: 'NFO', defaultInstrument: 'OPTIONS', step: 50, tag: 'Financials Index' },
  { symbol: 'MIDCPNIFTY', indexKey: 'MIDCPNIFTY', name: 'NIFTY MIDCAP SELECT', exchange: 'NFO', defaultInstrument: 'OPTIONS', step: 25, tag: 'Midcap Index' },
  { symbol: 'SENSEX', indexKey: 'SENSEX', name: 'BSE SENSEX', exchange: 'BSE', defaultInstrument: 'EQUITY', step: 100, tag: 'BSE Benchmark' },
  { symbol: 'BANKEX', indexKey: 'BANKEX', name: 'BSE BANKEX', exchange: 'BSE', defaultInstrument: 'EQUITY', step: 100, tag: 'BSE Banking' },
  { symbol: 'NIFTYNXT50', indexKey: 'NIFTYNXT50', name: 'NIFTY NEXT 50', exchange: 'NSE', defaultInstrument: 'EQUITY', step: 100, tag: 'Large Cap Next 50' },
  { symbol: 'NIFTYIT', indexKey: 'NIFTYIT', name: 'NIFTY IT', exchange: 'NSE', defaultInstrument: 'EQUITY', step: 100, tag: 'Sectoral IT' },
  { symbol: 'NIFTYAUTO', indexKey: 'NIFTYAUTO', name: 'NIFTY AUTO', exchange: 'NSE', defaultInstrument: 'EQUITY', step: 100, tag: 'Sectoral Auto' },
  { symbol: 'NIFTYPHARMA', indexKey: 'NIFTYPHARMA', name: 'NIFTY PHARMA', exchange: 'NSE', defaultInstrument: 'EQUITY', step: 100, tag: 'Sectoral Pharma' },
  { symbol: 'INDIAVIX', indexKey: 'INDIAVIX', name: 'INDIA VIX', exchange: 'NSE', defaultInstrument: 'EQUITY', step: null, tag: 'Volatility Index' }
];

const ETF_BLUEPRINTS = [
  { symbol: 'NIFTYBEES', name: 'Nippon India ETF Nifty 50 BeES', exchange: 'NSE', fallback_price: 271.5, tag: 'Nifty 50 ETF' },
  { symbol: 'BANKBEES', name: 'Nippon India ETF Bank BeES', exchange: 'NSE', fallback_price: 532.4, tag: 'Bank Nifty ETF' },
  { symbol: 'GOLDBEES', name: 'Nippon India ETF Gold BeES', exchange: 'NSE', fallback_price: 64.8, tag: 'Gold ETF' },
  { symbol: 'SILVERBEES', name: 'Nippon India Silver ETF', exchange: 'NSE', fallback_price: 89.2, tag: 'Silver ETF' },
  { symbol: 'JUNIORBEES', name: 'Nippon India ETF Nifty Next 50 Junior BeES', exchange: 'NSE', fallback_price: 735.0, tag: 'Nifty Next 50 ETF' },
  { symbol: 'LIQUIDBEES', name: 'Nippon India ETF Liquid BeES', exchange: 'NSE', fallback_price: 1000.0, tag: 'Liquid ETF' },
  { symbol: 'ITBEES', name: 'Nippon India ETF Nifty IT', exchange: 'NSE', fallback_price: 44.6, tag: 'IT Sector ETF' },
  { symbol: 'CPSEETF', name: 'CPSE ETF (PSU Basket)', exchange: 'NSE', fallback_price: 92.4, tag: 'PSU ETF' },
  { symbol: 'MON100', name: 'Motilal Oswal Nasdaq 100 ETF', exchange: 'NSE', fallback_price: 168.5, tag: 'US Tech ETF' },
  { symbol: 'SETFNIF50', name: 'SBI Nifty 50 ETF', exchange: 'NSE', fallback_price: 263.2, tag: 'Nifty 50 ETF' },
  { symbol: 'MOM100', name: 'Motilal Oswal Midcap 100 ETF', exchange: 'NSE', fallback_price: 58.9, tag: 'Midcap ETF' },
  { symbol: 'PHARMABEES', name: 'Nippon India Nifty Pharma ETF', exchange: 'NSE', fallback_price: 22.8, tag: 'Pharma ETF' }
];

const MUTUAL_FUND_BLUEPRINTS = [
  { symbol: 'PARAGPARIKH', name: 'Parag Parikh Flexi Cap Fund (Direct Growth)', exchange: 'NSE', current_price: 86.42, tag: 'Flexi Cap' },
  { symbol: 'HDFCMIDCAP', name: 'HDFC Mid-Cap Opportunities Fund (Direct)', exchange: 'NSE', current_price: 192.15, tag: 'Mid Cap' },
  { symbol: 'SBISMALLCAP', name: 'SBI Small Cap Fund (Direct Growth)', exchange: 'NSE', current_price: 184.6, tag: 'Small Cap' },
  { symbol: 'NIPPONSMALL', name: 'Nippon India Small Cap Fund (Direct)', exchange: 'NSE', current_price: 178.9, tag: 'Small Cap' },
  { symbol: 'ICICIPRUBLUE', name: 'ICICI Prudential Bluechip Fund (Direct)', exchange: 'NSE', current_price: 112.35, tag: 'Large Cap' },
  { symbol: 'AXISBLUECHIP', name: 'Axis Bluechip Fund (Direct Growth)', exchange: 'NSE', current_price: 64.2, tag: 'Large Cap' },
  { symbol: 'MIRAEELSS', name: 'Mirae Asset ELSS Tax Saver Fund (Direct)', exchange: 'NSE', current_price: 51.8, tag: 'ELSS Tax Saver' },
  { symbol: 'QUANTACTIVE', name: 'Quant Active Fund (Direct Growth)', exchange: 'NSE', current_price: 524.3, tag: 'Multi Cap' },
  { symbol: 'HDFCBALANCED', name: 'HDFC Balanced Advantage Fund (Direct)', exchange: 'NSE', current_price: 518.7, tag: 'Hybrid' },
  { symbol: 'UTINIFTY50', name: 'UTI Nifty 50 Index Fund (Direct Growth)', exchange: 'NSE', current_price: 168.4, tag: 'Index Fund' },
  { symbol: 'KOTAKEMERG', name: 'Kotak Emerging Equity Fund (Direct)', exchange: 'NSE', current_price: 138.75, tag: 'Mid Cap' },
  { symbol: 'MOTILALMID', name: 'Motilal Oswal Midcap Fund (Direct)', exchange: 'NSE', current_price: 108.5, tag: 'Mid Cap' }
];

const CURRENCY_BLUEPRINTS = [
  { symbol: 'USDINR FUT', name: 'US Dollar / INR Futures', exchange: 'NFO', instrument_type: 'FUTURES', lot_size: 1000, current_price: 84.85, tag: 'Currency Futures' },
  { symbol: 'USDINR 85 CE', name: 'US Dollar / INR 85 Call', exchange: 'NFO', instrument_type: 'OPTIONS', lot_size: 1000, current_price: 0.42, strike_price: 85, option_type: 'CE', tag: 'Currency Options' },
  { symbol: 'EURINR FUT', name: 'Euro / INR Futures', exchange: 'NFO', instrument_type: 'FUTURES', lot_size: 1000, current_price: 89.6, tag: 'Currency Futures' },
  { symbol: 'GBPINR FUT', name: 'British Pound / INR Futures', exchange: 'NFO', instrument_type: 'FUTURES', lot_size: 1000, current_price: 107.4, tag: 'Currency Futures' },
  { symbol: 'JPYINR FUT', name: 'Japanese Yen / INR Futures', exchange: 'NFO', instrument_type: 'FUTURES', lot_size: 1000, current_price: 55.2, tag: 'Currency Futures' }
];

function buildAdminInstrumentCatalog({ indices = [], stocks = [] } = {}) {
  const defaultExpiry = getNextMonthlyExpiry();
  const liveIndexMap = new Map(
    (indices || []).map((idx) => [String(idx.key || idx.symbol || '').toUpperCase(), idx])
  );
  const stockPriceMap = new Map(
    (stocks || []).map((s) => [String(s.symbol || '').toUpperCase(), Number(s.current_price) || 0])
  );

  const dynamicIndices = INDEX_BLUEPRINTS.map((bp) => {
    const matches = findContractsForUnderlying(bp.symbol);
    const futContract = matches.find((c) => c.instrument_type === 'FUTURES');
    const optContract = matches.find((c) => c.instrument_type === 'OPTIONS');
    const live = liveIndexMap.get(bp.indexKey) || liveIndexMap.get(bp.symbol);

    const spotPrice = Number(live?.value) || Number(futContract?.current_price) || 0;
    const lotSize = getLotSizeForUnderlying(bp.symbol, 1);
    const expiryDate = futContract?.expiry_date || optContract?.expiry_date || defaultExpiry;
    const defaultStrike = bp.step && spotPrice > 0
      ? Math.round(spotPrice / bp.step) * bp.step
      : (optContract?.strike_price || null);

    // Compute realistic ATM option premium if no exact matching contract price
    let defaultPremium = Number(optContract?.current_price) || 0;
    if (!defaultPremium && spotPrice > 0 && bp.step) {
      defaultPremium = Math.max(5, Math.round(spotPrice * 0.0075 * 100) / 100);
    } else if (!defaultPremium) {
      defaultPremium = spotPrice;
    }

    return {
      symbol: bp.symbol,
      name: bp.name,
      exchange: bp.exchange,
      defaultInstrument: bp.defaultInstrument,
      lot_size: lotSize,
      spot_price: Math.round(spotPrice * 100) / 100,
      default_strike: defaultStrike,
      default_premium: Math.round(defaultPremium * 100) / 100,
      expiry_date: expiryDate,
      data_source: live?.dataSource || (futContract ? 'CATALOG' : 'ESTIMATED'),
      tag: bp.tag
    };
  });

  const dynamicEtfs = ETF_BLUEPRINTS.map((etf) => ({
    symbol: etf.symbol,
    name: etf.name,
    exchange: etf.exchange,
    current_price: stockPriceMap.get(etf.symbol) || etf.fallback_price,
    tag: etf.tag
  }));

  const dynamicCurrency = CURRENCY_BLUEPRINTS.map((cur) => ({
    ...cur,
    expiry_date: defaultExpiry
  }));

  return {
    defaultExpiry,
    indices: dynamicIndices,
    etfs: dynamicEtfs,
    mutualFunds: MUTUAL_FUND_BLUEPRINTS,
    currency: dynamicCurrency
  };
}

module.exports = {
  DERIVATIVE_CONTRACTS,
  DERIVATIVE_UNDERLYING_YAHOO,
  computeOptionPremium,
  getDerivativeContracts,
  getNextMonthlyExpiry,
  getLotSizeForUnderlying,
  getExpiryForUnderlying,
  buildAdminInstrumentCatalog
};
