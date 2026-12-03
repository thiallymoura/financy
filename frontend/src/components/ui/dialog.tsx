import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { Button } from './button';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

type DialogContentProps = ComponentProps<typeof DialogPrimitive.Content> & {
  title: string;
  description: ReactNode;
  titleIcon?: ReactNode;
  hideClose?: boolean;
  closeDisabled?: boolean;
};

export function DialogContent({
  title,
  description,
  titleIcon,
  hideClose,
  closeDisabled,
  className,
  children,
  ...props
}: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-dialog-overlay" />
      <DialogPrimitive.Content
        {...props}
        className={cn(
          'fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-dialog -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-surface border border-border bg-card p-6 text-card-foreground outline-none',
          className,
        )}
      >
        <div
          className={cn(
            'mb-6 grid gap-x-3 gap-y-1',
            !hideClose && 'grid-cols-[minmax(0,1fr)_auto]',
          )}
        >
          <DialogPrimitive.Title
            className={cn(
              'text-copy font-bold',
              titleIcon && 'flex items-start gap-2',
            )}
          >
            {titleIcon}
            {title}
          </DialogPrimitive.Title>
          {!hideClose && (
            <DialogPrimitive.Close asChild>
              <Button
                disabled={closeDisabled}
                size="square"
                variant="icon"
                aria-label="Fechar diálogo"
                tooltip="Fechar diálogo"
                className="row-span-2"
              >
                <X aria-hidden="true" />
              </Button>
            </DialogPrimitive.Close>
          )}
          <DialogPrimitive.Description className="text-label text-muted-foreground">
            {description}
          </DialogPrimitive.Description>
        </div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
