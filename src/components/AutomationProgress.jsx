import React from 'react'

const DEFAULT_STEPS = [
  { key: 'notify', label: 'Notifying team...' },
  { key: 'generate', label: 'Generating marketing content...' },
  { key: 'schedule', label: 'Creating media schedule...' },
]

function StepIcon({ status }) {
  if (status === 'done') {
    return <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs text-white">✓</span>
  }

  if (status === 'error') {
    return <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-xs text-white">!</span>
  }

  if (status === 'loading') {
    return (
      <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#1a365d] border-t-transparent animate-spin" />
    )
  }

  return <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 text-xs text-slate-400">•</span>
}

export default function AutomationProgress({
  open = false,
  steps = DEFAULT_STEPS,
  title = 'Automation progress',
  onRetry,
  onViewListing,
  onClose,
}) {
  if (!open) return null

  const completed = steps.every((step) => step.status === 'done')

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 py-6 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-xl font-semibold text-slate-900">{title}</h3>
            <p className="mt-1 text-sm text-slate-500">
              The system is moving through each step in sequence. You can leave this open while it finishes.
            </p>
          </div>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
            >
              Close
            </button>
          ) : null}
        </div>

        <div className="mt-6 space-y-4">
          {steps.map((step) => (
            <div key={step.key} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center gap-3">
                <StepIcon status={step.status} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900">{step.label}</p>
                  {step.message ? <p className="mt-1 text-sm text-slate-500">{step.message}</p> : null}
                </div>
                {step.status === 'error' && onRetry ? (
                  <button
                    type="button"
                    onClick={() => onRetry(step.key)}
                    className="rounded-lg bg-[#1a365d] px-3 py-2 text-sm font-medium text-white transition hover:bg-[#16304f]"
                  >
                    Retry
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>

        {completed ? (
          <button
            type="button"
            onClick={onViewListing}
            className="mt-6 flex min-h-11 w-full items-center justify-center rounded-lg bg-[#38a169] px-4 py-3 text-base font-semibold text-white transition hover:bg-[#2f855a]"
          >
            All done! View listing
          </button>
        ) : null}
      </div>
    </div>
  )
}
