import { describe, expect, it } from 'vitest';

import { splitMatches, toWords } from '@/features/transaction/transaction.match';

describe('toWords', () => {
  it('ignores case, accents and extra spaces, and keeps an amount whole', () => {
    expect(toWords('  CAFÉ  15 000 cash ')).toEqual(['cafe', '15000', 'cash']);
    expect(toWords('  ')).toEqual([]);
  });
});

describe('splitMatches', () => {
  const marked = (text: string, query: string) =>
    splitMatches(text, toWords(query))
      .map(({ text, isMatch }) => (isMatch ? `[${text}]` : text))
      .join('');

  it('keeps the text as it was written', () => {
    expect(marked('Café with Sam', 'sam cafe')).toBe('[Café] with [Sam]');
    expect(marked('Cafe\u0301 noir', 'cafe noir')).toBe('[Cafe]\u0301 [noir]');
    expect(marked('Lunch', 'bus')).toBe('Lunch');
  });

  it('joins matches that overlap', () => {
    expect(marked('banana', 'ana nan')).toBe('b[anana]');
  });
});
