import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'

const SUPABASE_URL = 'https://bbzgndycuydzbzmbtpte.supabase.co'
const SUPABASE_KEY = 'sb_publishable_JsjLqvnUNHeCMmSvm-Zi_w_2jFuqWKc'

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)