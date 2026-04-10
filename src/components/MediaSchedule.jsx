import React from 'react'

function formatDate(value) {
  if (!value) return 'Unscheduled'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

const BADGE_CLASSES = {
  pending: 'bg-amber-100 text-amber-800',
  posted: 'bg-emerald-100 text-emerald-700',
  stale: 'bg-red-100 text-red-700',
}

export default function MediaSchedule({
  rows = [],
  onExport,
  onMarkLive,
  onMarkAllLive,
}) {
  const previewText = (value) => {
    const text = value || 'No content available'
    return text.length > 50 ? `${text.slice(0, 50)}...` : text
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Media Schedule</h3>
          <p className="text-sm text-slate-500">Track content by platform and posting state.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onExport ? (
            <button
              type="button"
              onClick={onExport}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Export to Excel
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
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="min-w-full border-separate border-spacing-y-2">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2">Platform</th>
              <th className="px-3 py-2">Content Preview</th>
              <th className="px-3 py-2">Scheduled Date</th>
              <th className="px-3 py-2">Time</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((row) => {
                const badgeClass = BADGE_CLASSES[row.status] || 'bg-slate-100 text-slate-600'
                return (
                  <tr key={row.key || row.platform} className="rounded-xl bg-slate-50">
                    <td className="rounded-l-xl px-3 py-3 text-sm font-medium text-slate-900">{row.platform}</td>
                    <td className="px-3 py-3 text-sm text-slate-600">
                      <span className="block max-w-[280px]">{previewText(row.content)}</span>
                    </td>
                    <td className="px-3 py-3 text-sm text-slate-600">{formatDate(row.scheduled_at || row.scheduled_date)}</td>
                    <td className="px-3 py-3 text-sm text-slate-600">{formatTime(row.scheduled_at)}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${badgeClass}`}>
                        {row.status || 'pending'}
                      </span>
                    </td>
                    <td className="rounded-r-xl px-3 py-3 text-right">
                      {onMarkLive ? (
                        <button
                          type="button"
                          onClick={() => onMarkLive(row)}
                          disabled={row.status === 'posted'}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                          {row.status === 'posted' ? 'Live' : 'Mark Live'}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                )
              })
            ) : (
              <tr>
                <td colSpan={6} className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-400">
                  No schedule entries yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
