import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

const currencyFormatter = new Intl.NumberFormat('fr-MG', {
  style: 'currency',
  currency: 'MGA',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
  // no "-0"
  signDisplay: 'negative',
});

export function formatCurrency(amount: number) {
  return currencyFormatter.format(amount);
}

export function formatSignedCurrency(amount: number) {
  return `${amount < 0 ? '-' : '+'}${formatCurrency(Math.abs(amount))}`;
}

// The whole amount typed in a field, or `null` when it isn't a positive number.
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

export function isSameDay(a: Date, b: Date) {
  return toIsoDate(a) === toIsoDate(b);
}

export function downloadFile(file: Blob, filename: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
