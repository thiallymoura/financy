import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import type { GraphqlContext } from '../../common/graphql-context.js';
import { PublicGraphqlError } from '../../common/graphql-error.js';
import type { UserProfile } from '../../users/models/user-profile.js';

export const CurrentUser = createParamDecorator(
  (_: unknown, execution: ExecutionContext): UserProfile => {
    const { currentUser } =
      GqlExecutionContext.create(execution).getContext<GraphqlContext>();
    if (!currentUser) {
      throw new PublicGraphqlError(
        'Sessão inválida ou expirada.',
        'UNAUTHENTICATED',
      );
    }
    return currentUser;
  },
);
