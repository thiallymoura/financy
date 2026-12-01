import { Injectable, type ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { GraphqlContext } from '../../common/graphql-context.js';
import { PublicGraphqlError } from '../../common/graphql-error.js';

@Injectable()
export class AuthThrottlerGuard extends ThrottlerGuard {
  protected override getRequestResponse(execution: ExecutionContext) {
    const { req, res } =
      GqlExecutionContext.create(execution).getContext<GraphqlContext>();
    return { req, res };
  }

  protected override async throwThrottlingException(): Promise<void> {
    throw new PublicGraphqlError(
      'Muitas tentativas. Tente novamente mais tarde.',
      'TOO_MANY_REQUESTS',
    );
  }
}
