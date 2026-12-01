import { z } from 'zod';

function isPostgresUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      ['postgres:', 'postgresql:'].includes(url.protocol) &&
      Boolean(url.hostname) &&
      url.pathname.length > 1
    );
  } catch {
    return false;
  }
}

function isHttpOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && url.origin === value;
  } catch {
    return false;
  }
}

const environmentSchema = z.object({
  DATABASE_URL: z.string().trim().refine(isPostgresUrl),
  JWT_SECRET: z.string().regex(/^[0-9a-f]{64}$/i),
  PORT: z.coerce.number().int().min(1).max(65535).default(3333),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().refine(isHttpOrigin))),
});

export type Environment = z.output<typeof environmentSchema>;

export function validateEnvironment(input: unknown): Environment {
  const parsed = environmentSchema.safeParse(input);

  if (!parsed.success) {
    const invalidFields = new Set(
      parsed.error.issues.map(({ path }) => path[0]),
    );
    throw new Error(`Configuração inválida: ${[...invalidFields].join(', ')}.`);
  }

  return parsed.data;
}
