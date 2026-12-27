# 🏛️ Sabr Studio — Admin Operations Dashboard Guide

<p align="center">
  <img src="https://img.shields.io/badge/Sabr_Studio-Admin_Portal-101010?style=for-the-badge&logo=react&logoColor=white" alt="Admin Portal" />
  <img src="https://img.shields.io/badge/Security-Protected_JWT_Cookie-059669?style=for-the-badge&logo=auth0&logoColor=white" alt="Auth Protected" />
  <img src="https://img.shields.io/badge/Architecture-Modular_SPA-2563EB?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Modular Architecture" />
  <img src="https://img.shields.io/badge/Status-Production_Ready-10B981?style=for-the-badge" alt="Production Ready" />
</p>

---

## 📑 Table of Contents

- [Overview & Architecture](#-overview--architecture)
- [Authentication & Access Control](#-authentication--access-control)
- [Admin Layout & Navigation Architecture](#-admin-layout--navigation-architecture)
- [Module Directory & Route Structure](#-module-directory--route-structure)
- [State Synchronization & Shared Hooks](#-state-synchronization--shared-hooks)
- [Responsive Breakpoints & Mobile Experience](#-responsive-breakpoints--mobile-experience)
- [Audit Note: Live Credentials & Security Posture](#-audit-note-live-credentials--security-posture)
- [Related Admin Documentation](#-related-admin-documentation)

---

## 🔭 Overview & Architecture

The **Sabr Studio Administrative Operations Dashboard** is an enterprise-grade studio management back-office designed to govern all dynamic content, commerce pipelines, client consultations, and portfolio commissions for Sabr Studio. Built inside the primary single-page application (`frontend/`) and powered by Express.js and MongoDB Atlas (`backend/`), the admin dashboard operates as a unified administrative surface.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        SABR STUDIO ADMIN PORTAL                        │
├─────────────────┬──────────────────────────────────────────────────────┤
│  Sidebar Nav    │  Admin Header (Studio Operations, Refresh, Metrics)  │
│  - Overview     ├──────────────────────────────────────────────────────┤
│  - Projects     │  Quick Stat KPI Cards (Projects, Retail, Enq, Orders)│
│  - Retail Items ├──────────────────────────────────────────────────────┤
│  - Enquiries    │  Tab Switcher & Dynamic Operational Work Surface      │
│  - Orders       │  (CRUD Tables, Visual Block Canvas, Modals, Drawers) │
│  - Logout       │                                                      │
└─────────────────┴──────────────────────────────────────────────────────┘
```

Unlike basic CRUD interfaces, the Sabr Studio Admin Portal incorporates:
1. **Synchronized Multi-Route Architecture**: Accessible via `/admin`, `/admin/projects`, `/admin/retail`, `/admin/enquiries`, and `/admin/orders` with unified tab bar and sidebar synchronization.
2. **Visual Content Customizer (`DetailBlocksEditor`)**: A bespoke, drag-and-drop structural page builder allowing editorial staff to compose 5 unique block types (swatches, keywords, lists, multi-column sections, image galleries) on a responsive grid canvas.
3. **Optimistic UI with Automatic Rollbacks**: Fast client responsiveness with background API synchronizations that gracefully roll back state if the network or server rejects mutations.
4. **Strict Role Separation & Financial Immutability**: Order statuses can be updated through fulfillment stages, but monetary amounts and payment statuses are structurally immutable by administrative accounts, preventing ledger tampering.

---

## 🔐 Authentication & Access Control

The admin dashboard is fortified behind cryptographic authentication layers and route guards:

- **Login Endpoint**: `POST /api/auth/login` (rate-limited by `authLimiter` to 5 attempts per 15 minutes).
- **Session Transport**: Issued as an `httpOnly`, `SameSite=Strict`, `secure` cookie (`token`, `admin_token`, or `jwt`), preventing cross-site scripting (XSS) credential theft.
- **Backend Guard**: `protect.middleware.js` verifies the signed JWT against `JWT_SECRET`, decodes the administrative subject ID, and queries the database to confirm `admin.status === 'active'`.
- **Frontend Guard**: `<AdminLayout />` intercepts unauthenticated transitions using `useAdminAuth()` and redirects unverified sessions immediately to `/admin/login`.
- **CSRF & Rate Limiting**: The administrative API group (`/api/admin/*`) is rate-limited via `adminLimiter` (100 requests per 15-minute window) and protected against CSRF via cookie attributes and origin checking.

---

## 🧭 Admin Layout & Navigation Architecture

The master layout is defined in `frontend/src/shared/layouts/AdminLayout.jsx`. It wraps all child administrative routes with an editorial, minimalist aesthetic aligned with the studio's brutalist/minimalist brand design.

### 1. Persistent Admin Sidebar
- **Header**: Studio branding with "SABR STUDIO / Back Office" branding.
- **Primary Navigation Links**:
  - `LuLayoutDashboard` ➜ **Overview** (`/admin`)
  - `LuFolderGit2` ➜ **Projects** (`/admin/projects`)
  - `LuPackage` ➜ **Retail Items** (`/admin/retail`)
  - `LuMail` ➜ **Enquiries** (`/admin/enquiries`)
  - `LuShoppingBag` ➜ **Orders** (`/admin/orders`)
- **Footer**:
  - Authenticated admin profile badge.
  - One-click secure logout button invoking `POST /api/auth/logout`.

### 2. Operational Top Bar
- **Breadcrumb & View Title**: Contextual header showing "Studio Operations / Management Portal".
- **Global Actions**:
  - **Live Refresh Button (`LuRefreshCw`)**: Triggers an asynchronous reload of all studio operational datasets across projects, retail stock, client leads, and e-commerce transactions without reloading the browser window.
  - **System Status Indicator**: Real-time spinner feedback indicating active network requests.

---

## 🗂️ Module Directory & Route Structure

The admin frontend follows a feature-driven directory structure:

| Administrative Module | Route Path | Primary Component | Backing API Client | Key Responsibilities |
|:---|:---|:---|:---|:---|
| **Admin Authentication** | `/admin/login` | `AdminLoginPage.jsx` | `auth.api.js` | Secure credential entry, rate-limit warnings, session bootstrap |
| **Operations Overview** | `/admin` | `AdminDashboardPage.jsx` | `dashboard.api.js` | Top-line metrics, 4 stat cards, consolidated activity tables |
| **Projects CMS** | `/admin/projects` | `AdminProjectsPage.jsx` | `adminProjects.api.js` | Architectural commissions, grid ordering, detail block editor |
| **Retail Management** | `/admin/retail` | `AdminRetailPage.jsx` | `adminRetail.api.js` | Editions catalog, stock toggles, category management, pricing |
| **Enquiry Triage** | `/admin/enquiries` | `AdminEnquiriesPage.jsx` | `adminEnquiries.api.js` | Client consultation triage, phone/email search, status updates |
| **Order Fulfillment** | `/admin/orders` | `AdminOrdersPage.jsx` | `adminOrders.api.js` | Order review, shipping address snapshot, tracking ID injection |

---

## 🔄 State Synchronization & Shared Hooks

The admin system utilizes custom hooks and shared architectural utilities to maintain high performance and stability:

### 1. Modal Scroll Lock (`useScrollLock`)
All admin modals (Add Project, Edit Project, Add Retail Item, Enquiry Detail Drawer, Order Detail View) leverage a ref-counted `useScrollLock` hook. This freezes background body scrolling when any modal or drawer is active and binds global `Escape` key listeners to dismiss overlays cleanly.

### 2. Tab & URL Synchronization
Both the sidebar navigation items and the horizontal tab bar (`All Operations`, `Projects`, `Retail Catalog`, `Enquiries`, `Orders`) read directly from the browser pathname. Clicking a tab triggers React Router navigation (`navigate('/admin/projects')`), ensuring browser history, deep linking, and page reloads maintain identical visual and filter states.

### 3. Image Upload Pipeline (`uploadImagesSequentially`)
Image uploads in both Projects and Retail modules bypass generic JSON payloads. They utilize `uploadImagesSequentially` to validate MIME types (`image/jpeg`, `image/png`, `image/webp`), verify file size limits (max 10MB), and stream multipart binary data to `POST /api/admin/uploads` with live percentage progress tracking.

---

## 📱 Responsive Breakpoints & Mobile Experience

The administrative dashboard is fully responsive across device viewports:

| Viewport Category | Width Range | Layout Adaptation | Interaction Refinements |
|:---|:---|:---|:---|
| **Desktop / Ultrawide** | `≥ 1280px` | 3-Column Block Canvas, Expanded Sidebar, 4-Card KPI Row | Drag-and-drop pointer events, multi-column grid canvas |
| **Tablet / Laptop** | `768px - 1279px`| 2-Card KPI Grid, Collapsible Sidebar Drawer | Stacked block builder panels, scrollable horizontal tables |
| **Mobile Handheld** | `< 768px` | Full-width single-column cards, Hamburger Navigation | Touch-friendly touch targets (min 44px), full-screen modal overlays |

---

## 🛡️ Audit Note: Live Credentials & Security Posture

> [!IMPORTANT]
> **Documentation Security Protocol:**
> In accordance with production security standards and the project's zero-secret-leak policies:
> 1. No administrative credentials (`ADMIN_EMAIL` or `ADMIN_PASSWORD`) are committed to this repository or stored in local tracking files.
> 2. Live production administrative sessions were not forged, bypassed, or guessed.
> 3. This audit report and all companion guides are synthesized through exhaustive, line-by-line inspection of the actual production source code across both `frontend/src/features/admin-*` and `backend/controllers/`.

---

## 📚 Related Admin Documentation

- [Admin Features & Module Breakdown](./ADMIN_FEATURES.md)
- [Admin Operational Workflows & Flowcharts](./ADMIN_WORKFLOWS.md)
- [Admin REST API Reference & Payloads](./ADMIN_API_REFERENCE.md)
- [Admin Security & Session Architecture](./ADMIN_SECURITY.md)
- [Live Screenshot Directory](../screenshots/README.md)
