import type { Meta, StoryObj } from '@storybook/react-vite';
import { PrototypeApp } from './App';

/** The whole prototype inside Storybook: same store, same screens as `pnpm prototype`. */
const meta: Meta = { title: 'Prototype', parameters: { layout: 'fullscreen' } };
export default meta;

export const FullApp: StoryObj = { name: 'Full app', render: () => <PrototypeApp framed /> };
