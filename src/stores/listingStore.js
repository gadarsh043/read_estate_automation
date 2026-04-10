import { create } from 'zustand'

import supabase from '../services/supabase.js'
import { generateMarketingContent } from '../services/groq.js'
import { notifyTeam } from '../services/n8n.js'
import { generateScheduleExcel } from '../services/excel.js'

function fallbackCreate(initializer) {
  let state = {}
  const listeners = new Set()

  const setState = (partial) => {
    const nextState = typeof partial === 'function' ? partial(state) : partial
    state = {
      ...state,
      ...nextState,
    }
    listeners.forEach((listener) => listener(state))
  }

  const getState = () => state

  const subscribe = (listener) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  state = initializer(setState, getState, { setState, getState, subscribe })

  const useStore = (selector = (currentState) => currentState) => selector(state)
  useStore.getState = getState
  useStore.setState = setState
  useStore.subscribe = subscribe

  return useStore
}

export const LISTING_STATUS_FLOW = Object.freeze([
  'new',
  'notified',
  'marketing_generated',
  'media_scheduled',
  'live',
  'stale',
])

export const LISTING_STATUS_LABELS = Object.freeze({
  new: 'New',
  notified: 'Notified',
  marketing_generated: 'Marketing Ready',
  media_scheduled: 'Media Scheduled',
  live: 'Live',
  stale: 'Stale',
})

const AUTOMATION_STEPS = Object.freeze({
  idle: 'idle',
  creating: 'creating',
  notifying: 'notifying',
  generating: 'generating',
  scheduling: 'scheduling',
  complete: 'complete',
  error: 'error',
})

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
  if (value === '' || value == null) {
    return null
  }

  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function normalizeInteger(value) {
  const number = normalizeNumber(value)
  return number == null ? null : Math.trunc(number)
}

function normalizePhotos(value) {
  if (!Array.isArray(value)) {
    return []
  }

  return value.map((item) => normalizeText(item)).filter(Boolean)
}

function normalizeListingRow(row) {
  if (!row) {
    return null
  }

  return {
    ...row,
    address: normalizeText(row.address),
    city: normalizeText(row.city),
    state: normalizeText(row.state),
    zip: normalizeText(row.zip),
    price: row.price ?? null,
    bedrooms: row.bedrooms ?? null,
    bathrooms: row.bathrooms ?? null,
    sqft: row.sqft ?? null,
    features: normalizeText(row.features),
    photos: normalizePhotos(row.photos),
    agent_name: normalizeText(row.agent_name),
    agent_email: normalizeText(row.agent_email),
    status: normalizeText(row.status) || 'new',
    mls_description: normalizeText(row.mls_description),
    instagram_caption: normalizeText(row.instagram_caption),
    facebook_post: normalizeText(row.facebook_post),
    email_template: normalizeText(row.email_template),
    created_at: row.created_at ?? null,
    notification_sent_at: row.notification_sent_at ?? null,
    marketing_generated_at: row.marketing_generated_at ?? null,
    media_scheduled_at: row.media_scheduled_at ?? null,
    live_at: row.live_at ?? null,
    instagram_schedule_date: row.instagram_schedule_date ?? null,
    facebook_schedule_date: row.facebook_schedule_date ?? null,
    email_schedule_date: row.email_schedule_date ?? null,
    instagram_status: normalizeText(row.instagram_status) || 'pending',
    facebook_status: normalizeText(row.facebook_status) || 'pending',
    email_status: normalizeText(row.email_status) || 'pending',
  }
}

function normalizeListingInput(input) {
  return {
    address: normalizeText(input?.address),
    city: normalizeText(input?.city),
    state: normalizeText(input?.state),
    zip: normalizeText(input?.zip),
    price: normalizeNumber(input?.price),
    bedrooms: normalizeInteger(input?.bedrooms),
    bathrooms: normalizeNumber(input?.bathrooms),
    sqft: normalizeInteger(input?.sqft),
    features: normalizeText(input?.features),
    photos: normalizePhotos(input?.photos),
    agent_name: normalizeText(input?.agent_name),
    agent_email: normalizeText(input?.agent_email),
    status: normalizeText(input?.status) || 'new',
  }
}

