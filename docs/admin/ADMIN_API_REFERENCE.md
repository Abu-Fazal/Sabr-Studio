# 📡 Sabr Studio — Admin REST API Reference

<p align="center">
  <img src="https://img.shields.io/badge/Sabr_Studio-Admin_API-101010?style=for-the-badge&logo=fastapi&logoColor=white" alt="Admin API" />
  <img src="https://img.shields.io/badge/Base_Path-/api/admin-2563EB?style=for-the-badge" alt="Base Path" />
  <img src="https://img.shields.io/badge/Auth-Cookie_JWT_Bearer-10B981?style=for-the-badge" alt="Auth Cookie" />
  <img src="https://img.shields.io/badge/Rate_Limit-100_req/15m-F59E0B?style=for-the-badge" alt="Rate Limit" />
</p>

---

## 📑 Table of Contents

- [Global Headers & Authentication Requirements](#global-headers--authentication-requirements)
- [Rate Limiting Specifications](#rate-limiting-specifications)
- [1. Telemetry & Overview Endpoints](#1-telemetry--overview-endpoints)
- [2. Architectural Projects API](#2-architectural-projects-api)
- [3. Retail Catalog & Editions API](#3-retail-catalog--editions-api)
- [4. Client Consultation & Enquiries API](#4-client-consultation--enquiries-api)
- [5. E-Commerce Order Management API](#5-e-commerce-order-management-api)
- [6. Media Asset Upload API](#6-media-asset-upload-api)
- [HTTP Status Code & Error Grammar](#http-status-code--error-grammar)

---

## Global Headers & Authentication Requirements

All administrative endpoints reside under the `/api/admin` namespace and require an authenticated administrative session.

```http
Cookie: token=<ADMIN_JWT_TOKEN>
Content-Type: application/json
Accept: application/json
```

Requests lacking an active session cookie or containing an expired/invalid token receive an immediate `401 Unauthorized` response from `protect.middleware.js`:

```json
{
  "success": false,
  "message": "Not authorized to access this route"
}
```

---

## Rate Limiting Specifications

The administrative group is governed by `adminLimiter` (`backend/middlewares/rateLimit.middleware.js`):
- **Window**: 15 minutes
- **Max Requests**: 100 requests per IP address
- **Standard Headers Returned**:
  - `RateLimit-Limit: 100`
  - `RateLimit-Remaining: 98`
  - `RateLimit-Reset: <timestamp>`

---

## 1. Telemetry & Overview Endpoints

### 1.1 Get Admin Dashboard Statistics
- **Method & Route**: `GET /api/admin/stats`
- **Controller**: `apiHandler.js` dispatch (Promise.all across project, retail, enquiry, order services)
- **Response `200 OK`**:
```json
{
  "success": true,
  "data": {
    "projects": 12,
    "products": 24,
    "enquiries": 38,
    "orders": 19,
    "revenue": 1425000,
    "stats": {
      "projects": 12,
      "retail": 24,
      "enquiries": 38,
      "orders": 19,
      "revenue": 1425000
    }
  }
}
```

---

## 2. Architectural Projects API

### 2.1 List All Projects (Admin Scope)
- **Method & Route**: `GET /api/admin/projects`
- **Description**: Returns all projects, including draft, hidden, and published commissions.
- **Response `200 OK`**:
```json
{
  "success": true,
  "count": 12,
  "data": [
    {
      "_id": "6716bcde98123400012abef0",
      "title": "Gulmohar Sanctuary",
      "slug": "gulmohar-sanctuary",
      "category": "Residential",
      "location": "New Delhi, India",
      "year": "2024",
      "area": "6,200 sq.ft.",
      "coverImage": "https://res.cloudinary.com/sabrstudio/image/upload/v1/projects/gulmohar.webp",
      "published": true,
      "place": { "rowId": "row_1", "col": 0 },
      "createdAt": "2026-03-15T10:30:00.000Z"
    }
  ]
}
```

### 2.2 Create New Project
- **Method & Route**: `POST /api/admin/projects`
- **Validators**: `createProjectValidator` (`title`, `category`, `location`, `year`, `coverImage` required)
- **Request Body**:
```json
{
  "title": "Bespoke Residence",
  "category": "Residential",
  "location": "Jaipur, India",
  "year": "2025",
  "area": "4,800 sq.ft.",
  "coverImage": "https://res.cloudinary.com/sabrstudio/image/upload/v1/projects/jaipur.webp",
  "description": "A modern brutalist residence celebrating regional sandstone.",
  "published": true
}
```
- **Response `201 Created`**:
```json
{
  "success": true,
  "message": "Project created successfully",
  "data": { "_id": "6716bcde98123400012abef1", "title": "Bespoke Residence", "slug": "bespoke-residence" }
}
```

### 2.3 Update Project & Detail Blocks
- **Method & Route**: `PUT /api/admin/projects/:id`
- **Validators**: `updateProjectValidator`
- **Request Body**:
```json
{
  "title": "Gulmohar Sanctuary",
  "detailBlocks": [
    {
      "id": "blk_sections_01",
      "type": "sections",
      "order": 0,
      "sections": {
        "heading": "Materiality & Light",
        "headingLevel": 2,
        "paragraph": "Interiors are crafted from solid ash timber and honed Kota stone.",
        "align": "left",
        "fontSize": "18px"
      }
    },
    {
      "id": "blk_palette_02",
      "type": "palette",
      "order": 1,
      "palette": {
        "heading": "Color Palette",
        "colors": [
          { "name": "Raw Umber", "hex": "#4A3C31" },
          { "name": "Kota Stone", "hex": "#8A9A86" }
        ]
      }
    }
  ]
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Project updated successfully",
  "data": { "_id": "6716bcde98123400012abef0", "slug": "gulmohar-sanctuary" }
}
```

### 2.4 Delete Project
- **Method & Route**: `DELETE /api/admin/projects/:id`
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Project deleted successfully"
}
```

---

## 3. Retail Catalog & Editions API

### 3.1 List Retail Editions (Admin Scope)
- **Method & Route**: `GET /api/admin/retail`
- **Response `200 OK`**:
```json
{
  "success": true,
  "count": 24,
  "data": [
    {
      "_id": "6717a1b2c3d4e5f6a7b8c9d0",
      "title": "Minimalist Ash Dining Chair",
      "slug": "minimalist-ash-dining-chair",
      "category": "Chair",
      "price": 42000,
      "inStock": true,
      "availability": true,
      "published": true,
      "dimensions": "600mm W × 580mm D × 740mm H",
      "materials": "Solid Ash timber, beeswax finish",
      "image": "https://res.cloudinary.com/sabrstudio/image/upload/v1/retail/chair-1.webp"
    }
  ]
}
```

### 3.2 Create Retail Item
- **Method & Route**: `POST /api/admin/retail`
- **Validators**: `createRetailValidator` (`title`, `category`, `price`, `image` required)
- **Response `201 Created`**:
```json
{
  "success": true,
  "message": "Retail item created successfully",
  "data": { "_id": "6717a1b2c3d4e5f6a7b8c9d1", "slug": "minimalist-ash-dining-chair" }
}
```

### 3.3 Manage Retail Categories
- `GET /api/admin/retail/categories` ➜ Returns unique categories list `["Chair", "Table", "Lighting", ...]`
- `POST /api/admin/retail/categories` ➜ Payload `{"name": "Benches"}` ➜ Returns `201 Created`
- `DELETE /api/admin/retail/categories/:name?cascade=false` ➜ Removes category from system.

---

## 4. Client Consultation & Enquiries API

### 4.1 List Client Enquiries
- **Method & Route**: `GET /api/admin/enquiries`
- **Response `200 OK`**:
```json
{
  "success": true,
  "count": 38,
  "data": [
    {
      "_id": "6718d4e5f6a7b8c9d0e1f2a3",
      "name": "Sarah Jenkins",
      "email": "sarah.j@example.com",
      "phone": "+91 98765 43210",
      "message": "We would like to commission a residential redesign for our South Delhi residence.",
      "status": "new",
      "emailSent": true,
      "createdAt": "2026-03-20T14:15:00.000Z"
    }
  ]
}
```

### 4.2 Update Enquiry Status
- **Method & Route**: `PATCH /api/admin/enquiries/:id/status`
- **Validators**: `updateEnquiryStatusValidator` (Enforces enum: `new`, `contacted`, `pending`)
- **Request Body**:
```json
{
  "status": "contacted"
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Enquiry status updated successfully",
  "data": { "_id": "6718d4e5f6a7b8c9d0e1f2a3", "status": "contacted" }
}
```

### 4.3 Delete Enquiry Record
- **Method & Route**: `DELETE /api/admin/enquiries/:id`
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Enquiry deleted permanently"
}
```

---

## 5. E-Commerce Order Management API

### 5.1 List E-Commerce Orders
- **Method & Route**: `GET /api/admin/orders`
- **Response `200 OK`**:
```json
{
  "success": true,
  "count": 19,
  "data": [
    {
      "_id": "6719e5f6a7b8c9d0e1f2a3b4",
      "orderNumber": "ORD-2026-7841",
      "customer": {
        "name": "Arjun Mehta",
        "email": "arjun.m@example.com",
        "phone": "+91 98111 22334"
      },
      "shippingAddress": {
        "addressLine1": "Flat 402, Lotus Greens",
        "city": "Noida",
        "state": "Uttar Pradesh",
        "pincode": "201301",
        "country": "India"
      },
      "items": [
        {
          "productId": "6717a1b2c3d4e5f6a7b8c9d0",
          "title": "Minimalist Ash Dining Chair",
          "price": 42000,
          "quantity": 2
        }
      ],
      "totalAmount": 84000,
      "paymentStatus": "paid",
      "orderStatus": "processing",
      "trackingId": "DELHIVERY-9921827",
      "createdAt": "2026-03-22T09:40:00.000Z"
    }
  ]
}
```

### 5.2 Update Order Fulfillment Status
- **Method & Route**: `PATCH /api/admin/orders/:id/status`
- **Validators**: `updateOrderStatusValidator` (Enforces enum: `pending`, `confirmed`, `processing`, `shipped`, `out_for_delivery`, `delivered`, `completed`, `cancelled`)
- **Important Security Behavior**: Rejects modification of `paymentStatus` and `totalAmount`.
- **Request Body**:
```json
{
  "orderStatus": "shipped"
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Order status updated successfully",
  "data": { "_id": "6719e5f6a7b8c9d0e1f2a3b4", "orderStatus": "shipped" }
}
```

### 5.3 Update Courier Tracking ID
- **Method & Route**: `PATCH /api/admin/orders/:id/tracking`
- **Request Body**:
```json
{
  "trackingId": "BLUEDART-88392109"
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Tracking ID saved",
  "data": { "_id": "6719e5f6a7b8c9d0e1f2a3b4", "trackingId": "BLUEDART-88392109" }
}
```

---

## 6. Media Asset Upload API

### 6.1 Upload Media to Cloudinary CDN
- **Method & Route**: `POST /api/admin/uploads`
- **Content-Type**: `multipart/form-data`
- **Form Fields**:
  - `file`: Binary file stream (max 10MB; `.jpg`, `.png`, `.webp`)
  - `folder`: Destination folder string (`projects` or `retail`)
- **Response `200 OK`**:
```json
{
  "success": true,
  "url": "https://res.cloudinary.com/sabrstudio/image/upload/v1711122334/sabrstudio/retail/edition-chair.webp",
  "public_id": "sabrstudio/retail/edition-chair",
  "format": "webp",
  "width": 1920,
  "height": 1080
}
```

---

## HTTP Status Code & Error Grammar

All administrative error responses follow a standardized JSON envelope:

| Status Code | Meaning | Example Trigger |
|:---|:---|:---|
| `400 Bad Request` | Validation failure or malformed payload | Invalid CSS color, missing required title |
| `401 Unauthorized` | Missing or invalid administrative JWT | Expired cookie, unsigned token |
| `403 Forbidden` | Inactive administrative account | `admin.status === 'suspended'` |
| `404 Not Found` | Requested record does not exist | Invalid project ID, deleted enquiry |
| `429 Too Many Requests` | Rate limit breached | Exceeding 100 requests / 15 minutes |
| `500 Server Error` | Database connection error | MongoDB Atlas network blip |
