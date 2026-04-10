const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {}

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions'
const DEFAULT_MODEL = 'llama-3.3-70b-versatile'

const SYSTEM_PROMPT = [
  'You are an expert real estate marketing copywriter.',
  'Given property details, generate exactly 4 pieces of content in JSON format:',
  '',
  '1. mls_description: A professional MLS listing description (120-150 words). Highlight key features, location benefits, and lifestyle appeal. Use descriptive but not exaggerated language.',
  '2. instagram_caption: An engaging Instagram caption (40-60 words) with relevant hashtags. Make it scroll-stopping and aspirational.',
  '3. facebook_post: A Facebook post (80-100 words) that is informative and shareable. Include a call to action.',
  '4. email_template: A short email to potential buyers (80-100 words). Subject line plus body. Professional and inviting.',
  '',
  'Respond ONLY with valid JSON, no markdown, no backticks.',
].join('\n')

function formatPrice(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return ''
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(number)
}

function normalizeText(value) {
  if (typeof value === 'string') {
    return value.trim()
  }

  if (value == null) {
    return ''
  }

  return String(value).trim()
}

function stripCodeFences(value) {
  const text = normalizeText(value)

  if (!text) {
    return ''
  }

  if (text.startsWith('```')) {
    return text
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```$/i, '')
      .trim()
  }

  return text
}

function extractJsonCandidate(value) {
  const text = stripCodeFences(value)
  if (!text) {
    return ''
  }

  const firstBrace = text.indexOf('{')
  const lastBrace = text.lastIndexOf('}')

  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return text.slice(firstBrace, lastBrace + 1)
  }

  return text
}

function parseMarketingContent(content) {
  if (!content) {
    return null
  }

  if (typeof content === 'object') {
    const payload = content
    const mls_description = normalizeText(payload.mls_description)
    const instagram_caption = normalizeText(payload.instagram_caption)
    const facebook_post = normalizeText(payload.facebook_post)
    const email_template = normalizeText(payload.email_template)

    if (mls_description && instagram_caption && facebook_post && email_template) {
      return {
        mls_description,
        instagram_caption,
        facebook_post,
        email_template,
      }
    }

    return null
  }

  const jsonCandidate = extractJsonCandidate(content)

  if (!jsonCandidate) {
    return null
  }

  try {
    const parsed = JSON.parse(jsonCandidate)
    const mls_description = normalizeText(parsed.mls_description)
    const instagram_caption = normalizeText(parsed.instagram_caption)
    const facebook_post = normalizeText(parsed.facebook_post)
    const email_template = normalizeText(parsed.email_template)

    if (!mls_description || !instagram_caption || !facebook_post || !email_template) {
      return null
    }

    return {
      mls_description,
      instagram_caption,
      facebook_post,
      email_template,
    }
  } catch {
    return null
  }
}

function buildUserPrompt(listing) {
  const summary = {
    address: normalizeText(listing?.address),
    city: normalizeText(listing?.city),
    state: normalizeText(listing?.state),
    zip: normalizeText(listing?.zip),
    price: formatPrice(listing?.price) || normalizeText(listing?.price),
    bedrooms: normalizeText(listing?.bedrooms),
    bathrooms: normalizeText(listing?.bathrooms),
    sqft: normalizeText(listing?.sqft),
    features: normalizeText(listing?.features),
    agent_name: normalizeText(listing?.agent_name),
  }

  return [
    'Create the required JSON for this real estate listing.',
    '',
    JSON.stringify(summary, null, 2),
  ].join('\n')
}

export async function generateMarketingContent(listing) {
  const apiKey = typeof env.VITE_GROQ_API_KEY === 'string' ? env.VITE_GROQ_API_KEY.trim() : ''

  if (!apiKey) {
    return null
  }

  try {
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: DEFAULT_MODEL,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildUserPrompt(listing) },
        ],
        temperature: 0.7,
        max_tokens: 1200,
      }),
    })

    if (!response.ok) {
      return null
    }

    const data = await response.json()
    const content = data?.choices?.[0]?.message?.content
    return parseMarketingContent(content)
  } catch {
    return null
  }
}
