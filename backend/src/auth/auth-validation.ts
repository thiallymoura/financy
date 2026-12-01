import { z } from 'zod';
import { fullNameSchema } from '../users/user-validation.js';

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const password = z
  .string()
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72 && [...value].length >= 8,
  );

export const signUpSchema = z.object({
  fullName: fullNameSchema,
  email,
  password,
});
export const signInSchema = z.object({
  email,
  password,
  rememberMe: z.boolean().default(false),
});
