import { cn } from '@/lib/utils';

export function ProgressBar({
  label,
  value,
  max,
  isNear = false,
  isOver = false,
}: {
  label: string;
  value: number;
  max: number;
  isNear?: boolean;
  isOver?: boolean;
}) {
  const shown = Math.min(value, max);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={shown}
      aria-valuemin={0}
      aria-valuemax={max}
      className="h-1.5 overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn(
          'h-full rounded-full bg-primary',
          isNear && 'bg-amber-600',
          isOver && 'bg-destructive',
        )}
        style={{ width: `${(shown / max) * 100}%` }}
      />
    </div>
  );
}
