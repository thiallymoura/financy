import { z } from 'zod';
import { postgresText } from '../common/validate-input.js';
import { categoryColors, categoryIcons } from './category-catalog.js';

const categoryFields = {
  title: postgresText.trim().refine((value) => {
    const length = [...value].length;
    return length >= 1 && length <= 80;
  }),
  description: postgresText
    .trim()
    .refine((value) => [...value].length <= 240)
    .transform((value) => value || null)
    .nullable(),
  icon: z.enum(categoryIcons),
  color: z.enum(categoryColors),
};

export const createCategorySchema = z.object({
  ...categoryFields,
  description: categoryFields.description.default(null),
});

export const updateCategorySchema = z
  .object(categoryFields)
  .partial()
  .refine((value) => Object.values(value).some((field) => field !== undefined));

export const categoryIdSchema = z.object({ id: z.uuid() });
