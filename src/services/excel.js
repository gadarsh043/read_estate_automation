function normalizeText(value) {
  if (typeof value === 'string') {
    return value.trim()
  }

  if (value == null) {
    return ''
  }

  return String(value).trim()
}

function sanitizeFilename(value) {
  const text = normalizeText(value)
  if (!text) {
    return 'listing_media_schedule.xlsx'
  }

  return `${text}`
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .concat('_media_schedule.xlsx')
}

function pad(value) {
  return String(value).padStart(2, '0')
}

function formatDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function formatDisplayDate(date) {
  return new Intl.DateTimeFormat('en-US', {
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
  }).format(date)
}

function formatDisplayTime(date) {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function addDays(date, days) {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

function setLocalTime(date, hours, minutes) {
  const copy = new Date(date)
  copy.setHours(hours, minutes, 0, 0)
  return copy
}

function resolveScheduleDate(value, fallbackDate) {
  const normalized = normalizeText(value)

  if (normalized) {
    const parsed = new Date(`${normalized}T00:00:00`)
    if (!Number.isNaN(parsed.getTime())) {
      return parsed
    }
  }

  return fallbackDate
}

function buildRows(listing) {
  const today = new Date()
  const instagramDate = resolveScheduleDate(listing?.instagram_schedule_date, setLocalTime(addDays(today, 1), 10, 0))
  const facebookDate = resolveScheduleDate(listing?.facebook_schedule_date, setLocalTime(addDays(today, 1), 14, 0))
  const emailDate = resolveScheduleDate(listing?.email_schedule_date, setLocalTime(addDays(today, 3), 9, 0))

  const getPlatformStatus = (platformKey) => {
    const persisted = listing?.[`${platformKey}_status`]

    if (persisted === 'posted' || listing?.status === 'live') {
      return 'Posted'
    }

    if (persisted === 'stale' || listing?.status === 'stale') {
      return 'Stale'
    }

    return 'Pending'
  }

  return [
    {
      Platform: 'Instagram',
      Content: normalizeText(listing?.instagram_caption),
      'Scheduled Date': formatDisplayDate(instagramDate),
      Time: formatDisplayTime(instagramDate),
      Status: getPlatformStatus('instagram'),
    },
    {
      Platform: 'Facebook',
      Content: normalizeText(listing?.facebook_post),
      'Scheduled Date': formatDisplayDate(facebookDate),
      Time: formatDisplayTime(facebookDate),
      Status: getPlatformStatus('facebook'),
    },
    {
      Platform: 'Email',
      Content: normalizeText(listing?.email_template),
      'Scheduled Date': formatDisplayDate(emailDate),
      Time: formatDisplayTime(emailDate),
      Status: getPlatformStatus('email'),
    },
  ]
}

export async function generateScheduleExcel(listing) {
  try {
    const XLSX = await import('xlsx')
    const rows = buildRows(listing)
    const worksheet = XLSX.utils.json_to_sheet(rows)
    worksheet['!cols'] = [
      { wch: 14 },
      { wch: 54 },
      { wch: 16 },
      { wch: 12 },
      { wch: 12 },
    ]

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Media Schedule')

    const filename = sanitizeFilename(listing?.address)

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      XLSX.writeFile(workbook, filename, { bookType: 'xlsx' })
    }

    return {
      workbook,
      filename,
      rows,
    }
  } catch {
    return null
  }
}
