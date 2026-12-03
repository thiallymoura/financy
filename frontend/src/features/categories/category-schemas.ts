import { z } from 'zod';

import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/lib/category-catalog';

import type { CategoryInput, CategoryOption } from './category-operations';

export const categorySchema = z.object({
  title: z
    .string()
    .trim()
    .refine(
      (title) =>
        !title.includes('\0') &&
        [...title].length >= 1 &&
        [...title].length <= 80,
      'Informe um título válido com até 80 caracteres.',
    ),
  description: z
    .string()
    .trim()
    .refine(
      (description) =>
        !description.includes('\0') && [...description].length <= 240,
      'Informe uma descrição válida com até 240 caracteres.',
    )
    .transform((description) => description || null),
  icon: z.enum(CATEGORY_ICONS, { error: 'Selecione um ícone válido.' }),
  color: z.enum(CATEGORY_COLORS, { error: 'Selecione uma cor válida.' }),
});

export type CategoryFormValues = z.input<typeof categorySchema>;
export const newCategoryValues: CategoryFormValues = {
  title: '',
  description: '',
  icon: 'briefcase-business',
  color: 'green',
};

export function categoryValues(category: CategoryOption): CategoryFormValues {
  return {
    title: category.title,
    description: category.description ?? '',
    icon:
      CATEGORY_ICONS.find((icon) => icon === category.icon) ??
      newCategoryValues.icon,
    color:
      CATEGORY_COLORS.find((color) => color === category.color) ??
      newCategoryValues.color,
  };
}

export function changedCategory(
  input: CategoryInput,
  original: CategoryOption,
): Partial<CategoryInput> {
  const fields = ['title', 'description', 'icon', 'color'] as const;
  return Object.fromEntries(
    fields
      .filter((field) => input[field] !== original[field])
      .map((field) => [field, input[field]]),
  );
}
