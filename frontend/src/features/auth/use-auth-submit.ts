import { useRef, type FormEvent } from 'react';
import type { FieldPath, FieldValues, UseFormReturn } from 'react-hook-form';

import { describeFormFailure } from './auth-errors';

const inputMessages: Record<string, string> = {
  fullName: 'Verifique o nome completo.',
  email: 'Verifique o e-mail informado.',
  password: 'Verifique a senha informada.',
  rememberMe: 'Verifique a opção Lembrar-me.',
};

export function useAuthSubmit<T extends FieldValues>(
  form: UseFormReturn<T>,
  operation: 'signIn' | 'signUp',
  fields: readonly FieldPath<T>[],
  submit: (values: T) => Promise<void>,
) {
  const submitting = useRef(false);

  return async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    form.clearErrors('root.server');

    try {
      await form.handleSubmit(async (values) => {
        try {
          await submit(values);
        } catch (error) {
          const failure = describeFormFailure(error, operation);
          const recognized = fields.filter((field) =>
            failure.fields.includes(field),
          );

          recognized.forEach((field, index) => {
            form.setError(
              field,
              {
                type: 'server',
                message: failure.invalidInput
                  ? inputMessages[field]
                  : failure.message,
              },
              { shouldFocus: index === 0 },
            );
          });

          if (
            recognized.length === 0 ||
            failure.fields.some(
              (field) => !recognized.some((known) => known === field),
            )
          ) {
            form.setError('root.server', {
              type: 'server',
              message: failure.message,
            });
          }
        }
      })(event);
    } finally {
      submitting.current = false;
    }
  };
}
