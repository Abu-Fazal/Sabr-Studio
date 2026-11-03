# 🔄 Sabr Studio — Admin Operational Workflows

<p align="center">
  <img src="https://img.shields.io/badge/Sabr_Studio-Workflows-101010?style=for-the-badge&logo=git&logoColor=white" alt="Workflows" />
  <img src="https://img.shields.io/badge/Architecture-End_to_End_Pipelines-10B981?style=for-the-badge" alt="End to End" />
  <img src="https://img.shields.io/badge/Mermaid-Diagrams_Verified-6366F1?style=for-the-badge" alt="Mermaid Verified" />
</p>

---

## 📑 Table of Contents

- [Workflow 1: Administrator Authentication & Session Lifecycle](#workflow-1-administrator-authentication--session-lifecycle)
- [Workflow 2: Architectural Project Lifecycle & Visual Block Builder](#workflow-2-architectural-project-lifecycle--visual-block-builder)
- [Workflow 3: Retail Product Onboarding & Stock Management](#workflow-3-retail-product-onboarding--stock-management)
- [Workflow 4: Client Consultation Lead Triage](#workflow-4-client-consultation-lead-triage)
- [Workflow 5: E-Commerce Order Fulfillment & Dispatch Pipeline](#workflow-5-e-commerce-order-fulfillment--dispatch-pipeline)
- [Workflow 6: Image Upload & Cloudinary Asset Processing](#workflow-6-image-upload--cloudinary-asset-processing)

---

## Workflow 1: Administrator Authentication & Session Lifecycle

This workflow documents how administrators authenticate, receive session tokens, access protected routes, and terminate sessions.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Studio Administrator
    participant UI as React Admin App
    participant Limiter as authLimiter (5/15min)
    participant AuthAPI as POST /api/auth/login
    participant AdminModel as MongoDB (Admin Model)
    participant Protect as protect.middleware.js

    Admin->>UI: Enters Email & Password on /admin/login
    UI->>Limiter: Transmits Credentials
    alt Exceeded Rate Limit
        Limiter-->>UI: 429 Too Many Requests
        UI-->>Admin: Displays "Too many attempts. Try again in 15m."
    else Allowed
        Limiter->>AuthAPI: Passes Request
        AuthAPI->>AdminModel: Queries admin by email
        AdminModel-->>AuthAPI: Returns admin record with bcrypt hash
        AuthAPI->>AuthAPI: Verifies password via bcrypt.compare()
        alt Invalid Password / Inactive Status
            AuthAPI-->>UI: 401 Unauthorized ("Invalid credentials")
            UI-->>Admin: Shows error feedback
        else Valid Active Admin
            AuthAPI->>AuthAPI: Signs JWT token with secret & subject ID
            AuthAPI-->>UI: Sets HTTP-Only Cookie (token) + 200 OK
            UI->>UI: Updates AuthContext state
            UI-->>Admin: Redirects to /admin (Dashboard Overview)
        end
    end

    Note over UI,Protect: Subsequent Administrative Requests
    UI->>Protect: GET /api/admin/* (Cookie attached automatically)
    Protect->>Protect: Verifies JWT signature & checks admin.status === 'active'
    Protect-->>UI: 200 OK with requested operational data
```

---

## Workflow 2: Architectural Project Lifecycle & Visual Block Builder

This workflow maps the full lifecycle of creating an architectural case study and styling its page using the drag-and-drop structural customizer (`DetailBlocksEditor`).

```mermaid
flowchart TD
    A[Admin opens /admin/projects] --> B[Clicks 'Add Project' Button]
    B --> C[Fills Core Metadata: Title, Category, Year, Location, Area]
    C --> D[Selects Cover Image File]
    D --> E[Triggers uploadImagesSequentially]
    E --> F[POST /api/admin/uploads -> Cloudinary 'sabrstudio/projects']
    F --> G[Cover Image URL returned and set in Project Form]
    G --> H[Clicks 'Create Project']
    H --> I[POST /api/admin/projects saved to MongoDB]
    
    I --> J[Project appears in catalog table]
    J --> K[Admin clicks 'Customize' on Project Row]
    K --> L[DetailBlocksEditor opens in 3-Panel View]
    
    L --> M[Admin drags Element from Catalog or clicks Chip]
    M --> N{Selected Block Type}
    N -->|Color Palette| O1[Add Swatches with Hex Codes & Labels]
    N -->|Keywords| O2[Add Architectural Tag List]
    N -->|Structured List| O3[Add List with Bullets / Numbers / Checkmarks]
    N -->|Text Section| O4[Configure Heading Level, Body Copy, Font Size, Align]
    N -->|Image Block| O5[Upload Asset, Select Aspect Ratio & Layout]
    
    O1 --> P[DropZone calculates closest slot via rectDistance]
    O2 --> P
    O3 --> P
    O4 --> P
    O5 --> P
    
    P --> Q[Canvas displays real-time layout replica]
    Q --> R[Admin reviews layout & clicks 'Save Changes']
    R --> S[PUT /api/admin/projects/:id persists detailBlocks array]
    S --> T[Public Project Page /projects/:slug renders blocks identically]
```

---

## Workflow 3: Retail Product Onboarding & Stock Management

This workflow governs inventory updates, category creation, and stock toggling.

```mermaid
flowchart TD
    Start[Admin accesses /admin/retail] --> ActionChoice{Desired Action}
    
    ActionChoice -->|Add New Edition| AddModal[Open 'Add Item' Modal]
    AddModal --> InputFields[Input Title, Dimensions, Materials, Price in INR]
    InputFields --> CatSelect{Category Exists?}
    CatSelect -->|Yes| PickCat[Select Existing Category]
    CatSelect -->|No| CreateCat[Choose '+ Add New Category...']
    CreateCat --> SaveCat[POST /api/admin/retail/categories]
    SaveCat --> PickCat
    PickCat --> UploadImg[Upload Product Image to Cloudinary 'sabrstudio/retail']
    UploadImg --> SaveProduct[POST /api/admin/retail]
    SaveProduct --> RefreshCatalog[Item added to live retail catalog]
    
    ActionChoice -->|Quick Stock Toggle| ClickBadge[Admin clicks 'In Stock' / 'Sold Out' badge]
    ClickBadge --> OptimisticUI[Table updates UI badge instantly]
    OptimisticUI --> APICall[PUT /api/admin/retail/:id with toggled inStock]
    APICall --> CheckResult{API Response}
    CheckResult -->|Success| KeepState[Persist state in component]
    CheckResult -->|Failure| Rollback[Revert UI badge to previous state and notify]
    
    ActionChoice -->|Delete Edition| ConfirmDel[Confirm via window.confirm]
    ConfirmDel --> DELETE_API[DELETE /api/admin/retail/:id]
    DELETE_API --> RemoveRow[Remove item from table]
```

---

## Workflow 4: Client Consultation Lead Triage

This workflow illustrates how inbound client consultation requests are triaged, researched, and resolved.

```mermaid
sequenceDiagram
    autonumber
    actor Client as Prospective Client
    participant PublicSite as Public /contact Page
    participant EnquiryAPI as POST /api/enquiries
    participant MailService as Nodemailer / SMTP
    participant DB as MongoDB (Enquiry Model)
    actor Admin as Studio Administrator
    participant AdminUI as /admin/enquiries

    Client->>PublicSite: Fills Contact Form (Name, Email, Phone, Message)
    PublicSite->>EnquiryAPI: Submits enquiry payload
    EnquiryAPI->>DB: Stores enquiry record with status = 'new'
    EnquiryAPI->>MailService: Dispatches studio notification email
    MailService-->>EnquiryAPI: Email delivery confirmed
    EnquiryAPI-->>PublicSite: Returns 201 Created

    Note over Admin,AdminUI: Administrative Triage Routine
    Admin->>AdminUI: Opens Enquiries Work Surface
    AdminUI->>DB: GET /api/admin/enquiries
    DB-->>AdminUI: Returns list of client enquiries
    Admin->>AdminUI: Filters by "New" or searches client name
    Admin->>AdminUI: Clicks Eye Icon to view full message & email delivery status
    Admin->>Client: Initiates architectural consultation (Email / Phone)
    Admin->>AdminUI: Updates status dropdown from "new" to "contacted"
    AdminUI->>DB: PATCH /api/admin/enquiries/:id/status
    DB-->>AdminUI: Status updated successfully
```

---

## Workflow 5: E-Commerce Order Fulfillment & Dispatch Pipeline

This workflow governs how verified online orders are managed through dispatch and courier tracking injection.

```mermaid
flowchart LR
    A[Order Verified by Razorpay Webhook] --> B[Appears in /admin/orders table]
    B --> C[Admin clicks 'Details' to inspect line items & address]
    C --> D[Studio workshop packs bespoke edition]
    D --> E[Admin sets Order Status to 'processing']
    E --> F[Courier carrier collects shipment]
    F --> G[Admin inputs Courier AWB in Tracking ID box]
    G --> H[Admin clicks Checkmark Save Button]
    H --> I[PATCH /api/admin/orders/:id/tracking persists AWB]
    I --> J[Admin advances Order Status to 'shipped']
    J --> K[Client can track parcel using AWB]
    K --> L[Delivery completed -> Status set to 'delivered']
```

---

## Workflow 6: Image Upload & Cloudinary Asset Processing

All administrative media uploads follow this strict security and transformation pipeline.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Administrator
    participant UI as Admin Form (Projects / Retail)
    participant UploadMW as Multer Memory Middleware
    participant MagicBytes as File Type Validator
    participant Cloudinary as Cloudinary CDN
    participant API as uploadController.js

    Admin->>UI: Selects image file (.jpg, .png, .webp)
    UI->>UI: Validates file size (< 10MB) & MIME type
    UI->>UploadMW: POST /api/admin/uploads (multipart/form-data)
    UploadMW->>MagicBytes: Inspects initial buffer bytes for authentic image signature
    alt Invalid Header / Corrupted Buffer
        MagicBytes-->>UI: 400 Bad Request ("Invalid image format")
    else Valid Image
        MagicBytes->>API: Hands sanitized buffer
        API->>Cloudinary: Streams buffer into sabrstudio/ folder with WebP optimization
        Cloudinary-->>API: Returns secure_url, public_id, width, height
        API-->>UI: Returns { success: true, url, public_id }
        UI->>UI: Previews image & attaches URL to submission payload
    end
```
