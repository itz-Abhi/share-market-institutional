# FINVEXA REST API DOCUMENTATION

**Service**: FINVEXA Stock Market Information & Broker Enquiry Platform  
**Version**: 1.0.0  
**Base URL**: `http://localhost:5000/api`  
**Authentication**: HttpOnly Cookie `finvexa_token` OR `Authorization: Bearer <JWT>`

---

## 1. System Health

### `GET /api/health`
Check service operational status and market feed mode.

**Response (200 OK)**:
```json
{
  "status": "HEALTHY",
  "service": "FINVEXA Market & Broker Enquiry Platform API",
  "version": "1.0.0",
  "mode": "DEMO",
  "timestamp": "2026-11-26T11:30:00.000Z"
}
```

---

## 2. Authentication (`/api/auth`)

### `POST /api/auth/register`
Create a new investor account.

**Request Body**:
```json
{
  "full_name": "Ramesh Patel",
  "email": "ramesh@example.com",
  "mobile_number": "+91 98765 43210",
  "password": "Password123!",
  "confirm_password": "Password123!",
  "terms_accepted": true
}
```

### `POST /api/auth/login`
Authenticate existing user and receive secure session cookie & JWT.

**Request Body**:
```json
{
  "email": "investor@finvexa.demo",
  "password": "Finvexa@2026!"
}
```

### `POST /api/auth/logout`
Clear session cookie.

### `GET /api/auth/me`
Retrieve active authenticated user profile. (Requires Auth)

### `POST /api/auth/forgot-password`
Initiate password reset (Safe response: does not leak email existence).

---

## 3. Stocks (`/api/stocks`)

### `GET /api/stocks`
List all active securities with filtering, search, and sorting.

**Query Parameters**:
- `category`: `All` | `Large Cap` | `Mid Cap` | `Small Cap` | `Sectoral`
- `sector`: Sector name (e.g. `Information Technology`)
- `search`: Keyword for symbol or company name
- `sort`: `market_cap` | `current_price` | `day_change_percent` | `symbol`
- `order`: `asc` | `desc`

### `GET /api/stocks/:id`
Retrieve detailed metrics and 60-day historical candle data for TradingView charts.
`:id` can be stock numeric ID or ticker symbol (e.g. `RELIANCE`).

### `GET /api/stocks/search?q=:query`
Quick search autocomplete endpoint for top matches.

---

## 4. Watchlist (`/api/watchlist`) *(Requires Auth)*

### `GET /api/watchlist`
Get user's saved securities.

### `POST /api/watchlist`
Add stock to user's personal watchlist.
```json
{ "stock_id": 1 }
```

### `DELETE /api/watchlist/:id`
Remove stock from user's watchlist.

---

## 5. Broker Enquiries (`/api/enquiries`)

### `POST /api/enquiries`
Submit Buy or Sell Broker Enquiry. Open to guests and authenticated users.

**Request Body**:
```json
{
  "stock_id": 1,
  "enquiry_type": "BUY",
  "full_name": "Rahul Sharma",
  "email": "rahul@example.com",
  "mobile_number": "+91 98765 43210",
  "quantity": 50,
  "message": "Interested in long-term allocation",
  "consent_given": true
}
```

**Response (201 Created)**:
```json
{
  "success": true,
  "message": "Enquiry submitted successfully. A partner broker will reach out to you shortly.",
  "data": {
    "enquiry": {
      "reference_id": "ENQ-202611-9482",
      "stock_name": "Reliance Industries Ltd.",
      "stock_symbol": "RELIANCE",
      "enquiry_type": "BUY",
      "status": "NEW",
      "submitted_at": "2026-11-26T11:30:00.000Z"
    },
    "notice": "FINVEXA is an informational discovery platform. No money has been deducted and no trade has been placed."
  }
}
```

### `GET /api/enquiries/my` *(Requires Auth)*
Get all enquiries submitted by the logged-in user.

---

## 6. Contact & Support (`/api/contact`)

### `POST /api/contact`
Submit general inquiry to support desk.

---

## 7. News & Announcements (`/api/news`)

### `GET /api/news`
Get latest market pulse articles.

### `GET /api/news/announcements`
Get active regulatory & platform alerts.

---

## 8. Administration (`/api/admin`) *(Requires Admin Auth)*

- `GET /api/admin/dashboard` - Platform overview KPIs & recent pipeline.
- `GET /api/admin/users` - User directory with status filter.
- `PATCH /api/admin/users/:id/status` - Toggle `ACTIVE` / `INACTIVE` / `SUSPENDED`.
- `GET /api/admin/enquiries` - Filterable enquiries list.
- `GET /api/admin/enquiries/export-csv` - Download enquiries in CSV format.
- `PATCH /api/admin/enquiries/:id/status` - Update status (`NEW` -> `CONTACTED` -> `CLOSED`).
- `POST /api/admin/enquiries/:id/notes` - Add internal follow-up audit note.
- `POST /api/admin/stocks` - Create new stock record.
- `PUT /api/admin/stocks/:id` - Update existing stock.
- `DELETE /api/admin/stocks/:id` - Soft deactivate stock.
- `GET /api/admin/contact-messages` - Inbound messages.
- `GET /api/admin/activity-logs` - System audit log records.
