import { useMutation } from '@apollo/client/react';
import { useRef, useState } from 'react';

import { FeedbackState } from '@/components/shared/feedback-state';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';

import {
  hasTransactionError,
  transactionWriteError,
} from './transaction-errors';
import { DELETE_TRANSACTION, type Transaction } from './transaction-operations';
import { privateContext } from './transaction-refresh';

export function DeleteTransactionDialog({
  transaction,
  onClose,
  onRemoved,
  restoreFocus,
}: {
  transaction: Transaction;
  onClose: () => void;
  onRemoved: (confirmed: boolean) => void;
  restoreFocus: () => void;
}) {
  const [remove] = useMutation(DELETE_TRANSACTION, { context: privateContext });
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const pending = useRef(false);
  const cancel = useRef<HTMLButtonElement>(null);

  async function confirm() {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setFailure('');
    try {
      const result = await remove({ variables: { id: transaction.id } });
      if (result.data?.deleteTransaction !== true) {
        setFailure(
          'Não foi possível confirmar a exclusão. Confira a listagem.',
        );
        return;
      }
      onRemoved(true);
    } catch (error) {
      if (hasTransactionError(error, 'NOT_FOUND')) onRemoved(false);
      else if (!hasTransactionError(error, 'UNAUTHENTICATED'))
        setFailure(transactionWriteError(error));
    } finally {
      pending.current = false;
      setSaving(false);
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
        role="alertdialog"
        closeDisabled={saving}
        title="Excluir transação?"
        description={`Deseja excluir “${transaction.description}”? Esta ação é permanente.`}
        className="wrap-anywhere"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          cancel.current?.focus();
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
        <div className="grid gap-4" aria-busy={saving}>
          {failure && <FeedbackState state="error" message={failure} />}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              ref={cancel}
              disabled={saving}
              onClick={onClose}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              loading={saving}
              onClick={() => void confirm()}
            >
              {saving ? 'Excluindo…' : 'Excluir'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
