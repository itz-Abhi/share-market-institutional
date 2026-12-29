# FINVEXA SECURITY ARCHITECTURE & POLICIES

## 1. Security Overview

FINVEXA employs a security-first development model designed to safeguard user identity, protect administrative controls, and guarantee that no unauthorized securities operations or order routing take place.

---

## 2. Implemented Security Controls

### 2.1 Password Hashing & Credentials
- All passwords are encrypted using **bcrypt** (salt rounds = 10).
- Plaintext passwords are never stored in databases, logs, or cache memory.
- Password complexity is enforced: minimum 8 characters, at least 1 uppercase letter, and at least 1 number.

### 2.2 Session Security & Token Handling
- JWT tokens signed with secure server secrets and configurable expiration (`7d`).
- Stored in `HttpOnly`, `SameSite=Lax` cookies to prevent client-side JavaScript access (XSS mitigation).
- Authorization Bearer fallback support for decoupled integrations.

### 2.3 Role-Based Access Control (RBAC)
- Strict separation between `USER` and `ADMIN` privileges.
- Admin routes are protected by sequential middleware:
  1. `requireAuth`: Verifies token signature and checks database active status.
  2. `requireAdmin`: Verifies administrative role in database junction table.

### 2.4 SQL Injection Defense
- 100% of SQL database operations execute through **parameterized queries** (`?` placeholders) using `mysql2/promise`.
- No raw string concatenations exist in SQL statements.

### 2.5 Denial-of-Service & Rate Limiting
- `apiLimiter`: 300 requests / 15 minutes globally per IP.
- `authLimiter`: 20 requests / 15 minutes for login, register, and password reset endpoints.
- `enquiryLimiter`: 15 requests / 10 minutes for broker enquiry submissions.

### 2.6 Input Validation & Sanitization
- Robust server-side schema verification using `express-validator`.
- Email normalization and length limits.
- Request payload boundary limits (JSON body capped at 150KB).

### 2.7 Security Headers & CORS
- Configured using **Helmet** to protect against clickjacking, MIME sniffing, and cross-site leaks.
- CORS restricted strictly to authorized origins (`CLIENT_URL`).

---

## 3. Pre-Production Deployment Checklist

- [ ] Rotate `JWT_SECRET` in `server/.env` to a 64-character cryptographically random secret.
- [ ] Enforce SSL/TLS (HTTPS) at reverse proxy (e.g. Nginx, Cloudflare).
- [ ] Change initial demo admin password (`Finvexa@2026!`).
- [ ] Configure live MySQL database credentials with restricted database user permissions (`GRANT SELECT, INSERT, UPDATE, DELETE`).
- [ ] Commission independent third-party penetration testing.
- [ ] Obtain client legal review for terms of service and risk disclosures.
