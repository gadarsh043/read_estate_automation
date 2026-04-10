import React, { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, FilePlus2 } from 'lucide-react'
import { toast } from 'react-hot-toast'
import IntakeForm from '../components/IntakeForm.jsx'
import AutomationProgress from '../components/AutomationProgress.jsx'
import useListingStore from '../stores/listingStore.js'
import supabase, { isSupabaseConfigured } from '../services/supabase.js'

const STEP_KEYS = ['notify', 'generate', 'schedule']
const STORAGE_BUCKET = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_STORAGE_BUCKET?.trim()) || 'listing-photos'

const INITIAL_PROGRESS = STEP_KEYS.reduce((acc, key) => {
  acc[key] = { key, status: 'idle', label: '' }
  return acc
}, {})

function normalizeSteps(steps) {
  return [
    { key: 'notify', label: 'Notifying team...', status: steps.notify?.status || 'idle', message: steps.notify?.message || '' },
    { key: 'generate', label: 'Generating marketing content...', status: steps.generate?.status || 'idle', message: steps.generate?.message || '' },
    { key: 'schedule', label: 'Creating media schedule...', status: steps.schedule?.status || 'idle', message: steps.schedule?.message || '' },
  ]
}

function buildDraftListing(values) {
  return {
    id: globalThis.crypto?.randomUUID?.() || `${Date.now()}`,
    ...values,
    status: 'new',
    created_at: new Date().toISOString(),
  }
}

function isFile(value) {
  return typeof File !== 'undefined' && value instanceof File
}

function splitFileName(name = 'photo') {
  const trimmed = String(name).trim() || 'photo'
  const dotIndex = trimmed.lastIndexOf('.')

  if (dotIndex <= 0 || dotIndex === trimmed.length - 1) {
    return {
      baseName: trimmed,
      extension: '',
    }
  }

  return {
    baseName: trimmed.slice(0, dotIndex),
    extension: trimmed.slice(dotIndex + 1),
  }
}

async function resolvePhotoUrls(photos = []) {
  const resolved = []

  for (const item of photos) {
    if (typeof item === 'string') {
      resolved.push(item)
      continue
    }

    if (!isFile(item)) {
      continue
    }

    if (isSupabaseConfigured) {
      try {
        const { baseName, extension } = splitFileName(item.name || 'photo')
        const fallbackExtension = item.type?.split('/').pop() || 'jpg'
        const normalizedBaseName = baseName.replace(/\s+/g, '-').replace(/[^a-zA-Z0-9._-]/g, '') || 'photo'
        const finalExtension = (extension || fallbackExtension).replace(/[^a-zA-Z0-9]/g, '') || 'jpg'
        const fileName = `${globalThis.crypto?.randomUUID?.() || Date.now()}-${normalizedBaseName}`
        const filePath = `photos/${fileName}.${finalExtension}`
        const { error: uploadError } = await supabase.storage.from(STORAGE_BUCKET).upload(filePath, item, {
          upsert: true,
          contentType: item.type || 'image/jpeg',
        })

        if (!uploadError) {
          const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(filePath)
          const publicUrl = data?.publicUrl
          if (publicUrl) {
            resolved.push(publicUrl)
            continue
          }
        }
      } catch {
        // fall through to local object URL
      }
    }

    resolved.push(URL.createObjectURL(item))
  }

  return resolved
}

