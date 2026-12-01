import { Inject, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Args, Context, Mutation, Resolver } from '@nestjs/graphql';
import { minutes, Throttle } from '@nestjs/throttler';
import type { GraphqlContext } from '../common/graphql-context.js';
import type { Environment } from '../config/environment.js';
import { UserProfile } from '../users/models/user-profile.js';
import { AuthService } from './auth.service.js';
import { AuthThrottlerGuard } from './guards/auth-throttler.guard.js';
import { TrustedOriginGuard } from './guards/trusted-origin.guard.js';
import { SignInInput } from './inputs/sign-in.input.js';
import { SignUpInput } from './inputs/sign-up.input.js';
import {
  clearSessionCookie,
  makeSessionCookie,
  readSessionCookie,
} from './session-cookie.js';
import { SessionsService } from './sessions.service.js';

@Resolver()
export class AuthResolver {
  private readonly secureCookie: boolean;

  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(SessionsService) private readonly sessions: SessionsService,
    @Inject(ConfigService) config: ConfigService<Environment, true>,
  ) {
    this.secureCookie =
      config.get('NODE_ENV', { infer: true }) === 'production';
  }

  @Mutation(() => UserProfile)
  @UseGuards(TrustedOriginGuard, AuthThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: minutes(15) } })
  signUp(
    @Args('input', { type: () => SignUpInput }) input: SignUpInput,
  ): Promise<UserProfile> {
    return this.auth.signUp(input);
  }

  @Mutation(() => UserProfile)
  @UseGuards(TrustedOriginGuard, AuthThrottlerGuard)
  async signIn(
    @Args('input', { type: () => SignInInput }) input: SignInInput,
    @Context() { res }: GraphqlContext,
  ): Promise<UserProfile> {
    const { profile, token, rememberMe } = await this.auth.signIn(input);
    res.append(
      'Set-Cookie',
      makeSessionCookie(token, this.secureCookie, rememberMe),
    );
    return profile;
  }

  @Mutation(() => Boolean)
  @UseGuards(TrustedOriginGuard)
  async signOut(@Context() { req, res }: GraphqlContext): Promise<boolean> {
    await this.sessions.revoke(readSessionCookie(req.headers.cookie));
    res.append('Set-Cookie', clearSessionCookie(this.secureCookie));
    return true;
  }
}
