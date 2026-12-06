/**
 * App chrome in FanDuel's style (by way of Courtview's palette): the navy header with its
 * pills, scrolling underline tabs with a search icon, pill chips, the card bar above the tabs,
 * the five-tab nav and sheets. Tap targets are at least 44 pt.
 */
import { createContext, useContext, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import KeyboardArrowUpRounded from '@mui/icons-material/KeyboardArrowUpRounded';
import HomeOutlined from '@mui/icons-material/HomeOutlined';
import StyleOutlined from '@mui/icons-material/StyleOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import LeaderboardOutlined from '@mui/icons-material/LeaderboardOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import SearchRounded from '@mui/icons-material/SearchRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import { keyframes } from '@mui/material/styles';
import { TOKENS } from '../theme/theme';

/** True inside PhoneFrame: sheets position against the frame rather than the window. */
export const InPhoneFrame = createContext(false);

/** A 402×874 phone (iPhone 18 Pro, in points) for screen stories and the desktop prototype. */
export function PhoneFrame({ children, aside, width = 402, height = 874 }: { children: ReactNode; aside?: ReactNode; width?: number; height?: number }) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, bgcolor: 'background.panel', py: 4, px: 2 }}>
      <Box
        sx={{
          width, height, flexShrink: 0, borderRadius: '48px', overflow: 'hidden', bgcolor: 'background.default',
          boxShadow: '0 0 0 10px #0B1424, 0 30px 60px rgba(5,40,90,0.25)', display: 'flex', flexDirection: 'column', position: 'relative',
        }}
      >
        <Stack direction="row" sx={{ justifyContent: 'space-between', px: 4, pt: 1.75, pb: 0.5, flexShrink: 0, bgcolor: 'navy.main', color: '#fff' }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>9:41</Typography>
          <Typography variant="body2" sx={{ fontWeight: 600, letterSpacing: 2 }}>▪▪▪ ◒ ▭</Typography>
        </Stack>
        <InPhoneFrame.Provider value>{children}</InPhoneFrame.Provider>
      </Box>
      {aside}
    </Box>
  );
}

/** Pinned header, scrolling body, pinned bottom. `tint`: FanDuel's pale blue-grey page (My Bets). */
export function Screen({ top, children, bottom, tint = false }: { top?: ReactNode; children: ReactNode; bottom?: ReactNode; tint?: boolean }) {
  return (
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', position: 'relative', bgcolor: tint ? 'background.panel' : 'background.default' }}>
      {top && <Box sx={{ flexShrink: 0, zIndex: 2, boxShadow: '0 2px 4px rgba(5,40,90,0.08)' }}>{top}</Box>}
      <Box sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', pb: 2, '&::-webkit-scrollbar': { display: 'none' } }}>
        {/* Anything too wide is cut off here instead of pushing the page sideways (iOS can pan an overflow-x: hidden list). */}
        <Box sx={{ overflowX: 'clip', minWidth: 0 }}>{children}</Box>
      </Box>
      {bottom && <Box sx={{ flexShrink: 0, zIndex: 2 }}>{bottom}</Box>}
    </Box>
  );
}

/** FanDuel's header pill (its "$0.00" balance pill): here the group switcher. */
export function HeaderPill({ children, onClick, label }: { children: ReactNode; onClick?: () => void; label?: string }) {
  return (
    <ButtonBase onClick={onClick} aria-label={label} sx={{ height: 44, px: 1.75, borderRadius: 99, bgcolor: 'rgba(255,255,255,0.14)', color: '#fff', gap: 0.5, maxWidth: 170, flexShrink: 1, minWidth: 0 }}>
      <Typography noWrap sx={{ fontSize: 15, fontWeight: 600, color: 'inherit' }}>{children}</Typography>
      <ExpandMoreRounded sx={{ fontSize: 20 }} />
    </ButtonBase>
  );
}

