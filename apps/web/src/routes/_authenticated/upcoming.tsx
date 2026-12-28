import { createFileRoute } from '@tanstack/react-router';

import { UpcomingPage } from '@/pages/Upcoming';

export const Route = createFileRoute('/_authenticated/upcoming')({
  component: UpcomingPage,
});
