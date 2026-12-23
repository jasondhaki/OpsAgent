import { ChevronDownIcon } from 'lucide-react';
import { cn } from 'cn';

/** A real <select> (native picker on phones) that matches the text inputs. */
export function NativeSelect({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <span className={cn('relative block', className)}>
      <select
        {...props}
        className="h-11 w-full appearance-none truncate rounded-lg border border-input bg-card pr-8 pl-3 text-base disabled:opacity-50 md:h-9 md:text-sm"
      >
        {children}
      </select>
      <ChevronDownIcon aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
    </span>
  );
}
