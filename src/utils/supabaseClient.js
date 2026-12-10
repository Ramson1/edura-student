// Supabase client for EDURA Student Portal
// Uses environment variables from .env.local:
// - NEXT_PUBLIC_SUPABASE_URL
// - NEXT_PUBLIC_SUPABASE_ANON_KEY

import { createClient } from '@supabase/supabase-js';

// Next.js automatically makes env vars with NEXT_PUBLIC_ prefix available on the client
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase environment variables. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.'
  );
}

// Create the Supabase client. The student portal does not use Supabase Auth
// (sessions are the name+token pair in studentScope.js), so auth persistence is
// disabled and only the REST/storage APIs are used.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

// Custom hook to use supabase in components
export function useSupabase() {
  return { supabase };
}

export { createClient };