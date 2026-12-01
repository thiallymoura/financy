import { Module } from '@nestjs/common';
import { minutes, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthResolver } from './auth.resolver.js';
import { AuthService } from './auth.service.js';
import { AuthThrottlerGuard } from './guards/auth-throttler.guard.js';
import { SessionGuard } from './guards/session.guard.js';
import { TrustedOriginGuard } from './guards/trusted-origin.guard.js';
import { SessionsService } from './sessions.service.js';

@Module({
  imports: [
    PrismaModule,
    ThrottlerModule.forRoot([{ limit: 10, ttl: minutes(15) }]),
  ],
  providers: [
    AuthResolver,
    AuthService,
    SessionsService,
    SessionGuard,
    TrustedOriginGuard,
    AuthThrottlerGuard,
  ],
  exports: [SessionGuard, TrustedOriginGuard, SessionsService],
})
export class AuthModule {}
