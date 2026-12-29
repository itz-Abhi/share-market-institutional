-- ==========================================================
-- FINVEXA DATABASE SCHEMA (MySQL 8.0+)
-- Modern Stock Market Information & Broker Enquiry Platform
-- ==========================================================

CREATE DATABASE IF NOT EXISTS finvexa_db
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE finvexa_db;

-- 1. ROLES TABLE
CREATE TABLE IF NOT EXISTS roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    description VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    client_code VARCHAR(30) NULL UNIQUE,
    broker_id INT NULL,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(191) NOT NULL UNIQUE,
    mobile_number VARCHAR(20) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    security_pin_hash VARCHAR(255) NOT NULL,
    total_deposit DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    total_withdrawn DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    net_profit DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    bank_name VARCHAR(120) DEFAULT '',
    bank_account_number VARCHAR(40) DEFAULT '',
    bank_ifsc VARCHAR(20) DEFAULT '',
    bank_branch VARCHAR(120) DEFAULT '',
    address VARCHAR(500) DEFAULT '',
    date_of_birth VARCHAR(20) DEFAULT '',
    pan_number VARCHAR(20) DEFAULT '',
    income_range VARCHAR(80) DEFAULT '',
    occupation VARCHAR(80) DEFAULT '',
    nominees JSON NULL,
    demat_account_no VARCHAR(30) DEFAULT '',
    bo_id VARCHAR(30) DEFAULT '',
    dp_id VARCHAR(20) DEFAULT '',
    dp_name VARCHAR(150) DEFAULT '',
    depository VARCHAR(20) DEFAULT 'CDSL',
    demat_status VARCHAR(40) DEFAULT 'Not Linked',
    aadhaar_number VARCHAR(20) DEFAULT '',
    gender VARCHAR(20) DEFAULT '',
    city VARCHAR(100) DEFAULT '',
    state VARCHAR(100) DEFAULT '',
    pincode VARCHAR(10) DEFAULT '',
    source_of_income VARCHAR(100) DEFAULT '',
    trading_experience VARCHAR(80) DEFAULT '',
    email_verified BOOLEAN DEFAULT FALSE,
    kyc_documents JSON NULL,
    status ENUM('ACTIVE', 'INACTIVE', 'SUSPENDED', 'BLOCKED') DEFAULT 'ACTIVE',
    must_change_password BOOLEAN DEFAULT FALSE,
    last_login_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_user_email (email),
    INDEX idx_user_status (status)
) ENGINE=InnoDB;

-- 3. USER_ROLES JUNCTION TABLE
CREATE TABLE IF NOT EXISTS user_roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    role_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_role (user_id, role_id),
    CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. STOCKS TABLE
CREATE TABLE IF NOT EXISTS stocks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    symbol VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    exchange VARCHAR(20) DEFAULT 'NSE',
    category ENUM('Large Cap', 'Mid Cap', 'Small Cap', 'Index', 'Sectoral') NOT NULL DEFAULT 'Large Cap',
    sector VARCHAR(100) NOT NULL,
    current_price DECIMAL(12, 2) NOT NULL,
    previous_close DECIMAL(12, 2) NOT NULL,
    day_change DECIMAL(12, 2) GENERATED ALWAYS AS (current_price - previous_close) STORED,
    day_change_percent DECIMAL(6, 2) GENERATED ALWAYS AS (
        CASE WHEN previous_close > 0 THEN ((current_price - previous_close) / previous_close) * 100 ELSE 0 END
    ) STORED,
    day_high DECIMAL(12, 2) NOT NULL,
    day_low DECIMAL(12, 2) NOT NULL,
    year_high DECIMAL(12, 2) NOT NULL,
    year_low DECIMAL(12, 2) NOT NULL,
    volume BIGINT UNSIGNED DEFAULT 0,
    market_cap VARCHAR(50) DEFAULT '0 Cr',
    pe_ratio DECIMAL(8, 2) DEFAULT 0.00,
    dividend_yield DECIMAL(6, 2) DEFAULT 0.00,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    data_source ENUM('DEMO', 'AUTHORIZED_API') DEFAULT 'DEMO',
    last_updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_stock_symbol (symbol),
    INDEX idx_stock_category (category),
    INDEX idx_stock_sector (sector),
    INDEX idx_stock_active (is_active)
) ENGINE=InnoDB;

-- 5. WATCHLISTS TABLE
CREATE TABLE IF NOT EXISTS watchlists (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(100) DEFAULT 'My Watchlist',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_watchlists_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX idx_watchlist_user (user_id)
) ENGINE=InnoDB;

