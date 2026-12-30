import { fromIsoDate } from '@/lib/utils';
import { getLocale } from '@/paraglide/runtime';

// day before month, and weeks from Monday, in both languages
export const dateLocale = getLocale() === 'fr' ? 'fr-FR' : 'en-GB';

const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(dateLocale, options);

const dayFormatter = formatter({ weekday: 'long', day: 'numeric', month: 'long' });
const dayWithYearFormatter = formatter({
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const shortDayFormatter = formatter({ weekday: 'short', day: 'numeric', month: 'short' });
const shortDayWithYearFormatter = formatter({
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const dateFormatter = formatter({ day: 'numeric', month: 'long' });
const dateWithYearFormatter = formatter({ day: 'numeric', month: 'long', year: 'numeric' });
const monthFormatter = formatter({ month: 'long' });
const monthWithYearFormatter = formatter({ month: 'long', year: 'numeric' });

// French dates start in lower case (« lundi 15 juin »), but some are used as headings.
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// The year is only worth saying when the same month comes back in between.
function isNear(date: Date) {
  const now = new Date();
  const months = (date.getFullYear() - now.getFullYear()) * 12 + date.getMonth() - now.getMonth();
  return Math.abs(months) < 11;
}

// « Friday 18 December »
export function formatDay(isoDate: string) {
  const date = fromIsoDate(isoDate);
  return (isNear(date) ? dayFormatter : dayWithYearFormatter).format(date);
}

// « Fri 18 Dec », or « Thu 18 Dec 2025 » in another year
export function formatShortDay(isoDate: string) {
  const date = fromIsoDate(isoDate);
  const isThisYear = date.getFullYear() === new Date().getFullYear();
  return (isThisYear ? shortDayFormatter : shortDayWithYearFormatter).format(date).replace(',', '');
}

// « 18 December »
export function formatDate(isoDate: string) {
  const date = fromIsoDate(isoDate);
  return (isNear(date) ? dateFormatter : dateWithYearFormatter).format(date);
}

// « December »
export const formatMonthName = (date: Date) => monthFormatter.format(date);

// « December 2026 »
export const formatMonth = (date: Date) => capitalize(monthWithYearFormatter.format(date));

// « June », or « June 2028 » when it is far
export const formatNearMonth = (date: Date) =>
  (isNear(date) ? monthFormatter : monthWithYearFormatter).format(date);

const listFormatter = new Intl.ListFormat(dateLocale, { type: 'conjunction' });

// « A, B and C »
export const joinList = (items: string[]) => listFormatter.format(items);

const weekdayFormatter = formatter({ weekday: 'short', day: 'numeric' });

// « Wed 9 »
export const formatWeekday = (date: Date) =>
  capitalize(weekdayFormatter.format(date).replace(',', ''));
