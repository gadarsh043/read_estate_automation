import React, { useEffect, useMemo, useRef, useState } from 'react'

const DEFAULT_ACCEPT = 'image/jpeg,image/png,image/webp'
const MAX_FILES_DEFAULT = 5

function fileKey(file) {
  return `${file.name}-${file.size}-${file.lastModified}`
}

export default function PhotoUpload({
  value = [],
  onChange,
  maxFiles = MAX_FILES_DEFAULT,
  accept = DEFAULT_ACCEPT,
  disabled = false,
  className = '',
}) {
  const inputRef = useRef(null)
  const [dragActive, setDragActive] = useState(false)
  const [previews, setPreviews] = useState([])

  useEffect(() => {
    const nextPreviews = value.map((item) => {
      if (typeof item === 'string') {
        return { key: item, src: item, name: item.split('/').pop() || 'Photo' }
      }

      return {
        key: fileKey(item),
        src: URL.createObjectURL(item),
        name: item.name,
      }
    })

    setPreviews(nextPreviews)

    return () => {
      nextPreviews.forEach((preview) => {
        if (preview.src.startsWith('blob:')) {
          URL.revokeObjectURL(preview.src)
        }
      })
    }
  }, [value])

  const remainingSlots = useMemo(() => Math.max(maxFiles - value.length, 0), [maxFiles, value.length])

  const emitChange = (files) => {
    if (typeof onChange === 'function') {
      onChange(files.slice(0, maxFiles))
    }
  }

  const handleFiles = (fileList) => {
    const incoming = Array.from(fileList || []).filter((file) => file && file.type.startsWith('image/'))
    if (!incoming.length) return
    emitChange([...value, ...incoming].slice(0, maxFiles))
  }

  const handleInputChange = (event) => {
    handleFiles(event.target.files)
    event.target.value = ''
  }

  const removeFile = (removeKey) => {
    const next = value.filter((item) => {
      if (typeof item === 'string') return item !== removeKey
      return fileKey(item) !== removeKey
    })
    emitChange(next)
  }

  const openPicker = () => {
    if (!disabled) inputRef.current?.click()
  }

  return (
    <div className={className}>
      <div
        className={`rounded-xl border-2 border-dashed p-4 transition ${
          dragActive ? 'border-[#1a365d] bg-[#f7fafc]' : 'border-slate-200 bg-white'
        } ${disabled ? 'opacity-60' : ''}`}
        onDragEnter={(e) => {
          e.preventDefault()
          setDragActive(true)
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setDragActive(true)
        }}
        onDragLeave={(e) => {
          e.preventDefault()
          setDragActive(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDragActive(false)
          handleFiles(e.dataTransfer.files)
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple
          onChange={handleInputChange}
          className="hidden"
          disabled={disabled || remainingSlots === 0}
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">Photos</p>
            <p className="text-sm text-slate-500">
              Drag and drop up to {maxFiles} images or choose files from your device.
            </p>
          </div>
          <button
            type="button"
            onClick={openPicker}
            disabled={disabled || remainingSlots === 0}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#1a365d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#16304f] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {remainingSlots === 0 ? 'Max reached' : 'Choose photos'}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-3">
          {previews.length ? (
            previews.map((preview) => (
              <div key={preview.key} className="group relative h-24 w-24 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                <img src={preview.src} alt={preview.name} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeFile(preview.key)}
                  className="absolute right-1 top-1 rounded-full bg-black/70 px-2 py-1 text-[11px] font-medium text-white opacity-0 transition group-hover:opacity-100"
                >
                  Remove
                </button>
              </div>
            ))
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
              No photos selected yet.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