/** FanDuel's round account button, with your initials; a yellow dot for unread Inbox items. */
export function HeaderAvatar({ initials, photoUrl, onClick, unread = 0 }: { initials: string; /** Your profile photo, if you've added one. */ photoUrl?: string; onClick?: () => void; unread?: number }) {
  return (
    <ButtonBase onClick={onClick} aria-label={unread ? `Inbox and account, ${unread} unread` : 'Inbox and account'} sx={{ position: 'relative', width: 44, height: 44, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.14)', color: '#fff', fontSize: 15, fontWeight: 700, flexShrink: 0 }}>
      {photoUrl ? <Box component="img" src={photoUrl} alt="" sx={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} /> : initials}
      {unread > 0 && <Box aria-hidden sx={{ position: 'absolute', top: 2, right: 2, width: 11, height: 11, borderRadius: '50%', bgcolor: 'accent.main', border: 2, borderColor: 'navy.main' }} />}
    </ButtonBase>
  );
}

/**
 * The navy header: back arrow (pushed screens), a bold title, then `right` (the group pill and
 * avatar on tab screens). `below`: tabs or chips pinned under it, on white.
 */
export function AppHeader({ title, subtitle, onBack, right, below, badge }: { title: string; subtitle?: string; onBack?: () => void; right?: ReactNode; below?: ReactNode; badge?: ReactNode }) {
  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', bgcolor: 'navy.main', color: '#fff', px: 2, pt: 0.5, pb: 1.5, minHeight: 64 }}>
        {onBack && (
          <ButtonBase aria-label="Back" onClick={onBack} sx={{ width: 44, height: 44, ml: -1.5, borderRadius: 2, color: '#fff', flexShrink: 0 }}><ChevronLeftRounded sx={{ fontSize: 30 }} /></ButtonBase>
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: 21, fontWeight: 700, color: '#fff', lineHeight: 1.2 }}>{title}</Typography>
          {(subtitle || badge) && (
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
              {subtitle && <Typography noWrap sx={{ fontSize: 13.5, color: 'rgba(255,255,255,0.75)' }}>{subtitle}</Typography>}
              {badge}
            </Stack>
          )}
        </Box>
        {right}
      </Stack>
      {below && <Box sx={{ bgcolor: 'background.default' }}>{below}</Box>}
    </Box>
  );
}

const livePulse = keyframes`0%{box-shadow:0 0 0 0 rgba(52,211,153,.7)}70%{box-shadow:0 0 0 6px rgba(52,211,153,0)}100%{box-shadow:0 0 0 0 rgba(52,211,153,0)}`;

/**
 * Live status in the header: a pulsing green dot while changes are being pushed to this phone,
 * amber while it reconnects. Nothing when running on this browser alone.
 */
export function LiveBadge({ status }: { status: 'connecting' | 'live' | 'offline' | 'local' }) {
  if (status === 'local' || status === 'connecting') return null;
  const on = status === 'live';
  return (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', flexShrink: 0 }} role="status" aria-label={on ? 'Live: changes show up instantly' : 'Reconnecting'}>
      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: on ? '#34D399' : 'accent.main', animation: on ? `${livePulse} 1.8s infinite` : 'none' }} />
      <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: on ? '#34D399' : 'accent.main', letterSpacing: '0.04em' }}>{on ? 'LIVE' : 'RECONNECTING'}</Typography>
    </Stack>
  );
}

/**
 * FanDuel's tabs ("Games  Team Futures  Player Futures", "Open | Settled"): bold, the chosen one
 * blue with a blue underline. `equal`: two halves (My Bets). `onSearch`: a search icon first.
 */
export function UnderlineTabs<T extends string>({ options, value, onChange, label, equal = false, onSearch }: { options: { key: T; label: string }[]; value: T; onChange?: (v: T) => void; label: string; equal?: boolean; onSearch?: () => void }) {
  return (
    <Stack direction="row" sx={{ alignItems: 'stretch', borderBottom: 1, borderColor: 'divider', overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
      {onSearch && (
        <ButtonBase aria-label="Search" onClick={onSearch} sx={{ width: 48, flexShrink: 0, color: 'text.secondary' }}><SearchRounded sx={{ fontSize: 23 }} /></ButtonBase>
      )}
      <Box role="tablist" aria-label={label} sx={{ display: 'flex', flex: 1, gap: equal ? 0 : 2.5, px: equal || onSearch ? 0 : 2 }}>
        {options.map((o) => {
          const on = o.key === value;
          return (
            <ButtonBase
              key={o.key}
              role="tab"
              aria-selected={on}
              onClick={() => onChange?.(o.key)}
              sx={{
                flex: equal ? 1 : undefined, flexShrink: 0, minHeight: 44, fontSize: 15, fontWeight: on ? 700 : 600, whiteSpace: 'nowrap',
                color: on ? 'primary.main' : equal ? 'primary.main' : 'navy.main',
                boxShadow: on ? (th) => `inset 0 -3px 0 ${th.palette.primary.main}` : 'none',
              }}
            >
              {o.label}
            </ButtonBase>
          );
        })}
      </Box>
    </Stack>
  );
}

/** FanDuel's pill chips ("Games · Points · Threes", "All · Live · Pinned"): solid blue when chosen. */
export function Pills<T extends string>({ options, value, onChange, label }: { options: { key: T; label: string }[]; value: T; onChange?: (v: T) => void; label: string }) {
  return (
    <Stack role="tablist" aria-label={label} direction="row" spacing={1} sx={{ px: 2, py: 1.25, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <ButtonBase key={o.key} role="tab" aria-selected={on} onClick={() => onChange?.(o.key)} sx={{ flexShrink: 0, minHeight: 34, px: 1.75, borderRadius: 99, fontSize: 14, fontWeight: 700, bgcolor: on ? 'primary.main' : 'background.panel', color: on ? '#fff' : 'navy.main' }}>
            {o.label}
          </ButtonBase>
        );
      })}
    </Stack>
  );
}

