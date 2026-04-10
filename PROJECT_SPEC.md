# LocalPRO Listing Automation Platform — Project Spec

## Overview
A real estate listing management platform that automates the tedious work agents do when onboarding a new property. Agent enters listing details once, and the system handles team notification, AI marketing content generation, and media scheduling automatically.

## Tech Stack
- **Frontend:** React 18 + Vite + Tailwind CSS v4 + Zustand
- **Backend:** Supabase (PostgreSQL + Auth + Storage)
- **AI:** Groq API (Llama 3 70B) for marketing content generation
- **Automation:** n8n (self-hosted or cloud) for email notification workflow
- **Address Validation:** Google Places Autocomplete API (or Mapbox)
- **Export:** SheetJS (xlsx) for Excel export of scheduled media

## Core User Flow

```
Agent opens app
  → Fills intake form (address autocomplete, price, photos, features)
  → Clicks "Submit Listing"
  → System automatically:
      1. Sends email notification to team via n8n webhook
      2. Generates marketing copy (MLS description, Instagram caption, Facebook post) via Groq
      3. Creates media schedule entries with target dates and exports to Excel
  → Listing appears on Kanban dashboard as "Marketing Ready"
  → Agent reviews generated content, can edit if needed
  → Agent posts content manually, clicks "Mark Live"
  → If scheduled date passes without posting → status becomes "Stale"
```

## Database Schema (Supabase)

### Table: listings
```sql
create table listings (
  id uuid default gen_random_uuid() primary key,
  address text not null,
  city text not null,
  state text not null,
  zip text not null,
  price numeric not null,
  bedrooms integer not null,
  bathrooms numeric not null,
  sqft integer,
  features text, -- comma separated: "granite counters, new roof, pool"
  photos text[], -- array of Supabase storage URLs
  agent_name text not null,
  agent_email text not null,
  status text default 'new' check (status in ('new', 'notified', 'marketing_generated', 'media_scheduled', 'live', 'stale')),
  mls_description text,
  instagram_caption text,
  facebook_post text,
  email_template text,
  notification_sent_at timestamptz,
  marketing_generated_at timestamptz,
  media_scheduled_at timestamptz,
  live_at timestamptz,
  instagram_schedule_date date,
  facebook_schedule_date date,
  email_schedule_date date,
  created_at timestamptz default now()
);
```

## Pages / Views

### 1. New Listing Form (`/new`)
- Google Places Autocomplete for address (auto-fills city, state, zip)
- Price input with currency formatting
- Bedrooms / Bathrooms selectors
- Square footage (optional)
- Key features text area
- Photo upload (up to 5 photos, stored in Supabase Storage)
- Agent name + email (pre-filled if logged in)
- "Submit Listing" button → triggers all 3 automations sequentially
- Show progress indicator as each automation completes:
  ✅ Team Notified → ✅ Marketing Generated → ✅ Media Scheduled

### 2. Pipeline Dashboard (`/` — home page)
- Kanban board with columns: New | Notified | Marketing Ready | Media Scheduled | Live | Stale
- Each card shows: property photo thumbnail, address, price, agent, time since creation
- Click card → opens detail drawer/modal
- Cards in "Media Scheduled" auto-move to "Stale" if schedule date passes without being marked Live
- Drag not required — status changes via buttons in detail view

### 3. Listing Detail (`/listing/:id`)
- Full listing info at top (address, price, beds/baths, photos)
- Tabs or sections:
  - **Notification Log:** timestamp + "Sent to team via email" confirmation
  - **Marketing Content:** editable text fields for MLS description, Instagram caption, Facebook post, email template. Show "Regenerate" button to re-run AI.
  - **Media Schedule:** table showing platform, content preview, scheduled date, status (pending/posted/stale)
  - **Actions:** "Mark as Live" button, "Export Schedule to Excel" button

### 4. Activity Feed (optional, nice-to-have)
- Simple log showing: "Listing 123 Oak St created", "Team notified", "Marketing generated", etc.
- Reverse chronological

## Automation Details

### Automation 1: Team Notification (n8n)
- Frontend POSTs to n8n webhook URL on listing creation
- Payload: `{ address, price, bedrooms, bathrooms, agent_name, agent_email, listing_url }`
- n8n workflow:
  1. Receive webhook
  2. Send email via Gmail node to agent_email (and any team emails)
  3. Email content: "New listing submitted: [address], $[price], [beds]BR/[baths]BA — Agent: [agent_name]. View listing: [listing_url]"
- Frontend updates listing status to "notified" and saves notification_sent_at

