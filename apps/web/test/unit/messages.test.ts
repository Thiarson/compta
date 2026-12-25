import { expect, it } from 'vitest';

import en from '../../messages/en.json';
import fr from '../../messages/fr.json';

// Paraglide falls back to English for a missing translation, which nobody would notice.
it('translates every message in every language', () => {
  expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
});
