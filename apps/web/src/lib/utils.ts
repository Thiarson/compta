import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const MINUS = '−';

const currencyFormatter = new Intl.NumberFormat('fr-MG', {
  style: 'currency',
  currency: 'MGA',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
  // no "-0"
  signDisplay: 'negative',
});

const numberFormatter = new Intl.NumberFormat('fr-MG', { signDisplay: 'negative' });

// A real minus sign, as wide as the plus, and spaces wide enough to tell the thousands apart.
const polish = (text: string) => text.replace('-', MINUS).replaceAll('\u202f', '\u00a0');

export const formatCurrency = (amount: number) => polish(currencyFormatter.format(amount));

export const formatNumber = (amount: number) => polish(numberFormatter.format(amount));

export function formatSignedCurrency(amount: number) {
  return `${amount < 0 ? MINUS : '+'}${formatCurrency(Math.abs(amount))}`;
}

export const groupDigits = (digits: string) => digits.replace(/\B(?=(\d{3})+$)/g, ' ');

export function parseAmount(text: string) {
  const amount = Math.round(Number(text));
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

export function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Local midnight: `new Date('2025-06-15')` would be UTC, the day before west of Greenwich.
export function fromIsoDate(isoDate: string) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function downloadFile(file: Blob, filename: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
