import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import ListingDetail from '../components/ListingDetail.jsx'
import useListingStore from '../stores/listingStore.js'
import { generateScheduleExcel } from '../services/excel.js'

function pickListing(store, id) {
  const listings = Array.isArray(store?.listings) ? store.listings : []
  return listings.find((item) => item.id === id) || store?.currentListing || null
}

export default function ListingView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const store = useListingStore()
  const [listing, setListing] = useState(null)
  const listings = Array.isArray(store?.listings) ? store.listings : []
  const currentListing = store?.currentListing || null
  const fetchListingById = store?.fetchListingById

  useEffect(() => {
    const load = async () => {
      try {
        const found = pickListing(store, id)
        if (found) {
          setListing(found)
          return
        }

        if (fetchListingById) {
          const result = await fetchListingById(id)
          setListing(result)
        }
      } catch {
        toast.error('Unable to load listing.')
      }
    }

    load()
  }, [id, listings, currentListing, fetchListingById])

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {listing ? (
          <ListingDetail
            listing={listing}
            onBack={() => navigate('/')}
            onSaveMarketing={async (draft) => {
              const saved = await store?.saveMarketingContent?.(id, draft)
              setListing((current) => ({ ...current, ...draft, ...(saved || {}) }))
              toast.success('Marketing content saved.')
            }}
            onRegenerateMarketing={async () => {
              const result = await store?.generateListingMarketing?.(id)
              if (result) {
                setListing((current) => ({ ...current, ...result }))
                toast.success('Marketing content regenerated.')
                return
              }
              toast.error('Unable to regenerate marketing content.')
            }}
            onExportSchedule={async () => {
              if (generateScheduleExcel) {
                await generateScheduleExcel(listing)
              }
            }}
            onMarkAllLive={async () => {
              const updated = await store?.markAllLive?.(id)
              if (updated) {
                setListing(updated)
              }
            }}
            onMarkScheduleRowLive={async (row) => {
              const updated = await store?.markListingPlatformLive?.(id, row.key)
              if (updated) {
                setListing(updated)
                toast.success(`${row.platform} marked live.`)
                return updated
              }

              toast.error(`Unable to mark ${row.platform} live.`)
              return null
            }}
          />
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Loading listing...</p>
          </div>
        )}
      </div>
    </main>
  )
}
