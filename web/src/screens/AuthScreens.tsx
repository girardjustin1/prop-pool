/**
 * Getting in with just a phone number. Sign up and log in are the same two screens — your
 * number, then the code we text you — and a new number goes on to make a profile (two short
 * steps). People who open a friend's link land on the invite page first, so after the code
 * they're straight into that group. No passwords. In the real app the code comes from Clerk
 * (src/live); in the prototype any 6 digits work.
 */
import { useEffect, useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import InputBase from '@mui/material/InputBase';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import CheckRounded from '@mui/icons-material/CheckRounded';
import PhotoCameraOutlined from '@mui/icons-material/PhotoCameraOutlined';
import type { Card, NotifySettings, Person, Pool, Sport } from '../domain/types';
import { AVATAR_COLORS, BIO_MAX, formatPhoneInput, normalizePhone, suggestHandle, validateHandle, validateName } from '../domain/profile';
import { describeRules } from '../domain/rules';
import { fmtPrice, parlayAmerican } from '../domain/odds';
import { ActionBar, AppHeader, Note, Screen } from '../components/chrome';
import { AvatarStack, PersonAvatar } from '../components/bets';
import { BetCard } from '../components/betcard';
import { Logo, Wordmark } from '../components/Logo';

const big = { fontSize: 28, fontWeight: 700, lineHeight: 1.15, color: 'navy.main' } as const;
const field = { width: '100%', px: 1.75, minHeight: 56, borderRadius: 2, border: 1.5, borderColor: 'divider', fontSize: 20, '&.Mui-focused': { borderColor: 'primary.main' } } as const;

// ---- Welcome -------------------------------------------------------------------------------

export function WelcomeScreen({ onContinue, onJoin }: { onContinue?: () => void; onJoin?: () => void }) {
  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', bgcolor: 'navy.main', color: '#fff', px: 3, pt: 8, pb: 4 }}>
      <Box sx={{ flex: 1 }}>
        <Wordmark size={44} light />
        <Typography sx={{ mt: 5, fontSize: 34, fontWeight: 700, lineHeight: 1.1, color: '#fff' }}>One card.<br />Everyone’s pick.</Typography>
        <Typography sx={{ mt: 1.5, fontSize: 17, color: 'rgba(255,255,255,0.8)' }}>Each friend adds a pick from FanDuel’s board. The organizer locks the card, and everyone’s picks are logged and graded.</Typography>
      </Box>
      <Stack spacing={1}>
        <Button fullWidth variant="contained" onClick={onContinue} sx={{ minHeight: 52, fontSize: 17 }}>Continue with your phone number</Button>
        <Button fullWidth variant="outlined" onClick={onJoin} sx={{ minHeight: 52 }}>I have a group code</Button>
        <Typography sx={{ textAlign: 'center', pt: 1, fontSize: 12.5, color: 'rgba(255,255,255,0.7)' }}>New or returning, it’s the same: we text you a code. 21+ only. Prop Pool doesn’t take bets or hold money.</Typography>
      </Stack>
    </Box>
  );
}

// ---- Loading, and signed in with no group yet ------------------------------------------------

/** The logo while sign-in loads. If it takes too long (a blocked or stale sign-in), say so and offer a retry. */
export function LoadingScreen({ slowAfterMs = 12000, slow: slowProp, detail }: { slowAfterMs?: number; slow?: boolean; /** What's stuck, shown small under the retry (helps support). */ detail?: string }) {
  const [late, setLate] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setLate(true), slowAfterMs); return () => window.clearTimeout(t); }, [slowAfterMs]);
  const slow = slowProp ?? late;
  return (
    <Box sx={{ flex: 1, display: 'grid', placeItems: 'center', bgcolor: 'navy.main', px: 3 }} aria-busy={!slow} aria-label="Loading">
      <Stack spacing={2.5} sx={{ alignItems: 'center', textAlign: 'center' }}>
        <Wordmark size={36} light />
        {slow && (
          <>
            <Typography sx={{ color: 'rgba(255,255,255,0.85)', fontSize: 16, maxWidth: 300 }}>Sign-in is taking longer than usual. Check your connection, or open prop-pool.com in a private tab.</Typography>
            <Button variant="contained" onClick={() => window.location.reload()} sx={{ minHeight: 48, px: 4 }}>Try again</Button>
            {detail && <Typography sx={{ color: 'rgba(255,255,255,0.55)', fontSize: 12.5, maxWidth: 320, wordBreak: 'break-word' }}>{detail}</Typography>}
          </>
        )}
      </Stack>
    </Box>
  );
}

