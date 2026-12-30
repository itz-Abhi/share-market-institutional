-- ==========================================================
-- FINVEXA SEED SCRIPT (Fictional Demo Market Data)
-- Notice: Clearly designated demo data for discovery & testing.
-- ==========================================================

USE finvexa_db;

-- SEED ROLES
INSERT INTO roles (id, name, description) VALUES
(1, 'ADMIN', 'Full administrative authority for enquiry and system management'),
(2, 'USER', 'Standard investor/user account for watchlist and broker enquiries'),
(3, 'BROKER', 'Partner Broker with scoped access to assigned clients')
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- SEED DEFAULT USERS (Password: GrowSmart@2026! | Security PIN: 2026 - hashed with bcrypt 10 rounds)
INSERT INTO users (id, client_code, full_name, email, mobile_number, password_hash, security_pin_hash, total_deposit, total_withdrawn, net_profit, bank_name, bank_account_number, bank_ifsc, bank_branch, address, date_of_birth, pan_number, income_range, occupation, nominees, demat_account_no, bo_id, dp_id, dp_name, depository, demat_status, status, must_change_password) VALUES
(1, 'FNV-1001', 'GrowSmart Administrator', 'admin@growsmart.internal', '9876500001', '$2a$10$9hrO/HXKTArXQZ4r08fBcekliTpFtLg7QEPA2tW0B1ve7iHY.AT.y', '$2a$10$zvnK5D3hjyz/kD2VinU1OOu39zgukL9SkvKawAv7xZfxVl/AYq6AG', 0.00, 0.00, 0.00, 'ICICI Bank Ltd.', '00040511229012', 'ICIC0000004', 'Nariman Point, Mumbai', 'BKC Corporate Desk, Mumbai, Maharashtra 400051', '1990-01-15', 'AAACF1234A', '₹25 Lakh – ₹1 Crore', 'Platform Administrator', '[]', '', '', '', '', 'CDSL', 'Not Linked', 'ACTIVE', FALSE),
(2, 'FNV-1002', 'Demo Investor', 'investor@growsmart.demo', '9876500002', '$2a$10$9hrO/HXKTArXQZ4r08fBcekliTpFtLg7QEPA2tW0B1ve7iHY.AT.y', '$2a$10$zvnK5D3hjyz/kD2VinU1OOu39zgukL9SkvKawAv7xZfxVl/AYq6AG', 250000.00, 45000.00, 38450.00, 'HDFC Bank Ltd.', '50100482914821', 'HDFC0000240', 'BKC Mumbai', '402, Crest Residency, Bandra West, Mumbai, Maharashtra 400050', '1994-08-15', 'ABCDE1234F', '₹10 Lakh – ₹25 Lakh', 'Salaried Professional', '[{"id":1,"full_name":"Priya Investor","relationship":"Spouse","date_of_birth":"1996-03-22","allocation_percent":100}]', '1208160048291042', '48291042', '12081600', 'Choice Equity Broking Pvt. Ltd.', 'CDSL', 'Active (Partner Linked)', 'ACTIVE', FALSE)
ON DUPLICATE KEY UPDATE
  full_name = VALUES(full_name),
  client_code = VALUES(client_code),
  password_hash = VALUES(password_hash),
  security_pin_hash = VALUES(security_pin_hash);

-- ASSIGN ROLES
INSERT INTO user_roles (user_id, role_id) VALUES
(1, 1),
(1, 2),
(2, 2)
ON DUPLICATE KEY UPDATE role_id = VALUES(role_id);