/** FanDuel's small uppercase, letter-spaced text (dates, "TOTAL WAGER", column heads). */
export function Caps({ children, sx }: { children: ReactNode; sx?: object }) {
  return <Typography component="span" sx={{ fontSize: 12.5, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'text.secondary', fontVariantNumeric: 'tabular-nums', ...sx }}>{children}</Typography>;
}

/** A white block on the tinted page, edge to edge (FanDuel's sections). */
export function Block({ children, sx }: { children: ReactNode; sx?: object }) {
  return <Box sx={{ bgcolor: 'background.default', borderTop: 1, borderBottom: 1, borderColor: 'divider', mt: 1.5, ...sx }}>{children}</Box>;
}

/** Courtview's grouped list: a rounded, bordered box. */
export function Panel({ children, tinted = false, sx }: { children: ReactNode; tinted?: boolean; sx?: object }) {
  return <Box sx={{ mx: 1, borderRadius: 4, border: 1, borderColor: 'divider', overflow: 'hidden', bgcolor: tinted ? 'background.subtle' : 'background.default', ...sx }}>{children}</Box>;
}

/** A section heading: bold, dark (FanDuel's "Featured Players", Uber's "Your items"), with an optional action. */
export function SectionTitle({ children, aside, action }: { children: ReactNode; aside?: ReactNode; action?: ReactNode }) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 2, pt: 2.5, pb: 1 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 20, fontWeight: 700, color: 'navy.main', lineHeight: 1.2 }}>{children}</Typography>
        {aside && <Typography sx={{ fontSize: 13.5, color: 'text.secondary', mt: 0.25 }}>{aside}</Typography>}
      </Box>
      {action}
    </Stack>
  );
}

/** Uber Eats' grey "+ Add items" pill. */
export function SmallPill({ children, onClick, icon }: { children: ReactNode; onClick?: () => void; icon?: ReactNode }) {
  return (
    <ButtonBase onClick={onClick} sx={{ minHeight: 40, px: 1.75, borderRadius: 99, bgcolor: 'background.panel', color: 'navy.main', fontSize: 15, fontWeight: 600, gap: 0.5, flexShrink: 0 }}>
      {icon}{children}
    </ButtonBase>
  );
}

/** Grey explanatory text. */
export function Note({ children }: { children: ReactNode }) {
  return <Typography sx={{ px: 2, pt: 1.5, fontSize: 13, color: 'text.secondary', lineHeight: 1.45 }}>{children}</Typography>;
}

export type NavKey = 'board' | 'card' | 'bets' | 'record' | 'group';

const TABS: { key: NavKey; label: string; Icon: typeof HomeOutlined }[] = [
  { key: 'board', label: 'Board', Icon: HomeOutlined },
  { key: 'card', label: 'Card', Icon: StyleOutlined },
  { key: 'bets', label: 'Bets', Icon: ReceiptLongOutlined },
  { key: 'record', label: 'Record', Icon: LeaderboardOutlined },
  { key: 'group', label: 'Group', Icon: GroupsOutlined },
];

