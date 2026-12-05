import type { Preview } from '@storybook/react-vite';
import { withThemeFromJSXProvider } from '@storybook/addon-themes';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { darkTheme, lightTheme } from '../src/theme/theme';

const preview: Preview = {
  parameters: {
    layout: 'padded',
    options: {
      // The sidebar, top to bottom. Keep in step with src/docs/Welcome.mdx.
      storySort: {
        order: [
          'Overview', ['Welcome', 'Plan'],
          'Foundations', ['Colors', 'Typography', 'Spacing & touch'],
          'Components', ['Chrome', 'Bets', 'Markets'],
          'Screens', ['Sign up & invites', 'Profile & share', 'Card', 'Find a pick', 'Bets & record', 'Bet it yourself', 'Pool', 'Organizer', 'Inbox'],
          'Prototype',
        ],
      },
    },
    a11y: { test: 'todo' },
  },
  decorators: [
    withThemeFromJSXProvider({
      themes: { light: lightTheme, dark: darkTheme },
      defaultTheme: 'light',
      Provider: ThemeProvider,
      GlobalStyles: CssBaseline,
    }),
  ],
};

export default preview;