-- SEED STOCKS (Realistic fictional market records inspired by Indian financial markets)
INSERT INTO stocks (id, symbol, name, exchange, category, sector, current_price, previous_close, day_high, day_low, year_high, year_low, volume, market_cap, pe_ratio, dividend_yield, description, is_active, data_source) VALUES
(1, 'RELIANCE', 'Reliance Industries Ltd.', 'NSE', 'Large Cap', 'Energy & Conglomerate', 2942.50, 2915.00, 2960.00, 2908.20, 3024.90, 2220.30, 8432100, '19,90,450 Cr', 28.4, 0.35, 'Leading energy, petrochemicals, telecommunications, and retail conglomerate in India.', TRUE, 'DEMO'),
(2, 'TCS', 'Tata Consultancy Services Ltd.', 'NSE', 'Large Cap', 'Information Technology', 4120.75, 4165.20, 4180.00, 4095.50, 4592.25, 3311.10, 3125400, '14,91,200 Cr', 31.8, 1.45, 'Global multinational information technology and IT consulting corporation.', TRUE, 'DEMO'),
(3, 'HDFCBANK', 'HDFC Bank Ltd.', 'NSE', 'Large Cap', 'Banking & Finance', 1684.20, 1662.00, 1692.50, 1655.00, 1794.00, 1363.55, 14205600, '12,80,500 Cr', 18.2, 1.15, 'Largest private sector bank in India offering commercial, retail and corporate services.', TRUE, 'DEMO'),
(4, 'INFY', 'Infosys Ltd.', 'NSE', 'Large Cap', 'Information Technology', 1845.60, 1822.40, 1860.00, 1818.00, 1991.45, 1358.35, 6542100, '7,66,100 Cr', 27.5, 2.10, 'Global leader in next-generation digital services, cloud and cognitive consulting.', TRUE, 'DEMO'),
(5, 'ICICIBANK', 'ICICI Bank Ltd.', 'NSE', 'Large Cap', 'Banking & Finance', 1256.30, 1248.80, 1264.40, 1242.00, 1332.00, 912.40, 9871200, '8,82,300 Cr', 17.6, 0.85, 'Leading private sector bank providing comprehensive retail and institutional banking.', TRUE, 'DEMO'),
(6, 'BHARTIARTL', 'Bharti Airtel Ltd.', 'NSE', 'Large Cap', 'Telecommunications', 1590.15, 1572.50, 1604.00, 1566.00, 1712.00, 920.00, 5214000, '9,25,800 Cr', 62.1, 0.50, 'Global telecommunications company operating across India, South Asia and Africa.', TRUE, 'DEMO'),
(7, 'LT', 'Larsen & Toubro Ltd.', 'NSE', 'Large Cap', 'Infrastructure & Engineering', 3620.40, 3658.00, 3675.00, 3590.20, 3919.90, 2750.00, 2410200, '4,98,200 Cr', 34.2, 0.90, 'Major Indian multinational conglomerate with key operations in engineering, construction, and high-tech manufacturing.', TRUE, 'DEMO'),
(8, 'TATAMOTORS', 'Tata Motors Ltd.', 'NSE', 'Large Cap', 'Automobile', 948.50, 932.10, 955.00, 928.00, 1179.05, 650.00, 11234000, '3,48,900 Cr', 10.4, 0.65, 'Automotive manufacturing company known for commercial vehicles, passenger cars and EV mobility solutions.', TRUE, 'DEMO'),
(9, 'SUNPHARMA', 'Sun Pharmaceutical Industries Ltd.', 'NSE', 'Large Cap', 'Healthcare & Pharma', 1780.00, 1755.20, 1792.00, 1748.00, 1960.00, 1110.00, 2894000, '4,27,100 Cr', 38.6, 0.75, 'Largest specialty generic pharmaceutical company in India with strong global presence.', TRUE, 'DEMO'),
(10, 'TITAN', 'Titan Company Ltd.', 'NSE', 'Large Cap', 'Consumer Goods & Luxury', 3415.80, 3440.00, 3460.00, 3390.00, 3886.95, 3055.00, 1420000, '3,03,200 Cr', 88.4, 0.32, 'Leading lifestyle brand company specializing in jewelry, watches, eyewear and accessories.', TRUE, 'DEMO'),
(11, 'POLYCAB', 'Polycab India Ltd.', 'NSE', 'Mid Cap', 'Electrical Equipment', 6240.00, 6120.00, 6290.00, 6080.00, 7350.00, 4200.00, 890000, '93,700 Cr', 45.2, 0.48, 'Leading manufacturer of wires and cables and fast growing player in the FMEG space.', TRUE, 'DEMO'),
(12, 'PERSISTENT', 'Persistent Systems Ltd.', 'NSE', 'Mid Cap', 'Information Technology', 5480.20, 5390.00, 5520.00, 5350.00, 5840.00, 3350.00, 640000, '42,100 Cr', 52.3, 0.70, 'Digital engineering and enterprise modernization software specialist.', TRUE, 'DEMO'),
(13, 'DIXON', 'Dixon Technologies (India) Ltd.', 'NSE', 'Mid Cap', 'Electronics Manufacturing', 14250.00, 13980.00, 14450.00, 13850.00, 15900.00, 5100.00, 480000, '85,400 Cr', 115.8, 0.08, 'Electronic manufacturing services (EMS) partner for global consumer tech brands.', TRUE, 'DEMO'),
(14, 'KAYNES', 'Kaynes Technology India Ltd.', 'NSE', 'Small Cap', 'Electronics Manufacturing', 4850.00, 4690.00, 4920.00, 4650.00, 5600.00, 2200.00, 340000, '31,000 Cr', 98.4, 0.05, 'Integrated electronics manufacturing company with IoT-enabled solutions capability.', TRUE, 'DEMO'),
(15, 'CDSL', 'Central Depository Services (India) Ltd.', 'NSE', 'Mid Cap', 'Financial Services', 1485.50, 1460.00, 1502.00, 1445.00, 1664.00, 850.00, 2100000, '31,040 Cr', 58.9, 1.28, 'Leading securities depository in India facilitating holding and transacting of securities in electronic form.', TRUE, 'DEMO')
ON DUPLICATE KEY UPDATE name = VALUES(name), current_price = VALUES(current_price);

