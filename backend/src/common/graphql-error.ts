import { unwrapResolverError } from '@apollo/server/errors';
import { GraphQLError, type GraphQLFormattedError } from 'graphql';

type PublicCode =
  | 'BAD_USER_INPUT'
  | 'CONFLICT'
  | 'NOT_FOUND'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'TOO_MANY_REQUESTS';

export class PublicGraphqlError extends GraphQLError {
  constructor(
    message: string,
    code: PublicCode,
    fields?: string[],
    reason?: 'CATEGORY_IN_USE',
  ) {
    super(message, {
      extensions: {
        code,
        ...(fields && { fields }),
        ...(reason && { reason }),
      },
    });
  }
}

export function formatGraphqlError(
  formatted: GraphQLFormattedError,
  original: unknown,
): GraphQLFormattedError {
  const error = unwrapResolverError(original);
  if (error instanceof PublicGraphqlError) {
    return {
      message: error.message,
      path: formatted.path,
      extensions: error.extensions,
    };
  }

  const code = formatted.extensions?.code;
  switch (code) {
    case 'BAD_USER_INPUT':
      return { message: 'Dados de entrada inválidos.', extensions: { code } };
    case 'GRAPHQL_PARSE_FAILED':
    case 'GRAPHQL_VALIDATION_FAILED':
    case 'OPERATION_RESOLUTION_FAILURE':
      return { message: 'Operação GraphQL inválida.', extensions: { code } };
    case 'BAD_REQUEST':
      return { message: 'Requisição GraphQL inválida.', extensions: { code } };
    default:
      return {
        message: 'Falha ao processar a operação.',
        path: formatted.path,
        extensions: { code: 'INTERNAL_SERVER_ERROR' },
      };
  }
}
