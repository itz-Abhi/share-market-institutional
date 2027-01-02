const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');
const { createFallbackStocks } = require('./stockUniverse');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT, 10) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'finvexa_db',
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
};

let pool = null;
let isConnected = false;
let fallbackStore = null;

/**
 * In-memory fallback mock repository for seamless local development
 * when MySQL service is offline or not yet initialized.
 */
function initFallbackStore() {
  const bcrypt = require('bcryptjs');
  const defaultPasswordHash = bcrypt.hashSync('GrowSmart@2026!', 10);
  const defaultPinHash = bcrypt.hashSync('202600', 10);
  const investorPinHash = defaultPinHash;

  return {
    users: [
      {
        id: 1,
        client_code: 'GS-1001',
        full_name: 'GrowSmart Administrator',
        email: 'admin@growsmart.internal',
        mobile_number: '9876500001',
        password_hash: defaultPasswordHash,
        security_pin_hash: defaultPinHash,
        total_deposit: 0,
        total_withdrawn: 0,
        net_profit: 0,
        bank_name: 'ICICI Bank Ltd.',
        bank_account_number: '00040511229012',
        bank_ifsc: 'ICIC0000004',
        bank_branch: 'Nariman Point, Mumbai',
        address: 'BKC Corporate Desk, Mumbai, Maharashtra 400051',
        date_of_birth: '1990-01-15',
        pan_number: 'AAACF1234A',
        income_range: '₹25 Lakh – ₹1 Crore',
        occupation: 'Platform Administrator',
        nominees: [],
        demat_account_no: '',
        bo_id: '',
        dp_id: '',
        dp_name: '',
        depository: 'CDSL',
        demat_status: 'Not Linked',
        status: 'ACTIVE',
        must_change_password: 0,
        roles: ['ADMIN', 'USER'],
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 2,
        client_code: 'GS-1002',
        broker_id: 1,
        full_name: 'Demo Investor',
        email: 'investor@growsmart.demo',
        mobile_number: '9876500002',
        password_hash: defaultPasswordHash,
        security_pin_hash: investorPinHash,
        total_deposit: 250000,
        total_withdrawn: 45000,
        net_profit: 38450,
        bank_name: 'HDFC Bank Ltd.',
        bank_account_number: '50100482914821',
        bank_ifsc: 'HDFC0000240',
        bank_branch: 'BKC Mumbai',
        address: '402, Crest Residency, Bandra West, Mumbai, Maharashtra 400050',
        date_of_birth: '1994-08-15',
        pan_number: 'ABCDE1234F',
        income_range: '₹10 Lakh – ₹25 Lakh',
        occupation: 'Salaried Professional',
        nominees: [
          {
            id: 1,
            full_name: 'Priya Investor',
            relationship: 'Spouse',
            date_of_birth: '1996-03-22',
            allocation_percent: 100
          }
        ],
        demat_account_no: '1208160048291042',
        bo_id: '48291042',
        dp_id: '12081600',
        dp_name: 'Choice Equity Broking Pvt. Ltd.',
        depository: 'CDSL',
        demat_status: 'Active (Partner Linked)',
        status: 'ACTIVE',
        must_change_password: 0,
        roles: ['USER'],
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 3,
        client_code: 'BRK-101',
        full_name: 'Primary Execution Desk (Broker)',
        email: 'broker@growsmart.demo',
        mobile_number: '9876543210',
        password_hash: defaultPasswordHash,
        security_pin_hash: defaultPinHash,
        total_deposit: 0,
        total_withdrawn: 0,
        net_profit: 0,
        status: 'ACTIVE',
        must_change_password: 0,
        roles: ['BROKER'],
        created_at: new Date(),
        updated_at: new Date()
      }
    ],
    stocks: [
      {
        id: 1,
        symbol: 'RELIANCE',
        name: 'Reliance Industries Ltd.',
        exchange: 'NSE',
        category: 'Large Cap',
        sector: 'Energy & Conglomerate',
        current_price: 2942.50,
        previous_close: 2915.00,
        day_change: 27.50,
        day_change_percent: 0.94,
        day_high: 2960.00,
        day_low: 2908.20,
        year_high: 3024.90,
        year_low: 2220.30,
        volume: 8432100,
        market_cap: '19,90,450 Cr',
        pe_ratio: 28.4,
        dividend_yield: 0.35,
        description: 'Leading energy, petrochemicals, telecommunications, and retail conglomerate in India.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 2,
        symbol: 'TCS',
        name: 'Tata Consultancy Services Ltd.',
        exchange: 'NSE',
        category: 'Large Cap',
        sector: 'Information Technology',
        current_price: 4120.75,
        previous_close: 4165.20,
        day_change: -44.45,
        day_change_percent: -1.07,
        day_high: 4180.00,
        day_low: 4095.50,
        year_high: 4592.25,
        year_low: 3311.10,
        volume: 3125400,
        market_cap: '14,91,200 Cr',
        pe_ratio: 31.8,
        dividend_yield: 1.45,
        description: 'Global multinational information technology and IT consulting corporation.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 3,
        symbol: 'HDFCBANK',
        name: 'HDFC Bank Ltd.',
        exchange: 'NSE',
        category: 'Large Cap',
        sector: 'Banking & Finance',
        current_price: 1684.20,
        previous_close: 1662.00,
        day_change: 22.20,
        day_change_percent: 1.34,
        day_high: 1692.50,
        day_low: 1655.00,
        year_high: 1794.00,
        year_low: 1363.55,
        volume: 14205600,
        market_cap: '12,80,500 Cr',
        pe_ratio: 18.2,
        dividend_yield: 1.15,
        description: 'Largest private sector bank in India offering commercial, retail and corporate services.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 4,
        symbol: 'INFY',
        name: 'Infosys Ltd.',
        exchange: 'NSE',
        category: 'Large Cap',
        sector: 'Information Technology',
        current_price: 1845.60,
        previous_close: 1822.40,
        day_change: 23.20,
        day_change_percent: 1.27,
        day_high: 1860.00,
        day_low: 1818.00,
        year_high: 1991.45,
        year_low: 1358.35,
        volume: 6542100,
        market_cap: '7,66,100 Cr',
        pe_ratio: 27.5,
        dividend_yield: 2.10,
        description: 'Global leader in next-generation digital services, cloud and cognitive consulting.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 5,
        symbol: 'ICICIBANK',
        name: 'ICICI Bank Ltd.',
        exchange: 'NSE',
        category: 'Large Cap',
        sector: 'Banking & Finance',
        current_price: 1256.30,
        previous_close: 1248.80,
        day_change: 7.50,
        day_change_percent: 0.60,
        day_high: 1264.40,
        day_low: 1242.00,
        year_high: 1332.00,
        year_low: 912.40,
        volume: 9871200,
        market_cap: '8,82,300 Cr',
        pe_ratio: 17.6,
        dividend_yield: 0.85,
        description: 'Leading private sector bank providing comprehensive retail and institutional banking.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 6,
        symbol: 'BHARTIARTL',
        name: 'Bharti Airtel Ltd.',
        exchange: 'NSE',
        category: 'Large Cap',
        sector: 'Telecommunications',
        current_price: 1590.15,
        previous_close: 1572.50,
        day_change: 17.65,
        day_change_percent: 1.12,
        day_high: 1604.00,
        day_low: 1566.00,
        year_high: 1712.00,
        year_low: 920.00,
        volume: 5214000,
        market_cap: '9,25,800 Cr',
        pe_ratio: 62.1,
        dividend_yield: 0.50,
        description: 'Global telecommunications company operating across India, South Asia and Africa.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 7,
        symbol: 'LT',
        name: 'Larsen & Toubro Ltd.',
        exchange: 'NSE',
        category: 'Large Cap',
        sector: 'Infrastructure & Engineering',
        current_price: 3620.40,
        previous_close: 3658.00,
        day_change: -37.60,
        day_change_percent: -1.03,
        day_high: 3675.00,
        day_low: 3590.20,
        year_high: 3919.90,
        year_low: 2750.00,
        volume: 2410200,
        market_cap: '4,98,200 Cr',
        pe_ratio: 34.2,
        dividend_yield: 0.90,
        description: 'Major Indian multinational conglomerate with key operations in engineering and construction.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 8,
        symbol: 'TATAMOTORS',
        name: 'Tata Motors Ltd.',
        exchange: 'NSE',
        category: 'Large Cap',
        sector: 'Automobile',
        current_price: 948.50,
        previous_close: 932.10,
        day_change: 16.40,
        day_change_percent: 1.76,
        day_high: 955.00,
        day_low: 928.00,
        year_high: 1179.05,
        year_low: 650.00,
        volume: 11234000,
        market_cap: '3,48,900 Cr',
        pe_ratio: 10.4,
        dividend_yield: 0.65,
        description: 'Automotive manufacturing company known for commercial vehicles, passenger cars and EV solutions.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 9,
        symbol: 'SUNPHARMA',
        name: 'Sun Pharmaceutical Industries Ltd.',
        exchange: 'NSE',
        category: 'Large Cap',
        sector: 'Healthcare & Pharma',
        current_price: 1780.00,
        previous_close: 1755.20,
        day_change: 24.80,
        day_change_percent: 1.41,
        day_high: 1792.00,
        day_low: 1748.00,
        year_high: 1960.00,
        year_low: 1110.00,
        volume: 2894000,
        market_cap: '4,27,100 Cr',
        pe_ratio: 38.6,
        dividend_yield: 0.75,
        description: 'Largest specialty generic pharmaceutical company in India with strong global presence.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 10,
        symbol: 'TITAN',
        name: 'Titan Company Ltd.',
        exchange: 'NSE',
        category: 'Large Cap',
        sector: 'Consumer Goods & Luxury',
        current_price: 3415.80,
        previous_close: 3440.00,
        day_change: -24.20,
        day_change_percent: -0.70,
        day_high: 3460.00,
        day_low: 3390.00,
        year_high: 3886.95,
        year_low: 3055.00,
        volume: 1420000,
        market_cap: '3,03,200 Cr',
        pe_ratio: 88.4,
        dividend_yield: 0.32,
        description: 'Leading lifestyle brand company specializing in jewelry, watches, eyewear and accessories.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 11,
        symbol: 'POLYCAB',
        name: 'Polycab India Ltd.',
        exchange: 'NSE',
        category: 'Mid Cap',
        sector: 'Electrical Equipment',
        current_price: 6240.00,
        previous_close: 6120.00,
        day_change: 120.00,
        day_change_percent: 1.96,
        day_high: 6290.00,
        day_low: 6080.00,
        year_high: 7350.00,
        year_low: 4200.00,
        volume: 890000,
        market_cap: '93,700 Cr',
        pe_ratio: 45.2,
        dividend_yield: 0.48,
        description: 'Leading manufacturer of wires and cables and fast growing player in the FMEG space.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 12,
        symbol: 'PERSISTENT',
        name: 'Persistent Systems Ltd.',
        exchange: 'NSE',
        category: 'Mid Cap',
        sector: 'Information Technology',
        current_price: 5480.20,
        previous_close: 5390.00,
        day_change: 90.20,
        day_change_percent: 1.67,
        day_high: 5520.00,
        day_low: 5350.00,
        year_high: 5840.00,
        year_low: 3350.00,
        volume: 640000,
        market_cap: '42,100 Cr',
        pe_ratio: 52.3,
        dividend_yield: 0.70,
        description: 'Digital engineering and enterprise modernization software specialist.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 13,
        symbol: 'DIXON',
        name: 'Dixon Technologies Ltd.',
        exchange: 'NSE',
        category: 'Mid Cap',
        sector: 'Electronics Manufacturing',
        current_price: 14250.00,
        previous_close: 13980.00,
        day_change: 270.00,
        day_change_percent: 1.93,
        day_high: 14450.00,
        day_low: 13850.00,
        year_high: 15900.00,
        year_low: 5100.00,
        volume: 480000,
        market_cap: '85,400 Cr',
        pe_ratio: 115.8,
        dividend_yield: 0.08,
        description: 'Electronic manufacturing services (EMS) partner for global consumer tech brands.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 14,
        symbol: 'KAYNES',
        name: 'Kaynes Technology India Ltd.',
        exchange: 'NSE',
        category: 'Small Cap',
        sector: 'Electronics Manufacturing',
        current_price: 4850.00,
        previous_close: 4690.00,
        day_change: 160.00,
        day_change_percent: 3.41,
        day_high: 4920.00,
        day_low: 4650.00,
        year_high: 5600.00,
        year_low: 2200.00,
        volume: 340000,
        market_cap: '31,000 Cr',
        pe_ratio: 98.4,
        dividend_yield: 0.05,
        description: 'Integrated electronics manufacturing company with IoT-enabled solutions capability.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      },
      {
        id: 15,
        symbol: 'CDSL',
        name: 'Central Depository Services Ltd.',
        exchange: 'NSE',
        category: 'Mid Cap',
        sector: 'Financial Services',
        current_price: 1485.50,
        previous_close: 1460.00,
        day_change: 25.50,
        day_change_percent: 1.75,
        day_high: 1502.00,
        day_low: 1445.00,
        year_high: 1664.00,
        year_low: 850.00,
        volume: 2100000,
        market_cap: '31,040 Cr',
        pe_ratio: 58.9,
        dividend_yield: 1.28,
        description: 'Leading securities depository in India facilitating electronic holdings.',
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      }
    ],
    watchlists: [
      { id: 1, user_id: 2, stock_ids: [1, 3, 5] }
    ],
    enquiries: [
      {
        id: 1,
        reference_id: 'ENQ-202611-1001',
        user_id: 2,
        stock_id: 1,
        enquiry_type: 'BUY',
        full_name: 'Demo Investor',
        email: 'investor@growsmart.demo',
        mobile_number: '9876500002',
        quantity: 50,
        message: 'Interested in long-term accumulation of Reliance. Please have an authorized partner broker reach out.',
        consent_given: 1,
        status: 'NEW',
        created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 2 * 86400000).toISOString(),
        notes: []
      },
      {
        id: 2,
        reference_id: 'ENQ-202611-1002',
        user_id: 2,
        stock_id: 3,
        enquiry_type: 'BUY',
        full_name: 'Demo Investor',
        email: 'investor@growsmart.demo',
        mobile_number: '9876500002',
        quantity: 100,
        message: 'Seeking advisory enquiry for HDFC Bank equity tranche.',
        consent_given: 1,
        status: 'CONTACTED',
        created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 4 * 86400000).toISOString(),
        notes: [
          {
            id: 1,
            admin_id: 1,
            admin_name: 'FINVEXA Administrator',
            note: 'Spoke with investor via phone on 21st Nov. Forwarded partner broker contact details.',
            created_at: new Date(Date.now() - 4 * 86400000).toISOString()
          }
        ]
      },
      {
        id: 3,
        reference_id: 'ENQ-202611-1003',
        user_id: null,
        stock_id: 2,
        enquiry_type: 'SELL',
        full_name: 'Rajesh Sharma',
        email: 'rajesh.sharma@example.com',
        mobile_number: '+91 98111 22334',
        quantity: 25,
        message: 'Looking to reallocate IT exposure from TCS.',
        consent_given: 1,
        status: 'CLOSED',
        created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 8 * 86400000).toISOString(),
        notes: [
          {
            id: 2,
            admin_id: 1,
            admin_name: 'FINVEXA Administrator',
            note: 'Client confirmed portfolio reallocation complete with outside broker.',
            created_at: new Date(Date.now() - 8 * 86400000).toISOString()
          }
        ]
      }
    ],
    contact_messages: [
      {
        id: 1,
        full_name: 'Dr. Sunita Rao',
        email: 'sunita.rao@example.com',
        mobile_number: '+91 97234 56789',
        subject: 'Partnership as authorized research contributor',
        message: 'Hello FINVEXA team, we represent an institutional research firm interested in publishing informational market briefs on your discovery hub.',
        consent_given: 1,
        status: 'NEW',
        created_at: new Date(Date.now() - 86400000).toISOString()
      }
    ],
    news_articles: [
      {
        id: 1,
        title: 'RBI Keeps Repo Rate Steady Amid Resilient Domestic Growth Indicators',
        summary: 'Monetary policy committee projects sustained GDP momentum with cautious inflation outlook for FY27.',
        content: 'The Reserve Bank of India maintained its policy stance today, underscoring resilient domestic balance sheets, healthy credit growth in retail and infrastructure sectors, and moderate consumer price pressure.',
        source_name: 'FinVexa Research Desk',
        source_url: '#',
        category: 'Macro Economy',
        is_demo: 1,
        published_at: new Date(Date.now() - 4 * 3600000).toISOString()
      },
      {
        id: 2,
        title: 'IT Sector Witnesses Renewed Traction in Cloud and AI Infrastructure Mandates',
        summary: 'Top tier IT services enterprises report rising pipeline conversions in artificial intelligence implementations.',
        content: 'Leading technology players including TCS and Infosys have logged improved deal trajectories for cloud migrations and enterprise AI deployment across North American and European banking clients.',
        source_name: 'Market Pulse Daily',
        source_url: '#',
        category: 'Sector Trends',
        is_demo: 1,
        published_at: new Date(Date.now() - 12 * 3600000).toISOString()
      },
      {
        id: 3,
        title: 'Renewable Energy Capacity Additions Surge in High-Performance Quarter',
        summary: 'Solar and hybrid grid integration projects accelerate commercial infrastructure buildout across major states.',
        content: 'India added historic green capacity in the latest half year, spurred by utility scale solar tenders and hybrid storage guidelines that benefit engineering conglomerates.',
        source_name: 'Green Finance Review',
        source_url: '#',
        category: 'Clean Tech',
        is_demo: 1,
        published_at: new Date(Date.now() - 86400000).toISOString()
      },
      {
        id: 4,
        title: 'Automobile Sales Display Strong Premium Segment Dynamics Ahead of Festive Quarter',
        summary: 'SUV and electric mobility penetration continue double digit expansion in major metropolitan clusters.',
        content: 'Auto manufacturers reported robust dispatches for premium utility vehicles and electric models, indicating steady urban purchasing power.',
        source_name: 'Auto Financials',
        source_url: '#',
        category: 'Automobile',
        is_demo: 1,
        published_at: new Date(Date.now() - 2 * 86400000).toISOString()
      }
    ],
    announcements: [
      {
        id: 1,
        title: 'Important Regulatory Disclaimer',
        content: 'FINVEXA is an informational, educational and investment discovery portal. We are NOT a SEBI-registered broker and execute no orders.',
        badge_type: 'ALERT',
        is_active: 1,
        priority: 1,
        created_at: new Date().toISOString()
      },
      {
        id: 2,
        title: 'Platform Enhancements Active',
        content: 'Explore interactive charts, sector analytics, and streamlined broker enquiry routing across 15+ benchmark securities.',
        badge_type: 'UPDATE',
        is_active: 1,
        priority: 2,
        created_at: new Date().toISOString()
      }
    ],
    admin_activity_logs: [
      {
        id: 1,
        admin_id: 1,
        action: 'SYSTEM_INIT',
        entity_type: 'SYSTEM',
        entity_id: '0',
        details: 'Initial system seed loaded successfully.',
        ip_address: '127.0.0.1',
        created_at: new Date().toISOString()
      }
    ],
    fund_transactions: [
      {
        id: 1,
        reference_id: 'PAYIN-202601-8412',
        user_id: 2,
        txn_type: 'PAYIN',
        amount: 250000,
        payment_method: 'NEFT',
        utr_reference: 'NEFT-HDFC-88412',
        bank_account_snapshot: 'HDFC Bank Ltd. (••••4821)',
        initiated_by: 'ADMIN_DIRECT',
        status: 'APPROVED',
        user_note: 'Initial margin deposit',
        admin_note: 'Verified NEFT credit via HDFC Bank',
        processed_by: 1,
        processed_at: '2026-01-10T10:30:00.000Z',
        created_at: '2026-01-10T10:30:00.000Z',
        updated_at: '2026-01-10T10:30:00.000Z'
      },
      {
        id: 2,
        reference_id: 'PAYOUT-202608-8219',
        user_id: 2,
        txn_type: 'PAYOUT',
        amount: 45000,
        payment_method: 'IMPS',
        utr_reference: 'IMPS-HDFC-48219',
        bank_account_snapshot: 'HDFC Bank Ltd. (••••4821)',
        initiated_by: 'CLIENT_REQUEST',
        status: 'APPROVED',
        user_note: 'Partial profit withdrawal to linked HDFC bank',
        admin_note: 'Processed IMPS payout to linked account',
        processed_by: 1,
        processed_at: '2026-08-18T15:45:00.000Z',
        created_at: '2026-08-18T11:20:00.000Z',
        updated_at: '2026-08-18T15:45:00.000Z'
      }
    ],
    client_trades: [
      {
        id: 1,
        trade_ref: 'TRD-202612-7101',
        user_id: 2,
        exchange: 'MCX',
        instrument_type: 'OPTIONS',
        position_type: 'POSITION',
        symbol: 'CRUDEOIL 6200 CE',
        contract_name: 'MCX Crude Oil 6200 Call Option',
        expiry_date: '2026-12-19',
        strike_price: 6200,
        option_type: 'CE',
        side: 'BUY',
        lots: 1,
        lot_size: 100,
        quantity: 100,
        entry_price: 145,
        exit_price: 162.5,
        charges: 48,
        realized_pnl: 0,
        status: 'OPEN',
        admin_note: 'Admin-placed MCX Crude Oil Call position',
        placed_by: 1,
        closed_at: null,
        created_at: '2026-12-08T09:45:00.000Z',
        updated_at: '2026-12-08T09:45:00.000Z'
      },
      {
        id: 2,
        trade_ref: 'TRD-202612-7102',
        user_id: 2,
        exchange: 'NFO',
        instrument_type: 'OPTIONS',
        position_type: 'POSITION',
        symbol: 'NIFTY 24500 CE',
        contract_name: 'NIFTY 50 Index 24500 Call Option',
        expiry_date: '2026-12-31',
        strike_price: 24500,
        option_type: 'CE',
        side: 'BUY',
        lots: 1,
        lot_size: 75,
        quantity: 75,
        entry_price: 180,
        exit_price: 196,
        charges: 42,
        realized_pnl: 0,
        status: 'OPEN',
        admin_note: 'Admin-placed NIFTY F&O Call position',
        placed_by: 1,
        closed_at: null,
        created_at: '2026-12-08T10:15:00.000Z',
        updated_at: '2026-12-08T10:15:00.000Z'
      },
      {
        id: 3,
        trade_ref: 'TRD-202612-7103',
        user_id: 2,
        exchange: 'NSE',
        instrument_type: 'EQUITY',
        position_type: 'HOLDING',
        symbol: 'RELIANCE',
        contract_name: 'Reliance Industries Ltd. (CNC Holding)',
        expiry_date: '',
        strike_price: null,
        option_type: null,
        side: 'BUY',
        lots: 25,
        lot_size: 1,
        quantity: 25,
        entry_price: 1310,
        exit_price: 1347.3,
        charges: 35,
        realized_pnl: 0,
        status: 'OPEN',
        admin_note: 'Admin-placed long-term equity delivery holding',
        placed_by: 1,
        closed_at: null,
        created_at: '2026-12-05T11:00:00.000Z',
        updated_at: '2026-12-05T11:00:00.000Z'
      }
    ]
  };
}

