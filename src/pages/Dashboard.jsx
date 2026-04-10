import React, { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, BellDot, CheckCircle2, LayoutDashboard, Sparkles } from 'lucide-react'
import KanbanBoard from '../components/KanbanBoard.jsx'
import useListingStore from '../stores/listingStore.js'

function formatCurrency(value) {
  const numeric = Number(value)

  if (!Number.isFinite(numeric)) {
    return '$0'
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
    notation: numeric >= 1000000 ? 'compact' : 'standard',
  }).format(numeric)
}

function buildDashboardStats(listings) {
  const totalListings = listings.length
  const liveCount = listings.filter((listing) => listing.status === 'live').length
  const inFlightCount = listings.filter((listing) =>
    ['new', 'notified', 'marketing_generated', 'media_scheduled'].includes(listing.status)
  ).length
  const totalPipelineValue = listings.reduce((sum, listing) => sum + (Number(listing.price) || 0), 0)

  return [
    {
      key: 'listings',
      label: 'Listings In Pipeline',
      value: totalListings,
      note: totalListings === 1 ? '1 active record' : `${totalListings} active records`,
      icon: LayoutDashboard,
      tone: 'bg-white/12 text-white',
    },
    {
      key: 'notifications',
      label: 'Automations Running',
      value: inFlightCount,
      note: 'Waiting on notify, AI, or schedule',
      icon: BellDot,
      tone: 'bg-[#f8edc9] text-[#7a5310]',
    },
    {
      key: 'live',
      label: 'Listings Live',
      value: liveCount,
      note: 'Completed and published',
      icon: CheckCircle2,
      tone: 'bg-emerald-100 text-emerald-700',
    },
    {
      key: 'value',
      label: 'Pipeline Value',
      value: formatCurrency(totalPipelineValue),
      note: 'Based on current asking prices',
      icon: Sparkles,
      tone: 'bg-blue-100 text-[#1a365d]',
    },
  ]
}

export default function Dashboard() {
  const navigate = useNavigate()
  const store = useListingStore()
  const listings = Array.isArray(store?.listings) ? store.listings : []
  const error = store?.error || ''
  const loading = Boolean(store?.loading)
  const fetchListings = store?.fetchListings
  const stats = buildDashboardStats(listings)
  const latestListing = listings[0] || null

  useEffect(() => {
    ;(async () => {
      try {
        await fetchListings?.()
      } catch {
        // The store layer owns user-facing error handling.
      }
    })()
  }, [fetchListings])

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <section className="relative mb-6 overflow-hidden rounded-[2rem] bg-[#163352] px-5 py-6 text-white shadow-[0_22px_45px_rgba(26,54,93,0.18)] sm:px-7 lg:px-8">
          <div className="absolute -right-10 top-0 h-44 w-44 rounded-full bg-[#d69e2e]/20 blur-3xl" />
          <div className="absolute bottom-0 left-0 h-32 w-40 rounded-full bg-white/8 blur-3xl" />

          <div className="relative grid gap-6 lg:grid-cols-[1.4fr_0.9fr] lg:items-end">
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.28em] text-white/65">LocalPRO</p>
              <h1 className="mt-3 max-w-2xl text-3xl font-semibold leading-tight sm:text-4xl">
                Move a listing from intake to launch without re-entering the same information everywhere.
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-200 sm:text-base">
                Submit once, notify the team, generate marketing copy, and keep the posting plan visible from one dashboard.
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/new')}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#d69e2e] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#bf8d20]"
                >
                  New Listing
                  <ArrowRight className="h-4 w-4" />
                </button>
                {latestListing ? (
                  <button
                    type="button"
                    onClick={() => navigate(`/listing/${latestListing.id}`)}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/20 bg-white/8 px-5 py-2 text-sm font-medium text-white transition hover:bg-white/12"
                  >
                    View Latest Listing
                  </button>
                ) : null}
              </div>
            </div>

            <div className="rounded-[1.5rem] border border-white/12 bg-white/8 p-4 backdrop-blur-sm">
              <p className="text-xs font-medium uppercase tracking-[0.24em] text-white/55">Snapshot</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {stats.map((stat) => {
                  const Icon = stat.icon

                  return (
                    <div key={stat.key} className="rounded-2xl border border-white/8 bg-white/8 p-4">
                      <div className={`inline-flex rounded-xl p-2 ${stat.tone}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <p className="mt-3 text-2xl font-semibold text-white">{stat.value}</p>
                      <p className="mt-1 text-sm font-medium text-white">{stat.label}</p>
                      <p className="mt-1 text-xs text-white/60">{stat.note}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </section>
        {error ? (
          <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        ) : null}
        <KanbanBoard
          listings={listings}
          onListingClick={(listing) => navigate(`/listing/${listing.id}`)}
          onRefresh={async () => {
            await fetchListings?.()
          }}
          emptyMessage={loading ? 'Loading listings...' : 'No listings'}
        />
      </div>
    </main>
  )
}
