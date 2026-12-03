import {
  CombinedGraphQLErrors,
  ServerError,
  ServerParseError,
} from '@apollo/client/errors';

export function hasGraphQLCode(error: unknown, code: string): boolean {
  return (
    CombinedGraphQLErrors.is(error) &&
    error.errors.some(({ extensions }) => extensions?.code === code)
  );
}

type FormFailure = { message: string; fields: string[]; invalidInput?: true };

export function describeFormFailure(
  error: unknown,
  operation: 'signIn' | 'signUp' | 'updateProfile',
): FormFailure {
  if (CombinedGraphQLErrors.is(error)) {
    for (const { extensions } of error.errors) {
      const fields = Array.isArray(extensions?.fields)
        ? extensions.fields.filter(
            (field): field is string => typeof field === 'string',
          )
        : [];

      switch (extensions?.code) {
        case 'BAD_USER_INPUT':
          return {
            message: 'Verifique os dados informados.',
            fields,
            invalidInput: true,
          };
        case 'CONFLICT':
          if (operation === 'signUp' && fields.includes('email')) {
            return {
              message: 'Este e-mail já está cadastrado.',
              fields: ['email'],
            };
          }
          break;
        case 'UNAUTHENTICATED':
          if (operation === 'signIn') {
            return { message: 'E-mail ou senha inválidos.', fields: [] };
          }
          break;
        case 'TOO_MANY_REQUESTS':
          return {
            message: 'Muitas tentativas. Tente novamente mais tarde.',
            fields: [],
          };
        case 'FORBIDDEN':
          return {
            message:
              'O acesso foi recusado. Tente novamente pela página do Financy.',
            fields: [],
          };
      }
    }
  } else if (
    ServerError.is(error) ||
    ServerParseError.is(error) ||
    error instanceof TypeError
  ) {
    return {
      message: 'Não foi possível comunicar com o Financy. Tente novamente.',
      fields: [],
    };
  }

  return {
    message: 'Ocorreu um erro inesperado. Tente novamente.',
    fields: [],
  };
}
