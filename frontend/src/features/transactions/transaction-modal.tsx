import { useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CircleArrowDown, CircleArrowUp, Tag } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';

import { FeedbackState } from '@/components/shared/feedback-state';
import { Field } from '@/components/shared/field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CATEGORIES } from '@/features/categories/category-operations';
import {
  categoryColorStyles,
  categoryIconComponents,
  type CategoryColor,
  type CategoryIcon,
} from '@/lib/category-catalog';
import { formatBrl } from '@/lib/format-finance';

import { TransactionAmountField } from './transaction-amount-field';
import { TransactionDateField } from './transaction-date-field';
import {
  hasTransactionError,
  transactionErrorFields,
  transactionWriteError,
} from './transaction-errors';
import {
  CREATE_TRANSACTION,
  UPDATE_TRANSACTION,
  type Transaction,
  type TransactionInput,
} from './transaction-operations';
import { privateContext, refreshTransactionData } from './transaction-refresh';
import {
  changedFields,
  transactionInput,
  transactionSchema,
  type TransactionFormValues,
} from './transaction-schemas';

const fieldLabels = {
  description: 'Informe uma descrição válida.',
  type: 'Selecione o tipo da transação.',
  date: 'Informe uma data válida.',
  amount: 'Informe um valor válido.',
  categoryId: 'A categoria selecionada não está disponível. Selecione outra.',
} satisfies Record<keyof TransactionInput, string>;

const emptyValues: TransactionFormValues = {
  type: 'EXPENSE',
  description: '',
  date: '',
  amount: '',
  categoryId: '',
};