-- 6. WATCHLIST_ITEMS TABLE
CREATE TABLE IF NOT EXISTS watchlist_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    watchlist_id INT NOT NULL,
    stock_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_watchlist_stock (watchlist_id, stock_id),
    CONSTRAINT fk_watchlist_items_watchlist FOREIGN KEY (watchlist_id) REFERENCES watchlists (id) ON DELETE CASCADE,
    CONSTRAINT fk_watchlist_items_stock FOREIGN KEY (stock_id) REFERENCES stocks (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. ENQUIRIES TABLE (Core Broker Enquiry Workflow)
CREATE TABLE IF NOT EXISTS enquiries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    reference_id VARCHAR(50) NOT NULL UNIQUE,
    user_id INT NULL,
    stock_id INT NOT NULL,
    enquiry_type ENUM('BUY', 'SELL') NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(191) NOT NULL,
    mobile_number VARCHAR(20) NOT NULL,
    quantity INT UNSIGNED NULL DEFAULT 0,
    message TEXT,
    consent_given BOOLEAN NOT NULL DEFAULT TRUE,
    status ENUM('NEW', 'CONTACTED', 'CLOSED') NOT NULL DEFAULT 'NEW',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_enquiries_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_enquiries_stock FOREIGN KEY (stock_id) REFERENCES stocks (id) ON DELETE RESTRICT,
    INDEX idx_enquiry_reference (reference_id),
    INDEX idx_enquiry_status (status),
    INDEX idx_enquiry_user (user_id),
    INDEX idx_enquiry_created (created_at)
) ENGINE=InnoDB;

-- 8. ENQUIRY_NOTES TABLE (Internal Admin Notes)
CREATE TABLE IF NOT EXISTS enquiry_notes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    enquiry_id INT NOT NULL,
    admin_id INT NOT NULL,
    note TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_enquiry_notes_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE CASCADE,
    CONSTRAINT fk_enquiry_notes_admin FOREIGN KEY (admin_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX idx_notes_enquiry (enquiry_id)
) ENGINE=InnoDB;

-- 9. CONTACT_MESSAGES TABLE
CREATE TABLE IF NOT EXISTS contact_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(191) NOT NULL,
    mobile_number VARCHAR(20),
    subject VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    consent_given BOOLEAN NOT NULL DEFAULT TRUE,
    status ENUM('NEW', 'IN_REVIEW', 'RESOLVED') DEFAULT 'NEW',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_contact_status (status)
) ENGINE=InnoDB;

-- 10. NEWS_ARTICLES TABLE
CREATE TABLE IF NOT EXISTS news_articles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(300) NOT NULL,
    summary TEXT NOT NULL,
    content TEXT,
    source_name VARCHAR(100) DEFAULT 'FinVexa Research',
    source_url VARCHAR(500),
    category VARCHAR(50) DEFAULT 'Market News',
    is_demo BOOLEAN DEFAULT TRUE,
    published_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_news_published (published_at)
) ENGINE=InnoDB;

-- 11. ANNOUNCEMENTS TABLE
CREATE TABLE IF NOT EXISTS announcements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    badge_type ENUM('INFO', 'ALERT', 'UPDATE') DEFAULT 'INFO',
    is_active BOOLEAN DEFAULT TRUE,
    priority INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_announcements_active (is_active)
) ENGINE=InnoDB;

-- 12. ADMIN_ACTIVITY_LOGS TABLE
CREATE TABLE IF NOT EXISTS admin_activity_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    admin_id INT NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(50),
    details TEXT,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_admin_logs_admin FOREIGN KEY (admin_id) REFERENCES users (id) ON DELETE SET NULL,
    INDEX idx_admin_logs_action (action),
    INDEX idx_admin_logs_created (created_at)
) ENGINE=InnoDB;

-- 13. PASSWORD_RESET_TOKENS TABLE
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    expires_at DATETIME NOT NULL,
    is_used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_reset_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX idx_reset_token_hash (token_hash),
    INDEX idx_reset_expires (expires_at)
) ENGINE=InnoDB;

