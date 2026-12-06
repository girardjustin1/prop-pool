import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from './theme/theme';

/**
 * Which app to show. The deployed site (a production build) is only ever the real app.
 * On this Mac: the sample prototype at /, the real app (Clerk + Supabase) at /?live.
 */
const live = import.meta.env.PROD || new URLSearchParams(window.location.search).has('live');
const Root = live
  ? lazy(() => import('./live/LiveApp').then((m) => ({ default: m.LiveApp })))
  : lazy(() => import('./prototype/App').then((m) => ({ default: m.PrototypeApp })));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={lightTheme}>
      <CssBaseline />
      <Suspense fallback={null}>
        <Root />
      </Suspense>
    </ThemeProvider>
  </StrictMode>,
);
