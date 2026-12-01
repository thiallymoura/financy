import { z } from 'zod';
import { PublicGraphqlError } from './graphql-error.js';

export const postgresText = z.string().refine((value) => !value.includes('\0'));

export function validateInput<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
): z.output<Schema> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const fields = new Set(
      result.error.issues
        .map((issue) => issue.path[0])
        .filter((field) => typeof field === 'string'),
    );
    throw new PublicGraphqlError(
      'Dados de entrada inválidos.',
      'BAD_USER_INPUT',
      [...fields],
    );
  }
  return result.data;
}