/** A new account that didn't come from an invite: start a group or join one with a code. */
export function NoGroupScreen({ name, onCreate, onJoin, onProfile }: { name: string; onCreate?: () => void; onJoin?: () => void; onProfile?: () => void }) {
  return (
    <Screen top={<AppHeader title="Prop Pool" right={onProfile ? <ButtonBase onClick={onProfile} sx={{ minHeight: 44, px: 1, color: '#fff', fontWeight: 600 }}>Profile</ButtonBase> : undefined} />}>
      <Box sx={{ px: 2, pt: 4 }}>
        <Typography sx={big}>You’re in, {name.split(' ')[0]}.</Typography>
        <Typography sx={{ fontSize: 16, color: 'text.secondary', mt: 1, mb: 3 }}>Picks happen in a group. Start one and invite your friends, or join theirs with the code they sent you.</Typography>
        <Stack spacing={1}>
          <Button fullWidth variant="contained" onClick={onCreate} sx={{ minHeight: 52, fontSize: 17 }}>Start a group</Button>
          <Button fullWidth variant="outlined" onClick={onJoin} sx={{ minHeight: 52 }}>Join with a code</Button>
        </Stack>
      </Box>
    </Screen>
  );
}

// ---- Phone ---------------------------------------------------------------------------------

export interface PhoneScreenProps {
  value?: string;
  onChange?: (v: string) => void;
  onBack?: () => void;
  onSubmit?: (e164: string) => void;
  /** Shown above the field when coming from an invite. */
  context?: string;
  /** Why the code couldn't be sent (an invalid number, too many tries). */
  error?: string;
  /** Sending the code. */
  busy?: boolean;
}

export function PhoneScreen(p: PhoneScreenProps) {
  const [local, setLocal] = useState(p.value ?? '');
  const v = p.onChange ? p.value ?? '' : local;
  const set = (x: string) => (p.onChange ? p.onChange(formatPhoneInput(x)) : setLocal(formatPhoneInput(x)));
  const e164 = normalizePhone(v);
  return (
    <Screen
      top={<AppHeader title="Sign up or log in" onBack={p.onBack} />}
      bottom={<ActionBar><Button fullWidth variant="contained" disabled={!e164 || p.busy} onClick={() => e164 && p.onSubmit?.(e164)} sx={{ minHeight: 52, fontSize: 17 }}>{p.busy ? 'Sending…' : 'Text me a code'}</Button></ActionBar>}
    >
      <Box sx={{ px: 2, pt: 3 }}>
        {p.context && <Typography sx={{ fontSize: 15, color: 'primary.dark', fontWeight: 600, mb: 1 }}>{p.context}</Typography>}
        <Typography sx={big}>What’s your number?</Typography>
        <Typography sx={{ fontSize: 16, color: 'text.secondary', mt: 1, mb: 3 }}>We’ll text you a code. No passwords, ever.</Typography>
        <Stack direction="row" spacing={1}>
          <Box sx={{ ...field, width: 76, flexShrink: 0, display: 'grid', placeItems: 'center', bgcolor: 'background.subtle' }}>🇺🇸 +1</Box>
          <InputBase
            autoFocus
            value={v}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && e164 && !p.busy) p.onSubmit?.(e164); }}
            placeholder="(555) 555-5555"
            inputProps={{ inputMode: 'tel', autoComplete: 'tel-national', 'aria-label': 'Phone number' }}
            sx={field}
          />
        </Stack>
        {p.error && <Typography sx={{ mt: 1.5, fontSize: 15, color: 'loss.main', fontWeight: 600 }}>{p.error}</Typography>}
      </Box>
      <Note>Msg & data rates may apply. Your number is only for signing in; nobody in your groups ever sees it.</Note>
    </Screen>
  );
}

// ---- Code ----------------------------------------------------------------------------------

export interface CodeScreenProps {
  phone: string;
  value?: string;
  onChange?: (v: string) => void;
  onBack?: () => void;
  onSubmit?: (code: string) => void;
  onResend?: () => void;
  error?: string;
  /** Seconds until "Resend" is allowed. */
  resendIn?: number;
  /** Checking the code. */
  busy?: boolean;
  /** The line at the bottom. The prototype explains its pretend codes; the real app passes "" for none. */
  note?: string;
}

