# CODEX.md — LocalPRO Listing Automation Platform

## Project Context
Real estate listing automation platform. Agent enters property details once, system auto-notifies team via email (n8n webhook), generates AI marketing content (Groq/Llama 3), and creates a media posting schedule with Excel export.

## Tech Stack (do not deviate)
- React 18 + Vite
- Tailwind CSS v4 (utility-first, no CSS modules, no styled-components)
- Zustand (state management, separate stores per domain)
- Supabase (database, auth, storage)
- Groq API with Llama 3 70B (AI content generation)
- n8n webhook (email notification automation)
- SheetJS (xlsx) for Excel export
- Google Places Autocomplete (address input)
- React Router v6 (routing)

## Architecture Rules
- Single-page app, no SSR, no Next.js
- All API keys in .env, never hardcoded
- Supabase client initialized once in services/supabase.js
- Groq calls happen client-side (for this prototype; production would use a backend proxy)
- n8n webhook is a simple POST request from the frontend
- All automations trigger sequentially after form submission: notify → generate → schedule
- Status flow: new → notified → marketing_generated → media_scheduled → live | stale

## Code Style
- Functional components only, no class components
- Hooks: useState, useEffect, useRef, useCallback. Import from react explicitly.
- Zustand stores in src/stores/ — one file per domain (listingStore.js)
- Service files in src/services/ — one per external integration (supabase.js, groq.js, n8n.js, excel.js)
- Page components in src/pages/ — matched to routes
- Reusable components in src/components/
- No prop drilling beyond 2 levels — use Zustand or pass via props
- Async/await everywhere, no .then() chains
- Try/catch on all API calls with user-facing error messages
- No console.log in production code — use toast notifications for user feedback

