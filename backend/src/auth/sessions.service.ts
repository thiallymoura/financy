import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { jwtVerify, SignJWT } from 'jose';
import { z } from 'zod';
import type { Environment } from '../config/environment.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  userProfileSelect,
  type UserProfile,
} from '../users/models/user-profile.js';
import { sessionDuration } from './session-cookie.js';

const issuer = 'financy';
const audience = 'financy-web';
const claimsSchema = z.object({
  sub: z.uuid(),
  jti: z.uuid(),
  iat: z.number().int(),
  exp: z.number().int(),
});

@Injectable()
export class SessionsService {
  private readonly secret: Uint8Array;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ConfigService) config: ConfigService<Environment, true>,
  ) {
    this.secret = Buffer.from(config.get('JWT_SECRET', { infer: true }), 'hex');
  }

  async issue(userId: string, rememberMe: boolean): Promise<string> {
    const issuedAt = Math.floor(Date.now() / 1000);
    const expiresAt =
      issuedAt +
      (rememberMe ? sessionDuration.remembered : sessionDuration.standard);

    return this.prisma.$transaction(async (database) => {
      const session = await database.session.create({
        data: {
          userId,
          createdAt: new Date(issuedAt * 1000),
          expiresAt: new Date(expiresAt * 1000),
        },
        select: { id: true },
      });

      return new SignJWT()
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setIssuer(issuer)
        .setAudience(audience)
        .setSubject(userId)
        .setJti(session.id)
        .setIssuedAt(issuedAt)
        .setExpirationTime(expiresAt)
        .sign(this.secret);
    });
  }

  async authenticate(token: string | undefined): Promise<UserProfile | null> {
    const claims = await this.verify(token);
    if (!claims) return null;

    const session = await this.prisma.session.findFirst({
      where: {
        id: claims.jti,
        userId: claims.sub,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: { user: { select: userProfileSelect } },
    });
    return session?.user ?? null;
  }

  async revoke(token: string | undefined): Promise<void> {
    const claims = await this.verify(token);
    if (!claims) return;

    const now = new Date();
    await this.prisma.session.updateMany({
      where: {
        id: claims.jti,
        userId: claims.sub,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: { revokedAt: now },
    });
  }

  private async verify(token: string | undefined) {
    if (!token) return null;
    try {
      const { payload } = await jwtVerify(token, this.secret, {
        algorithms: ['HS256'],
        issuer,
        audience,
        typ: 'JWT',
        requiredClaims: ['sub', 'jti', 'iat', 'exp'],
      });
      const claims = claimsSchema.safeParse(payload);
      return claims.success && claims.data.iat <= Math.floor(Date.now() / 1000)
        ? claims.data
        : null;
    } catch {
      return null;
    }
  }
}
