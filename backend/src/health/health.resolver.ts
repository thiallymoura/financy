import { Inject } from '@nestjs/common';
import { Query, Resolver } from '@nestjs/graphql';
import { HealthService } from './health.service.js';

@Resolver()
export class HealthResolver {
  constructor(
    @Inject(HealthService) private readonly healthService: HealthService,
  ) {}

  @Query(() => String)
  health(): Promise<string> {
    return this.healthService.check();
  }
}
