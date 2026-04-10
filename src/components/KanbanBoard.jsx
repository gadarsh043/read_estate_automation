import React, { useMemo } from 'react'
import { Flame, LayoutList, Megaphone, RefreshCcw, Send, Sparkles, TrendingUp } from 'lucide-react'
import KanbanCard from './KanbanCard.jsx'

const COLUMNS = [
  { key: 'new', title: 'New', icon: LayoutList, accent: 'from-slate-100 to-white', tone: 'default' },
  { key: 'notified', title: 'Notified', icon: Send, accent: 'from-blue-50 to-white', tone: 'default' },
  { key: 'marketing_generated', title: 'Marketing Ready', icon: Sparkles, accent: 'from-amber-50 to-white', tone: 'default' },
  { key: 'media_scheduled', title: 'Media Scheduled', icon: Megaphone, accent: 'from-indigo-50 to-white', tone: 'default' },
  { key: 'live', title: 'Live', icon: TrendingUp, accent: 'from-emerald-100 to-emerald-50', tone: 'live' },
  { key: 'stale', title: 'Stale', icon: Flame, accent: 'from-orange-100 to-orange-50', tone: 'stale' },
]

function ColumnShell({ title, count, tone, accent, icon: Icon, children }) {
  const tones = {
    default: 'border-slate-200 bg-white',
    live: 'border-emerald-200 bg-white',
    stale: 'border-orange-200 bg-white',
  }

  return (
    <section className={`flex min-w-[295px] flex-col rounded-[1.6rem] border p-4 shadow-[0_14px_30px_rgba(15,23,42,0.05)] ${tones[tone] || tones.default}`}>
      <header className={`rounded-[1.15rem] bg-gradient-to-br ${accent} p-3`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="rounded-xl bg-white/90 p-2 text-slate-700 shadow-sm">
              <Icon className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">{title}</h2>
              <p className="text-xs text-slate-500">{count === 0 ? 'No listings yet' : `${count} in this stage`}</p>
            </div>
          </div>
          <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm">{count}</span>
        </div>
      </header>
      <div className="mt-4 flex-1 space-y-3">
        {children}
      </div>
    </section>
  )
}

function PipelineMeter({ listings }) {
  const total = listings.length || 1
  const segments = COLUMNS.map((column) => ({
    key: column.key,
    title: column.title,
    count: listings.filter((listing) => listing.status === column.key).length,
  }))

  return (
    <div className="rounded-[1.6rem] border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Pipeline Health</h2>
          <p className="text-sm text-slate-500">A quick read on where inventory is getting stuck.</p>
        </div>
      </div>
      <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-slate-100">
        {segments.map((segment) => (
          <div
            key={segment.key}
            className={
              segment.key === 'live'
                ? 'bg-emerald-500'
                : segment.key === 'stale'
                  ? 'bg-orange-500'
                  : segment.key === 'marketing_generated'
                    ? 'bg-amber-400'
                    : segment.key === 'media_scheduled'
                      ? 'bg-indigo-400'
                      : segment.key === 'notified'
                        ? 'bg-blue-400'
                        : 'bg-slate-300'
            }
            style={{ width: `${(segment.count / total) * 100}%` }}
          />
        ))}
      </div>
      <div className="mt-4 grid gap-3 text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-6">
        {segments.map((segment) => (
          <div key={segment.key} className="rounded-xl bg-slate-50 px-3 py-2">
            <p className="font-medium text-slate-900">{segment.title}</p>
            <p className="mt-1 text-xs text-slate-500">{segment.count} listings</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function KanbanBoard({
  listings = [],
  onListingClick,
  onRefresh,
  emptyMessage = 'No listings',
}) {
  const grouped = useMemo(() => {
    return COLUMNS.reduce((acc, column) => {
      acc[column.key] = listings.filter((listing) => listing.status === column.key)
      return acc
    }, {})
  }, [listings])

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Pipeline</h1>
          <p className="mt-1 text-sm text-slate-500">Track each listing from intake through live status.</p>
        </div>
        {onRefresh ? (
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <RefreshCcw className="h-4 w-4" />
            Refresh
          </button>
        ) : null}
      </div>

      <PipelineMeter listings={listings} />

      <div className="flex gap-4 overflow-x-auto pb-3">
        {COLUMNS.map((column) => {
          const count = grouped[column.key]?.length || 0

          return (
            <ColumnShell
              key={column.key}
              title={column.title}
              count={count}
              tone={column.tone}
              accent={column.accent}
              icon={column.icon}
            >
              {count ? (
                grouped[column.key].map((listing) => (
                  <KanbanCard key={listing.id} listing={listing} onClick={() => onListingClick?.(listing)} />
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-7 text-sm text-slate-400">
                  {emptyMessage}
                </div>
              )}
            </ColumnShell>
          )
        })}
      </div>
    </div>
  )
}
