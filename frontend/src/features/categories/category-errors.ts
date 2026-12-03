import { CombinedGraphQLErrors } from '@apollo/client/errors';

export const categoryFieldMessages = {
  title: 'Informe um título válido com até 80 caracteres.',
  description: 'Informe uma descrição válida com até 240 caracteres.',
  icon: 'Selecione um ícone válido.',
  color: 'Selecione uma cor válida.',
};

export function hasCategoryError(
  error: unknown,
  code: string,
  reason?: string,
) {
  return (
    CombinedGraphQLErrors.is(error) &&
    error.errors.some(
      ({ extensions }) =>
        extensions?.code === code && (!reason || extensions.reason === reason),
    )
  );
}

export function categoryErrorFields(error: unknown) {
  if (!CombinedGraphQLErrors.is(error)) return [];
  return error.errors.flatMap(({ extensions }) =>
    extensions?.code === 'BAD_USER_INPUT' && Array.isArray(extensions.fields)
      ? extensions.fields.filter(
          (field): field is keyof typeof categoryFieldMessages =>
            typeof field === 'string' &&
            Object.hasOwn(categoryFieldMessages, field),
        )
      : [],
  );
}

export function categoryWriteError(error: unknown) {
  if (!CombinedGraphQLErrors.is(error)) {
    return 'Não foi possível confirmar a operação. Confira suas categorias antes de tentar novamente.';
  }
  if (hasCategoryError(error, 'FORBIDDEN'))
    return 'A operação não foi autorizada.';
  if (hasCategoryError(error, 'BAD_USER_INPUT'))
    return 'Confira os dados e tente novamente.';
  return 'Não foi possível concluir a operação. Tente novamente.';
}