function validateListingInput(input) {
  const requiredFields = [
    'address',
    'city',
    'state',
    'zip',
    'price',
    'bedrooms',
    'bathrooms',
    'agent_name',
    'agent_email',
  ]

  const missingFields = requiredFields.filter((field) => {
    const value = input?.[field]
    if (field === 'price' || field === 'bedrooms' || field === 'bathrooms') {
      return value == null || value === ''
    }

    return !normalizeText(value)
  })

  if (missingFields.length > 0) {
    throw new Error(`Missing required listing fields: ${missingFields.join(', ')}`)
  }
}

function formatDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(date, days) {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

function buildLocalTime(date, hours, minutes) {
  const copy = new Date(date)
  copy.setHours(hours, minutes, 0, 0)
  return copy
}

function getScheduleDefaults(source = new Date()) {
  return {
    instagram_schedule_date: formatDateKey(buildLocalTime(addDays(source, 1), 10, 0)),
    facebook_schedule_date: formatDateKey(buildLocalTime(addDays(source, 1), 14, 0)),
    email_schedule_date: formatDateKey(buildLocalTime(addDays(source, 3), 9, 0)),
  }
}

function parseDateKey(value) {
  const text = normalizeText(value)
  if (!text) {
    return null
  }

  const parsed = new Date(`${text}T00:00:00`)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function isBeforeToday(date) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return date.getTime() < today.getTime()
}

function shouldMarkStale(listing) {
  if (!listing || listing.status === 'live' || listing.status === 'stale') {
    return false
  }

  if (listing.status !== 'media_scheduled') {
    return false
  }

  const instagramDate = parseDateKey(listing.instagram_schedule_date)
  const facebookDate = parseDateKey(listing.facebook_schedule_date)
  const emailDate = parseDateKey(listing.email_schedule_date)

  if (!instagramDate || !facebookDate || !emailDate) {
    return false
  }

  return isBeforeToday(instagramDate) && isBeforeToday(facebookDate) && isBeforeToday(emailDate)
}

function sortListings(listings) {
  return [...listings].sort((a, b) => {
    const left = new Date(b?.created_at || 0).getTime()
    const right = new Date(a?.created_at || 0).getTime()
    return left - right
  })
}

function upsertListing(listings, updatedListing) {
  const next = normalizeListingRow(updatedListing)
  if (!next) {
    return sortListings(listings)
  }

  const index = listings.findIndex((item) => item.id === next.id)
  if (index === -1) {
    return sortListings([next, ...listings])
  }

  const copy = [...listings]
  copy[index] = { ...copy[index], ...next }
  return sortListings(copy)
}

function removeListing(listings, id) {
  return listings.filter((listing) => listing.id !== id)
}

function getListingUrl(id) {
  const origin = typeof globalThis.location?.origin === 'string' ? globalThis.location.origin : ''
  return origin ? `${origin}/listing/${id}` : `/listing/${id}`
}

function getErrorMessage(error, fallback) {
  if (typeof error === 'string' && error.trim()) {
    return error.trim()
  }

  if (error && typeof error === 'object') {
    const candidate = error.message || error.error_description || error.details
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim()
    }
  }

  return fallback
}

async function queryListings() {
  const { data, error } = await supabase.from('listings').select('*').order('created_at', { ascending: false })

  if (error) {
    throw error
  }

  return Array.isArray(data) ? data.map(normalizeListingRow).filter(Boolean) : []
}

async function queryListingById(id) {
  const { data, error } = await supabase.from('listings').select('*').eq('id', id).maybeSingle()

  if (error) {
    throw error
  }

  return normalizeListingRow(data)
}

function updateStateWithListing(set, listing) {
  set((state) => {
    const nextListings = upsertListing(state.listings, listing)
    const nextCurrent =
      state.currentListing && state.currentListing.id === listing.id
        ? { ...state.currentListing, ...normalizeListingRow(listing) }
        : state.currentListing

    return {
      listings: nextListings,
      currentListing: nextCurrent,
    }
  })
}