-- SEED SAMPLE ENQUIRIES
INSERT INTO enquiries (id, reference_id, user_id, stock_id, enquiry_type, full_name, email, mobile_number, quantity, message, consent_given, status, created_at) VALUES
(1, 'ENQ-202611-1001', 2, 1, 'BUY', 'Demo Investor', 'investor@growsmart.demo', '+91 98765 00002', 50, 'Interested in long-term accumulation of Reliance. Please have an authorized partner broker reach out.', TRUE, 'NEW', DATE_SUB(NOW(), INTERVAL 2 DAY)),
(2, 'ENQ-202611-1002', 2, 3, 'BUY', 'Demo Investor', 'investor@growsmart.demo', '+91 98765 00002', 100, 'Seeking advisory enquiry for HDFC Bank equity tranche.', TRUE, 'CONTACTED', DATE_SUB(NOW(), INTERVAL 5 DAY)),
(3, 'ENQ-202611-1003', NULL, 2, 'SELL', 'Rajesh Sharma', 'rajesh.sharma@example.com', '+91 98111 22334', 25, 'Looking to reallocate IT exposure from TCS.', TRUE, 'CLOSED', DATE_SUB(NOW(), INTERVAL 10 DAY))
ON DUPLICATE KEY UPDATE reference_id = VALUES(reference_id);

-- SEED ENQUIRY NOTES
INSERT INTO enquiry_notes (enquiry_id, admin_id, note) VALUES
(2, 1, 'Spoke with investor via phone on 21st Nov. Forwarded partner broker contact details. Client requested morning call back.'),
(3, 1, 'Client confirmed portfolio reallocation complete with outside broker. Closing enquiry ticket.')
ON DUPLICATE KEY UPDATE note = VALUES(note);

-- SEED WATCHLIST
INSERT INTO watchlists (id, user_id, name) VALUES
(1, 2, 'Core Bluechips')
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO watchlist_items (watchlist_id, stock_id) VALUES
(1, 1),
(1, 3),
(1, 5)
ON DUPLICATE KEY UPDATE stock_id = VALUES(stock_id);

