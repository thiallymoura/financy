import { useMutation } from '@apollo/client/react';
import { CircleAlert } from 'lucide-react';
import { useRef, useState } from 'react';

import { FeedbackState } from '@/components/shared/feedback-state';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { privateContext } from '@/lib/refresh-financial-data';

import { categoryWriteError, hasCategoryError } from './category-errors';
import { DELETE_CATEGORY, type CategoryOption } from './category-operations';

export function DeleteCategoryDialog({
  category,
  transactionCount = category.transactionCount,
  onClose,
  onSaved,
  onMissing,
  onInUse,
  restoreFocus,
}: {
  category: CategoryOption;
  transactionCount?: number;
  onClose: () => void;
  onSaved: (message: string) => void;
  onMissing: () => void;
  onInUse: () => void;
  restoreFocus: () => void;
}) {
  const [remove] = useMutation(DELETE_CATEGORY, { context: privateContext });
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [inUse, setInUse] = useState(false);
  const pending = useRef(false);
  const dismiss = useRef<HTMLButtonElement>(null);
  const blocked =
    category.transactionCount > 0 || transactionCount > 0 || inUse;
  const count =
    transactionCount > 0 ? transactionCount : category.transactionCount;
  const blockedMessage =
    count > 0
      ? `A categoria ${category.title} possui ${count} ${count === 1 ? 'transação vinculada' : 'transações vinculadas'} e não pode ser excluída.`
      : 'Esta categoria possui transações vinculadas e não pode ser excluída.';

  async function confirm() {
    if (pending.current || blocked) return;
    pending.current = true;
    setBusy(true);
    setFailure('');
    try {
      const result = await remove({ variables: { id: category.id } });
      if (result.data?.deleteCategory !== true) throw new Error();
      onSaved('Categoria excluída.');
    } catch (error) {
      if (hasCategoryError(error, 'CONFLICT', 'CATEGORY_IN_USE')) {
        setInUse(true);
        onInUse();
        requestAnimationFrame(() => dismiss.current?.focus());
      } else if (hasCategoryError(error, 'NOT_FOUND')) {
        onMissing();
      } else if (!hasCategoryError(error, 'UNAUTHENTICATED')) {
        setFailure(categoryWriteError(error));
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending.current) onClose();
      }}
    >
      <DialogContent
        role={blocked ? 'dialog' : 'alertdialog'}
        closeDisabled={busy}
        hideClose={blocked}
        title={
          blocked ? 'Não é possível excluir a categoria' : 'Excluir categoria?'
        }
        titleIcon={
          blocked ? (
            <CircleAlert
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-destructive"
            />
          ) : undefined
        }
        description={
          blocked ? (
            <>
              <span className="mt-2 block">{blockedMessage}</span>{' '}
              <span className="mt-3 block">
                Para excluir esta categoria, primeiro altere a categoria das
                transações vinculadas.
              </span>
            </>
          ) : (
            `Deseja excluir “${category.title}”? Esta ação é permanente.`
          )
        }
        className="wrap-anywhere"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          dismiss.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          requestAnimationFrame(restoreFocus);
        }}
        onEscapeKeyDown={(event) => {
          if (pending.current) event.preventDefault();
        }}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <div className="grid gap-4" aria-busy={busy}>
          {!blocked && failure && (
            <FeedbackState state="error" message={failure} />
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant={blocked ? 'primary' : 'secondary'}
              className={blocked ? 'w-full' : undefined}
              ref={dismiss}
              disabled={busy}
              onClick={onClose}
            >
              {blocked ? 'Entendi' : 'Cancelar'}
            </Button>
            {!blocked && (
              <Button
                variant="destructive"
                loading={busy}
                onClick={() => void confirm()}
              >
                {busy ? 'Excluindo…' : 'Excluir'}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
