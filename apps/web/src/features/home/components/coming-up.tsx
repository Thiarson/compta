import { Link } from '@tanstack/react-router';

import { Section } from '@/components/section';
import { sectionLinkClassName } from '@/components/section-link';
import { DueRow } from '@/features/scheduled-payment/components/due-row';
import { dueKey, type Due } from '@/features/scheduled-payment/scheduled-payment.utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { m } from '@/paraglide/messages';

export function ComingUp({ dues }: { dues: Due[] }) {
  const isMobile = useIsMobile();
  const shown = dues.slice(0, isMobile ? 3 : 5);

  return (
    <Section
      title={m.coming_up()}
      action={
        <Link to="/bills" className={sectionLinkClassName}>
          {m.see_all_bills()}
        </Link>
      }
    >
      {shown.length > 0 ? (
        <ul aria-label={m.coming_up()}>
          {shown.map((due) => (
            <DueRow key={dueKey(due)} due={due} />
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">{m.upcoming_none_soon()}</p>
      )}
    </Section>
  );
}