/** Six boxes over one real input (so iOS can fill the texted code from the keyboard). */
export function CodeScreen(p: CodeScreenProps) {
  const [local, setLocal] = useState(p.value ?? '');
  const v = (p.onChange ? p.value ?? '' : local).replace(/\D/g, '').slice(0, 6);
  const set = (x: string) => {
    const d = x.replace(/\D/g, '').slice(0, 6);
    if (p.onChange) p.onChange(d); else setLocal(d);
    if (d.length === 6 && !p.busy) p.onSubmit?.(d);
  };
  return (
    <Screen top={<AppHeader title="Enter the code" onBack={p.onBack} />}>
      <Box sx={{ px: 2, pt: 3 }}>
        <Typography sx={big}>Check your texts</Typography>
        <Typography sx={{ fontSize: 16, color: 'text.secondary', mt: 1, mb: 3 }}>
          We sent a 6-digit code to {formatPhoneInput(p.phone.replace(/^\+1/, ''))}. <ButtonBase onClick={p.onBack} sx={{ color: 'primary.main', fontSize: 16, fontWeight: 600, verticalAlign: 'baseline' }}>Edit</ButtonBase>
        </Typography>
        <Box sx={{ position: 'relative' }}>
          <Stack direction="row" spacing={1} aria-hidden>
            {Array.from({ length: 6 }, (_, i) => (
              <Box key={i} sx={{ flex: 1, height: 64, borderRadius: 2, border: 1.5, borderColor: p.error ? 'loss.main' : i === v.length ? 'primary.main' : 'divider', display: 'grid', placeItems: 'center', fontSize: 28, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                {v[i] ?? ''}
              </Box>
            ))}
          </Stack>
          <InputBase
            autoFocus
            value={v}
            onChange={(e) => set(e.target.value)}
            inputProps={{ inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 6, 'aria-label': '6-digit code' }}
            sx={{ position: 'absolute', inset: 0, opacity: 0, '& input': { height: '100%' } }}
          />
        </Box>
        {p.busy && <Typography sx={{ mt: 1.5, fontSize: 15, color: 'text.secondary' }}>Checking…</Typography>}
        {p.error && <Typography sx={{ mt: 1.5, fontSize: 15, color: 'loss.main', fontWeight: 600 }}>{p.error}</Typography>}
        <Box sx={{ mt: 2.5 }}>
          {p.resendIn && p.resendIn > 0
            ? <Typography sx={{ fontSize: 15, color: 'text.secondary' }}>Resend code in 0:{String(p.resendIn).padStart(2, '0')}</Typography>
            : <ButtonBase onClick={p.onResend} sx={{ minHeight: 44, fontSize: 16, fontWeight: 600, color: 'primary.main' }}>Text me a new code</ButtonBase>}
        </Box>
      </Box>
      {(p.note ?? 'Prototype: any 6 digits works. Sample friends sign in with (617) 555-0101 to 0107.') && <Note>{p.note ?? 'Prototype: any 6 digits works. Sample friends sign in with (617) 555-0101 to 0107.'}</Note>}
    </Screen>
  );
}

// ---- Profile setup ---------------------------------------------------------------------------

export interface ProfileDraft {
  /** The profile photo: a data: URL right after picking one (uploaded on save), the stored address after. Empty = initials. */
  photoUrl?: string;
  name: string;
  handle: string;
  color: string;
  bio: string;
  favoriteSports: Sport[];
  favoriteTeams: string[];
  notify: NotifySettings;
}

export const emptyDraft = (): ProfileDraft => ({ name: '', handle: '', color: AVATAR_COLORS[0], bio: '', favoriteSports: [], favoriteTeams: [], notify: { picks: true, lock: true, results: true, nudges: true } });

function Label({ children }: { children: ReactNode }) {
  return <Typography sx={{ fontSize: 14, fontWeight: 600, color: 'text.secondary', mb: 0.75, mt: 2.5 }}>{children}</Typography>;
}

/** A picked photo, cropped square and shrunk on the phone (320 px JPEG, a few dozen KB) before it goes anywhere. */
export async function shrinkPhoto(file: File, size = 320): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The profile fields (setup step 1 and Edit profile): photo or colour, name, @handle, bio. */
export function ProfileFields({ draft, set, takenHandles }: { draft: ProfileDraft; set: (d: Partial<ProfileDraft>) => void; takenHandles: string[] }) {
  const preview: Person = { id: 'me', name: draft.name || 'You', handle: draft.handle, color: draft.color };
  const handleError = draft.handle ? validateHandle(draft.handle, takenHandles) : null;
  return (
    <>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mt: 1 }}>
        <ButtonBase component="label" aria-label={draft.photoUrl ? 'Change photo' : 'Add a photo'} sx={{ position: 'relative', borderRadius: '50%', flexShrink: 0 }}>
          <input hidden type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { const url = await shrinkPhoto(f).catch(() => null); if (url) set({ photoUrl: url }); } }} />
          <Box sx={{ width: 84, height: 84, borderRadius: '50%', bgcolor: draft.color, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 30, fontWeight: 700, overflow: 'hidden' }}>
            {draft.photoUrl
              ? <Box component="img" src={draft.photoUrl} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : preview.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
          </Box>
          <Box sx={{ position: 'absolute', right: -2, bottom: -2, width: 30, height: 30, borderRadius: '50%', bgcolor: 'navy.main', color: '#fff', display: 'grid', placeItems: 'center', border: 2, borderColor: 'background.default' }}><PhotoCameraOutlined sx={{ fontSize: 16 }} /></Box>
        </ButtonBase>
        <Box>
          <Typography sx={{ fontSize: 14, color: 'text.secondary', mb: 1 }}>
            {draft.photoUrl
              ? <>Tap your photo to change it · <ButtonBase onClick={() => set({ photoUrl: '' })} sx={{ color: 'loss.main', fontSize: 14, fontWeight: 600, verticalAlign: 'baseline' }}>Remove photo</ButtonBase></>
              : 'Tap to add a photo, or pick a colour'}
          </Typography>
          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75 }}>
            {AVATAR_COLORS.map((c) => (
              <ButtonBase key={c} aria-label={`Colour ${c}`} aria-pressed={draft.color === c} onClick={() => set({ color: c })} sx={{ width: 30, height: 30, borderRadius: '50%', bgcolor: c, boxShadow: draft.color === c ? (t) => `0 0 0 2px ${t.palette.background.default}, 0 0 0 4px ${c}` : 'none' }} />
            ))}
          </Stack>
        </Box>
      </Stack>
      <Label>Name</Label>
      <InputBase value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="First and last name" inputProps={{ 'aria-label': 'Name', autoComplete: 'name', maxLength: 30 }} sx={{ ...field, fontSize: 18 }} />
      <Label>Handle</Label>
      <InputBase
        value={draft.handle}
        onChange={(e) => set({ handle: e.target.value.replace(/^@/, '').replace(/\s/g, '') })}
        startAdornment={<Typography sx={{ fontSize: 18, color: 'text.secondary', mr: 0.25 }}>@</Typography>}
        inputProps={{ 'aria-label': 'Handle', autoCapitalize: 'none', autoCorrect: 'off', maxLength: 20 }}
        sx={{ ...field, fontSize: 18, borderColor: handleError ? 'loss.main' : 'divider' }}
      />
      <Typography sx={{ fontSize: 13, mt: 0.5, color: handleError ? 'loss.main' : 'text.secondary' }}>{handleError ?? 'How friends find and tag you.'}</Typography>
      <Label>Bio (optional)</Label>
      <InputBase value={draft.bio} onChange={(e) => set({ bio: e.target.value.slice(0, BIO_MAX) })} placeholder="Overs only." inputProps={{ 'aria-label': 'Bio', maxLength: BIO_MAX }} sx={{ ...field, fontSize: 17 }} />
      <Typography sx={{ fontSize: 13, mt: 0.5, color: 'text.secondary', textAlign: 'right' }}>{draft.bio.length}/{BIO_MAX}</Typography>
    </>
  );
}

