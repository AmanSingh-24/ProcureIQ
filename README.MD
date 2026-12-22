# ProcureIQ

A full-stack MERN application that helps home renovation buyers compare dealer quotations submitted as PDF or Excel (`.xlsx`) files using verified data extraction, deterministic scoring, and structured explanations.

## Problem

When buyers collect renovation quotes from multiple dealers, every quotation arrives in a different PDF or Excel format. Line items are named differently, tax may be included or excluded, items are sometimes omitted, delivery timelines and warranties vary, and arithmetic errors slip through. Comparing quotes manually in spreadsheets is slow and error-prone.

ProcureIQ standardizes the process: dealers upload quotes without seeing buyer budgets, an LLM extracts structured fields with verbatim source lines, buyers verify flagged values, **pure JavaScript code** scores every quote consistently, and an LLM (with template fallback) summarizes the trade-offs before the buyer confirms one deal.

## Features

- **Role-based authentication**: Separate `BUYER` and `DEALER` accounts with `bcryptjs` password hashing, JWT authentication, and server-side ownership checks on every protected route.
- **Buyer listing management**: 3-step procurement wizard (`Basics → Items → Review & submit`) with private, tax-inclusive line budgets (`1–20` items).
- **Server-side budget privacy**: Listing item `budget` fields are stripped on the server from all dealer API responses.
- **Secure quote uploads**: Dealers upload `.pdf` or `.xlsx` files (max 5 MB) validated by extension, MIME type, and magic-byte signature (`%PDF` / `PK`), stored in MongoDB GridFS with SHA-256 checksums and rollback cleanup on failure. One quote per dealer per listing, replaceable while the listing is `OPEN` and extraction has not started.
- **Extraction & verification pipeline**: Reads PDF (`pdf-parse`) and XLSX (`exceljs`, using computed formula values), extracts structured JSON via Groq LLM (or local demo fixtures), and flags blocking and warning issues (missing unit price, unit mismatch, duplicate mapping, unknown IDs, tax basis, arithmetic mismatch, unverified `sourceLine`, unmapped extra lines, missing delivery/warranty).
- **Human-in-the-loop review panel**: Buyers must fix blocking issues, can remove unmapped extra lines, and accept warnings before any deal can be scored. Unverified deals are never passed to the scoring engine.
- **Deterministic scoring & charts**: Pure scoring engine (`score.js`) with Recharts visualizations for adjusted totals and stacked score breakdowns.
- **AI explanation with template fallback**: Summarizes finalized scores and ranks without altering numbers; falls back to a deterministic template if the LLM call or schema validation fails.
- **Atomic deal confirmation**: Atomically closes the listing (`OPEN → CLOSED`), marks the chosen deal `CONFIRMED`, marks all other deals `NOT_SELECTED`, and rejects duplicate confirmations with `409 Conflict`.

## Tech Stack

- **Frontend**: React 19, Vite 8, Tailwind CSS 4 (`@tailwindcss/vite`), React Router 7, Axios, Recharts 3
- **Backend**: Node.js (ES modules), Express 5, Mongoose 9, Zod 4, Multer 2, `bcryptjs`, `jsonwebtoken`, `dotenv`, `cors`
- **Document parsing**: `pdf-parse` v2, `exceljs`
- **Database & file storage**: MongoDB + GridFS (`deals` bucket)
- **LLM provider**: Groq Chat Completions API (JSON mode, low reasoning effort)
- **Testing & linting**: Vitest (`server`), Oxlint (`client`)

## Architecture

```mermaid
flowchart LR
  Buyer["Buyer (React SPA)"] --> API["Express 5 API (/api)"]
  Dealer["Dealer (React SPA)"] --> API
  API --> Mongo["MongoDB (Users, Listings, Deals, Comparisons)"]
  API --> GridFS["MongoDB GridFS (PDF / XLSX blobs)"]
  API --> Parser["readDocument.js (pdf-parse / exceljs)"]
  Parser --> Extract["extract.js (Groq LLM / Demo JSON)"]
  Extract --> Verify["verify.js (Zod + flags)"]
  Verify --> Review["Buyer Review Panel"]
  Review -->|"VERIFIED deals only"| Score["score.js (pure JS maths)"]
  Score --> Explain["explain.js (Groq LLM / Template fallback)"]
```

