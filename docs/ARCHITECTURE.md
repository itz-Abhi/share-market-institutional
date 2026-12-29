# FINVEXA SYSTEM ARCHITECTURE

## 1. Architectural Philosophy

FINVEXA is engineered as a modern, decoupled full-stack platform inspired by institutional financial portals (Groww, Choice India, Zerodha). The platform is purposefully designed as an **Informational Discovery and Broker Enquiry Facilitator**, adhering strictly to regulatory non-broker boundaries.

```mermaid
flowchart TD
    Client["React.js (Vite + Tailwind CSS)\nTradingView Charts"]
    API["Express.js REST API Server\nHelmet + RateLimiter + CORS"]
    Auth["JWT + HttpOnly Cookie\nRBAC (USER / ADMIN)"]
    DB[("MySQL Database\n13 Normalized Tables")]
    BrokerNetwork["Verified Partner Broker Network\n(Independent Regulated Entities)"]

    Client -->|API Requests| API
    API -->|Authenticate| Auth
    API -->|Parameterized SQL| DB
    API -->|Enquiry Dispatch| BrokerNetwork
```

---

## 2. Core Separation of Concerns

### Frontend (`/client`)
- **Framework**: React 18 with Vite.
- **Styling**: Tailwind CSS with custom institutional navy theme (`#0B1528`, `#2563EB`, `#10B981`, `#F43F5E`).
- **Charting**: TradingView Lightweight Charts with support for candlestick series and area fills.
- **State & Contexts**:
  - `AuthContext`: Manages user credentials, role state, and token persistence.
  - `EnquiryModalContext`: Global trigger allowing any page/component to dispatch the Contact Broker modal.
  - `ToastContext`: Non-blocking alert system.

### Backend (`/server`)
- **Runtime**: Node.js v24 with Express.js.
- **Pattern**: Modular MVC architecture (`controllers/`, `routes/`, `middleware/`, `validators/`, `services/`).
- **Resilience**: Database abstraction that connects to MySQL with `mysql2/promise` pool and prepared statements, with automated fallback for local dev environments without a live MySQL daemon.
- **Security**: Rate limiting, Helmet security headers, HttpOnly cookies, express-validator schemas.

---

## 3. Database Schema Overview

Normalized 3NF relational design across 13 core tables:
1. `roles`: Master role definitions (`ADMIN`, `USER`).
2. `users`: Investor and administrator identity records with Argon2/bcrypt password hashes.
3. `user_roles`: Many-to-many junction assigning permissions.
4. `stocks`: Equities directory across Large Cap, Mid Cap, Small Cap, and Sectoral buckets.
5. `watchlists`: User-defined watchlists.
6. `watchlist_items`: Persisted watchlist stock items.
7. `enquiries`: Core enquiry workflow table generating unique human-readable tickets (`ENQ-YYYYMM-XXXX`).
8. `enquiry_notes`: Internal broker/admin audit notes.
9. `contact_messages`: Inbound contact desk communications.
10. `news_articles`: Market research and educational briefs.
11. `announcements`: Regulatory disclosures and system banners.
12. `admin_activity_logs`: Immutable audit trail for all admin actions.
13. `password_reset_tokens`: Cryptographic hash storage for recovery requests.

---

## 4. Enquiry State Machine

```mermaid
stateDiagram-v2
    [*] --> NEW : User clicks Buy/Sell Enquiry & confirms consent
    NEW --> CONTACTED : Partner Broker reaches out via Phone/Email
    CONTACTED --> CLOSED : Investor trade resolved on regulated platform
    CLOSED --> [*]
```
