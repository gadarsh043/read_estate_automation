import React, { useEffect, useMemo, useState } from 'react'
import MediaSchedule from './MediaSchedule.jsx'

function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return 'Price on request'
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return String(value)
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(numeric)
}

function formatTimestamp(value) {
  if (!value) return 'Not sent'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString()
}

function isPastDate(value) {
  if (!value) return false
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return date.getTime() < today.getTime()
}

function buildScheduleDateTime(dateKey, hours, minutes) {
  if (!dateKey) {
    return null
  }

  const date = new Date(`${dateKey}T00:00:00`)
  if (Number.isNaN(date.getTime())) {
    return null
  }

  date.setHours(hours, minutes, 0, 0)
  return date.toISOString()
}

function getBaseScheduleStatus(listing, dateKey, persistedStatus) {
  if (persistedStatus === 'posted' || listing.status === 'live') {
    return 'posted'
  }

  if (persistedStatus === 'stale' || listing.status === 'stale' || isPastDate(dateKey)) {
    return 'stale'
  }

  return 'pending'
}

function buildScheduleRows(listing = {}, rowStatuses = {}) {
  return [
    {
      key: 'instagram',
      platform: 'Instagram',
      content: listing.instagram_caption || '',
      scheduled_date: listing.instagram_schedule_date,
      scheduled_at: buildScheduleDateTime(listing.instagram_schedule_date, 10, 0),
      status: rowStatuses.instagram || getBaseScheduleStatus(listing, listing.instagram_schedule_date, listing.instagram_status),
    },
    {
      key: 'facebook',
      platform: 'Facebook',
      content: listing.facebook_post || '',
      scheduled_date: listing.facebook_schedule_date,
      scheduled_at: buildScheduleDateTime(listing.facebook_schedule_date, 14, 0),
      status: rowStatuses.facebook || getBaseScheduleStatus(listing, listing.facebook_schedule_date, listing.facebook_status),
    },
    {
      key: 'email',
      platform: 'Email',
      content: listing.email_template || '',
      scheduled_date: listing.email_schedule_date,
      scheduled_at: buildScheduleDateTime(listing.email_schedule_date, 9, 0),
      status: rowStatuses.email || getBaseScheduleStatus(listing, listing.email_schedule_date, listing.email_status),
    },
  ]
}

function Gallery({ photos = [] }) {
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {photos.length ? (
        photos.map((photo, index) => (
          <div key={`${photo}-${index}`} className="h-56 min-w-[16rem] overflow-hidden rounded-xl bg-slate-100 shadow-sm">
            <img src={photo} alt={`Listing photo ${index + 1}`} className="h-full w-full object-cover" />
          </div>
        ))
      ) : (
        <div className="flex h-56 min-w-[16rem] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-400">
          No photos available
        </div>
      )}
    </div>
  )
}

