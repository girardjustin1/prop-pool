/**
 * Profile rules: phone numbers (the only way in), names, @handles.
 *
 * Profile details (owner asked, 2026-12-05):
 *   Required: phone (verified by a texted code; private), display name, @handle (unique).
 *   (No birthday: the owner took it out of sign-up on 2026-12-05.)
 *   Optional: photo (else initials on a colour you pick), bio (80 chars), favourite sports,
 *             up to 3 favourite teams, notification switches.
 *   Your groups see: name, handle, photo/initials, bio, teams, your record and picks there.
 *   Nobody sees: your phone number.
 */

/** US numbers for now: 10 digits, or 11 starting with 1. Returns E.164 (+16175550134) or null. */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/\D/g, '');
  if (d.length === 10 && /^[2-9]/.test(d)) return `+1${d}`;
  if (d.length === 11 && d.startsWith('1') && /^[2-9]/.test(d.slice(1))) return `+${d}`;
  return null;
}

/** "(617) 555-0134" as you type (partial input stays partial). */
export function formatPhoneInput(input: string): string {
  let d = input.replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('1')) d = d.slice(1);
  d = d.slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

/** "•••• 0134" — how the app shows your own number back to you. */
export const maskPhone = (e164: string) => `•••• ${e164.slice(-4)}`;

export const NAME_MAX = 30;
export const BIO_MAX = 80;
export const MAX_TEAMS = 3;

export function validateName(name: string): string | null {
  const n = name.trim();
  if (n.length < 2) return 'Add your name.';
  if (n.length > NAME_MAX) return `Keep it under ${NAME_MAX} characters.`;
  return null;
}

/** Handles: 3–20 characters, letters, numbers and underscores, case-insensitive unique. */
export function validateHandle(handle: string, taken: string[]): string | null {
  const h = handle.replace(/^@/, '');
  if (h.length < 3) return 'At least 3 characters.';
  if (h.length > 20) return 'At most 20 characters.';
  if (!/^[A-Za-z0-9_]+$/.test(h)) return 'Letters, numbers and _ only.';
  if (taken.some((t) => t.toLowerCase() === h.toLowerCase())) return `@${h} is taken.`;
  return null;
}

/** A free handle from a name: "Mike Torres" → miketorres, then miketorres2… */
export function suggestHandle(name: string, taken: string[]): string {
  const base = (name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '') || 'friend').slice(0, 16);
  const pad = base.length < 3 ? `${base}pick` : base;
  if (!validateHandle(pad, taken)) return pad;
  for (let n = 2; n < 1000; n++) if (!validateHandle(`${pad}${n}`, taken)) return `${pad}${n}`;
  return `${pad}${Date.now() % 10000}`;
}

/** Avatar colours to pick from when there's no photo. */
export const AVATAR_COLORS = ['#0070EB', '#128000', '#D22839', '#9A6700', '#7C3AED', '#0891B2', '#DB2777', '#05285A'];