-- 14. FUND_TRANSACTIONS TABLE (Client PayIn / Payout Requests & Admin Entries)
CREATE TABLE IF NOT EXISTS fund_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    reference_id VARCHAR(40) NOT NULL UNIQUE,
    user_id INT NOT NULL,
    txn_type ENUM('PAYIN', 'PAYOUT') NOT NULL,
    amount DECIMAL(14, 2) NOT NULL,
    payment_method VARCHAR(60) DEFAULT 'BANK_TRANSFER',
    utr_reference VARCHAR(100) DEFAULT '',
    bank_account_snapshot VARCHAR(120) DEFAULT '',
    initiated_by ENUM('CLIENT_REQUEST', 'ADMIN_DIRECT') NOT NULL DEFAULT 'CLIENT_REQUEST',
    status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    user_note TEXT NULL,
    admin_note TEXT NULL,
    processed_by INT NULL,
    processed_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_fund_txn_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_fund_txn_admin FOREIGN KEY (processed_by) REFERENCES users (id) ON DELETE SET NULL,
    INDEX idx_fund_txn_user (user_id),
    INDEX idx_fund_txn_status (status),
    INDEX idx_fund_txn_type (txn_type),
    INDEX idx_fund_txn_created (created_at)
) ENGINE=InnoDB;

-- 15. CLIENT_TRADES TABLE (Admin-Placed Trades: Equity, NFO F&O, MCX Options & Futures)
CREATE TABLE IF NOT EXISTS client_trades (
    id INT AUTO_INCREMENT PRIMARY KEY,
    trade_ref VARCHAR(40) NOT NULL UNIQUE,
    user_id INT NOT NULL,
    exchange ENUM('NSE', 'BSE', 'NFO', 'MCX') NOT NULL DEFAULT 'NSE',
    instrument_type ENUM('EQUITY', 'FUTURES', 'OPTIONS') NOT NULL DEFAULT 'EQUITY',
    position_type ENUM('POSITION', 'HOLDING') NOT NULL DEFAULT 'POSITION',
    symbol VARCHAR(60) NOT NULL,
    contract_name VARCHAR(160) DEFAULT '',
    expiry_date VARCHAR(20) DEFAULT '',
    strike_price DECIMAL(12, 2) NULL,
    option_type ENUM('CE', 'PE') NULL,
    side ENUM('BUY', 'SELL') NOT NULL,
    lots INT UNSIGNED NOT NULL DEFAULT 1,
    lot_size INT UNSIGNED NOT NULL DEFAULT 1,
    quantity INT UNSIGNED NOT NULL,
    entry_price DECIMAL(14, 2) NOT NULL,
    exit_price DECIMAL(14, 2) NULL,
    charges DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    realized_pnl DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    status ENUM('OPEN', 'CLOSED') NOT NULL DEFAULT 'OPEN',
    admin_note TEXT NULL,
    placed_by INT NULL,
    closed_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_client_trades_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_client_trades_admin FOREIGN KEY (placed_by) REFERENCES users (id) ON DELETE SET NULL,
    INDEX idx_client_trades_user (user_id),
    INDEX idx_client_trades_exchange (exchange),
    INDEX idx_client_trades_status (status),
    INDEX idx_client_trades_created (created_at)
) ENGINE=InnoDB;

-- 16. ADMIN OPERATIONS HUB TABLE (Promotions, Insights, Tax/Subscriptions, Bulk Email, Notifications, Support, Feedback, Closures)
CREATE TABLE IF NOT EXISTS admin_operations_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    section VARCHAR(40) NOT NULL,
    title VARCHAR(255) NOT NULL,
    subtitle VARCHAR(255) DEFAULT '',
    meta_value VARCHAR(255) DEFAULT '',
    extra_json JSON NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'ACTIVE',
    created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_admin_ops_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    INDEX idx_ops_section (section),
    INDEX idx_ops_status (status)
) ENGINE=InnoDB;

-- 17. BROKER REFERENCES TABLE (Broker ID, Mobile Number & Scoped Login Account)
CREATE TABLE IF NOT EXISTS broker_references (
    id INT AUTO_INCREMENT PRIMARY KEY,
    broker_code VARCHAR(40) NOT NULL UNIQUE,
    broker_name VARCHAR(100) NOT NULL DEFAULT '',
    mobile_number VARCHAR(20) NOT NULL,
    email VARCHAR(191) NULL,
    user_id INT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_broker_active (is_active),
    INDEX idx_broker_user (user_id)
) ENGINE=InnoDB;

-- 18. PLATFORM SETTINGS TABLE (Admin-Managed Payment, QR & Platform Config)
CREATE TABLE IF NOT EXISTS platform_settings (
    setting_key VARCHAR(80) PRIMARY KEY,
    setting_value LONGTEXT NOT NULL,
    updated_by INT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_platform_settings_admin FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB;
