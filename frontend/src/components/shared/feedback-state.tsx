import { CircleAlert, Inbox, LoaderCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type FeedbackStateProps = { message: string } & (
  | { state: 'empty' | 'loading'; onRetry?: never }
  | { state: 'error'; onRetry?: () => void }
);

const icons = { empty: Inbox, loading: LoaderCircle, error: CircleAlert };

export function FeedbackState({ state, message, onRetry }: FeedbackStateProps) {
  const Icon = icons[state];

  return (
    <div className="grid justify-items-start gap-3 text-label">
      <p
        role={
          state === 'error'
            ? 'alert'
            : state === 'loading'
              ? 'status'
              : undefined
        }
        className={cn(
          'flex items-center gap-2',
          state === 'error' ? 'text-destructive' : 'text-muted-foreground',
        )}
      >
        <Icon
          aria-hidden="true"
          className={cn(
            'size-4 shrink-0',
            state === 'loading' && 'motion-safe:animate-spin',
          )}
        />
        {message}
      </p>
      {onRetry && (
        <Button variant="secondary" size="small" onClick={onRetry}>
          Tentar novamente
        </Button>
      )}
    </div>
  );
}
