import React from 'react'
import { BedDouble, Bath, Ruler, ImageOff } from 'lucide-react'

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

function timeAgo(dateValue) {
  if (!dateValue) return 'Recently'
  const date = new Date(dateValue)
  if (Number.isNaN(date.getTime())) return 'Recently'

  const delta = Date.now() - date.getTime()
  const minutes = Math.floor(delta / 60000)
  const hours = Math.floor(delta / 3600000)
  const days = Math.floor(delta / 86400000)

  if (minutes < 60) return `${Math.max(minutes, 1)}m ago`
  if (hours < 24) return `${hours}h ago`
  return `${days}d ago`
}

export default function KanbanCard({ listing, onClick }) {
  const hero = listing?.photos?.[0]
  const status = listing?.status || 'new'
  const accent =
    status === 'live'
      ? 'border-l-emerald-500'
      : status === 'stale'
        ? 'border-l-orange-500'
        : status === 'marketing_generated'
          ? 'border-l-amber-400'
          : 'border-l-slate-200'

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full overflow-hidden rounded-[1.25rem] border border-slate-200 border-l-4 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg ${accent}`}
    >
      <div className="relative aspect-[16/10] w-full bg-slate-100">
        {hero ? (
          <img src={hero} alt={listing?.address || 'Listing photo'} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-400">
            <ImageOff className="h-4 w-4" />
            No image
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/45 to-transparent" />
      </div>
      <div className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-slate-900">{listing?.address || 'Untitled listing'}</h3>
            <p className="mt-1 text-sm font-medium text-[#1a365d]">{formatCurrency(listing?.price)}</p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {status.replace('_', ' ')}
          </span>
        </div>
        <p className="text-sm text-slate-600">
          {listing?.city ? `${listing.city}, ${listing.state}` : 'Location unavailable'}
        </p>
        <div className="flex flex-wrap gap-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1">
            <BedDouble className="h-3.5 w-3.5" />
            {listing?.bedrooms ?? '—'} bd
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1">
            <Bath className="h-3.5 w-3.5" />
            {listing?.bathrooms ?? '—'} ba
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1">
            <Ruler className="h-3.5 w-3.5" />
            {listing?.sqft ? `${listing.sqft} sqft` : 'Sqft n/a'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 text-sm text-slate-500">
          <span className="truncate">{listing?.agent_name || 'Unknown agent'}</span>
          <span>{timeAgo(listing?.created_at)}</span>
        </div>
      </div>
    </button>
  )
}
