import { cva } from 'class-variance-authority';

export const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent text-base font-semibold whitespace-nowrap select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary-strong',
        outline: 'border-input bg-background hover:bg-muted aria-expanded:bg-muted',
        'outline-primary': 'border-primary bg-background text-primary hover:bg-accent',
        ghost: 'hover:bg-muted aria-expanded:bg-muted',
        text: 'text-primary hover:text-primary-strong hover:underline',
        destructive: 'bg-destructive text-primary-foreground hover:bg-destructive/90',
      },
      size: {
        default: 'min-h-11 px-4',
        lg: 'min-h-12 px-4',
        // same width for each button in a column
        row: 'min-h-11 px-4 max-sm:px-3 sm:min-w-21',
        text: 'min-h-11',
        icon: 'size-11',
        'icon-sm': 'size-8 rounded-md',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);
