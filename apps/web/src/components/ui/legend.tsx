import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages';

export function Legend({ items }: { items: { label: string; className: string }[] }) {
  return (
    <ul aria-label={m.legend()} className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {items.map(({ label, className }) => (
        <li key={label} className="flex items-center gap-2">
          <span aria-hidden="true" className={cn('size-3 rounded-[3px]', className)} />
          {label}
        </li>
      ))}
    </ul>
  );
}
