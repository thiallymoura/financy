import { z } from 'zod';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(
    z
      .email('Informe um e-mail válido.')
      .max(254, 'Use até 254 caracteres no e-mail.'),
  );

const password = z
  .string()
  .refine(
    (value) => [...value].length >= 8,
    'A senha deve ter no mínimo 8 caracteres.',
  )
  .refine(
    (value) => new TextEncoder().encode(value).length <= 72,
    'A senha deve ter no máximo 72 bytes.',
  );

export const fullNameSchema = z
  .string()
  .refine((value) => !value.includes('\0'), 'Informe um nome válido.')
  .trim()
  .refine((value) => [...value].length >= 1, 'Informe seu nome completo.')
  .refine(
    (value) => [...value].length <= 120,
    'Use até 120 caracteres no nome.',
  );

export const signInSchema = z.object({
  email,
  password,
  rememberMe: z.boolean(),
});
export const signUpSchema = z.object({
  fullName: fullNameSchema,
  email,
  password,
});
