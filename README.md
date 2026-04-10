# LocalPRO Listing Automation

Real estate listing automation app built with React, Vite, Tailwind v4, Zustand, Supabase, Groq, and n8n.

## What It Does

An agent submits a property once. The app then:
- saves the listing in Supabase
- sends a team notification through n8n
- generates marketing copy through Groq
- creates a media schedule and Excel export

## Stack

- React 18 + Vite
- Tailwind CSS v4
- Zustand
- Supabase
- Groq
- n8n
- SheetJS
- Google Places Autocomplete

## Routes

- `/` dashboard
- `/new` new listing form
- `/listing/:id` listing detail

## Environment

Create `.env` with:

```env
VITE_SUPABASE_URL=https://lpymhpyerxtmbjkjgumg.supabase.co
VITE_SUPABASE_ANON_KEY=...
VITE_GROQ_API_KEY=...
VITE_N8N_WEBHOOK_URL=http://localhost:5678/webhook-test/localpro-listing-submit
VITE_GOOGLE_PLACES_API_KEY=...
VITE_SUPABASE_STORAGE_BUCKET=listing-photos
```

Notes:
- `VITE_SUPABASE_STORAGE_BUCKET` is optional if your bucket is named `listing-photos`.
- `VITE_N8N_WEBHOOK_URL` must be the webhook endpoint, not the n8n workflow editor URL.
- In local Vite development, requests to a local n8n webhook are proxied through `/api/n8n/notify` to avoid browser CORS preflight failures.

## Install And Run

```bash
npm install
npm run dev
```

Build check:

```bash
npm run build
```

## Supabase Requirements

Project id:

```text
lpymhpyerxtmbjkjgumg
```

Expected table:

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
  features text,
  photos text[],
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
  instagram_status text default 'pending' check (instagram_status in ('pending', 'posted', 'stale')),
  facebook_status text default 'pending' check (facebook_status in ('pending', 'posted', 'stale')),
  email_status text default 'pending' check (email_status in ('pending', 'posted', 'stale')),
  created_at timestamptz default now()
);
```

Expected storage bucket:

```text
listing-photos
```

## n8n Workflow

Workflow files:
- [n8n/localpro-listing-notification.json](/Users/adarshsonu/Desktop/Personal%20Projects/real-estate%20automation/n8n/localpro-listing-notification.json)
- [n8n/README.md](/Users/adarshsonu/Desktop/Personal%20Projects/real-estate%20automation/n8n/README.md)

Expected webhook:

```text
http://localhost:5678/webhook-test/localpro-listing-submit
```

Local development proxy:

```text
Browser -> /api/n8n/notify -> Vite proxy -> http://localhost:5678/webhook-test/localpro-listing-submit
```

Before testing:
1. Make sure n8n is running locally.
2. Import the workflow JSON.
3. Attach Gmail credentials to the `Send Gmail` node.
4. Activate the workflow.

## Mock Data For UI Testing

Use this in the form:

```text
Address: 742 Evergreen Terrace
City: Springfield
State: IL
Zip: 62704
Price: 485000
Bedrooms: 4
Bathrooms: 3.5
Sqft: 2680
Features: renovated kitchen, fenced backyard, finished basement, corner lot, new roof 2024
Agent Name: Jamie Carter
Agent Email: jamie.carter@example.com
```

Optional second listing:

```text
Address: 118 Cedar Ridge Lane
City: Austin
State: TX
Zip: 78704
Price: 729000
Bedrooms: 3
Bathrooms: 2
Sqft: 1940
Features: pool, wide plank floors, updated windows, walkable neighborhood, detached office studio
Agent Name: Taylor Brooks
Agent Email: taylor.brooks@example.com
```

## Mock Payload For Webhook Testing

Use this exact payload against n8n:

```json
{
  "address": "742 Evergreen Terrace",
  "city": "Springfield",
  "state": "IL",
  "price": 485000,
  "bedrooms": 4,
  "bathrooms": 3.5,
  "agent_name": "Jamie Carter",
  "agent_email": "jamie.carter@example.com",
  "listing_url": "http://localhost:5173/listing/test-listing-id",
  "features": "renovated kitchen, fenced backyard, finished basement, corner lot, new roof 2024"
}
```

## Curl Tests

Test n8n directly:

```bash
curl -X POST http://localhost:5678/webhook-test/localpro-listing-submit \
  -H "Content-Type: application/json" \
  -d '{
    "address": "742 Evergreen Terrace",
    "city": "Springfield",
    "state": "IL",
    "price": 485000,
    "bedrooms": 4,
    "bathrooms": 3.5,
    "agent_name": "Jamie Carter",
    "agent_email": "jamie.carter@example.com",
    "listing_url": "http://localhost:5173/listing/test-listing-id",
    "features": "renovated kitchen, fenced backyard, finished basement, corner lot, new roof 2024"
  }'
