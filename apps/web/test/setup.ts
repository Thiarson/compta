import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';

import { setAccessToken } from '@/lib/auth-token';

import { server } from './helpers/server';

// The router calls scrollTo on navigation; jsdom only logs "not implemented".
window.scrollTo = () => {};

// jsdom has no matchMedia; Sonner's Toaster and use-mobile both call it.
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;

// jsdom has no date picker.
HTMLInputElement.prototype.showPicker = () => {};

// jsdom has no canvas; axe asks for one and jsdom logs "not implemented".
HTMLCanvasElement.prototype.getContext = () => null;

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

afterEach(() => {
  cleanup();
  server.resetHandlers();
  setAccessToken(null);
});

afterAll(() => server.close());
