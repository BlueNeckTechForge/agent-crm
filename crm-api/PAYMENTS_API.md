# Payments API Documentation

## Overview
This is a Cloudflare Worker-based REST API for managing payments with MongoDB integration.

## Base URL
```
http://localhost:8787 (development)
https://crm-api.yourworker.workers.dev (production)
```

## API Endpoints

### 1. Get All Payments
**GET** `/api/payments`

Returns all payments sorted by most recent first.

**Response:**
```json
[
  {
    "_id": "64a1b2c3d4e5f6g7h8i9j0k1",
    "clientId": "client-123",
    "amount": 5000,
    "method": "UPI",
    "date": "2026-07-01T10:30:00Z",
    "notes": "June renewal payment",
    "createdAt": "2026-07-01T10:30:00Z"
  }
]
```

---

### 2. Create a Payment
**POST** `/api/payments`

Create a new payment record.

**Request Body:**
```json
{
  "clientId": "client-123",
  "amount": 5000,
  "method": "UPI",
  "date": "2026-07-01",
  "notes": "June renewal payment"
}
```

**Required Fields:**
- `clientId` (string)
- `amount` (number)

**Optional Fields:**
- `method` (string, default: "UPI") - Payment method: UPI, Bank Transfer, Cash, Razorpay, Cheque, Other
- `date` (string, default: current timestamp)
- `notes` (string)

**Response:**
```json
{
  "_id": "64a1b2c3d4e5f6g7h8i9j0k1",
  "clientId": "client-123",
  "amount": 5000,
  "method": "UPI",
  "date": "2026-07-01",
  "notes": "June renewal payment",
  "createdAt": "2026-07-01T10:30:00Z"
}
```

---

### 3. Get Payments for a Client
**GET** `/api/payments/client?id=CLIENT_ID`

Returns all payments for a specific client.

**Query Parameters:**
- `id` (required) - Client ID

**Response:**
```json
[
  {
    "_id": "64a1b2c3d4e5f6g7h8i9j0k1",
    "clientId": "client-123",
    "amount": 5000,
    "method": "UPI",
    "date": "2026-07-01T10:30:00Z",
    "notes": "June renewal payment",
    "createdAt": "2026-07-01T10:30:00Z"
  }
]
```

---

### 4. Get Payments Summary
**GET** `/api/payments/summary`

Returns aggregate payment statistics.

**Response:**
```json
{
  "total": 15000,
  "count": 3,
  "byMethod": {
    "UPI": 5000,
    "Bank Transfer": 10000
  }
}
```

---

## Environment Variables

Add to `wrangler.jsonc`:
```jsonc
{
  "env": {
    "production": {
      "vars": {
        "MONGO_URI": "mongodb+srv://client:Jay@1000@clients.kabavf1.mongodb.net/"
      }
    }
  }
}
```

Or use secrets for sensitive data:
```
wrangler secret put MONGO_URI
```

---

## Database Schema

**Collection: `payments`**

```javascript
{
  _id: ObjectId,
  clientId: String,          // Reference to client
  amount: Number,            // Payment amount in rupees
  method: String,            // Payment method
  date: String,              // Payment date (ISO)
  notes: String,             // Optional notes
  createdAt: Date            // Creation timestamp
}
```

---

## Error Handling

**400 Bad Request** - Missing required fields
```json
{ "error": "Missing required fields" }
```

**404 Not Found** - Invalid endpoint
```json
{ "error": "Not Found" }
```

**500 Internal Server Error** - Server error
```json
{ "error": "Error message" }
```

---

## CORS Headers

All responses include CORS headers to allow cross-origin requests:
```
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization
```

---

## Development

**Start the development server:**
```bash
npm run dev
```

**Deploy to Cloudflare Workers:**
```bash
npm run deploy
```

---

## Examples

### Create a payment via cURL
```bash
curl -X POST http://localhost:8787/api/payments \
  -H "Content-Type: application/json" \
  -d '{
    "clientId": "client-123",
    "amount": 5000,
    "method": "UPI",
    "notes": "June payment"
  }'
```

### Get payments for a client
```bash
curl http://localhost:8787/api/payments/client?id=client-123
```

### Get payment summary
```bash
curl http://localhost:8787/api/payments/summary
```
