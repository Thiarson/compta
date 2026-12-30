import { cn } from '@/lib/utils';

const heights = { sm: 'h-2', md: 'h-2.5', lg: 'h-3' };

export function Bar({
  label,
  parts,
  max,
  size = 'sm',
}: {
  // read instead of the bar; none when the text beside it already says the same
  label?: string;
  parts: { value: number; className: string }[];
  max: number;
  size?: keyof typeof heights;
}) {
  const total = Math.max(max, 1);

  return (
    <div
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      className={cn('flex w-full gap-0.5 overflow-hidden rounded-sm bg-track', heights[size])}
    >
      {parts
        .filter(({ value }) => value > 0)
        .map(({ value, className }) => (
          <span
            key={className}
            className={cn('h-full', className)}
            style={{ width: `${Math.min(100, (value / total) * 100)}%` }}
          />
        ))}
    </div>
  );
}