export default function NewListing() {
  const navigate = useNavigate()
  const store = useListingStore()
  const [progressOpen, setProgressOpen] = useState(false)
  const [activeListing, setActiveListing] = useState(null)
  const [steps, setSteps] = useState(INITIAL_PROGRESS)
  const [submitting, setSubmitting] = useState(false)
  const stepsRef = useRef(INITIAL_PROGRESS)

  const progressSteps = useMemo(() => normalizeSteps(steps), [steps])

  const setStep = (key, patch) => {
    setSteps((current) => {
      const next = {
        ...current,
        [key]: { ...(current[key] || { key }), ...patch },
      }
      stepsRef.current = next
      return next
    })
  }

  const syncActiveListing = (listing) => {
    if (listing) {
      setActiveListing(listing)
      return listing
    }

    return null
  }

  const handleSubmit = async (values) => {
    setSubmitting(true)
    setProgressOpen(true)
    setSteps(INITIAL_PROGRESS)
    stepsRef.current = INITIAL_PROGRESS

    try {
      const photoUrls = await resolvePhotoUrls(values.photos)
      const payload = { ...values, photos: photoUrls }
      const draft = store?.createListing ? await store.createListing(payload) : buildDraftListing(payload)
      if (!draft) {
        throw new Error(store?.error || 'Failed to create listing')
      }
      setActiveListing(draft)

      setStep('notify', { status: 'loading', message: 'Sending team notification.' })
      const notified = await store?.notifyListingTeam?.(draft.id)
      if (!notified) {
        throw new Error('Failed to notify team')
      }
      setStep('notify', { status: 'done', message: 'Team notified.' })
      syncActiveListing(notified)

      setStep('generate', { status: 'loading', message: 'Building AI marketing copy.' })
      const generated = await store?.generateListingMarketing?.(draft.id)
      if (!generated) {
        throw new Error('Failed to generate marketing content')
      }
      setStep('generate', { status: 'done', message: 'Content ready.' })
      syncActiveListing(generated)

      setStep('schedule', { status: 'loading', message: 'Preparing media schedule and spreadsheet.' })
      const scheduled = await store?.scheduleListingMedia?.(draft.id, { downloadExcel: true })
      if (!scheduled) {
        throw new Error('Failed to create media schedule')
      }
      setStep('schedule', { status: 'done', message: 'Schedule created.' })
      syncActiveListing(scheduled)

      toast.success('Listing submitted and automation completed.')
      navigate(`/listing/${draft.id}`)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to complete listing submission.'
      toast.error(message)
      const failedKey = ['notify', 'generate', 'schedule'].find((key) => stepsRef.current[key]?.status !== 'done') || 'schedule'
      setStep(failedKey, { status: 'error', message })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to Dashboard
          </button>
          <div className="hidden items-center gap-2 rounded-full bg-[#1a365d] px-4 py-2 text-sm font-medium text-white shadow-sm sm:inline-flex">
            <FilePlus2 className="h-4 w-4" />
            New Listing Intake
          </div>
        </div>
        <div className="mb-5 overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 bg-[linear-gradient(135deg,#163352_0%,#244a76_55%,#d69e2e_180%)] px-6 py-6 text-white">
            <p className="text-sm uppercase tracking-[0.22em] text-white/65">Submission Flow</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-semibold">Create a listing once</h1>
                <p className="mt-1 text-sm text-slate-200">
                  This form pushes the property into storage, notifications, AI marketing, and the posting schedule in one pass.
                </p>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-2 text-sm">
                <ArrowLeft className="h-4 w-4 rotate-180" />
                Mobile-friendly intake
              </span>
            </div>
          </div>
        </div>
        <IntakeForm onSubmit={handleSubmit} disabled={submitting} />
      </div>
      <AutomationProgress
        open={progressOpen}
        steps={progressSteps}
        onRetry={async (key) => {
          if (!activeListing) return
          if (key === 'notify') {
            setStep('notify', { status: 'loading', message: 'Retrying team notification.' })
            const notified = await store?.notifyListingTeam?.(activeListing.id)
            const ok = Boolean(notified)
            if (ok) {
              syncActiveListing(notified)
            }
            setStep('notify', { status: ok ? 'done' : 'error', message: ok ? 'Team notified.' : 'Retry failed.' })
          }
          if (key === 'generate') {
            setStep('generate', { status: 'loading', message: 'Retrying marketing generation.' })
            const generated = await store?.generateListingMarketing?.(activeListing.id)
            const ok = Boolean(generated)
            if (ok) {
              syncActiveListing(generated)
            }
            setStep('generate', { status: ok ? 'done' : 'error', message: ok ? 'Content ready.' : 'Retry failed.' })
          }
          if (key === 'schedule') {
            setStep('schedule', { status: 'loading', message: 'Retrying schedule generation.' })
            const scheduled = await store?.scheduleListingMedia?.(activeListing.id, { downloadExcel: true })
            const ok = Boolean(scheduled)
            if (ok) {
              syncActiveListing(scheduled)
            }
            setStep('schedule', { status: ok ? 'done' : 'error', message: ok ? 'Schedule created.' : 'Retry failed.' })
          }
        }}
        onViewListing={() => {
          if (activeListing?.id) navigate(`/listing/${activeListing.id}`)
        }}
        onClose={() => setProgressOpen(false)}
      />
    </main>
  )
}