async function initDatabase() {
  try {
    pool = mysql.createPool(dbConfig);
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    isConnected = true;
    console.log('[FINVEXA DB] Successfully connected to MySQL server on port', dbConfig.port);
    return pool;
  } catch (err) {
    console.warn('[FINVEXA DB] MySQL connection not currently available (' + err.message + ').');
    console.warn('[FINVEXA DB] Operating in high-resilience development mock store mode.');
    console.warn('[FINVEXA DB] To activate real MySQL: Start MySQL Service & run: npm run seed');
    isConnected = false;
    fallbackStore = initFallbackStore();
    fallbackStore.stocks = createFallbackStocks();
    return null;
  }
}

// Initialise DB pool attempt
const initPromise = initDatabase();

module.exports = {
  getPool: () => pool,
  isMySQLConnected: () => isConnected,
  whenReady: () => initPromise,
  getFallbackStore: () => {
    if (!fallbackStore) {
      fallbackStore = initFallbackStore();
      fallbackStore.stocks = createFallbackStocks();
    }
    return fallbackStore;
  },
  /**
   * Universal parameterized SQL query executor
   */
  query: async (sql, params = []) => {
    if (isConnected && pool) {
      const [rows] = await pool.execute(sql, params);
      return rows;
    }
    throw new Error('MySQL is not connected. Use data service abstractions.');
  }
};
