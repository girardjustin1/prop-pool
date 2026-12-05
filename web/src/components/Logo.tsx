/**
 * Prop Pool's placeholder mark: two linked rings (picks joining one card), in Courtview's
 * FanDuel blue and yellow. A stand-in until there is a real brand.
 */
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <Box component="svg" viewBox="0 0 64 64" role="img" aria-label="Prop Pool" sx={{ width: size, height: size, flexShrink: 0, display: 'block' }}>
      <rect width="64" height="64" rx="14" fill="#0070EB" />
      <circle cx="24" cy="32" r="9" fill="none" stroke="#fff" strokeWidth="5" />
      <circle cx="40" cy="32" r="9" fill="none" stroke="#FFDC2E" strokeWidth="5" />
    </Box>
  );
}

export function Wordmark({ size = 40, light = false }: { size?: number; light?: boolean }) {
  return (
    <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
      <Logo size={size} />
      <Typography sx={{ fontSize: size * 0.7, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1, color: light ? '#fff' : 'text.primary' }}>
        Prop<Box component="span" sx={{ color: light ? 'accent.main' : 'primary.main' }}>Pool</Box>
      </Typography>
    </Stack>
  );
}