### Automation 2: AI Marketing Generation (Groq)
- After notification succeeds, frontend calls Groq API
- System prompt:
```
You are an expert real estate marketing copywriter. Given property details, generate exactly 4 pieces of content in JSON format:

1. "mls_description": A professional MLS listing description (120-150 words). Highlight key features, location benefits, and lifestyle appeal. Use descriptive but not exaggerated language.

2. "instagram_caption": An engaging Instagram caption (40-60 words) with relevant hashtags. Make it scroll-stopping and aspirational.

3. "facebook_post": A Facebook post (80-100 words) that's informative and shareable. Include a call to action.

4. "email_template": A short email to potential buyers (80-100 words). Subject line + body. Professional and inviting.

Respond ONLY with valid JSON, no markdown, no backticks.
```
- User prompt: property details (address, price, beds, baths, sqft, features)
- Parse JSON response, save all 4 fields to listing row
- Update status to "marketing_generated"

### Automation 3: Media Scheduling
- After marketing generation, auto-create schedule:
  - Instagram: tomorrow at 10:00 AM
  - Facebook: tomorrow at 2:00 PM  
  - Email blast: 3 days from now at 9:00 AM
- Save dates to listing row
- Generate Excel file with columns: Platform, Content, Scheduled Date, Status
- Store Excel in Supabase Storage, link in listing detail
- Update status to "media_scheduled"

### Stale Detection
- On dashboard load (or via Supabase cron/edge function), check all "media_scheduled" listings
- If all schedule dates have passed and status is not "live" → update to "stale"
- Stale cards appear in red/orange on the Kanban board

## UI Design Guidelines
- Clean, modern, professional — real estate agents are not developers
- Color palette: white background, navy/dark blue accents (#1a365d), gold/amber for CTAs (#d69e2e)
- Font: Inter or system font stack
- Card-based layout for listings
- Generous whitespace
- Mobile-responsive (agents use phones constantly)
- No developer jargon in the UI — "Submit Listing" not "Create Record"
- Show automation progress with simple checkmark animations
- Photo-forward design — hero image on each listing card

## Loom Video Structure (5 minutes)
1. (0:00-0:30) Intro: "I built a listing automation platform for real estate agents..."
2. (0:30-1:30) Demo intake form: fill in a real-looking listing, show address autocomplete, upload photos, submit
3. (1:30-3:00) Show automations firing: email arrives in inbox (show actual email), AI-generated marketing content appears, media schedule created
4. (3:00-4:00) Show Kanban dashboard: card moved through pipeline, show listing detail with all generated content
5. (4:00-4:30) Show Excel export of media schedule
6. (4:30-5:00) "If I had more time: real Instagram API posting, team role management, analytics dashboard for listing performance, client-facing portal"

## File Structure
```
localpro-listings/
├── src/
│   ├── components/
│   │   ├── IntakeForm.jsx
│   │   ├── KanbanBoard.jsx
│   │   ├── KanbanCard.jsx
│   │   ├── ListingDetail.jsx
│   │   ├── MarketingContent.jsx
│   │   ├── MediaSchedule.jsx
│   │   ├── AutomationProgress.jsx
│   │   └── PhotoUpload.jsx
│   ├── stores/
│   │   └── listingStore.js
│   ├── services/
│   │   ├── supabase.js
│   │   ├── groq.js
│   │   ├── n8n.js
│   │   └── excel.js
│   ├── pages/
│   │   ├── Dashboard.jsx
│   │   ├── NewListing.jsx
│   │   └── ListingView.jsx
│   ├── App.jsx
│   └── main.jsx
├── .env.example
├── package.json
├── tailwind.config.js
├── vite.config.js
└── README.md
```

## Implementation Notes And Issues Seen

- `VITE_N8N_WEBHOOK_URL` must be the Webhook node URL, not the workflow editor page. Valid forms are `/webhook/...` or `/webhook-test/...`.
- Keep an importable n8n workflow JSON in the repo. Local `localhost:5678` instances are often only reachable from the user's browser session, not every automation environment.
- In local development, n8n webhook calls should go through the Vite dev server proxy to avoid browser CORS preflight failures against `localhost:5678`.
- The Google Places field should load the Maps script dynamically when a key is present and degrade to manual address entry when the script is unavailable.
- The Excel export helper should lazy-load `xlsx` so spreadsheet code does not bloat the initial app bundle.
- Shared browser modules should avoid top-level `await`; Vite production builds can fail on default browser targets if top-level `await` is used casually.
- Restart the Vite dev server after any `.env` change. The browser can otherwise keep using stale keys and show misleading `401 Unauthorized` responses.
- Supabase setup must include both schema and policies. The browser client needs:
  - `listings` table `select`, `insert`, and `update` access for the chosen auth role
  - `storage.objects` access for uploads into the configured bucket
- A public bucket in Supabase does not automatically allow uploads. Public only means public read access.
- Photo upload paths should preserve the original extension once. Avoid generating names like `foo.jpg.jpg` or `bar.webp.webp`.
- The upload layer may temporarily fall back to `blob:` preview URLs if Supabase storage fails, but production-quality debugging should expose the actual storage error message to the user or logs.
