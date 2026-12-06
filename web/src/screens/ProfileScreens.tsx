/**
 * Profiles and sharing. Your profile (from the avatar in the header): Inbox, your numbers across
 * groups, your record per group, recent picks, edit, notification settings, phone, sign out.
 * A friend's profile: the same minus the private bits. The share sheet sends a group invite or
 * a card from your own phone (Messages, the share sheet, copy) — it works for people without
 * an account: the link opens the invite page and they sign up with their number.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import IosShareRounded from '@mui/icons-material/IosShareRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import type { Account, Card, NotifySettings, Person, Pool } from '../domain/types';
import { groupRecord } from '../domain/record';
import { maskPhone } from '../domain/profile';
import { cardMessage, cardUrl, inviteMessage, inviteUrl, nudgeMessage } from '../domain/invite';
import { fmtDay } from '../domain/format';
import { ActionBar, AppHeader, Caps, Note, Screen, SectionTitle, Sheet } from '../components/chrome';
import { RailLeg } from '../components/betcard';
import { NotifyToggles, ProfileFields, type ProfileDraft } from './AuthScreens';

const NUM = { fontVariantNumeric: 'tabular-nums' } as const;
const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`);

function Tile({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <Box sx={{ flex: 1, textAlign: 'center', py: 1.5 }}>
      <Typography sx={{ ...NUM, fontSize: 22, fontWeight: 700, color: color ?? 'text.primary', lineHeight: 1.1 }}>{value}</Typography>
      <Caps sx={{ fontSize: 11 }}>{label}</Caps>
    </Box>
  );
}

function Row({ children, onClick, end }: { children: React.ReactNode; onClick?: () => void; end?: React.ReactNode }) {
  return (
    <ButtonBase onClick={onClick} disabled={!onClick} sx={{ display: 'flex', width: '100%', gap: 1.5, px: 2, py: 1.25, minHeight: 56, textAlign: 'left', borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
      {end ?? (onClick && <ChevronRightRounded sx={{ color: 'text.secondary' }} />)}
    </ButtonBase>
  );
}

export interface ProfileScreenProps {
  person: Person;
  isMe: boolean;
  /** Your own private account (only on your profile). */
  account?: Account;
  /** Groups you share with the viewer (all of yours on your own profile). */
  pools: Pool[];
  /** Settled cards per group id. */
  cards: Record<string, Card[]>;
  unread?: number;
  onBack?: () => void;
  onInbox?: () => void;
  onEdit?: () => void;
  onShare?: () => void;
  onOpenGroup?: (poolId: string) => void;
  onNotify?: (n: NotifySettings) => void;
  onSignOut?: () => void;
  onDelete?: () => void;
}

