import { useMutation } from '@apollo/client/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { FeedbackState } from '@/components/shared/feedback-state';
import { Field } from '@/components/shared/field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  categoryColorStyles,
  categoryIconComponents,
} from '@/lib/category-catalog';
import { privateContext } from '@/lib/refresh-financial-data';
import { cn } from '@/lib/utils';

import {
  categoryErrorFields,
  categoryFieldMessages,
  categoryWriteError,
  hasCategoryError,
} from './category-errors';
import {
  CREATE_CATEGORY,
  UPDATE_CATEGORY,
  type CategoryInput,
  type CategoryOption,
} from './category-operations';
import { CategoryPicker } from './category-picker';
import {
  categorySchema,
  categoryValues,
  changedCategory,
  newCategoryValues,
  type CategoryFormValues,
} from './category-schemas';

const iconNames = [
  'Maleta',
  'Carro',
  'Saúde',
  'Cofrinho',
  'Carrinho de compras',
  'Ingresso',
  'Caixa de ferramentas',
  'Talheres',
  'Pata',
  'Casa',
  'Presente',
  'Halter',
  'Livro',
  'Bagagem',
  'Caixa de correio',
  'Recibo',
];
const colorNames = [
  'Verde',
  'Azul',
  'Roxo',
  'Rosa',
  'Vermelho',
  'Laranja',
  'Amarelo',
];
const iconOptions = CATEGORY_ICONS.map((key, index) => {
  const Icon = categoryIconComponents[key];
  return { key, name: iconNames[index], content: <Icon className="size-5" /> };
});
const colorOptions = CATEGORY_COLORS.map((key, index) => ({
  key,
  name: colorNames[index],
  content: (
    <span
      className={cn('h-5 w-full rounded-sm', categoryColorStyles[key].swatch)}
    />
  ),
}));

export function CategoryModal({
  category,
  onClose,
  onSaved,
  onMissing,
  restoreFocus,
}: {
  category?: CategoryOption;
  onClose: () => void;
  onSaved: (message: string) => void;
  onMissing: () => void;
  restoreFocus: () => void;
}) {
  const [create] = useMutation(CREATE_CATEGORY, { context: privateContext });
  const [update] = useMutation(UPDATE_CATEGORY, { context: privateContext });
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const pending = useRef(false);
  const {
    register,
    control,
    handleSubmit,
    setFocus,
    setError,
    formState: { errors },
  } = useForm<CategoryFormValues, unknown, CategoryInput>({
    defaultValues: category ? categoryValues(category) : newCategoryValues,
    resolver: zodResolver(categorySchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });
  const parsed = categorySchema.safeParse(useWatch({ control }));
  const unchanged =
    !!category &&
    parsed.success &&
    Object.keys(changedCategory(parsed.data, category)).length === 0;

  async function save(input: CategoryInput) {
    if (pending.current) return;
    const changes = category ? changedCategory(input, category) : input;
    if (!Object.keys(changes).length) return;
    pending.current = true;
    setBusy(true);
    setFailure('');
    try {
      if (category) {
        const result = await update({
          variables: { id: category.id, input: changes },
        });
        if (!result.data?.updateCategory) throw new Error();
      } else {
        const result = await create({ variables: { input } });
        if (!result.data?.createCategory) throw new Error();
      }
      onSaved(category ? 'Categoria atualizada.' : 'Categoria cadastrada.');
    } catch (error) {
      if (hasCategoryError(error, 'NOT_FOUND')) {
        onMissing();
        return;
      }
      const fields = categoryErrorFields(error);
      fields.forEach((field, index) =>
        setError(
          field,
          { message: categoryFieldMessages[field] },
          { shouldFocus: index === 0 },
        ),
      );
      if (!fields.length && !hasCategoryError(error, 'UNAUTHENTICATED'))
        setFailure(categoryWriteError(error));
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
        title={category ? 'Editar categoria' : 'Nova categoria'}
        description={
          category
            ? 'Atualize os dados da categoria'
            : 'Organize suas transações com categorias'
        }
        closeDisabled={busy}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          setFocus('title');
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          requestAnimationFrame(restoreFocus);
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
          onSubmit={(event) => void handleSubmit(save)(event)}
          aria-busy={busy}
        >
          <fieldset disabled={busy} className="grid min-w-0 gap-4">
            <Field
              label="Título"
              placeholder="Ex. Alimentação"
              error={errors.title?.message}
              {...register('title')}
            />
            <Field
              label="Descrição"
              placeholder="Descrição da categoria"
              help={errors.description ? undefined : 'Opcional'}
              error={errors.description?.message}
              {...register('description')}
            />
            <CategoryPicker
              label="Ícone"
              columns="min-[480px]:grid-cols-8 [&_label>span]:min-h-10"
              options={iconOptions}
              register={register('icon')}
              error={errors.icon?.message}
            />
            <CategoryPicker
              label="Cor"
              columns="min-[480px]:grid-cols-7"
              options={colorOptions}
              register={register('color')}
              error={errors.color?.message}
            />
            {failure && <FeedbackState state="error" message={failure} />}
            <Button
              type="submit"
              loading={busy}
              disabled={unchanged}
              className="mt-2 w-full"
            >
              {busy ? 'Salvando…' : 'Salvar'}
            </Button>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
