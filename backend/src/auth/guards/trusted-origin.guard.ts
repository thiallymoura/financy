import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GqlExecutionContext } from '@nestjs/graphql';
import type { GraphqlContext } from '../../common/graphql-context.js';
import { PublicGraphqlError } from '../../common/graphql-error.js';
import type { Environment } from '../../config/environment.js';

@Injectable()
export class TrustedOriginGuard implements CanActivate {
  constructor(
    @Inject(ConfigService)
    private readonly config: ConfigService<Environment, true>,
  ) {}

  canActivate(execution: ExecutionContext): boolean {
    const { req } =
      GqlExecutionContext.create(execution).getContext<GraphqlContext>();
    const origin = req.get('origin');
    const allowed = this.config.get('CORS_ORIGINS', { infer: true });
    if (
      !origin ||
      !allowed.includes(origin) ||
      req.method !== 'POST' ||
      !req.is('application/json')
    ) {
      throw new PublicGraphqlError(
        'Origem ou formato de requisição não permitido.',
        'FORBIDDEN',
      );
    }
    return true;
  }
}
