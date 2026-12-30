# FINVEXA

> **Smarter Finance. Better Future.**  
> Modern Stock Market Information, Investment Discovery and Broker Enquiry Platform.

---

## Important Regulatory Notice

FINVEXA is an informational, educational, and investment discovery technology platform. **FINVEXA is NOT a SEBI-registered stock broker, trading member, exchange depository participant, or SEBI-registered investment adviser (RIA).**

- **No actual stock exchange order placement.**
- **No real-money buy/sell execution.**
- **No Demat account issuance or fund custody.**
- **Buy and Sell buttons are ENQUIRY buttons only.** They connect users with authorized partner brokerages.

---

## Technology Stack

- **Frontend**: React.js 18, Vite, Tailwind CSS, Lucide React, TradingView Lightweight Charts, Axios, React Router DOM v6.
- **Backend**: Node.js, Express.js, MVC modular architecture, Helmet, Rate Limiter, Cookie Parser, bcrypt, express-validator.
- **Database**: MySQL 8.0+ with `mysql2` parameterized queries, 13 normalized tables, migration schema, seed script, and resilient development adapter.

---

## Project Structure

```text
FINVEXA/
|-- client/               # React.js Vite Frontend
|   |-- src/
|       |-- components/   # Navbar, Footer, Charts, Modals, Badges, Skeletons
|       |-- context/      # Auth, EnquiryModal, Toast contexts
|       |-- layouts/      # Dashboard and Admin layouts
|       |-- pages/        # Public, Auth, Dashboard, and Admin pages
|       |-- routes/       # React Router DOM configuration
|       |-- services/     # Axios API configuration
|
|-- server/               # Node.js Express Backend
|   |-- config/           # Database pool & resilience adapter
|   |-- controllers/      # Auth, Stock, Enquiry, Admin, User, News controllers
|   |-- middleware/       # Auth, AdminAuth, RateLimiter, ErrorHandler
|   |-- routes/           # Express REST API routes
|   |-- validators/       # Input validation schemas
|   |-- app.js            # Express application setup
|   |-- server.js         # HTTP server entry point
|
|-- database/
|   |-- schema.sql        # MySQL 13-table DDL schema
|   |-- seed.sql          # Fictional demo seed data
|
|-- docs/
|   |-- API_DOCUMENTATION.md
|   |-- ARCHITECTURE.md
|
|-- SECURITY.md
|-- README.md
```

---

## Quick Start Guide

### 1. Prerequisites
- **Node.js**: v18+ (tested on v24)
- **npm**: v9+
- **MySQL Server** (Optional for dev: in-memory resilience store activates automatically if MySQL is offline)

---

### 2. Installation Commands

#### Backend:
```bash
cd d:\FinVexa\server
npm install
```

#### Frontend:
```bash
cd d:\FinVexa\client
npm install
```

---

### 3. Database Setup (MySQL)

Ensure MySQL Server is running (e.g. `net start MySQL80` or via MySQL Workbench).
To run the migration schema and seed scripts:

```bash
cd d:\FinVexa\server
npm run seed
```

This will automatically create `finvexa_db`, execute `database/schema.sql`, and seed demo stocks, users, news, and enquiries.

---

### 4. Running the Application

Open two terminal windows:

#### Terminal 1 (Backend):
```bash
cd d:\FinVexa\server
npm start
```
*Backend will run at: `http://localhost:5000`*

#### Terminal 2 (Frontend):
```bash
cd d:\FinVexa\client
npm run dev
```
*Frontend will run at: `http://localhost:5173`*

---

## Default Demo Credentials

| Role | Email | Password |
|---|---|---|
| **Administrator** | `admin@growsmart.internal` | `GrowSmart@2026!` |
| **Demo Investor** | `investor@growsmart.demo` | `GrowSmart@2026!` |

*(One-click demo login buttons are also provided directly on the Login page for immediate testing.)*

---

## Local URLs

- **Home Page**: `http://localhost:5173/`
- **Market Screener**: `http://localhost:5173/markets`
- **Stock Details**: `http://localhost:5173/stocks/1`
- **Investor Dashboard**: `http://localhost:5173/dashboard`
- **Watchlist**: `http://localhost:5173/dashboard/watchlist`
- **My Enquiries**: `http://localhost:5173/dashboard/enquiries`
- **Admin Console**: `http://localhost:5173/admin`
- **Backend Health Check**: `http://localhost:5000/api/health`
- **CSV Enquiry Export**: `http://localhost:5000/api/admin/enquiries/export-csv`
