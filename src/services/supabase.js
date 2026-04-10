import { createClient } from '@supabase/supabase-js'

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {}

const supabaseUrl = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : ''
const supabaseAnonKey = typeof env.VITE_SUPABASE_ANON_KEY === 'string' ? env.VITE_SUPABASE_ANON_KEY.trim() : ''

const SUPABASE_MISCONFIGURED_MESSAGE =
  'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'

function createMissingClientProxy(message) {
  const handler = {
    get() {
      return new Proxy(function () {}, handler)
    },
    apply() {
      throw new Error(message)
    },
    construct() {
      throw new Error(message)
    },
  }

  return new Proxy(function () {}, handler)
}

const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : createMissingClientProxy(SUPABASE_MISCONFIGURED_MESSAGE)

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)
export const supabaseErrorMessage = SUPABASE_MISCONFIGURED_MESSAGE
export default supabase
