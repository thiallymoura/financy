import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import type { GraphqlContext } from '../../common/graphql-context.js';
import { PublicGraphqlError } from '../../common/graphql-error.js';
import { readSessionCookie } from '../session-cookie.js';
import { SessionsService } from '../sessions.service.js';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(SessionsService) private readonly sessions: SessionsService,
  ) {}

  async canActivate(execution: ExecutionContext): Promise<boolean> {
    const context =
      GqlExecutionContext.create(execution).getContext<GraphqlContext>();
    const user = await this.sessions.authenticate(
      readSessionCookie(context.req.headers.cookie),
    );
    if (!user) {
      throw new PublicGraphqlError(
        'Sessão inválida ou expirada.',
        'UNAUTHENTICATED',
      );
    }

    context.currentUser = user;
    return true;
  }
}