function buildAutomationError(step, error) {
  const label = step === AUTOMATION_STEPS.error ? 'Automation' : `${step.replace(/_/g, ' ')}`
  return getErrorMessage(error, `${label} failed`)
}

const useListingStore = create((set, get) => ({
  listings: [],
  currentListing: null,
  currentListingId: null,
  loading: false,
  saving: false,
  error: null,
  automationStep: AUTOMATION_STEPS.idle,
  automationError: null,
  automationListingId: null,
  lastSyncedAt: null,

  clearError: () => set({ error: null }),

  resetAutomationState: () =>
    set({
      automationStep: AUTOMATION_STEPS.idle,
      automationError: null,
      automationListingId: null,
    }),

  setCurrentListing: (listing) =>
    set({
      currentListing: listing ? normalizeListingRow(listing) : null,
      currentListingId: listing?.id ?? null,
    }),

  setCurrentListingId: (listingId) => set({ currentListingId: listingId }),

  async fetchListings(options = {}) {
    const { markStale = true, silent = false } = options

    if (!silent) {
      set({ loading: true, error: null })
    }

    try {
      const data = await queryListings()
      let finalListings = data

      if (markStale && data.length > 0) {
        const result = await get().refreshStaleListings({
          listings: data,
          silent: true,
        })

        if (Array.isArray(result?.listings)) {
          finalListings = result.listings
        }
      }

      set({
        listings: sortListings(finalListings),
        lastSyncedAt: new Date().toISOString(),
      })

      return finalListings
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to load listings')
      set({ error: message })
      return null
    } finally {
      if (!silent) {
        set({ loading: false })
      }
    }
  },

  async fetchListingById(id, options = {}) {
    const { silent = false } = options

    if (!silent) {
      set({ loading: true, error: null })
    }

    try {
      const listing = await queryListingById(id)

      if (!listing) {
        set({ currentListing: null, currentListingId: id })
        return null
      }

      updateStateWithListing(set, listing)
      set({
        currentListing: listing,
        currentListingId: listing.id,
      })

      return listing
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to load listing')
      set({ error: message })
      return null
    } finally {
      if (!silent) {
        set({ loading: false })
      }
    }
  },

  async createListing(payload, options = {}) {
    const { silent = false } = options

    if (!silent) {
      set({ saving: true, error: null, automationError: null })
    }

    try {
      validateListingInput(payload)
      const normalized = normalizeListingInput(payload)

      const { data, error } = await supabase
        .from('listings')
        .insert([normalized])
        .select('*')
        .single()

      if (error) {
        throw error
      }

      const listing = normalizeListingRow(data)
      updateStateWithListing(set, listing)
      set({
        currentListing: listing,
        currentListingId: listing?.id ?? null,
        automationListingId: listing?.id ?? null,
      })

      return listing
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to create listing')
      set({ error: message, automationStep: AUTOMATION_STEPS.error, automationError: message })
      return null
    } finally {
      if (!silent) {
        set({ saving: false })
      }
    }
  },

  async updateListing(id, updates, options = {}) {
    const { silent = false } = options

    if (!silent) {
      set({ saving: true, error: null })
    }

    try {
      const { data, error } = await supabase
        .from('listings')
        .update(updates)
        .eq('id', id)
        .select('*')
        .single()

      if (error) {
        throw error
      }

      const listing = normalizeListingRow(data)
      updateStateWithListing(set, listing)

      return listing
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to update listing')
      set({ error: message })
      return null
    } finally {
      if (!silent) {
        set({ saving: false })
      }
    }
  },

  async saveMarketingContent(id, updates, options = {}) {
    return get().updateListing(id, updates, options)
  },

  async notifyListingTeam(id, options = {}) {
    const { silent = false } = options

    if (!silent) {
      set({
        saving: true,
        error: null,
        automationStep: AUTOMATION_STEPS.notifying,
        automationError: null,
        automationListingId: id,
      })
    }

    try {
      const listing = await queryListingById(id)
      if (!listing) {
        throw new Error('Listing not found')
      }

      const notified = await notifyTeam({
        ...listing,
        listing_url: getListingUrl(listing.id),
      })

      if (!notified) {
        throw new Error('n8n webhook request failed')
      }

      const timestamp = new Date().toISOString()
      const updated = await get().updateListing(
        id,
        {
          status: 'notified',
          notification_sent_at: timestamp,
        },
        { silent: true }
      )

      if (!silent) {
        set({
          automationStep: AUTOMATION_STEPS.notifying,
          automationError: null,
        })
      }

      return updated
    } catch (error) {
      const message = buildAutomationError('notifying', error)
      set({ error: message, automationStep: AUTOMATION_STEPS.error, automationError: message })
      return null
    } finally {
      if (!silent) {
        set({ saving: false })
      }
    }
  },

  async generateListingMarketing(id, options = {}) {
    const { silent = false } = options

    if (!silent) {
      set({
        saving: true,
        error: null,
        automationStep: AUTOMATION_STEPS.generating,
        automationError: null,
        automationListingId: id,
      })
    }

    try {
      const listing = await queryListingById(id)
      if (!listing) {
        throw new Error('Listing not found')
      }

      const content = await generateMarketingContent(listing)
      if (!content) {
        throw new Error('Groq did not return valid marketing content')
      }

      const updated = await get().updateListing(
        id,
        {
          ...content,
          status: 'marketing_generated',
          marketing_generated_at: new Date().toISOString(),
        },
        { silent: true }
      )

      return updated
    } catch (error) {
      const message = buildAutomationError('generating', error)
      set({ error: message, automationStep: AUTOMATION_STEPS.error, automationError: message })
      return null
    } finally {
      if (!silent) {
        set({ saving: false })
      }
    }
  },

  async scheduleListingMedia(id, options = {}) {
    const { silent = false, downloadExcel = true } = options

    if (!silent) {
      set({
        saving: true,
        error: null,
        automationStep: AUTOMATION_STEPS.scheduling,
        automationError: null,
        automationListingId: id,
      })
    }

    try {
      const listing = await queryListingById(id)
      if (!listing) {
        throw new Error('Listing not found')
      }

      const scheduleDates = getScheduleDefaults(new Date(listing.created_at || Date.now()))
      const updated = await get().updateListing(
        id,
        {
          ...scheduleDates,
          instagram_status: 'pending',
          facebook_status: 'pending',
          email_status: 'pending',
          status: 'media_scheduled',
          media_scheduled_at: new Date().toISOString(),
        },
        { silent: true }
      )

      if (downloadExcel && updated) {
        await generateScheduleExcel(updated)
      }

      return updated
    } catch (error) {
      const message = buildAutomationError('scheduling', error)
      set({ error: message, automationStep: AUTOMATION_STEPS.error, automationError: message })
      return null
    } finally {
      if (!silent) {
        set({ saving: false })
      }
    }
  },

  async runListingAutomation(payload, options = {}) {
    const { downloadExcel = true } = options

    set({
      loading: true,
      error: null,
      automationStep: AUTOMATION_STEPS.creating,
      automationError: null,
      automationListingId: null,
    })

    try {
      const created = await get().createListing(payload, { silent: true })
      if (!created) {
        return null
      }

      set({
        automationStep: AUTOMATION_STEPS.notifying,
        automationListingId: created.id,
      })
      const notified = await get().notifyListingTeam(created.id, { silent: true })
      if (!notified) {
        return null
      }

      set({
        automationStep: AUTOMATION_STEPS.generating,
        automationListingId: created.id,
      })
      const generated = await get().generateListingMarketing(created.id, { silent: true })
      if (!generated) {
        return null
      }

      set({
        automationStep: AUTOMATION_STEPS.scheduling,
        automationListingId: created.id,
      })
      const scheduled = await get().scheduleListingMedia(created.id, {
        silent: true,
        downloadExcel,
      })
      if (!scheduled) {
        return null
      }

      set({
        automationStep: AUTOMATION_STEPS.complete,
        automationError: null,
      })

      return scheduled
    } catch (error) {
      const message = getErrorMessage(error, 'Automation failed')
      set({ error: message, automationStep: AUTOMATION_STEPS.error, automationError: message })
      return null
    } finally {
      set({ loading: false })
    }
  },

  async markListingLive(id, options = {}) {
    const { silent = false } = options

    if (!silent) {
      set({ saving: true, error: null })
    }

    try {
      return await get().updateListing(
        id,
        {
          instagram_status: 'posted',
          facebook_status: 'posted',
          email_status: 'posted',
          status: 'live',
          live_at: new Date().toISOString(),
        },
        { silent: true }
      )
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to mark listing live')
      set({ error: message })
      return null
    } finally {
      if (!silent) {
        set({ saving: false })
      }
    }
  },

  async markAllLive(id, options = {}) {
    return get().markListingLive(id, options)
  },

  async markListingPlatformLive(id, platform, options = {}) {
    const { silent = false } = options

    if (!silent) {
      set({ saving: true, error: null })
    }

    try {
      const listing = await queryListingById(id)
      if (!listing) {
        throw new Error('Listing not found')
      }

      const fieldMap = {
        instagram: 'instagram_status',
        facebook: 'facebook_status',
        email: 'email_status',
      }

      const statusField = fieldMap[platform]
      if (!statusField) {
        throw new Error('Unsupported platform')
      }

      const nextStatuses = {
        instagram_status: listing.instagram_status || 'pending',
        facebook_status: listing.facebook_status || 'pending',
        email_status: listing.email_status || 'pending',
        [statusField]: 'posted',
      }

      const allPosted =
        nextStatuses.instagram_status === 'posted' &&
        nextStatuses.facebook_status === 'posted' &&
        nextStatuses.email_status === 'posted'

      return await get().updateListing(
        id,
        {
          ...nextStatuses,
          ...(allPosted
            ? {
                status: 'live',
                live_at: new Date().toISOString(),
              }
            : {}),
        },
        { silent: true }
      )
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to mark platform live')
      set({ error: message })
      return null
    } finally {
      if (!silent) {
        set({ saving: false })
      }
    }
  },

  async refreshStaleListings(options = {}) {
    const { listings, silent = false } = options

    if (!silent) {
      set({ loading: true, error: null })
    }

    try {
      const sourceListings = Array.isArray(listings) ? listings.map(normalizeListingRow).filter(Boolean) : await queryListings()
      const staleCandidates = sourceListings.filter(shouldMarkStale)

      if (staleCandidates.length === 0) {
        set({
          listings: sortListings(sourceListings),
          lastSyncedAt: new Date().toISOString(),
        })

        return {
          listings: sortListings(sourceListings),
          updatedListings: [],
        }
      }

      const updatedCandidates = []

      for (const staleListing of staleCandidates) {
        const { data, error } = await supabase
          .from('listings')
          .update({ status: 'stale' })
          .eq('id', staleListing.id)
          .select('*')
          .single()

        if (error) {
          throw error
        }

        const updated = normalizeListingRow(data)
        updatedCandidates.push(updated)
      }

      const updatedIds = new Set(updatedCandidates.map((item) => item.id))
      const mergedListings = sourceListings.map((listing) =>
        updatedIds.has(listing.id)
          ? updatedCandidates.find((item) => item.id === listing.id) || listing
          : listing
      )

      set({
        listings: sortListings(mergedListings),
        lastSyncedAt: new Date().toISOString(),
      })

      return {
        listings: sortListings(mergedListings),
        updatedListings: updatedCandidates,
      }
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to refresh stale listings')
      set({ error: message })
      return null
    } finally {
      if (!silent) {
        set({ loading: false })
      }
    }
  },

  async deleteListing(id, options = {}) {
    const { silent = false } = options

    if (!silent) {
      set({ saving: true, error: null })
    }

    try {
      const { error } = await supabase.from('listings').delete().eq('id', id)
      if (error) {
        throw error
      }

      set((state) => ({
        listings: removeListing(state.listings, id),
        currentListing: state.currentListing?.id === id ? null : state.currentListing,
        currentListingId: state.currentListingId === id ? null : state.currentListingId,
      }))

      return true
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to delete listing')
      set({ error: message })
      return false
    } finally {
      if (!silent) {
        set({ saving: false })
      }
    }
  },
}))

export default useListingStore
