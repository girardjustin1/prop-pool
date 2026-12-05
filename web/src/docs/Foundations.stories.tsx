import type { Meta, StoryObj } from '@storybook/react-vite';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { TOKENS } from '../theme/theme';
import { Logo, Wordmark } from '../components/Logo';

const meta: Meta = { title: 'Foundations' };
export default meta;

const ROLES: Record<keyof typeof TOKENS, string> = {
  navy: 'Header bar, status bar, team marks',
  navySoft: 'Team marks, avatar text',
  primary: 'FanDuel blue: names, price buttons, actions, chosen chip',
  primaryDark: 'Pressed / hover blue',
  primaryTint: 'Selected price, unread rows, blue pill',
  yellow: 'FanDuel yellow: the logo ring, unread dot',
  win: 'A hit, an open card',
  winTint: 'Green pill / result mark',
  loss: 'A miss, errors, Remove',
  lossTint: 'Red pill / result mark',
  pending: 'Picks closed (FanDuel has no amber; dark enough to read)',
  pendingTint: 'Amber pill',
  text: 'Primary text',
  textSecondary: 'Secondary text, section titles, notes',
  textTertiary: 'Tertiary text, inactive tabs',
  textQuaternary: 'Disabled, struck closed prices',
  border: 'Inputs, nav and card bar edges',
  borderSoft: 'Rules between rows, panel borders',
  background: 'Page',
  subtle: 'Tinted panels (the card, your slot)',
  panel: 'Tags, phone backdrop',
};

export const Colors: StoryObj = {
  render: () => (
    <Stack spacing={3} sx={{ maxWidth: 960 }}>
      <Box>
        <Typography variant="h5">Colors</Typography>
        <Typography sx={{ fontSize: 15, color: 'text.secondary' }}>
          Courtview’s palette (FanDuel Sportsbook’s light look, sampled from screenshots on 2026-11-22). Light only, phone only.
        </Typography>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 2 }}>
        {(Object.keys(TOKENS) as (keyof typeof TOKENS)[]).map((k) => (
          <Box key={k}>
            <Box sx={{ height: 56, borderRadius: 2, bgcolor: TOKENS[k], border: 1, borderColor: 'divider' }} />
            <Typography sx={{ fontSize: 13, fontWeight: 600, mt: 0.5 }}>{k}</Typography>
            <Typography sx={{ fontSize: 12.5, color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{TOKENS[k]}</Typography>
            <Typography sx={{ fontSize: 12.5, color: 'text.tertiary', lineHeight: 1.3 }}>{ROLES[k]}</Typography>
          </Box>
        ))}
      </Box>
      <Stack direction="row" spacing={3} sx={{ alignItems: 'center' }}>
        <Logo size={56} />
        <Wordmark />
        <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'navy.main' }}><Wordmark light /></Box>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Placeholder mark until there’s a real brand.</Typography>
      </Stack>
    </Stack>
  ),
};

export const Typography_: StoryObj = {
  name: 'Typography',
  render: () => (
    <Stack spacing={1.5} sx={{ maxWidth: 720 }}>
      <Typography sx={{ fontSize: 15, color: 'text.secondary' }}>The iPhone’s own typeface (SF Pro), as Courtview: nothing downloads. Prices use its tabular figures, semibold.</Typography>
      {([
        ['Header title', 18, 600, 'Today’s card'],
        ['Header subtitle', 14, 400, 'Sunday Sweat · Sunday, Dec 6'],
        ['Row name (blue)', 17, 600, 'Patrick Mahomes Over 264.5 passing yards'],
        ['Row detail', 13.5, 400, 'Marcus · Passing yards · BUF @ KC · Sun 4:25 PM'],
        ['Section title', 14, 600, 'Legs · 6'],
        ['Body', 16, 400, 'Each friend adds a bet from FanDuel’s board.'],
        ['Note', 13, 400, 'Only bets on FanDuel are shown.'],
        ['Card price', 34, 700, '+3443'],
        ['Price', 16, 600, '−115'],
        ['Tab label', 11, 600, 'Card'],
      ] as const).map(([k, size, weight, text]) => (
        <Stack key={k} direction="row" spacing={2} sx={{ alignItems: 'baseline' }}>
          <Typography sx={{ width: 140, fontSize: 12.5, color: 'text.tertiary' }}>{k} · {size}/{weight}</Typography>
          <Typography sx={{ fontSize: size, fontWeight: weight, fontVariantNumeric: 'tabular-nums', color: k.includes('blue') ? 'primary.main' : 'text.primary' }}>{text}</Typography>
        </Stack>
      ))}
    </Stack>
  ),
};

export const Spacing: StoryObj = {
  name: 'Spacing & touch',
  render: () => (
    <Stack spacing={2} sx={{ maxWidth: 640 }}>
      <Typography sx={{ fontSize: 15 }}>8 px spacing unit. Corners: 8 for buttons and inputs, 16 for panels and sheets. Panels sit 8 px from the screen edge, as Courtview’s.</Typography>
      <Typography sx={{ fontSize: 15 }}>Every tap target is at least 44 pt. Designed at 402 × 874 pt (iPhone 18 Pro). Text fields use 16 px or larger so iOS doesn’t zoom.</Typography>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-end' }}>
        {[1, 2, 3, 4, 6, 8].map((n) => (
          <Box key={n} sx={{ textAlign: 'center' }}>
            <Box sx={{ width: n * 8, height: n * 8, bgcolor: 'primary.main', borderRadius: 1 }} />
            <Typography sx={{ fontSize: 12.5 }}>{n * 8}</Typography>
          </Box>
        ))}
        <Box sx={{ textAlign: 'center' }}>
          <Box sx={{ width: 44, height: 44, border: 2, borderStyle: 'dashed', borderColor: 'loss.main', borderRadius: 1 }} />
          <Typography sx={{ fontSize: 12.5 }}>44 tap</Typography>
        </Box>
      </Stack>
    </Stack>
  ),
};
