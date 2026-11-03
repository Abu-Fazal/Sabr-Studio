# 🎛️ Sabr Studio — Admin Features & Module Breakdown

<p align="center">
  <img src="https://img.shields.io/badge/Sabr_Studio-Admin_Features-101010?style=for-the-badge&logo=react&logoColor=white" alt="Admin Features" />
  <img src="https://img.shields.io/badge/Modules-5_Core_Systems-3B82F6?style=for-the-badge" alt="5 Core Modules" />
  <img src="https://img.shields.io/badge/Security-Strict_Role_Limits-EF4444?style=for-the-badge" alt="Security Limits" />
  <img src="https://img.shields.io/badge/CMS-Bespoke_Visual_Builder-8B5CF6?style=for-the-badge" alt="Visual Builder" />
</p>

---

## 📑 Table of Contents

- [1. Executive Operations & KPI Dashboard](#1-executive-operations--kpi-dashboard)
- [2. Architectural Projects CMS](#2-architectural-projects-cms)
  - [2.1 Portfolio Catalog Management](#21-portfolio-catalog-management)
  - [2.2 Project Creation & Edit Dialog](#22-project-creation--edit-dialog)
  - [2.3 The Visual Page Customizer (`DetailBlocksEditor`)](#23-the-visual-page-customizer-detailblockseditor)
- [3. Retail Catalog & Editions Management](#3-retail-catalog--editions-management)
  - [3.1 Product Catalog Work Surface](#31-product-catalog-work-surface)
  - [3.2 Dynamic Category Hierarchy](#32-dynamic-category-hierarchy)
  - [3.3 Stock Availability Toggles](#33-stock-availability-toggles)
- [4. Client Consultation & Enquiry Triage](#4-client-consultation--enquiry-triage)
  - [4.1 Lead Management Table](#41-lead-management-table)
  - [4.2 Smart Search & Alias Matching](#42-smart-search--alias-matching)
  - [4.3 Consultation Details Drawer](#43-consultation-details-drawer)
- [5. E-Commerce Order Management & Dispatch](#5-e-commerce-order-management--dispatch)
  - [5.1 Transaction Audit Surface](#51-transaction-audit-surface)
  - [5.2 Fulfillment Lifecycle Transition](#52-fulfillment-lifecycle-transition)
  - [5.3 Courier Tracking ID Injection](#53-courier-tracking-id-injection)
  - [5.4 Financial Immutability & Security Rule](#54-financial-immutability--security-rule)
- [6. Admin Feature Matrix Summary](#6-admin-feature-matrix-summary)

---

## 1. Executive Operations & KPI Dashboard

**Component:** `frontend/src/features/admin-dashboard/pages/AdminDashboardPage.jsx`  
**API Endpoint:** `GET /api/admin/stats`

The Operations Overview functions as the primary executive telemetry hub upon successful admin authentication. It aggregates live metrics from all four underlying operational domains.

```
┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
│ 📁 Projects      │  │ 📦 Retail Items  │  │ ✉️ Enquiries     │  │ 🛍️ Orders        │
│ 12 Active        │  │ 24 Editions      │  │ 38 Leads         │  │ ₹14,25,000 Rev   │
│ Published Studio │  │ Catalog Stock &  │  │ Client Requests  │  │ E-commerce Sales │
└──────────────────┘  └──────────────────┘  └──────────────────┘  └──────────────────┘
```

### Key Capabilities:
- **4 Real-Time Metric Tiles**:
  1. **Published Projects**: Total count of active architectural and interior commissions displayed on the public site.
  2. **Retail Catalog Editions**: Total unique product stock keeping units (SKUs) currently under active inventory management.
  3. **Consultation Enquiries**: Total client leads received, segmented by status (`new`, `contacted`, `pending`).
  4. **Orders & Gross Revenue**: Total e-commerce orders along with automated gross revenue calculation aggregated across all verified payments (`paymentStatus === 'paid'`).
- **Global Data Refresh**: Header action triggering `Promise.allSettled()` across all micro-services to re-fetch live states with non-blocking spin animation.
- **Consolidated Activity Feed**: Multi-tab embedded view permitting rapid cross-domain updates without navigating away from the dashboard root.

---

## 2. Architectural Projects CMS

**Components:**  
- Catalog List: `frontend/src/features/admin-projects/pages/AdminProjectsPage.jsx`  
- Visual Builder: `frontend/src/features/admin-projects/components/DetailBlocksEditor.jsx`  
**API Endpoints:** `/api/admin/projects`, `/api/admin/projects/:id`, `/api/admin/projects/categories`

### 2.1 Portfolio Catalog Management
The Projects management screen provides full administrative dominion over studio case studies, residential builds, commercial installations, and architectural commissions.

| Column | Data Type | UI Representation | Notes |
|:---|:---|:---|:---|
| **Cover** | Image URL | 48×48 Thumbnail | Optimized Cloudinary CDN delivery |
| **Title & Slug** | String | Typography (Abhaya Libre) | Auto-slugified for public routing |
| **Category** | String | Visual Badge | Architectural, Residential, Commercial |
| **Location & Year** | Strings | Monospace Metadata | Formatted city/country and completion year |
| **Status** | Boolean | Toggle / Badge | Published vs Draft |
| **Actions** | Action Buttons | Icon Buttons | Customize Details, Edit Metadata, Delete |

---

### 2.2 Project Creation & Edit Dialog
When creating or editing a project record, admins interact with a comprehensive modal dialog:

- **Primary Identity**: `title`, `category`, `location`, `year`, `area` (e.g., `4,500 sq.ft.`).
- **Narrative Content**: `shortDescription` (for cards/excerpts) and `description` (long-form studio statement).
- **Media Asset Pipeline**:
  - **Cover Image**: Direct file upload with automated Cloudinary multipart delivery to `sabrstudio/projects` folder.
  - **Gallery Assets**: Multi-image sequential upload with live percentage progress bar.
- **Grid Positioning**:
  - `place.rowId`: Grid row identifier for spatial alignment.
  - `place.col`: Numeric column offset (0 to 2) within the 3-column architectural showcase grid.

---

### 2.3 The Visual Page Customizer (`DetailBlocksEditor`)

The customizer is a bespoke, Gutenberg/Notion-like structural visual editor specifically engineered for Sabr Studio architectural presentations.

#### Three-Panel Desktop Canvas Layout:
1. **Left Panel: Elements Catalog**
   - Draggable chips with pointer handles.
   - One-click append or drag-and-drop directly into canvas drop zones.
2. **Center Panel: The Live Canvas**
   - Exact replica of the public section layout: rows, columns, drop hints, and card selections.
   - Interactive drop zones (`DropZone`) that calculate drop targets via `elementFromPoint` and `rectDistance` to eliminate gutter drop misses.
3. **Right Panel: Properties Inspector**
   - Contextual controls mapped strictly to the currently selected canvas element.
   - Real-time CSS color validation, heading level selectors, typography sizing grammar checking (`px`, `rem`, `em`, `%`).

#### The 5 Detail Block Types:
```
┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
│ Color Palette    │  │ Keywords / Tags  │  │ Structured Lists │
│ Named swatches   │  │ Architectural tag│  │ Bullets, numbers │
│ with hex values  │  │ pills for search │  │ checkmarks, plain│
└──────────────────┘  └──────────────────┘  └──────────────────┘
┌──────────────────┐  ┌──────────────────┐
│ Text Sections    │  │ Image + Text     │
│ Headings (H1-H4) │  │ 6 layout options,│
│ + styled body    │  │ 7 aspect ratios  │
└──────────────────┘  └──────────────────┘
```

1. **`palette` (Color Palette)**:
   - Configurable palette title (default: `"Color Palette"`).
   - Array of color objects: `{ name: "Raw Umber", hex: "#4A3C31" }`.
   - Real-time swatch previews with inline CSS validation (`isValidCSSColor`).
2. **`keywords` (Architectural Keywords)**:
   - Heading label + array of tag strings.
   - Sanitized against backend grammar rules requiring at least one valid tag before persistence.
3. **`lists` (Structured Lists)**:
   - Heading, optional descriptive paragraph, and ordered list items.
   - Stylistic presentation options: `disc` (Bullets), `decimal` (Numbers), `check` (Checkmarks), `none` (Plain).
4. **`sections` (Editorial Text Sections)**:
   - Dual-purpose element serving as isolated headings, body paragraphs, or rich composite sections.
   - Heading level selection (`H1 — Large`, `H2 — Default`, `H3 — Small`, `H4 — Tiny`).
   - Sizing controls with unit validation regex (`^\d+(\.\d+)?(px|rem|em|%)$`).
   - Alignment: `left`, `center`, `right`. Padding: `none`, `sm`, `md`, `lg`.
5. **`imageBlocks` (Rich Image & Media Blocks)**:
   - Upload file button (Cloudinary multipart) or external URL input.
   - Aspect ratio constraints: `Auto`, `16:9`, `16:10`, `4:3`, `3:4`, `1:1` (Square), `3:2`.
   - Structural Layouts:
     - `image-above` (Default: Image stacked above copy)
     - `image-below` (Copy stacked above image)
     - `image-left` (Image on left, editorial copy on right)
     - `image-right` (Editorial copy on left, image on right)
     - `full-width` (Hero edge-to-edge image presentation)

---

## 3. Retail Catalog & Editions Management

**Component:** `frontend/src/features/admin-retail/pages/AdminRetailPage.jsx`  
**API Endpoints:** `/api/admin/retail`, `/api/admin/retail/:id`, `/api/admin/retail/categories`

### 3.1 Product Catalog Work Surface
The Retail administration panel governs furniture pieces, objects, lighting fixtures, and studio editions available for client purchase.

- **Dynamic Table Display**:
  - **Product Identity**: Title, SKU, thumbnail, and category.
  - **Pricing**: In Indian National Rupees (INR), formatted via `formatPrice()` with standard studio currency conventions.
  - **Stock Status Indicator**: Interactive badge displaying `In Stock` (green) or `Sold Out` (red).
  - **Publish Status**: Visibility toggle dictating whether an item is accessible in the public store or hidden during catalog staging.

### 3.2 Dynamic Category Hierarchy
Categories are not hardcoded; MongoDB serves as the single source of truth via `/api/admin/retail/categories`.
- Standard seed categories: `Chair`, `Table`, `Lighting`, `Storage`, `Sofa`, `Decor`, `Objects`.
- In-line "+ Add New Category..." option directly within the product creation modal.
- Standalone category manager supporting single deletion and cascading updates (`?cascade=true`).

### 3.3 Stock Availability Toggles
Admins can toggle an edition's inventory status directly from the main catalog table with a single click. The client triggers an optimistic UI change while executing `PUT /api/admin/retail/:id` with `{ inStock: !current }` in the background.

---

## 4. Client Consultation & Enquiry Triage

**Component:** `frontend/src/features/admin-enquiries/pages/AdminEnquiriesPage.jsx`  
**API Endpoints:** `/api/admin/enquiries`, `/api/admin/enquiries/:id`, `/api/admin/enquiries/:id/status`

### 4.1 Lead Management Table
Governs all customer consultation requests submitted through the public website's contact form.
- Columns: Client Name, Email Address, Contact Phone, Message Excerpt, Status Selector, Actions.
- Dropdown status management:
  - `new` ➜ Unread lead newly submitted by client.
  - `contacted` ➜ Studio representative has initiated email/phone consultation.
  - `pending` ➜ Awaiting architectural brief, site survey, or client feedback.

### 4.2 Smart Search & Alias Matching
The enquiry search engine includes an intelligent phonetic and alias resolution layer (`STATUS_SEARCH_ALIASES`):
- Typing "in progress", "review", or "in-progress" instantly isolates all enquiries marked `contacted`.
- Typing "hold" or "waiting" resolves to `pending`.
- Numerical digit stripping allows phone number searches regardless of country codes or formatting spaces.

### 4.3 Consultation Details Drawer
Clicking the eye icon (`LuEye`) opens the full consultation inspection modal:
- Complete un-truncated client narrative.
- Verification of transactional email dispatch (`emailSent: true/false`).
- Instant delete action guarded by `window.confirm()` confirmation to prevent accidental loss.

---

## 5. E-Commerce Order Management & Dispatch

**Component:** `frontend/src/features/admin-orders/pages/AdminOrdersPage.jsx`  
**API Endpoints:** `/api/admin/orders`, `/api/admin/orders/:id/status`, `/api/admin/orders/:id/tracking`

### 5.1 Transaction Audit Surface
The orders management interface tracks client retail acquisitions, payment verifications, and delivery states.

- **Order Identification**: Generated alphanumeric order number (e.g., `ORD-2026-XXXX`).
- **Customer Identity**: Customer name, verified email, and contact number.
- **Financial Summary**: Order total formatted in INR.
- **Payment Verification Badge**: Read-only indicator derived from Razorpay webhook / capture verification (`paid`, `failed`, `pending`).

### 5.2 Fulfillment Lifecycle Transition
Admins advance retail acquisitions through the complete studio logistics pipeline via the status selector:

```
[ pending ] ──► [ confirmed ] ──► [ processing ] ──► [ shipped ] 
                                                           │
[ completed ] ◄── [ delivered ] ◄── [ out_for_delivery ] ◄─┘
      ▲
      └───────── (or [ cancelled ])
```

Each transition is validated by `updateOrderStatusValidator` on the server before database commitment.

### 5.3 Courier Tracking ID Injection
- Inline tracking field per order row.
- Draft state tracking (`trackingDrafts`): Saves keystrokes locally, illuminating the checkmark button only when changes are dirty.
- Dispatches `PATCH /api/admin/orders/:id/tracking` to update courier Air Waybill (AWB) numbers.
- Once saved, tracking IDs are immediately reflected on the client's order tracking page.

### 5.4 Financial Immutability & Security Rule

> [!CAUTION]
> **Strict Financial Immutability Enforced by Design:**
> The Sabr Studio backend strictly prohibits administrative modification of financial records:
> 1. In `order.controller.js`, the `updateOrderStatus` method explicitly destructures incoming request bodies:
>    ```javascript
>    const { orderStatus, status, ...disallowed } = req.body || {};
>    ```
> 2. Any attempt by an administrative user to send `paymentStatus`, `amount`, `totalAmount`, or `currency` in an update payload is rejected.
> 3. Payment statuses can ONLY be updated by the cryptographic Razorpay webhook handler (`POST /api/orders/webhook`) with signed HMAC SHA-256 verification.

---

## 6. Admin Feature Matrix Summary

| Capability | Module | Supported Operations | Validation / Constraints |
|:---|:---|:---|:---|
| **Overview Metrics** | Dashboard | Read, Aggregate, Refresh | Calculates total revenue from verified orders |
| **Project CRUD** | Projects | Create, Read, Update, Delete | Slugs auto-generated, image MIME checked |
| **Grid Placement** | Projects | Reorder, 2D Grid Assignment | Row ID + Column (0-2) positioning |
| **Block Builder** | Projects | Visual Canvas, Drag-and-Drop | 5 block types, CSS color validation |
| **Retail Products** | Retail | Create, Read, Update, Delete | Price numerical, category association |
| **Stock Toggle** | Retail | Quick In-Stock Switch | Optimistic update with automatic error rollback |
| **Categories** | Retail | Create, List, Delete (Cascade) | Database-backed source of truth |
| **Enquiry Triage** | Enquiries | Search, Status Update, Delete | Alias search matching, un-truncated view |
| **Order Tracking** | Orders | Status Update, Tracking ID Save | Financial fields strictly immutable |
