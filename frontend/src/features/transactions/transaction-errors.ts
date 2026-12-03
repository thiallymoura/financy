import { CombinedGraphQLErrors } from '@apollo/client/errors';

export function hasTransactionError(error: unknown, code: string) {
  return (
    CombinedGraphQLErrors.is(error) &&
    error.errors.some(({ extensions }) => extensions?.code === code)
  );
}

export function transactionErrorFields(error: unknown): string[] {
  if (!CombinedGraphQLErrors.is(error)) return [];
  return error.errors.flatMap(({ extensions }) =>
    extensions?.code === 'BAD_USER_INPUT' && Array.isArray(extensions.fields)
      ? extensions.fields.filter(
          (field): field is string => typeof field === 'string',
        )
      : [],
  );
}

export function transactionWriteError(error: unknown) {
  if (!CombinedGraphQLErrors.is(error)) {
    return 'Não foi possível confirmar a gravação. Confira a lista de transações antes de tentar novamente.';
  }
  if (hasTransactionError(error, 'FORBIDDEN'))
    return 'A operação não foi autorizada.';
  if (hasTransactionError(error, 'BAD_USER_INPUT'))
    return 'Confira os dados e tente novamente.';
  if (hasTransactionError(error, 'NOT_FOUND'))
    return 'A transação deixou de estar disponível.';
  return 'Não foi possível concluir a operação. Tente novamente.';
}
