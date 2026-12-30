import {
  ArrowRightLeftIcon,
  CalendarClockIcon,
  ChartNoAxesColumnIcon,
  HouseIcon,
  WalletIcon,
} from 'lucide-react';

import { m } from '@/paraglide/messages';

const home = { to: '/', label: m.home, icon: HouseIcon } as const;
const transactions = {
  to: '/transactions',
  label: m.transactions,
  icon: ArrowRightLeftIcon,
} as const;
const budget = { to: '/budget', label: m.budget, icon: WalletIcon } as const;
const bills = {
  to: '/bills',
  label: m.bills_and_debts,
  shortLabel: m.bills,
  icon: CalendarClockIcon,
} as const;
const reports = { to: '/reports', label: m.reports, icon: ChartNoAxesColumnIcon } as const;

export type NavItem = {
  to: '/' | '/transactions' | '/budget' | '/bills' | '/reports';
  label: () => string;
  shortLabel?: () => string;
  icon: typeof HouseIcon;
};

export const personalNav: NavItem[] = [home, transactions, budget, bills, reports];
// with activities, the result of each one matters more than the budget: a phone only shows four
export const businessNav: NavItem[] = [home, transactions, reports, bills, budget];
