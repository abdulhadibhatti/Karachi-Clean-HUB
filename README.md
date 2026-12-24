# KARACHI CLEAN HUB — AI-Powered Smart Waste Management Platform

An AI-powered smart city waste management platform for Karachi built with **Next.js (App Router, TypeScript, Tailwind CSS)**, **Supabase PostgreSQL & Edge Functions**, **Recharts**, and server-side **Google Gemini Multimodal AI** (`@google/genai`).

## Core AI Capabilities

1. **AI Waste Image Recognition (`/detect` & `/report`)**
   - Upload garbage photos (JPEG/PNG/WEBP/HEIC, max 5 MB, server-side MIME & magic-byte validation).
   - Gemini Vision classifies waste into the 7 official categories: **Plastic, Paper, Glass, Metal, Organic, Household, Mixed Waste**.
   - Suggests proper disposal & recycling methods and flags hazards.
   - Only displays confidence scores when genuinely returned by the model (never fabricates percentages).
   - Stores every detection record in the database.

2. **AI Complaint Analyzer (`/report` & `/admin`)**
   - Analyzes citizen complaint descriptions to suggest waste category, urgency level (**Low / Medium / High**), responsible Karachi sanitation department, short summary, and recommended admin action.
   - **Human-in-the-loop governance:** AI recommendations are strictly advisory and can never approve or resolve complaints on their own.

3. **CleanBot — Multilingual Floating AI Chatbot (Global Widget)**
   - Available on every page via the floating bottom-right launcher.
   - Answers waste management, recycling, reporting, tracking, and eco-awareness questions in **English, Urdu (اردو), and Roman Urdu**.
   - Automatically queries the live database when a citizen mentions a Tracking ID (`KCH-...`).

4. **AI Smart Collection Recommendations (`/admin/ai-insights`)**
   - Computes real database metrics (total/open/high-urgency complaints, repeat locations) and uses Gemini to recommend priority Karachi collection areas and actions.

5. **AI Garbage Hotspot Analysis (`/admin/ai-insights`)**
   - Analyzes historical complaint records to surface repeated dumping spots and area-wise risk levels.
   - Clearly distinguishes **historical data analysis** from live sensor data or future predictions.

6. **AI Recycling Advisor (`/recycle`)**
   - Separate multimodal assistant: upload a waste image and/or ask about any material in English, Urdu, or Roman Urdu.
   - Returns recycling steps, separation instructions, creative reuse ideas, and Karachi-practical eco guidance.

7. **AI Environmental Reports (`/admin/ai-insights`)**
   - Generates **Daily (24h)** and **Weekly (7d)** waste management summaries strictly from actual stored database records.
   - Exports reports as Markdown (`.md`).

8. **Dedicated AI Insights Dashboard (`/admin/ai-insights`)**
   - Unified dashboard covering Waste Detection, Complaint Analysis, Collection Recommendations, Hotspot Analysis, and Environmental Reports with Recharts visualizations and recommendation panels.

---

## Security & Responsible AI Design

- **Server-Side Keys Only:** `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are strictly server-side (`src/lib/gemini.ts` and `src/lib/db.ts` throw if imported in client code).
- **Zero Fabricated AI or Live Data:** When `GEMINI_API_KEY` is missing, rate-limited, or unreachable, clear fallback messages are displayed instead of fake AI output.
- **Explicit Sample Data Tagging:** The optional demo seed (`POST /api/seed` or `supabase/seed.sql`) marks every sample complaint with `is_sample = true` and labels it `SAMPLE` in the UI.
- **Human Approval Audit Trail:** Every complaint status change requires a human reviewer name and timestamp.

---

## Local Setup

### 1. Prerequisites
- **Node.js 20+ (LTS)** and **npm**
- A **Google Gemini API Key** (from Google AI Studio)
- Optional: A **Supabase** project (without Supabase credentials, the app persists transparently to `data/local-db.json` for instant local demos).

### 2. Install & Configure
```bash
npm install
cp .env.example .env.local
```
Edit `.env.local` and set:
```env
GEMINI_API_KEY=your_real_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash

# Optional Supabase Cloud PostgreSQL
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Optional demo passcode protecting PATCH/DELETE admin routes
ADMIN_DEMO_PASSCODE=
```

### 3. Run Locally
```bash
npm run dev
```
Open `http://localhost:3000`.

### 4. Supabase Database & Edge Functions (Optional Cloud Deployment)
- Run `supabase/migrations/001_initial_schema.sql` in the **Supabase SQL Editor**.
- Optionally run `supabase/seed.sql` to insert clearly labeled `is_sample = true` Karachi complaints.
- Deploy Edge Functions (5 provided under `supabase/functions/`):
  ```bash
  supabase secrets set GEMINI_API_KEY=your_real_gemini_api_key
  supabase functions deploy analyze-waste-image
  supabase functions deploy analyze-complaint
  supabase functions deploy cleanbot-chat
  supabase functions deploy recycling-advisor
  supabase functions deploy generate-report
  ```

---

## API Routes

| Route | Method | Purpose |
|---|---|---|
| `/api/status` | `GET` | Reports whether Gemini & Supabase are configured (never leaks keys) |
| `/api/complaints` | `GET`, `POST` | List/filter complaints; create complaint + run advisory AI analyzer |
| `/api/complaints/[id]` | `GET`, `PATCH`, `DELETE` | Fetch by ID/Tracking ID; human admin review update; delete |
| `/api/seed` | `POST` | Opt-in load/clear clearly tagged sample demo data |
| `/api/ai/waste-recognition` | `GET`, `POST` | List saved scans; validate & analyze garbage photo with Gemini Vision |
| `/api/ai/complaint-analyze` | `POST` | Re-run advisory AI analysis for an existing complaint |
| `/api/ai/chat` | `GET`, `POST` | CleanBot multilingual chat history & Gemini response (with DB tracking lookup) |
| `/api/ai/recycling-advisor` | `GET`, `POST` | Recycling advisor history & multimodal guidance |
| `/api/ai/recommendations` | `GET`, `POST` | Deterministic area priority metrics + Gemini collection recommendations |
| `/api/ai/hotspots` | `GET`, `POST` | Historical hotspot analysis + Gemini summary |
| `/api/ai/reports` | `GET`, `POST` | Daily/Weekly environmental reports strictly from real DB records |
