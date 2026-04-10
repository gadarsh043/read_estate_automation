const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {}

function normalizeText(value) {
  if (typeof value === 'string') {
    return value.trim()
  }

  if (value == null) {
    return ''
  }

  return String(value).trim()
}

function normalizeNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function getListingUrl(listing) {
  const explicitUrl = normalizeText(listing?.listing_url || listing?.listingUrl || listing?.url)
  if (explicitUrl) {
    return explicitUrl
  }

  const id = normalizeText(listing?.id)
  const origin = typeof globalThis.location?.origin === 'string' ? globalThis.location.origin : ''

  if (!id) {
    return origin ? `${origin}/` : ''
  }

  return origin ? `${origin}/listing/${id}` : `/listing/${id}`
}

function resolveWebhookUrl(rawWebhookUrl) {
  const webhookUrl = normalizeText(rawWebhookUrl)

  if (!webhookUrl) {
    return ''
  }

  const isBrowser = typeof window !== 'undefined'
  const isDev = Boolean(env.DEV)
  const isLocalN8n =
    webhookUrl.startsWith('http://localhost:5678/') || webhookUrl.startsWith('http://127.0.0.1:5678/')

  if (isBrowser && isDev && isLocalN8n) {
    return '/api/n8n/notify'
  }

  return webhookUrl
}

export async function notifyTeam(listing) {
  const webhookUrl = resolveWebhookUrl(env.VITE_N8N_WEBHOOK_URL)

  if (!webhookUrl) {
    return false
  }

  const payload = {
    address: normalizeText(listing?.address),
    city: normalizeText(listing?.city),
    state: normalizeText(listing?.state),
    price: normalizeNumber(listing?.price),
    bedrooms: normalizeNumber(listing?.bedrooms),
    bathrooms: normalizeNumber(listing?.bathrooms),
    agent_name: normalizeText(listing?.agent_name),
    agent_email: normalizeText(listing?.agent_email),
    listing_url: getListingUrl(listing),
    features: normalizeText(listing?.features),
  }

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    return response.ok
  } catch {
    return false
  }
}