```

Expected result:
- HTTP `200`
- JSON response with `success: true`
- email sent by the Gmail node

Test Supabase table access:

```bash
set -a
source .env
set +a

curl "$VITE_SUPABASE_URL/rest/v1/listings?select=id,address,status&limit=5" \
  -H "apikey: $VITE_SUPABASE_ANON_KEY" \
  -H "Authorization: Bearer $VITE_SUPABASE_ANON_KEY"
```

Test Groq:

```bash
set -a
source .env
set +a

curl https://api.groq.com/openai/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $VITE_GROQ_API_KEY" \
  --data '{
    "model": "llama-3.3-70b-versatile",
    "messages": [
      { "role": "system", "content": "Reply with the single word ok." },
      { "role": "user", "content": "Test" }
    ],
    "max_tokens": 5,
    "temperature": 0
  }'
```

## Expected End-To-End Behavior

When the app is working correctly:
1. Submit a listing on `/new`.
2. Listing row is created in Supabase with `status = new`.
3. n8n webhook sends the email and app updates to `notified`.
4. Groq generates:
   - `mls_description`
   - `instagram_caption`
   - `facebook_post`
   - `email_template`
5. App schedules media dates and updates to `media_scheduled`.
6. Listing appears on the dashboard and detail page.
7. Excel export downloads successfully.

## Troubleshooting

### n8n fails

Check:
- n8n is running
- workflow is active
- Gmail credentials are attached
- `VITE_N8N_WEBHOOK_URL` uses `/webhook/...` or `/webhook-test/...`
- restart `npm run dev` after changing Vite config or `.env`

### Photos do not upload

Check:
- Supabase bucket exists
- bucket name matches `VITE_SUPABASE_STORAGE_BUCKET`
- storage policies allow upload/read for your current auth model

### Google address autocomplete does not appear

Check:
- `VITE_GOOGLE_PLACES_API_KEY` is valid
- Places API is enabled
- billing and referrer configuration are correct

### Groq generation fails

Check:
- `VITE_GROQ_API_KEY` is valid
- rate limits or quota are not blocking requests

## Important Project Files

- [src/pages/NewListing.jsx](/Users/adarshsonu/Desktop/Personal%20Projects/real-estate%20automation/src/pages/NewListing.jsx)
- [src/pages/Dashboard.jsx](/Users/adarshsonu/Desktop/Personal%20Projects/real-estate%20automation/src/pages/Dashboard.jsx)
- [src/pages/ListingView.jsx](/Users/adarshsonu/Desktop/Personal%20Projects/real-estate%20automation/src/pages/ListingView.jsx)
- [src/stores/listingStore.js](/Users/adarshsonu/Desktop/Personal%20Projects/real-estate%20automation/src/stores/listingStore.js)
- [src/services/n8n.js](/Users/adarshsonu/Desktop/Personal%20Projects/real-estate%20automation/src/services/n8n.js)
- [src/services/groq.js](/Users/adarshsonu/Desktop/Personal%20Projects/real-estate%20automation/src/services/groq.js)
- [src/services/supabase.js](/Users/adarshsonu/Desktop/Personal%20Projects/real-estate%20automation/src/services/supabase.js)
- [src/services/excel.js](/Users/adarshsonu/Desktop/Personal%20Projects/real-estate%20automation/src/services/excel.js)
- [n8n/localpro-listing-notification.json](/Users/adarshsonu/Desktop/Personal%20Projects/real-estate%20automation/n8n/localpro-listing-notification.json)