**Design principle:** The LLM never calculates, scores, or ranks. All totals, adjustments, weights, and tie-breaks live in `server/src/engine/score.js`.

### Folder Overview

```text
ProcureIQ/
├── client/src/
│   ├── api/            # http, auth, listings, deals, comparisons
│   ├── components/     # Sidebar, FormField, StatusBadge, ScoreChart
│   ├── context/        # AuthContext
│   ├── layouts/        # PublicLayout, DashboardLayout
│   ├── pages/
│   │   ├── public/     # Landing, Signup, Login
│   │   ├── buyer/      # MyListings, NewListing, DealsReceived, Comparison
│   │   └── dealer/     # OpenListings, ListingDetail, MyDeals
│   └── routes/         # AppRoutes, ProtectedRoute
├── server/
│   ├── demo/           # Saved demo extraction fixtures (<sha256>.json)
│   ├── src/
│   │   ├── config/     # env.js, db.js
│   │   ├── engine/     # readDocument.js, extract.js, verify.js, score.js, explain.js
│   │   ├── middleware/ # auth.js, requireRole.js, upload.js, validate.js, errorHandler.js
│   │   ├── models/     # User.js, Listing.js, Deal.js, Comparison.js
│   │   ├── modules/    # auth, listings, deals, comparisons
│   │   └── utils/      # ApiError.js, asyncHandler.js, gridfs.js
│   └── tests/          # score.test.js
└── samples/            # dealer-a-clean-quote.pdf, dealer-b-issues-quote.xlsx
```

## Scoring Formula

All calculations are deterministic in `server/src/engine/score.js`:

- **Line cost** (mapped item) = `unitPrice × listing.quantity`
- **Line cost** (unmapped item, `listingItemId: null`) = `unitPrice × quoted.quantity`
- **Quoted subtotal** = sum of all line costs (mapped + unmapped), plus `taxRatePercent%` if `taxIncluded === false`
- **Adjusted total** = `quotedSubtotal + extraCharges` (treated as tax-inclusive) `+ budgets of missing listing items`

Score components (out of **100**):

- **Price (40)** = `40 × lowestAdjustedTotal / thisAdjustedTotal`
- **Coverage (25)** = `25 × quotedItems / totalItems` *(unmapped lines do not count)*
- **Specification (15)** = `15 × matchingItems / totalItems` *(only mapped `match` counts)*
- **Timeline (10)** = `max(0, 10 − max(0, deliveryDays − maxDays))` *(0 if missing)*
- **Warranty (10)** = `10 × min(1, warrantyMonths / requiredWarrantyMonths)` *(0 if missing; 10 if `requiredWarrantyMonths === 0`)*

Final total is rounded to **1 decimal place** from the unrounded sum. Ties are broken by the **lower adjusted total**.

## Setup

### Prerequisites
- Node.js v20+ (tested with v22.14.0)
- MongoDB Atlas cluster or local MongoDB instance
- Groq API key (optional when running with `DEMO_MODE=true`)

### 1. Install dependencies

```bash
cd server
npm install

cd ../client
npm install
```

### 2. Configure environment variables

Create `server/.env` (never commit real secrets):

```env
PORT=5000
MONGO_URI=<your-mongodb-connection-string>
JWT_SECRET=<your-long-random-secret>
LLM_API_KEY=<your-groq-api-key>
LLM_MODEL=<your-groq-model-name>
CLIENT_URL=http://localhost:5173
DEMO_MODE=false
```

Create `client/.env` (copy from `client/.env.example`):

```env
VITE_API_URL=http://localhost:5000/api
```

> `server/src/config/env.js` fails fast at startup if `MONGO_URI` or `JWT_SECRET` is missing.

## Running the App

Start the backend (`http://localhost:5000`):

```bash
cd server
npm run dev
```

Start the frontend (`http://localhost:5173`):

```bash
cd client
npm run dev
```

Verify backend health: `GET http://localhost:5000/api/health` returns `{"data":{"status":"ok"}}`.

### Tests & Checks

```bash
# Scoring unit tests (Vitest)
cd server
npm test

# Client lint and production build
cd client
npm run lint
npm run build
```

## How to Try the Samples