/** FanDuel's tab bar: outline icons, blue when chosen. `badge`: legs on today's card. */
export function BottomNav({ value, onChange, badge = 0 }: { value: NavKey; onChange?: (k: NavKey) => void; badge?: number }) {
  return (
    <Box component="nav" aria-label="Sections" sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', borderTop: 1, borderColor: TOKENS.border, bgcolor: 'background.default', pb: 'max(16px, calc(env(safe-area-inset-bottom, 0px) + 6px))' }}>
      {TABS.map(({ key, label, Icon }) => {
        const on = key === value;
        return (
          <ButtonBase
            key={key}
            aria-current={on ? 'page' : undefined}
            onClick={() => onChange?.(key)}
            sx={{ position: 'relative', flexDirection: 'column', gap: 0.25, minHeight: 56, py: 0.75, fontSize: 12.5, color: on ? 'primary.main' : 'text.primary' }}
          >
            <Icon sx={{ fontSize: 26 }} />
            {label}
            {key === 'card' && badge > 0 && (
              <Box component="span" sx={{ position: 'absolute', top: 3, left: '50%', ml: 1, px: 0.75, borderRadius: 99, bgcolor: 'primary.main', color: '#fff', fontSize: 10.5, lineHeight: '17px', fontWeight: 700 }}>{badge}</Box>
            )}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

/**
 * The card bar above the tabs (Courtview's Betslip bar, Uber Eats' cart bar): who's in, legs
 * filled, the multiplied price. Tap to open the card.
 */
export function CardDock({ legs, maxLegs, price, headline, avatars, onOpen, label = 'Today’s card' }: { legs: number; maxLegs: number; price: string; headline: string; avatars?: ReactNode; onOpen?: () => void; label?: string }) {
  return (
    <ButtonBase
      onClick={onOpen}
      aria-label={`${label}: ${legs} of ${maxLegs} legs, ${price}. Open the card`}
      sx={{ display: 'flex', width: '100%', gap: 1.25, px: 2, py: 1.25, minHeight: 60, borderRadius: '16px 16px 0 0', borderTop: 1, borderColor: TOKENS.border, bgcolor: 'background.default', boxShadow: '0 -4px 14px rgba(5,40,90,0.08)', textAlign: 'left' }}
    >
      <Box sx={{ width: 30, height: 30, borderRadius: '50%', bgcolor: 'primary.main', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 14, fontWeight: 700, flexShrink: 0 }}>{legs}</Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 17, fontWeight: 700, color: 'primary.main', lineHeight: 1.2 }} noWrap>{label}</Typography>
        {avatars}
      </Box>
      <Box sx={{ textAlign: 'right' }}>
        <Typography sx={{ fontSize: 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{headline}</Typography>
        <Typography sx={{ fontSize: 12, color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{legs} of {maxLegs} legs · {price}</Typography>
      </Box>
      <KeyboardArrowUpRounded sx={{ color: 'primary.main' }} />
    </ButtonBase>
  );
}

/**
 * A bottom sheet over the screen. `full`: FanDuel's search sheet (nearly full height, centred
 * title, blue "Close"). In the phone frame it is drawn inside the frame.
 */
export function Sheet({ open, onClose, title, children, footer, full = false }: { open: boolean; onClose?: () => void; title: string; children: ReactNode; footer?: ReactNode; full?: boolean }) {
  const framed = useContext(InPhoneFrame);
  if (!open) return null;
  return (
    <Box sx={{ position: framed ? 'absolute' : 'fixed', inset: 0, zIndex: 20, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <Box onClick={onClose} sx={{ position: 'absolute', inset: 0, bgcolor: 'rgba(0,0,0,0.45)' }} />
      <Box role="dialog" aria-label={title} sx={{ position: 'relative', bgcolor: 'background.default', borderRadius: '16px 16px 0 0', height: full ? 'calc(100% - 52px)' : undefined, maxHeight: '92%', display: 'flex', flexDirection: 'column' }}>
        {full ? (
          <Stack direction="row" sx={{ alignItems: 'center', px: 2, minHeight: 60 }}>
            <Box sx={{ width: 60 }} />
            <Typography sx={{ flex: 1, textAlign: 'center', fontSize: 19, fontWeight: 700 }}>{title}</Typography>
            <ButtonBase onClick={onClose} sx={{ width: 60, minHeight: 44, justifyContent: 'flex-end', fontSize: 17, color: 'primary.main' }}>Close</ButtonBase>
          </Stack>
        ) : (
          <Stack direction="row" sx={{ alignItems: 'center', pl: 2, pr: 0.5, py: 0.5, borderBottom: 1, borderColor: 'divider' }}>
            <Typography sx={{ flex: 1, fontSize: 18, fontWeight: 700 }}>{title}</Typography>
            <ButtonBase aria-label="Close" onClick={onClose} sx={{ width: 44, height: 44, borderRadius: 2, color: 'text.secondary' }}><CloseRounded /></ButtonBase>
          </Stack>
        )}
        <Box sx={{ flex: full ? 1 : undefined, overflowY: 'auto', px: full ? 0 : 2, pt: full ? 0 : 1.5, pb: footer ? 1 : 'max(24px, calc(env(safe-area-inset-bottom, 0px) + 10px))' }}>{children}</Box>
        {footer && <Box sx={{ px: 2, pt: 1, pb: 'max(24px, calc(env(safe-area-inset-bottom, 0px) + 10px))', borderTop: 1, borderColor: 'divider' }}>{footer}</Box>}
      </Box>
    </Box>
  );
}

/** A pinned bar for a screen's main action (Uber Eats' "Go to checkout"). */
/** Set by the tab screens around what sits just above the tab bar (the tab bar keeps clear of the home indicator). */
export const AboveTabBar = createContext(false);

export function ActionBar({ children }: { children: ReactNode }) {
  // Above the tab bar: the same space above and below the button. At the bottom of a screen: clear of the iPhone's home indicator.
  const aboveTabs = useContext(AboveTabBar);
  return <Box sx={{ px: 2, pt: 1.25, pb: aboveTabs ? 1.25 : 'max(10px, calc(env(safe-area-inset-bottom, 0px) + 6px))', borderTop: 1, borderColor: 'divider', bgcolor: 'background.default' }}>{children}</Box>;
}
