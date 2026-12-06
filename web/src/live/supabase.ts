/**
 * The Supabase client for the real app. Supabase trusts Clerk's session token (third-party auth), so every
 * request carries the signed-in person's Clerk token and row level security sees their Clerk user id.
 *
 * Only the project URL and the publishable key are here; both are meant for browsers. Anything secret
 * (TheRundown's key, the service key) stays on the server side.
 */
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const liveConfigured = Boolean(url && key && import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);

/** Set by the app once Clerk has loaded: returns the current session token, or null when signed out. */
let tokenGetter: () => Promise<string | null> = async () => null;
export const setTokenGetter = (fn: () => Promise<string | null>) => { tokenGetter = fn; };

export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing', {
  accessToken: () => tokenGetter(),
});

/** Today in New York (cards are one a day, and the slate is US sports): "2026-12-06". */
export const todayET = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(d);