## UI Design Rules
- Target user: real estate agent (non-technical, uses phone a lot)
- Color palette:
  - Background: white (#ffffff)
  - Primary: navy (#1a365d)
  - Accent/CTA: amber/gold (#d69e2e)
  - Success: green (#38a169)
  - Error: red (#e53e3e)
  - Stale: orange (#dd6b20)
  - Text: dark gray (#2d3748)
  - Muted: gray (#a0aec0)
- Font: Inter via Google Fonts, fallback to system stack
- Border radius: rounded-xl for cards, rounded-lg for buttons and inputs
- Shadow: shadow-md on cards, shadow-sm on inputs
- All buttons: minimum height 44px (mobile touch target)
- No developer jargon in UI labels
- Photo-forward: listing cards always show hero image
- Mobile-responsive: test at 375px width
- Toast notifications for automation progress (use react-hot-toast)
- Generous padding: p-6 on cards, p-4 on form fields
- Kanban columns: min-width 280px, horizontal scroll on mobile

## Component Specifications

### IntakeForm.jsx
- Google Places Autocomplete on address field — auto-populate city, state, zip
- Price input: format as currency on blur ($450,000)
- Bedrooms: number input, 1-10 range
- Bathrooms: number input, 0.5 step (for half baths)
- Sqft: optional number input
- Features: textarea, placeholder "granite counters, new roof, pool, corner lot..."
- Photos: file input, accept image/*, max 5 files, preview thumbnails before upload
- Agent name + email: text inputs
- Submit button: "Submit Listing" in amber/gold, full width on mobile
- On submit: show AutomationProgress overlay with 3 steps

### AutomationProgress.jsx
- Modal/overlay that appears after form submit
- 3 steps displayed vertically:
  1. "Notifying team..." → ✅ "Team notified"
  2. "Generating marketing content..." → ✅ "Content ready"
  3. "Creating media schedule..." → ✅ "Schedule created"
- Each step shows a spinner while in progress, checkmark when done
- After all 3 complete: "All done! View listing" button → navigates to listing detail
- If any step fails: show error message with retry button for that step

### KanbanBoard.jsx
- 6 columns: New, Notified, Marketing Ready, Media Scheduled, Live, Stale
- Fetch all listings from Supabase, group by status
- Each column shows count badge
- Column colors: default gray, Live = green background, Stale = orange/red background
- Empty state: "No listings" in muted text

### KanbanCard.jsx
- Props: listing object
- Display: hero photo (first photo or placeholder), address, price (formatted), beds/baths, agent name, time ago (created_at)
- Click → navigate to /listing/:id
- Stale cards: orange left border
- Live cards: green left border

### ListingDetail.jsx
- Route: /listing/:id
- Fetch listing by ID from Supabase
- Top section: photo gallery (simple horizontal scroll), address, price, beds/baths/sqft, features, agent
- Tabbed sections below:
  - Notification: sent timestamp, recipient email
  - Marketing: editable textareas for mls_description, instagram_caption, facebook_post, email_template. "Regenerate with AI" button. "Save Changes" button.
  - Schedule: table with platform, content preview (truncated), scheduled date, status. "Export to Excel" button. "Mark as Live" button per row or global.
- Footer actions: "Mark All Live" (updates status to live), "Back to Dashboard"

### MediaSchedule.jsx
- Table component used in ListingDetail
- Columns: Platform (icon + name), Content Preview (first 50 chars), Scheduled Date, Status
- Status badges: Pending (yellow), Posted (green), Stale (red)
- "Export to Excel" button → generates .xlsx via SheetJS with all schedule data

### PhotoUpload.jsx
- File input with drag-and-drop zone
- Accept: image/jpeg, image/png, image/webp
- Max files: 5
- Show thumbnail previews with remove button
- Upload to Supabase Storage on form submit, return public URLs

## Service Specifications

### services/supabase.js
```javascript
import { createClient } from '@supabase/supabase-js'
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)
export default supabase
```

### services/groq.js
- Export async function generateMarketingContent(listing)
- POST to https://api.groq.com/openai/v1/chat/completions
- Model: llama-3.3-70b-versatile
- System prompt: real estate marketing expert (see PROJECT_SPEC.md)
- User prompt: formatted listing details
- Parse JSON response, return { mls_description, instagram_caption, facebook_post, email_template }
- Handle errors gracefully, return null on failure

### services/n8n.js
- Export async function notifyTeam(listing)
- POST to n8n webhook URL (from VITE_N8N_WEBHOOK_URL env var)
- Payload: { address, city, state, price, bedrooms, bathrooms, agent_name, agent_email, listing_url, features }
- Return success boolean
- Handle errors gracefully

### services/excel.js
- Export function generateScheduleExcel(listing)
- Use SheetJS to create workbook with one sheet "Media Schedule"
- Columns: Platform, Content, Scheduled Date, Time, Status
- Rows: Instagram (caption, tomorrow 10AM), Facebook (post, tomorrow 2PM), Email (template, +3 days 9AM)
- Trigger browser download of .xlsx file
- Filename: `${listing.address}_media_schedule.xlsx`

## Environment Variables (.env)
```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_GROQ_API_KEY=
VITE_N8N_WEBHOOK_URL=
VITE_GOOGLE_PLACES_API_KEY=
```

## n8n Workflow Setup
- Trigger: Webhook node (POST)
- Node 1: Receive webhook data
- Node 2: Gmail node — send email to agent_email
  - Subject: "New Listing Submitted: {{address}}, ${{price}}"
  - Body: HTML email with listing details, link to view listing
- Node 3: (Optional) Send to a Slack channel or second email

## Routing
```
/ → Dashboard (KanbanBoard)
/new → NewListing (IntakeForm)
/listing/:id → ListingView (ListingDetail)
```

## Dependencies (package.json)
```json
{
  "dependencies": {
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "react-router-dom": "^6.20.0",
    "@supabase/supabase-js": "^2.39.0",
    "zustand": "^4.4.0",
    "react-hot-toast": "^2.4.0",
    "xlsx": "^0.18.5",
    "lucide-react": "^0.300.0"
  },
  "devDependencies": {
    "vite": "^5.0.0",
    "@vitejs/plugin-react": "^4.2.0",
    "tailwindcss": "^4.0.0",
    "autoprefixer": "^10.4.0",
    "postcss": "^8.4.0"
  }
}
```

## Build Order (for AI-assisted development)
1. Scaffold project: Vite + React + Tailwind + routing
2. Set up Supabase: create table, configure storage bucket, get keys
3. Build IntakeForm with address autocomplete and photo upload
4. Build services: supabase.js, groq.js, n8n.js, excel.js
5. Build AutomationProgress — wire up sequential automation flow
6. Build KanbanBoard + KanbanCard — fetch and display listings
7. Build ListingDetail with marketing content display + edit
8. Build MediaSchedule with Excel export
9. Add stale detection logic
10. Polish UI, test full flow end-to-end
11. Record Loom video

## Implementation Learnings
- Page-layer code should tolerate either named or default exports from `src/stores/listingStore.js` and the service modules. That keeps the UI resilient while the data layer is still being scaffolded.
- Google Places autocomplete only works when the Maps script is actually present in the browser. The intake form should degrade cleanly to manual address entry when the script is missing.
- Retry handling in the submission flow needs to preserve the latest successful step payload, especially after marketing generation, so later retries have the content they depend on.
- Vite production builds in this project should avoid top-level `await` in shared modules. Keep dependency loading either static (`import ... from`) or inside async functions so the default browser target still builds cleanly.
- `src/stores/listingStore.js` is the source of truth for the app contract and exports the Zustand hook as the default export. Pages should call the concrete actions there instead of guessing alternate method names.
- Load `xlsx` only inside the Excel export function. That keeps the main bundle smaller and avoids shipping spreadsheet code on routes that never export anything.
- Excel export helpers may return `void` while still performing a browser download. The UI should treat that as success unless the helper explicitly returns `false` or throws.
- Photo uploads need a real Supabase storage bucket. The form layer should target a configurable bucket name and fall back to local object URLs only when storage is unavailable so the UI still works in demo mode.
- `VITE_N8N_WEBHOOK_URL` must point to the Webhook node endpoint such as `/webhook/...` or `/webhook-test/...`, not the n8n workflow editor URL `/workflow/...`.
- When `.env` values change in a Vite app, the dev server must be fully restarted. A valid key on disk can still produce browser `401 Unauthorized` errors if the running dev server is using an older env snapshot.
- A Supabase public storage bucket only guarantees public reads. Browser uploads still require matching `storage.objects` policies for the `anon` role or whatever auth model the prototype uses.
- The `listings` table also needs explicit `select`, `insert`, and `update` access for the browser client. Bucket setup alone is not enough; missing table policies will break the listing flow even if storage works.
- Supabase storage upload paths should not duplicate file extensions. Building `fileName` from the original filename and then appending `.${ext}` again produces paths like `img1.jpeg.jpeg`, which is a concrete bug to avoid.
- Swallowing storage upload errors and falling back to `blob:` URLs is acceptable for demo continuity, but it hides the real Supabase failure. During debugging, surface the upload error body instead of silently continuing.
- Local n8n instances may not be reachable from automated tooling even if they are visible in the browser. Keep an importable workflow JSON in the repo so setup does not depend on direct CLI access to the local n8n process.
- Browser-to-`localhost:5678` webhook calls will hit CORS preflight in development. For local n8n, route requests through a same-origin Vite proxy such as `/api/n8n/notify` instead of calling the webhook URL directly from the browser.