export function ProfileScreen(p: ProfileScreenProps) {
  const joined = (pl: Pool) => pl.members.find((m) => m.personId === p.person.id)?.joinedAt;
  const all = p.pools.flatMap((pl) => (p.cards[pl.id] ?? []).filter((c) => !joined(pl) || c.date >= joined(pl)!));
  const overall = groupRecord(all, [p.person.id])[0];
  const recent = all.flatMap((c) => c.legs.filter((l) => l.personId === p.person.id).map((l) => ({ l, c }))).sort((a, b) => b.c.date.localeCompare(a.c.date)).slice(0, 5);
  const since = p.person.joinedAt ? new Date(`${p.person.joinedAt}T17:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : null;
  return (
    <Screen tint top={<AppHeader title={p.isMe ? 'Your profile' : p.person.name} onBack={p.onBack} />}>
      <Box sx={{ bgcolor: 'background.default', px: 2, pt: 2.5, pb: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <Box sx={{ width: 76, height: 76, borderRadius: '50%', bgcolor: p.person.color, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 28, fontWeight: 700, flexShrink: 0, overflow: 'hidden' }}>
            {p.person.photoUrl
              ? <Box component="img" src={p.person.photoUrl} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : p.person.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: 22, fontWeight: 700, color: 'navy.main', lineHeight: 1.2 }}>{p.person.name}</Typography>
            <Typography sx={{ fontSize: 15, color: 'text.secondary' }}>@{p.person.handle}{since ? ` · since ${since}` : ''}</Typography>
          </Box>
        </Stack>
        {p.person.bio && <Typography sx={{ fontSize: 16, mt: 1.5 }}>{p.person.bio}</Typography>}
        {!!p.person.favoriteTeams?.length && (
          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75, mt: 1.25 }}>
            {p.person.favoriteTeams.map((t) => <Box key={t} sx={{ px: 1.25, py: 0.4, borderRadius: 99, bgcolor: 'background.panel', fontSize: 13.5, fontWeight: 600, color: 'navy.main' }}>{t}</Box>)}
          </Stack>
        )}
        {p.isMe && (
          <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
            <Button variant="outlined" onClick={p.onEdit} sx={{ flex: 1 }}>Edit profile</Button>
            <Button variant="contained" startIcon={<IosShareRounded />} onClick={p.onShare} sx={{ flex: 1 }}>Invite friends</Button>
          </Stack>
        )}
      </Box>

      {p.isMe && (
        <Box sx={{ bgcolor: 'background.default', mt: 1.5, borderTop: 1, borderBottom: 1, borderColor: 'divider' }}>
          <Row onClick={p.onInbox} end={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>{!!p.unread && <Box sx={{ px: 1, borderRadius: 99, bgcolor: 'primary.main', color: '#fff', fontSize: 13, fontWeight: 700 }}>{p.unread}</Box>}<ChevronRightRounded sx={{ color: 'text.secondary' }} /></Stack>}>
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}><NotificationsNoneRounded /><Typography sx={{ fontSize: 16, fontWeight: 600 }}>Inbox</Typography></Stack>
          </Row>
        </Box>
      )}

      <Stack direction="row" sx={{ bgcolor: 'background.default', mt: 1.5, borderTop: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Tile value={pct(overall.hitRate)} label="Hit rate" color={overall.hitRate !== null && overall.hitRate >= 0.75 ? 'win.main' : undefined} />
        <Tile value={`${overall.won}-${overall.lost}`} label="Record" />
        <Tile value={`${overall.cardsIn}/${overall.cardsTotal}`} label="Cards in" />
        <Tile value={String(p.pools.length)} label={p.pools.length === 1 ? 'Group' : 'Groups'} />
      </Stack>

      <SectionTitle>{p.isMe ? 'Your groups' : 'Groups together'}</SectionTitle>
      <Box sx={{ bgcolor: 'background.default', borderTop: 1, borderBottom: 1, borderColor: 'divider' }}>
        {p.pools.map((pl) => {
          const r = groupRecord(p.cards[pl.id] ?? [], [p.person.id], 5, { [p.person.id]: joined(pl) })[0];
          const role = pl.members.find((m) => m.personId === p.person.id)?.role;
          return (
            <Row key={pl.id} onClick={p.onOpenGroup ? () => p.onOpenGroup?.(pl.id) : undefined}>
              <Typography sx={{ fontSize: 17, fontWeight: 700, color: 'primary.dark' }}>{pl.name}</Typography>
              <Caps>{role === 'organizer' ? 'Organizer · ' : ''}{r.cardsTotal ? `${r.won}-${r.lost} · ${pct(r.hitRate)} · in ${r.cardsIn} of ${r.cardsTotal}` : 'No cards yet'}</Caps>
            </Row>
          );
        })}
      </Box>

      {recent.length > 0 && (
        <>
          <SectionTitle>Recent picks</SectionTitle>
          <Box sx={{ bgcolor: 'background.default', borderTop: 1, borderBottom: 1, borderColor: 'divider', py: 0.5 }}>
            {recent.map(({ l, c }, i) => (
              <Box key={l.id}>
                <Caps sx={{ display: 'block', px: 2, pt: 1 }}>{fmtDay(c.date)}</Caps>
                <RailLeg leg={l} person={p.person} isMe={p.isMe} last={i === recent.length - 1} />
              </Box>
            ))}
          </Box>
        </>
      )}

      {p.isMe && p.account && (
        <>
          <SectionTitle>Notifications</SectionTitle>
          <Box sx={{ bgcolor: 'background.default', borderTop: 1, borderBottom: 1, borderColor: 'divider', px: 2 }}>
            <NotifyToggles value={p.account.notify} onChange={(n) => p.onNotify?.(n)} />
          </Box>
          <SectionTitle>Account</SectionTitle>
          <Box sx={{ bgcolor: 'background.default', borderTop: 1, borderBottom: 1, borderColor: 'divider' }}>
            <Row end={<Typography sx={{ fontSize: 15, color: 'text.secondary', ...NUM }}>{maskPhone(p.account.phone)}</Typography>}>
              <Typography sx={{ fontSize: 16, fontWeight: 600 }}>Phone number</Typography>
              <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>How you sign in. Private.</Typography>
            </Row>
            <Row onClick={p.onSignOut} end={<span />}><Typography sx={{ fontSize: 16, fontWeight: 600, color: 'primary.main' }}>Sign out</Typography></Row>
            <Row onClick={p.onDelete} end={<span />}><Typography sx={{ fontSize: 16, fontWeight: 600, color: 'loss.main' }}>Delete account</Typography></Row>
          </Box>
          <Note>Your phone number is never shown to anyone.</Note>
        </>
      )}
    </Screen>
  );
}

export interface EditProfileScreenProps {
  draft: ProfileDraft;
  takenHandles: string[];
  onBack?: () => void;
  onSave?: (d: ProfileDraft) => void;
}

export function EditProfileScreen(p: EditProfileScreenProps) {
  const [d, setD] = useState(p.draft);
  return (
    <Screen
      top={<AppHeader title="Edit profile" onBack={p.onBack} />}
      bottom={<ActionBar><Button fullWidth variant="contained" onClick={() => p.onSave?.(d)} sx={{ minHeight: 52 }}>Save</Button></ActionBar>}
    >
      <Box sx={{ px: 2, pt: 1.5 }}><ProfileFields draft={d} set={(x) => setD({ ...d, ...x })} takenHandles={p.takenHandles} /></Box>
    </Screen>
  );
}

// ---- Share -----------------------------------------------------------------------------------

export interface ShareSheetProps {
  open: boolean;
  pool: Pool;
  me: Person;
  /** Share this card instead of a group invite. */
  card?: Card;
  /** With a card: a nudge to one friend who hasn't picked (`waiting`: how many still haven't). */
  nudge?: { to: Person; waiting: number };
  onClose?: () => void;
  /** Opens Messages with the text filled in (sms: link). */
  onText?: (body: string) => void;
  /** The phone's share sheet (navigator.share). */
  onShare?: (text: string, url: string) => void;
  onCopy?: (text: string) => void;
}

/**
 * Share a group invite or today's card. Shows the message as it will look, then Messages,
 * Share… and Copy. Works for friends without an account: the link opens the invite page and
 * they sign up with their number.
 */
export function ShareSheet(p: ShareSheetProps) {
  const url = p.card ? cardUrl(p.card.id, p.me.handle) : inviteUrl(p.pool.code, p.me.handle);
  const text = p.card && p.nudge ? nudgeMessage(p.card, p.pool, p.me, p.nudge.to, p.nudge.waiting) : p.card ? cardMessage(p.card, p.pool, p.me) : inviteMessage(p.pool, p.me);
  const title = p.nudge ? `Nudge ${p.nudge.to.name.split(' ')[0]}` : p.card ? 'Share today’s card' : `Invite to ${p.pool.name}`;
  return (
    <Sheet open={p.open} onClose={p.onClose} title={title}>
      <Typography sx={{ fontSize: 15, color: 'text.secondary', mb: 1.5 }}>
        {p.nudge
          ? `Pick Messages and choose ${p.nudge.to.name.split(' ')[0]}: the link opens this card on their phone.`
          : `Friends without the app open the link, sign up with their phone number, and land right in ${p.pool.name}.`}
      </Typography>
      {/* The message as it'll look in Messages. */}
      <Box sx={{ ml: 'auto', maxWidth: '86%', px: 1.75, py: 1.25, borderRadius: '18px 18px 4px 18px', bgcolor: 'primary.main', color: '#fff', fontSize: 15, lineHeight: 1.35, wordBreak: 'break-word' }}>{text}</Box>
      <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
        {[
          { label: 'Messages', icon: <ChatBubbleOutlineRounded />, go: () => p.onText?.(text) },
          { label: 'Share…', icon: <IosShareRounded />, go: () => p.onShare?.(text, url) },
          { label: 'Copy link', icon: <ContentCopyRounded />, go: () => p.onCopy?.(url) },
        ].map((b) => (
          <ButtonBase key={b.label} onClick={b.go} sx={{ flex: 1, flexDirection: 'column', gap: 0.5, py: 1.5, borderRadius: 3, bgcolor: 'background.panel', color: 'navy.main', fontSize: 14, fontWeight: 600 }}>
            {b.icon}{b.label}
          </ButtonBase>
        ))}
      </Stack>
      {!p.card && (
        <Box sx={{ textAlign: 'center', mt: 2, py: 1.5, borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <Caps>Or they type the group code</Caps>
          <Typography sx={{ fontSize: 30, fontWeight: 800, letterSpacing: '0.14em', color: 'navy.main' }}>{p.pool.code}</Typography>
        </Box>
      )}
      <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 1.5 }}>Sent from your phone, so Prop Pool never texts anyone or keeps their number.</Typography>
    </Sheet>
  );
}
