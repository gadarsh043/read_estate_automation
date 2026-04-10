import React, { useEffect, useRef, useState } from 'react'
import PhotoUpload from './PhotoUpload.jsx'

const GOOGLE_PLACES_API_KEY =
  typeof import.meta !== 'undefined' && typeof import.meta.env?.VITE_GOOGLE_PLACES_API_KEY === 'string'
    ? import.meta.env.VITE_GOOGLE_PLACES_API_KEY.trim()
    : ''
const GOOGLE_PLACES_SCRIPT_ID = 'google-places-script'

const DEFAULT_VALUES = {
  address: '',
  city: '',
  state: '',
  zip: '',
  price: '',
  bedrooms: 3,
  bathrooms: 2,
  sqft: '',
  features: '',
  agent_name: '',
  agent_email: '',
  photos: [],
}

function formatCurrencyInput(value) {
  if (value === '' || value === null || value === undefined) return ''
  const numeric = Number(String(value).replace(/[^0-9.]/g, ''))
  if (!Number.isFinite(numeric)) return ''
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(numeric)
}

function parsePlace(place) {
  const components = place?.address_components || []
  const lookup = (type) => components.find((item) => item.types.includes(type))?.long_name || ''

  return {
    address: place?.formatted_address || place?.name || '',
    city: lookup('locality') || lookup('sublocality') || lookup('postal_town'),
    state: lookup('administrative_area_level_1'),
    zip: lookup('postal_code'),
  }
}