export interface SetupScreenProps {
  draft: ProfileDraft;
  onChange: (d: ProfileDraft) => void;
  step: number;
  onStep: (n: number) => void;
  takenHandles: string[];
  onDone?: () => void;
  onBack?: () => void;
}

const STEPS = ['Profile', 'Notifications'];

/** Two steps: profile · notifications. */
export function SetupScreen(p: SetupScreenProps) {
  const d = p.draft;
  const set = (x: Partial<ProfileDraft>) => p.onChange({ ...d, ...x });
  const ok = [!validateName(d.name) && !validateHandle(d.handle, p.takenHandles), true][p.step];
  const next = () => {
    if (p.step === STEPS.length - 1) return p.onDone?.();
    if (p.step === 0 && !d.handle) set({ handle: suggestHandle(d.name, p.takenHandles) });
    p.onStep(p.step + 1);
  };
  return (
    <Screen
      top={
        <AppHeader title="Make your profile" subtitle={`Step ${p.step + 1} of ${STEPS.length} · ${STEPS[p.step]}`} onBack={p.step ? () => p.onStep(p.step - 1) : p.onBack} below={
          <Stack direction="row" spacing={0.5} sx={{ px: 2, py: 1 }}>{STEPS.map((_, i) => <Box key={i} sx={{ flex: 1, height: 4, borderRadius: 2, bgcolor: i <= p.step ? 'primary.main' : 'divider' }} />)}</Stack>
        } />
      }
      bottom={
        <ActionBar>
          <Button fullWidth variant="contained" disabled={!ok} onClick={next} sx={{ minHeight: 52, fontSize: 17 }}>{p.step === STEPS.length - 1 ? 'Finish' : 'Continue'}</Button>
        </ActionBar>
      }
    >
      <Box sx={{ px: 2, pt: 2.5 }}>
        {p.step === 0 && (
          <>
            <Typography sx={big}>Who are you?</Typography>
            <Typography sx={{ fontSize: 16, color: 'text.secondary', mt: 1 }}>Your groups see your name, photo and handle next to every pick.</Typography>
            <ProfileFields draft={d} set={set} takenHandles={p.takenHandles} />
          </>
        )}
        {p.step === 1 && (
          <>
            <Typography sx={big}>Stay in the loop</Typography>
            <Typography sx={{ fontSize: 16, color: 'text.secondary', mt: 1, mb: 1 }}>We’ll only ping you about your groups. Change these any time in your profile.</Typography>
            <NotifyToggles value={d.notify} onChange={(notify) => set({ notify })} />
          </>
        )}
      </Box>
    </Screen>
  );
}