export default function TransactionModal({
  transaction,
  opener,
  onClose,
  onSaved,
}: {
  transaction?: Transaction;
  opener: HTMLElement;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const client = useApolloClient();
  const categoriesQuery = useQuery(CATEGORIES, {
    context: privateContext,
    fetchPolicy: 'network-only',
  });
  const categories = categoriesQuery.data?.categories;
  const [create] = useMutation(CREATE_TRANSACTION, { context: privateContext });
  const [update] = useMutation(UPDATE_TRANSACTION, { context: privateContext });
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const original = transaction && transactionInput(transaction);
  const {
    control,
    register,
    handleSubmit,
    setError,
    setFocus,
    setValue,
    formState: { errors },
  } = useForm<TransactionFormValues, unknown, TransactionInput>({
    resolver: zodResolver(transactionSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: original
      ? {
          ...original,
          amount: formatBrl(original.amount).replace(/^R\$\s*/, ''),
        }
      : emptyValues,
  });
  const values = useWatch({ control });
  const categoryId = values.categoryId;
  const availableCategory = categories?.some(({ id }) => id === categoryId);
  const parsed = original && transactionSchema.safeParse(values);
  const unchanged =
    !!original &&
    parsed &&
    parsed.success &&
    Object.keys(changedFields(parsed.data, original)).length === 0;

  useEffect(() => {
    if (categoryId && categories && !availableCategory) {
      setValue('categoryId', '');
      setError('categoryId', { message: fieldLabels.categoryId });
    }
  }, [availableCategory, categories, categoryId, setError, setValue]);

  async function submit(input: TransactionInput) {
    if (pending.current || unchanged || !availableCategory) return;
    pending.current = true;
    setSaving(true);
    setFailure('');
    try {
      if (transaction && original) {
        const result = await update({
          variables: {
            id: transaction.id,
            input: changedFields(input, original),
          },
        });
        if (!result.data?.updateTransaction) throw new Error();
      } else {
        const result = await create({ variables: { input } });
        if (!result.data?.createTransaction) throw new Error();
      }
    } catch (error) {
      const fields = transactionErrorFields(error).filter(
        (field): field is keyof TransactionInput =>
          Object.hasOwn(fieldLabels, field),
      );
      for (const field of fields)
        setError(field, { message: fieldLabels[field] });
      if (fields.includes('categoryId')) {
        setValue('categoryId', '');
        void categoriesQuery.refetch().catch(() => undefined);
      }
      if (!fields.length && !hasTransactionError(error, 'UNAUTHENTICATED')) {
        setFailure(transactionWriteError(error));
      }
      return;
    } finally {
      pending.current = false;
      setSaving(false);
    }

    onSaved(transaction ? 'Transação atualizada.' : 'Transação cadastrada.');
    void refreshTransactionData(client).catch(() => undefined);
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending.current) onClose();
      }}
    >
      <DialogContent
        title={transaction ? 'Editar transação' : 'Nova transação'}
        description={
          transaction
            ? 'Atualize os dados da sua transação'
            : 'Registre sua despesa ou receita'
        }
        closeDisabled={saving}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          setFocus('description');
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          requestAnimationFrame(() => {
            if (opener.isConnected) opener.focus();
            else
              document
                .querySelector<HTMLElement>('[data-transaction-trigger]')
                ?.focus();
          });
        }}
        onEscapeKeyDown={(event) => {
          if (pending.current) event.preventDefault();
        }}
        onInteractOutside={(event) => {
          if (pending.current) event.preventDefault();
        }}
      >
        <form
          noValidate
          onSubmit={(event) => {
            void handleSubmit(submit)(event);
          }}
          aria-busy={saving}
        >
          <fieldset disabled={saving} className="grid min-w-0 gap-4">
            <fieldset className="mb-2 grid grid-cols-2 gap-1 rounded-surface border border-border p-1.5">
              <legend className="sr-only">Tipo da transação</legend>
              {(['EXPENSE', 'INCOME'] as const).map((type) => {
                const expense = type === 'EXPENSE';
                const Icon = expense ? CircleArrowDown : CircleArrowUp;
                return (
                  <label key={type} data-choice className="relative min-w-0">
                    <input
                      className="peer sr-only"
                      type="radio"
                      value={type}
                      {...register('type')}
                    />
                    <span
                      className={`flex min-h-11 items-center justify-center gap-2 rounded-control border border-transparent px-1 text-label text-muted-foreground peer-checked:bg-muted peer-checked:font-semibold peer-checked:text-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-ring ${expense ? 'peer-checked:border-destructive' : 'peer-checked:border-positive'}`}
                    >
                      <Icon
                        aria-hidden="true"
                        className={`size-4 ${expense ? 'text-destructive' : 'text-positive'}`}
                      />
                      {expense ? 'Despesa' : 'Receita'}
                    </span>
                  </label>
                );
              })}
              {errors.type && (
                <p
                  className="col-span-2 text-caption text-destructive"
                  role="alert"
                >
                  {errors.type.message}
                </p>
              )}
            </fieldset>

            <Field
              label="Descrição"
              placeholder="Ex. Almoço no restaurante"
              error={errors.description?.message}
              {...register('description')}
            />
            <div className="grid gap-4 min-[360px]:grid-cols-2">
              <Controller
                control={control}
                name="date"
                render={({ field, fieldState }) => (
                  <TransactionDateField
                    {...field}
                    error={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                control={control}
                name="amount"
                render={({ field, fieldState }) => (
                  <TransactionAmountField
                    {...field}
                    error={fieldState.error?.message}
                  />
                )}
              />
            </div>
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="transaction-category">Categoria</Label>
              <Controller
                control={control}
                name="categoryId"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={
                      saving || categoriesQuery.loading || !categories?.length
                    }
                  >
                    <SelectTrigger
                      id="transaction-category"
                      ref={field.ref}
                      aria-invalid={!!errors.categoryId}
                      aria-describedby={
                        errors.categoryId
                          ? 'transaction-category-error'
                          : undefined
                      }
                      onBlur={field.onBlur}
                    >
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories?.map(({ id, title, icon, color }) => {
                        const Icon = Object.hasOwn(categoryIconComponents, icon)
                          ? categoryIconComponents[icon as CategoryIcon]
                          : Tag;
                        const tint = Object.hasOwn(categoryColorStyles, color)
                          ? categoryColorStyles[color as CategoryColor].glyph
                          : 'text-muted-foreground';
                        return (
                          <SelectItem key={id} value={id}>
                            <span className="inline-flex min-w-0 items-center gap-2 align-middle">
                              <Icon
                                aria-hidden="true"
                                className={`size-4 shrink-0 ${tint}`}
                              />
                              <span className="min-w-0 wrap-anywhere text-foreground">
                                {title}
                              </span>
                            </span>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.categoryId && (
                <p
                  id="transaction-category-error"
                  className="text-caption text-destructive"
                  role="alert"
                >
                  {errors.categoryId.message}
                </p>
              )}
              {categoriesQuery.loading && (
                <FeedbackState
                  state="loading"
                  message="Carregando categorias…"
                />
              )}
              {categoriesQuery.error && (
                <FeedbackState
                  state="error"
                  message="Não foi possível carregar as categorias."
                  onRetry={() =>
                    void categoriesQuery.refetch().catch(() => undefined)
                  }
                />
              )}
              {!categoriesQuery.loading && categories?.length === 0 && (
                <>
                  <FeedbackState
                    state="empty"
                    message="Cadastre uma categoria na página de Categorias para registrar transações."
                  />
                  <Link
                    to="/categorias"
                    className="w-fit rounded-control text-label font-medium text-primary underline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    Ir para Categorias
                  </Link>
                </>
              )}
            </div>
            {failure && <FeedbackState state="error" message={failure} />}
            <Button
              type="submit"
              className="mt-2 w-full"
              loading={saving}
              disabled={
                !categories?.length ||
                categoriesQuery.loading ||
                !!categoriesQuery.error ||
                !!unchanged
              }
            >
              {saving ? 'Salvando…' : 'Salvar'}
            </Button>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