export default function IntakeForm({
  initialValues = DEFAULT_VALUES,
  onSubmit,
  submitLabel = 'Submit Listing',
  disabled = false,
  className = '',
}) {
  const [values, setValues] = useState({ ...DEFAULT_VALUES, ...initialValues })
  const [priceDraft, setPriceDraft] = useState(initialValues.price ? formatCurrencyInput(initialValues.price) : '')
  const addressRef = useRef(null)

  useEffect(() => {
    const nextValues = { ...DEFAULT_VALUES, ...initialValues }
    setValues(nextValues)
    setPriceDraft(nextValues.price ? formatCurrencyInput(nextValues.price) : '')
  }, [initialValues])

  useEffect(() => {
    if (!GOOGLE_PLACES_API_KEY || window.google?.maps?.places?.Autocomplete) {
      return undefined
    }

    let cancelled = false
    let script = document.getElementById(GOOGLE_PLACES_SCRIPT_ID)

    if (!script) {
      script = document.createElement('script')
      script.id = GOOGLE_PLACES_SCRIPT_ID
      script.async = true
      script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_PLACES_API_KEY}&libraries=places`
      document.head.appendChild(script)
    }

    const handleError = () => {
      if (!cancelled) {
        script?.setAttribute('data-load-error', 'true')
      }
    }

    script.addEventListener('error', handleError)

    return () => {
      cancelled = true
      script?.removeEventListener('error', handleError)
    }
  }, [])

  useEffect(() => {
    const input = addressRef.current
    const google = window.google
    if (!input || !google?.maps?.places?.Autocomplete) return undefined

    const autocomplete = new google.maps.places.Autocomplete(input, {
      types: ['address'],
      fields: ['formatted_address', 'address_components', 'name'],
    })

    const listener = autocomplete.addListener('place_changed', () => {
      const place = autocomplete.getPlace()
      const next = parsePlace(place)
      setValues((current) => ({ ...current, ...next, address: next.address || current.address }))
    })

    return () => {
      if (listener?.remove) listener.remove()
    }
  }, [])

  const updateField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
  }

  const handlePriceBlur = () => {
    setPriceDraft(formatCurrencyInput(priceDraft))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const normalized = {
      ...values,
      price: Number(String(priceDraft).replace(/[^0-9.]/g, '')) || 0,
      bedrooms: Number(values.bedrooms) || 0,
      bathrooms: Number(values.bathrooms) || 0,
      sqft: values.sqft ? Number(values.sqft) : '',
    }

    if (typeof onSubmit === 'function') {
      await onSubmit(normalized)
    }
  }

  return (
    <form onSubmit={handleSubmit} className={`space-y-6 rounded-xl bg-white p-6 shadow-md ${className}`}>
      <div>
        <h2 className="text-2xl font-semibold text-slate-900">New Listing</h2>
        <p className="mt-1 text-sm text-slate-500">Enter the property once and let the automation handle the rest.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="address">
            Address
          </label>
          <input
            id="address"
            ref={addressRef}
            value={values.address}
            onChange={(e) => updateField('address', e.target.value)}
            disabled={disabled}
            placeholder="123 Oak Street"
            className="min-h-11 w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="city">
            City
          </label>
          <input
            id="city"
            value={values.city}
            onChange={(e) => updateField('city', e.target.value)}
            disabled={disabled}
            placeholder="Austin"
            className="min-h-11 w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="state">
              State
            </label>
            <input
              id="state"
              value={values.state}
              onChange={(e) => updateField('state', e.target.value)}
              disabled={disabled}
              placeholder="TX"
              maxLength={2}
              className="min-h-11 w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="zip">
              Zip
            </label>
            <input
              id="zip"
              value={values.zip}
              onChange={(e) => updateField('zip', e.target.value)}
              disabled={disabled}
              placeholder="78704"
              className="min-h-11 w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="price">
            Price
          </label>
          <input
            id="price"
            value={priceDraft}
            onChange={(e) => setPriceDraft(e.target.value)}
            onBlur={handlePriceBlur}
            disabled={disabled}
            placeholder="$450,000"
            className="min-h-11 w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="bedrooms">
              Bedrooms
            </label>
            <input
              id="bedrooms"
              type="number"
              min="1"
              max="10"
              value={values.bedrooms}
              onChange={(e) => updateField('bedrooms', e.target.value)}
              disabled={disabled}
              className="min-h-11 w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="bathrooms">
              Bathrooms
            </label>
            <input
              id="bathrooms"
              type="number"
              step="0.5"
              min="0.5"
              value={values.bathrooms}
              onChange={(e) => updateField('bathrooms', e.target.value)}
              disabled={disabled}
              className="min-h-11 w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="sqft">
            Sqft
          </label>
          <input
            id="sqft"
            type="number"
            value={values.sqft}
            onChange={(e) => updateField('sqft', e.target.value)}
            disabled={disabled}
            placeholder="2200"
            className="min-h-11 w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="features">
            Features
          </label>
          <textarea
            id="features"
            value={values.features}
            onChange={(e) => updateField('features', e.target.value)}
            disabled={disabled}
            rows={4}
            placeholder="granite counters, new roof, pool, corner lot..."
            className="w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="agent_name">
            Agent Name
          </label>
          <input
            id="agent_name"
            value={values.agent_name}
            onChange={(e) => updateField('agent_name', e.target.value)}
            disabled={disabled}
            className="min-h-11 w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="agent_email">
            Agent Email
          </label>
          <input
            id="agent_email"
            type="email"
            value={values.agent_email}
            onChange={(e) => updateField('agent_email', e.target.value)}
            disabled={disabled}
            className="min-h-11 w-full rounded-lg border border-slate-200 px-4 py-3 shadow-sm outline-none transition focus:border-[#1a365d] focus:ring-2 focus:ring-[#1a365d]/20"
          />
        </div>
      </div>

      <PhotoUpload
        value={values.photos}
        onChange={(photos) => updateField('photos', photos)}
        disabled={disabled}
      />

      <button
        type="submit"
        disabled={disabled}
        className="flex min-h-11 w-full items-center justify-center rounded-lg bg-[#d69e2e] px-5 py-3 text-base font-semibold text-white transition hover:bg-[#bf8d20] disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        {submitLabel}
      </button>
    </form>
  )
}
