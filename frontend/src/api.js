import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321', import.meta.env.VITE_SUPABASE_ANON_KEY || 'not-configured', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export async function api(path, options = {}) {
  if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) throw new Error('Set the VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file first.');
  const { data: { session } } = await supabase.auth.getSession();
  const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:4000/api'}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}), ...options.headers },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
  return body.data;
}

export const subscribeTable = (table, filter, callback) => supabase.channel(`${table}-${filter}`)
  .on('postgres_changes', { event: '*', schema: 'public', table, filter }, callback)
  .subscribe();