const NOTIFY_LABEL: Record<keyof NotifySettings, [string, string]> = {
  picks: ['New picks', 'When a friend adds a pick to your card'],
  lock: ['Card locked', 'When an organizer locks the card'],
  results: ['Results', 'When a leg hits or misses, and when a card settles'],
  nudges: ['Nudges', 'When a friend nudges you to add your pick'],
};

export function NotifyToggles({ value, onChange }: { value: NotifySettings; onChange: (v: NotifySettings) => void }) {
  return (
    <Box>
      {(Object.keys(NOTIFY_LABEL) as (keyof NotifySettings)[]).map((k) => (
        <Stack key={k} direction="row" sx={{ alignItems: 'center', py: 1.25, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
          <Box sx={{ flex: 1 }}>
            <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{NOTIFY_LABEL[k][0]}</Typography>
            <Typography sx={{ fontSize: 13.5, color: 'text.secondary' }}>{NOTIFY_LABEL[k][1]}</Typography>
          </Box>
          <Switch checked={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.checked })} slotProps={{ input: { 'aria-label': NOTIFY_LABEL[k][0] } }} />
        </Stack>
      ))}
    </Box>
  );
}

// ---- Invite landing (for people without an account, and members) ----------------------------

export interface InviteLandingProps {
  pool: Pool | null;
  inviter?: Person;
  card?: Card;
  personOf: (id: string) => Person;
  signedIn?: boolean;
  alreadyMember?: boolean;
  onJoin?: () => void;
  onLogIn?: () => void;
  onBack?: () => void;
}

/**
 * What a friend's link opens: who invited you, the group, who's in, today's card so far, the
 * rules, then one button. Without an account it leads to the phone screen; with one it joins.
 */