export default function ListingDetail({
  listing,
  activeTab = 'marketing',
  onTabChange,
  onSaveMarketing,
  onRegenerateMarketing,
  onExportSchedule,
  onMarkAllLive,
  onMarkScheduleRowLive,
  onBack,
}) {
  const [tab, setTab] = useState(activeTab)
  const [rowStatuses, setRowStatuses] = useState({})
  const [draft, setDraft] = useState({
    mls_description: listing?.mls_description || '',
    instagram_caption: listing?.instagram_caption || '',
    facebook_post: listing?.facebook_post || '',
    email_template: listing?.email_template || '',
  })

  useEffect(() => {
    setTab(activeTab)
  }, [activeTab])

  useEffect(() => {
    setDraft({
      mls_description: listing?.mls_description || '',
      instagram_caption: listing?.instagram_caption || '',
      facebook_post: listing?.facebook_post || '',
      email_template: listing?.email_template || '',
    })
    setRowStatuses({})
  }, [listing])

  const scheduleRows = useMemo(() => buildScheduleRows(listing, rowStatuses), [listing, rowStatuses])

  const changeTab = (nextTab) => {
    setTab(nextTab)
    onTabChange?.(nextTab)
  }

  const saveMarketing = async () => {
    if (onSaveMarketing) {
      await onSaveMarketing(draft)
    }
  }

  const markRowLive = async (row) => {
    if (onMarkScheduleRowLive) {
      const updated = await onMarkScheduleRowLive(row)
      if (!updated) {
        return
      }
    } else {
      setRowStatuses((current) => ({
        ...current,
        [row.key]: 'posted',
      }))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium">{listing?.status || 'new'}</span>
            <span>{formatTimestamp(listing?.created_at)}</span>
          </div>
          <div>
            <h1 className="text-3xl font-semibold text-slate-900">{listing?.address || 'Listing detail'}</h1>
            <p className="mt-2 text-2xl font-semibold text-[#1a365d]">{formatCurrency(listing?.price)}</p>
            <p className="mt-2 text-sm text-slate-500">
              {listing?.bedrooms ?? '—'} bd · {listing?.bathrooms ?? '—'} ba
              {listing?.sqft ? ` · ${listing.sqft} sqft` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {onRegenerateMarketing ? (
            <button
              type="button"
              onClick={onRegenerateMarketing}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#1a365d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#16304f]"
            >
              Regenerate with AI
            </button>
          ) : null}
          {onMarkAllLive ? (
            <button
              type="button"
              onClick={onMarkAllLive}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#38a169] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2f855a]"
            >
              Mark All Live
            </button>
          ) : null}
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              Back to Dashboard
            </button>
          ) : null}
        </div>
      </div>

      <Gallery photos={listing?.photos || []} />

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Features</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
            {listing?.features || 'No features provided.'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Agent</h2>
          <div className="mt-3 space-y-2 text-sm text-slate-600">
            <p className="font-medium text-slate-900">{listing?.agent_name || 'Unknown agent'}</p>
            <p>{listing?.agent_email || 'No email provided'}</p>
            <p>Notification: {formatTimestamp(listing?.notification_sent_at)}</p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 p-2">
          {['notification', 'marketing', 'schedule'].map((candidate) => (
            <button
              key={candidate}
              type="button"
              onClick={() => changeTab(candidate)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                tab === candidate ? 'bg-[#1a365d] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {candidate.charAt(0).toUpperCase() + candidate.slice(1)}
            </button>
          ))}
        </div>

        <div className="p-5">
          {tab === 'notification' ? (
            <div className="space-y-3">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm font-medium text-slate-900">Sent to team</p>
                <p className="mt-1 text-sm text-slate-600">{formatTimestamp(listing?.notification_sent_at)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm font-medium text-slate-900">Recipient</p>
                <p className="mt-1 text-sm text-slate-600">{listing?.agent_email || 'No recipient email provided'}</p>
              </div>
            </div>
          ) : null}

          {tab === 'marketing' ? (
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">MLS Description</span>
                <textarea
                  value={draft.mls_description}
                  onChange={(e) => setDraft((current) => ({ ...current, mls_description: e.target.value }))}
                  rows={5}
                  className="w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Instagram Caption</span>
                <textarea
                  value={draft.instagram_caption}
                  onChange={(e) => setDraft((current) => ({ ...current, instagram_caption: e.target.value }))}
                  rows={4}
                  className="w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Facebook Post</span>
                <textarea
                  value={draft.facebook_post}
                  onChange={(e) => setDraft((current) => ({ ...current, facebook_post: e.target.value }))}
                  rows={4}
                  className="w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Email Template</span>
                <textarea
                  value={draft.email_template}
                  onChange={(e) => setDraft((current) => ({ ...current, email_template: e.target.value }))}
                  rows={5}
                  className="w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
                />
              </label>
              {onSaveMarketing ? (
                <button
                  type="button"
                  onClick={saveMarketing}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#d69e2e] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#bf8d20]"
                >
                  Save Changes
                </button>
              ) : null}
            </div>
          ) : null}

          {tab === 'schedule' ? (
            <MediaSchedule
              rows={scheduleRows}
              onExport={onExportSchedule}
              onMarkAllLive={onMarkAllLive}
              onMarkLive={markRowLive}
            />
          ) : null}
        </div>
      </div>
    </div>
  )
}