Two sample quotations are included in `samples/` using invented dealer names:

- `samples/dealer-a-clean-quote.pdf` — Clean PDF (`Kaveri Home Build Pvt. Ltd.`, all 3 items, tax-inclusive, 28 days, 12 months warranty).
- `samples/dealer-b-issues-quote.xlsx` — XLSX with intentional issues (`Metro Renovation Supply`, wrong Paint amount `15500` instead of `14000`, missing Bedroom Wardrobe, extra unmapped `Site cleanup kit`, missing warranty, computed formula on Tiles).

Steps to reproduce the spec example:

1. Sign up and log in as a **Buyer**.
2. Click **New procurement** and create a listing with:
   - **Title**: `2BHK Renovation Quote Test`
   - **Max delivery days**: `30`
   - **Required warranty (months)**: `12`
   - **Items** *(important: use quantity `1` and unit `lot` for all three)*:
     | Category | Name | Specification | Quantity | Unit | Budget (₹) |
     |---|---|---|---|---|---|
     | `PAINT` | `Interior Paint` | `Matte washable emulsion` | `1` | `lot` | `18000` |
     | `MATERIAL` | `Vitrified Tiles` | `600x600mm ivory matte` | `1` | `lot` | `28000` |
     | `FURNITURE` | `Bedroom Wardrobe` | `3-door laminated MDF` | `1` | `lot` | `40000` |
3. Sign out, sign up/log in as **Dealer A**, open the listing, and upload `samples/dealer-a-clean-quote.pdf`.
4. Sign out, sign up/log in as **Dealer B**, open the listing, and upload `samples/dealer-b-issues-quote.xlsx`.
5. Log back in as the **Buyer**, open the listing, select both deals, and click **Analyze**.
6. Review the extraction results:
   - Dealer A is marked **Verified** with 0 flags.
   - Dealer B is marked **Needs review** with 3 warnings (wrong Paint amount, unmapped `Site cleanup kit`, missing warranty).
   - You can remove `Site cleanup kit`, optionally set warranty (e.g., `6` months), and click **Accept warnings & verify**.
7. Click **Compare & score** to view the recommendation, score table, charts, reasons with source lines, and confirm one deal.
8. Log back in as both dealers and open **My deals and documents** to verify one sees **Confirmed** and the other sees **Not selected**.

*(With `Site cleanup kit` removed and Dealer B warranty set to `6`, Dealer A scores **99.0** with adjusted total `₹81,000` and Dealer B scores **76.7** with adjusted total `₹79,000`.)*

## Demo Mode

Set `DEMO_MODE=true` in `server/.env` to load saved extraction JSON from `server/demo/<sha256>.json` instead of calling the LLM:

- Fixtures store `listingItemName` (or `null` when unmapped) rather than hard-coded database IDs.
- When loaded, `extract.js` maps each `listingItemName` to the current listing's item `_id` (case-insensitive trimmed match).
- The UI displays a **Demo data** badge on extracted deals and comparison views.
- Pre-saved fixtures are included for both files in `samples/`.

## Screenshots

- Landing page: `<!-- TODO: Add screenshot -->`
- Buyer new listing wizard: `<!-- TODO: Add screenshot -->`
- Extraction review panel: `<!-- TODO: Add screenshot -->`
- Comparison scores, charts & confirmation: `<!-- TODO: Add screenshot -->`
- Dealer open listings & submitted deals: `<!-- TODO: Add screenshot -->`

## Known Limitations

- **No scanned PDFs**: Text extraction uses `pdf-parse` without OCR; scanned or image-only PDFs are rejected with `"Scanned or empty files are not supported"`.
- **Token stored in `localStorage`**: The JWT is stored in browser `localStorage` rather than an `HttpOnly` cookie, making it accessible to client-side scripts if an XSS vulnerability were ever introduced.
- **LLM extraction needs buyer review**: Automated quote extraction can miss or misread ambiguous terms, units, taxes, or arithmetic; every extracted deal must pass verification and buyer review before scoring.
- **No automated rate limiting or email notifications**: Out of scope for this version.
- **Single-currency assumption**: All totals and displays assume INR (`₹`).

## AI Development

### Tools Used

### Prompts & Workflow

### What Worked Well

### Issues Encountered & Fixes

### Verification Approach