export function InviteLandingScreen(p: InviteLandingProps) {
  if (!p.pool) {
    return (
      <Screen top={<AppHeader title="Invite" onBack={p.onBack} />}>
        <Note>This invite link doesn’t work any more. Ask your friend to send a new one.</Note>
      </Screen>
    );
  }
  const card = p.card;
  const picked = card ? new Set(card.legs.map((l) => l.personId)).size : 0;
  const price = card ? parlayAmerican(card.legs.map((l) => l.pick.price)) : null;
  return (
    <Screen
      bottom={
        <ActionBar>
          <Button fullWidth variant="contained" onClick={p.onJoin} sx={{ minHeight: 52, fontSize: 17 }}>
            {p.alreadyMember ? `Open ${p.pool.name}` : p.signedIn ? `Join ${p.pool.name}` : 'Join with your phone number'}
          </Button>
          {!p.signedIn && <Button fullWidth onClick={p.onLogIn} sx={{ mt: 0.5 }}>I already have an account</Button>}
        </ActionBar>
      }
    >
      <Box sx={{ bgcolor: 'navy.main', color: '#fff', px: 3, pt: 3, pb: 3 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Logo size={28} /><Typography sx={{ fontSize: 15, fontWeight: 700, color: '#fff' }}>Prop Pool</Typography></Stack>
        {p.inviter && (
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mt: 3 }}>
            <PersonAvatar person={p.inviter} size={40} />
            <Typography sx={{ fontSize: 16, color: 'rgba(255,255,255,0.85)' }}>{p.inviter.name.split(' ')[0]} invited you to</Typography>
          </Stack>
        )}
        <Typography sx={{ fontSize: 34, fontWeight: 700, color: '#fff', mt: 1, lineHeight: 1.1 }}>{p.pool.name}</Typography>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mt: 2 }}>
          <AvatarStack people={p.pool.members.map((m) => p.personOf(m.personId))} size={30} />
          <Typography sx={{ fontSize: 15, color: 'rgba(255,255,255,0.85)' }}>{p.pool.members.length} {p.pool.members.length === 1 ? 'friend' : 'friends'}</Typography>
        </Stack>
      </Box>
      {card && (
        <Box sx={{ mx: 1, mt: 1.5, p: 2, borderRadius: 4, border: 1, borderColor: 'divider', bgcolor: 'background.subtle' }}>
          <Typography sx={{ fontSize: 17, fontWeight: 700 }}>Today’s card</Typography>
          <Typography sx={{ fontSize: 15, color: 'text.secondary', mt: 0.25 }}>{card.legs.length} picks from {picked} of {p.pool.members.length}{price !== null ? ` · ${fmtPrice(price)} if it all hits` : ''}</Typography>
          <Typography sx={{ fontSize: 15, mt: 1 }}>{card.status === 'open' ? 'Still open: add your pick when you join.' : 'Locked for today. You’re in from the next card.'}</Typography>
        </Box>
      )}
      <Box sx={{ px: 2, pt: 2 }}>
        <Typography sx={{ fontSize: 17, fontWeight: 700, mb: 0.5 }}>How it works</Typography>
        {['Everyone adds a pick from FanDuel’s board.', 'Every pick is graded, and the group keeps score: who hits, who shows up.', ...describeRules(p.pool.rules)].map((l) => (
          <Stack key={l} direction="row" spacing={1} sx={{ alignItems: 'flex-start', py: 0.4 }}>
            <CheckRounded sx={{ fontSize: 18, color: 'win.main', mt: '2px' }} />
            <Typography sx={{ fontSize: 15 }}>{l}</Typography>
          </Stack>
        ))}
      </Box>
      <Note>No money goes through Prop Pool. 21+ only.</Note>
    </Screen>
  );
}

/** A shared card, for someone not signed in: the card read-only, then "Join to add your pick". */
export function CardLandingScreen({ card, pool, personOf, inviter, onJoin }: { card: Card; pool: Pool; personOf: (id: string) => Person; inviter?: Person; onJoin?: () => void }) {
  return (
    <Screen
      tint
      top={<AppHeader title={pool.name} subtitle={inviter ? `Shared by ${inviter.name.split(' ')[0]}` : 'Shared card'} />}
      bottom={<ActionBar><Button fullWidth variant="contained" onClick={onJoin} sx={{ minHeight: 52, fontSize: 17 }}>{card.status === 'open' ? 'Join to add your pick' : `Join ${pool.name}`}</Button></ActionBar>}
    >
      <BetCard card={card} pool={pool} me="" personOf={personOf} />
      <Note>Sign up with just your phone number. 21+ only.</Note>
    </Screen>
  );
}
