/**
 * The real app: Clerk for phone sign-in, Supabase for groups, cards and picks. Same screens as the prototype.
 * prop-pool.com serves only this. Locally it opens at /?live (the sample prototype stays at /).
 */
import { ClerkProvider } from '@clerk/react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { App } from '../prototype/App';
import { liveConfigured } from './supabase';
import { useLiveStore } from './useLiveStore';

function Connected({ framed }: { framed?: boolean }) {
  const store = useLiveStore();
  return <App framed={framed} store={store} />;
}

export function LiveApp({ framed }: { framed?: boolean }) {
  if (!liveConfigured) {
    return (
      <Box sx={{ p: 4, maxWidth: 520 }}>
        <Typography sx={{ fontSize: 20, fontWeight: 700 }}>Prop Pool isn’t configured</Typography>
        <Typography sx={{ mt: 1 }}>Set VITE_CLERK_PUBLISHABLE_KEY, VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (web/.env.local, or the host’s environment).</Typography>
      </Box>
    );
  }
  return (
    <ClerkProvider publishableKey={import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string} afterSignOutUrl="/">
      <Connected framed={framed} />
    </ClerkProvider>
  );
}
