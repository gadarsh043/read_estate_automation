# LocalPRO n8n Workflow

Import `n8n/localpro-listing-notification.json` into n8n.

After import:
- Open the `Send Gmail` node and attach your Gmail credentials.
- Activate the workflow.
- Keep `VITE_N8N_WEBHOOK_URL` pointed at `http://localhost:5678/webhook-test/localpro-listing-submit`.

If you want to test before activation, temporarily use:
- `http://localhost:5678/webhook-test/localpro-listing-submit`

Expected frontend payload:
- `address`
- `city`
- `state`
- `price`
- `bedrooms`
- `bathrooms`
- `agent_name`
- `agent_email`
- `listing_url`
- `features`