-- SEED NEWS ARTICLES (DEMO)
INSERT INTO news_articles (id, title, summary, content, source_name, source_url, category, is_demo, published_at) VALUES
(1, 'RBI Keeps Repo Rate Steady Amid Resilient Domestic Growth Indicators', 'Monetary policy committee projects sustained GDP momentum with cautious inflation outlook for FY27.', 'The Reserve Bank of India maintained its policy stance today, underscoring resilient domestic balance sheets, healthy credit growth in retail and infrastructure sectors, and moderate consumer price pressure.', 'FinVexa Research Desk', '#', 'Macro Economy', TRUE, DATE_SUB(NOW(), INTERVAL 4 HOUR)),
(2, 'IT Sector Witnesses Renewed Traction in Cloud and AI Infrastructure Mandates', 'Top tier IT services enterprises report rising pipeline conversions in artificial intelligence implementations.', 'Leading technology players including TCS and Infosys have logged improved deal trajectories for cloud migrations and enterprise AI deployment across North American and European banking clients.', 'Market Pulse Daily', '#', 'Sector Trends', TRUE, DATE_SUB(NOW(), INTERVAL 12 HOUR)),
(3, 'Renewable Energy Capacity Additions Surge in High-Performance Quarter', 'Solar and hybrid grid integration projects accelerate commercial infrastructure buildout across major states.', 'India added historic green capacity in the latest half year, spurred by utility scale solar tenders and hybrid storage guidelines that benefit engineering conglomerates.', 'Green Finance Review', '#', 'Clean Tech', TRUE, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(4, 'Automobile Sales Display Strong Premium Segment Dynamics Ahead of Festive Quarter', 'SUV and electric mobility penetration continue double digit expansion in major metropolitan clusters.', 'Auto manufacturers reported robust dispatches for premium utility vehicles and electric models, indicating steady urban purchasing power.', 'Auto Financials', '#', 'Automobile', TRUE, DATE_SUB(NOW(), INTERVAL 2 DAY))
ON DUPLICATE KEY UPDATE title = VALUES(title);

-- SEED ANNOUNCEMENTS
INSERT INTO announcements (id, title, content, badge_type, is_active, priority) VALUES
(1, 'Important Regulatory Disclaimer', 'FINVEXA is an informational, educational and investment discovery portal. We are NOT a SEBI-registered broker and execute no orders.', 'ALERT', TRUE, 1),
(2, 'Platform Enhancements Active', 'Explore interactive charts, sector analytics, and streamlined broker enquiry routing across 15+ benchmark securities.', 'UPDATE', TRUE, 2)
ON DUPLICATE KEY UPDATE title = VALUES(title);

-- SEED CONTACT MESSAGES
INSERT INTO contact_messages (id, full_name, email, mobile_number, subject, message, consent_given, status) VALUES
(1, 'Dr. Sunita Rao', 'sunita.rao@example.com', '+91 97234 56789', 'Partnership as authorized research contributor', 'Hello FINVEXA team, we represent an institutional research firm interested in publishing informational market briefs on your discovery hub.', TRUE, 'NEW')
ON DUPLICATE KEY UPDATE subject = VALUES(subject);

-- SEED DEMO FUND TRANSACTIONS (Matches Demo Investor FNV-1002 ledger deposit/withdrawn)
INSERT INTO fund_transactions (id, reference_id, user_id, txn_type, amount, payment_method, utr_reference, bank_account_snapshot, initiated_by, status, user_note, admin_note, processed_by, processed_at, created_at) VALUES
(1, 'PAYIN-202601-8412', 2, 'PAYIN', 250000.00, 'NEFT', 'NEFT-HDFC-88412', 'HDFC Bank Ltd. (••••4821)', 'ADMIN_DIRECT', 'APPROVED', 'Initial margin deposit', 'Verified NEFT credit via HDFC Bank', 1, '2026-01-10 10:30:00', '2026-01-10 10:30:00'),
(2, 'PAYOUT-202608-8219', 2, 'PAYOUT', 45000.00, 'IMPS', 'IMPS-HDFC-48219', 'HDFC Bank Ltd. (••••4821)', 'CLIENT_REQUEST', 'APPROVED', 'Partial profit withdrawal to linked HDFC bank', 'Processed IMPS payout to linked account', 1, '2026-08-18 15:45:00', '2026-08-18 11:20:00')
ON DUPLICATE KEY UPDATE reference_id = VALUES(reference_id);

-- SEED DEMO ADMIN-PLACED TRADES (MCX Option, NFO Option & Equity Holding for FNV-1002)
INSERT INTO client_trades (id, trade_ref, user_id, exchange, instrument_type, position_type, symbol, contract_name, expiry_date, strike_price, option_type, side, lots, lot_size, quantity, entry_price, exit_price, charges, realized_pnl, status, admin_note, placed_by, created_at) VALUES
(1, 'TRD-202612-7101', 2, 'MCX', 'OPTIONS', 'POSITION', 'CRUDEOIL 6200 CE', 'MCX Crude Oil 6200 Call Option', '2026-12-19', 6200.00, 'CE', 'BUY', 1, 100, 100, 145.00, 162.50, 48.00, 0.00, 'OPEN', 'Admin-placed MCX Crude Oil Call position', 1, '2026-12-08 09:45:00'),
(2, 'TRD-202612-7102', 2, 'NFO', 'OPTIONS', 'POSITION', 'NIFTY 24500 CE', 'NIFTY 50 Index 24500 Call Option', '2026-12-31', 24500.00, 'CE', 'BUY', 1, 75, 75, 180.00, 196.00, 42.00, 0.00, 'OPEN', 'Admin-placed NIFTY F&O Call position', 1, '2026-12-08 10:15:00'),
(3, 'TRD-202612-7103', 2, 'NSE', 'EQUITY', 'HOLDING', 'RELIANCE', 'Reliance Industries Ltd. (CNC Holding)', '', NULL, NULL, 'BUY', 25, 1, 25, 1310.00, 1347.30, 35.00, 0.00, 'OPEN', 'Admin-placed long-term equity delivery holding', 1, '2026-12-05 11:00:00')
ON DUPLICATE KEY UPDATE trade_ref = VALUES(trade_ref);
