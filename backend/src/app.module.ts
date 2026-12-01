import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { AuthModule } from './auth/auth.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import type { GraphqlContext } from './common/graphql-context.js';
import { formatGraphqlError } from './common/graphql-error.js';
import { validateEnvironment, type Environment } from './config/environment.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { HealthModule } from './health/health.module.js';
import { TransactionsModule } from './transactions/transactions.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile:
        process.env.NODE_ENV === 'test' ||
        process.env.NODE_ENV === 'production',
      validate: validateEnvironment,
    }),
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>) => {
        const isDevelopment =
          config.get('NODE_ENV', { infer: true }) === 'development';

        return {
          path: '/graphql',
          autoSchemaFile: true,
          graphiql: isDevelopment,
          introspection: isDevelopment,
          csrfPrevention: true,
          allowBatchedHttpRequests: false,
          includeStacktraceInErrorResponses: false,
          context: ({ req, res }: GraphqlContext): GraphqlContext => ({
            req,
            res,
          }),
          formatError: formatGraphqlError,
        };
      },
    }),
    HealthModule,
    AuthModule,
    UsersModule,
    CategoriesModule,
    TransactionsModule,
    DashboardModule,
  ],
})
export class AppModule {}
