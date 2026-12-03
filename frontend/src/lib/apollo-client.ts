import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';
import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { ErrorLink } from '@apollo/client/link/error';

import { GRAPHQL_PATH } from '@/config/backend-url';

export function createApolloClient(
  fetcher?: typeof fetch,
  onSessionLost?: () => void,
) {
  const http = new HttpLink({
    uri: GRAPHQL_PATH,
    credentials: 'include',
    fetch: fetcher,
  });
  const errors = new ErrorLink(({ error, operation }) => {
    if (
      operation.getContext().requiresSession === true &&
      CombinedGraphQLErrors.is(error) &&
      error.errors.some(
        ({ extensions }) => extensions?.code === 'UNAUTHENTICATED',
      )
    ) {
      onSessionLost?.();
    }
  });

  return new ApolloClient({
    link: onSessionLost ? errors.concat(http) : http,
    cache: new InMemoryCache(),
  });
}
