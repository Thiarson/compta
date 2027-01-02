import {
  accountLabel,
  categoryLabel,
  categoryName,
  isSplit,
  transactionTitle,
} from '@/features/transaction/transaction.utils';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { Transaction } from '@/features/transaction/transaction.hooks';

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

// « 15 000 » is a single word, as amounts are shown with spaces.
export const toWords = (query: string) =>
  normalize(query)
    .replace(/(\d)\s+(?=\d)/g, '$1')
    .split(/\s+/)
    .filter(Boolean);

type Names = { accounts: Account[]; categories: Category[]; activities: Activity[] };

export type TransactionDetails = ReturnType<typeof describeTransaction>;

export function describeTransaction(
  transaction: Transaction,
  { accounts, categories, activities }: Names,
) {
  const title = transactionTitle(transaction);
  const account = accountLabel(transaction, accounts);
  const category = categoryLabel(transaction, categories);
  const activity = activities.find(({ id }) => id === transaction.activityId)?.fullName;
  const lines = transaction.lines.map(({ categoryId, amount, description }) => {
    const name = categoryName(categories, categoryId);
    return {
      description,
      category: name,
      amount,
      text: normalize(`${description ?? ''}\n${name}`),
    };
  });

  return {
    transaction,
    title,
    account,
    category,
    activity,
    lines,
    text: [
      // the number of fees in the title is not searched for
      normalize(
        [
          transaction.isTransferFee ? transaction.description : title,
          account,
          category,
          activity,
        ].join('\n'),
      ),
      ...lines.map(({ text }) => text),
    ].join('\n'),
  };
}

export const matchesAmount = (amount: number, words: string[]) =>
  words.some((word) => isAmountWord(amount, word));

const isAmountWord = (amount: number, word: string) =>
  /^\d+$/.test(word) && String(Math.abs(amount)).startsWith(word);

export const matchesWords = ({ transaction, lines, text }: TransactionDetails, words: string[]) =>
  words.every(
    (word) =>
      text.includes(word) ||
      [transaction, ...lines].some(({ amount }) => isAmountWord(amount, word)),
  );

const SHOWN_LINES = 2;

export const matchingLines = ({ lines }: TransactionDetails, words: string[]) =>
  lines.filter(
    ({ text, amount }) => words.some((word) => text.includes(word)) || matchesAmount(amount, words),
  );

export function shownLines(details: TransactionDetails, words: string[]) {
  const { transaction, lines } = details;
  const hasLines = isSplit(transaction);
  if (!hasLines && transaction.type !== 'transfer') return { shown: [], hidden: 0 };

  const matching = matchingLines(details, words);
  if (!hasLines) return { shown: matching, hidden: 0 };

  const shown = matching.length > 0 ? matching : lines.slice(0, SHOWN_LINES);
  return { shown, hidden: lines.length - shown.length };
}

export function splitMatches(text: string, words: string[]) {
  const characters = [...text];
  let normalized = '';
  // without its accents, a character can take more or less room
  const origins = characters.flatMap((character, index) => {
    const plain = normalize(character);
    normalized += plain;
    return Array.from({ length: plain.length }, () => index);
  });

  const matched = new Set<number>();
  for (const word of words) {
    let start = normalized.indexOf(word);
    while (start !== -1) {
      for (const index of origins.slice(start, start + word.length)) matched.add(index);
      start = normalized.indexOf(word, start + 1);
    }
  }

  const parts: { text: string; isMatch: boolean }[] = [];
  characters.forEach((character, index) => {
    const isMatch = matched.has(index);
    const last = parts.at(-1);
    if (last?.isMatch === isMatch) last.text += character;
    else parts.push({ text: character, isMatch });
  });
  return parts;
}
