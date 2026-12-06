/**
 * Prop Pool's theme: Courtview's look (FanDuel Sportsbook's light style), on MUI.
 *
 * Colors are Courtview's (the owner's phone app for props, sampled from
 * FanDuel screenshots 2026-11-22): white pages, a navy header, FanDuel blue for names and
 * actions, pale blue-grey panels, green for a hit, red for a miss. Type is the iPhone's own
 * (SF Pro), so nothing downloads. Light only, phone only, designed at 402 × 874 pt.
 *
 * History: started as a copy of ROAR's theme (2026-12-05), moved to Courtview's look the same
 * day at the owner's request. Token names kept: win / loss / accent / pending.
 */
import { createTheme } from '@mui/material/styles';

declare module '@mui/material/styles' {
  interface Palette {
    win: Palette['primary'];
    loss: Palette['primary'];
    accent: Palette['primary'];
    pending: Palette['primary'];
    navy: Palette['primary'];
  }
  interface PaletteOptions {
    win?: PaletteOptions['primary'];
    loss?: PaletteOptions['primary'];
    accent?: PaletteOptions['primary'];
    pending?: PaletteOptions['primary'];
    navy?: PaletteOptions['primary'];
  }
  interface TypeBackground {
    /** Pale blue-grey: fields, the card panel. */
    subtle: string;
    /** Paler blue-grey: grouped panels (Courtview's bg-secondary_alt). */
    panel: string;
  }
  interface TypeText {
    tertiary: string;
  }
  interface TypographyVariants {
    mono: React.CSSProperties;
  }
  interface TypographyVariantsOptions {
    mono?: React.CSSProperties;
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    mono: true;
  }
}

declare module '@mui/material/Button' {
  interface ButtonPropsColorOverrides {
    win: true;
    loss: true;
    navy: true;
  }
}

/** The system font; prices use its tabular figures (Courtview has no monospace). */
export const SYSTEM = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "Segoe UI", Roboto, sans-serif';
/** Kept for the price components: the system font with tabular numbers. */
export const MONO = SYSTEM;

/** The raw values, for the Foundations pages. */
export const TOKENS = {
  navy: '#05285A',
  navySoft: '#184C8B',
  primary: '#0070EB',
  primaryDark: '#005FC8',
  primaryTint: '#EAF3FE',
  yellow: '#FFDC2E',
  win: '#128000',
  winTint: '#EAF6E8',
  loss: '#D22839',
  lossTint: '#FDECEE',
  pending: '#9A6700',
  pendingTint: '#FFF8D6',
  text: '#1C1D1D',
  textSecondary: '#4D5153',
  textTertiary: '#5F6468',
  textQuaternary: '#8A949E',
  border: '#C7CFDA',
  borderSoft: '#D6DBE4',
  background: '#FFFFFF',
  subtle: '#F1F5F9',
  panel: '#EAF0F6',
} as const;

const t = TOKENS;

/**
 * Text sizes, after FanDuel's iOS app (measured 12-06 from its My Bets and board screenshots at 402pt:
 * leg titles 15 bold, section headings 17 bold, spaced capitals ~12). Text uses these steps only; a
 * test (theme/type.test.ts) refuses half sizes like 13.5. Bigger sizes are for the navy header (21),
 * stat numbers, onboarding and icons.
 */
export const TYPE = {
  /** Spaced capitals (Caps): column heads, "PICKER · MARKET", stat labels. Tab-bar labels, footnotes, timestamps. */
  caps: 12,
  /** Secondary lines: matchup · kickoff, asides, notes. */
  small: 13,
  /** Chips and filter pills. */
  chip: 14,
  /** Rows, team names, paragraphs, buttons in rows; a leg's bet in bold. */
  body: 15,
  /** Item titles in bold: a card, a person, a price on a card; big buttons. */
  title: 16,
  /** Section headings and sheet titles. */
  section: 17,
  /** The navy header's title. */
  screen: 21,
} as const;

const base = createTheme({
  shape: { borderRadius: 6 }, // FanDuel-tight corners (was 8)
  typography: {
    fontFamily: SYSTEM,
    h4: { fontWeight: 700, letterSpacing: '-0.01em' },
    h5: { fontWeight: 700, letterSpacing: '-0.01em' },
    h6: { fontWeight: 700, fontSize: 17 },
    subtitle1: { fontWeight: 600, fontSize: 16 },
    subtitle2: { fontWeight: 600, fontSize: 15 },
    body1: { fontSize: 15, lineHeight: 1.4 },
    body2: { fontSize: 13, lineHeight: 1.4 },
    caption: { fontSize: 12 },
    mono: { fontFamily: SYSTEM, fontVariantNumeric: 'tabular-nums', fontWeight: 600 },
  },
  palette: {
    mode: 'light',
    primary: { main: t.primary, dark: t.primaryDark, light: t.primaryTint, contrastText: '#fff' },
    secondary: { main: t.textSecondary },
    navy: { main: t.navy, light: t.navySoft, contrastText: '#fff' },
    win: { main: t.win, light: t.winTint, contrastText: '#fff' },
    loss: { main: t.loss, light: t.lossTint, contrastText: '#fff' },
    accent: { main: t.yellow, contrastText: t.navy },
    pending: { main: t.pending, light: t.pendingTint, contrastText: '#fff' },
    background: { default: t.background, paper: t.background, subtle: t.subtle, panel: t.panel },
    divider: t.borderSoft,
    text: { primary: t.text, secondary: t.textSecondary, tertiary: t.textTertiary, disabled: t.textQuaternary },
  },
});

export const lightTheme = createTheme(base, {
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { WebkitFontSmoothing: 'antialiased', WebkitTapHighlightColor: 'transparent', overscrollBehaviorY: 'none' },
      },
    },
    MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { textTransform: 'none', fontWeight: 600, fontSize: 15, borderRadius: 6, minHeight: 44 },
        // Untitled UI's "secondary" button, as Courtview uses it: white, grey border, dark text.
        outlined: { borderColor: t.border, color: t.text, backgroundColor: '#fff', '&:hover': { backgroundColor: t.subtle, borderColor: t.border } },
      },
    },
    MuiIconButton: { styleOverrides: { root: { borderRadius: 6 } } },
    MuiSwitch: {
      styleOverrides: {
        switchBase: { '&.Mui-checked + .MuiSwitch-track': { backgroundColor: t.primary, opacity: 1 } },
      },
    },
  },
});

/** Courtview is light only; the "dark" entry keeps Storybook's theme switch harmless. */
export const darkTheme = lightTheme;
