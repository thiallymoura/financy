import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { PublicGraphqlError } from '../common/graphql-error.js';
import { validateInput } from '../common/validate-input.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { userProfileSelect } from '../users/models/user-profile.js';
import { signInSchema, signUpSchema } from './auth-validation.js';
import type { SignInInput } from './inputs/sign-in.input.js';
import type { SignUpInput } from './inputs/sign-up.input.js';
import { SessionsService } from './sessions.service.js';

const bcryptCost = 12;

@Injectable()
export class AuthService implements OnModuleInit {
  private referenceHash = '';

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SessionsService) private readonly sessions: SessionsService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.referenceHash = await bcrypt.hash(
      'financy-reference-only',
      bcryptCost,
    );
  }

  async signUp(input: SignUpInput) {
    const { fullName, email, password } = validateInput(signUpSchema, input);
    const passwordHash = await bcrypt.hash(password, bcryptCost);

    try {
      return await this.prisma.user.create({
        data: { fullName, email, passwordHash },
        select: userProfileSelect,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new PublicGraphqlError('E-mail já utilizado.', 'CONFLICT', [
          'email',
        ]);
      }
      throw error;
    }
  }

  async signIn(input: SignInInput) {
    const { email, password, rememberMe } = validateInput(signInSchema, input);
    const account = await this.prisma.user.findUnique({
      where: { email },
      select: { ...userProfileSelect, passwordHash: true },
    });
    const matches = await bcrypt.compare(
      password,
      account?.passwordHash ?? this.referenceHash,
    );
    if (!account || !matches) {
      throw new PublicGraphqlError(
        'E-mail ou senha inválidos.',
        'UNAUTHENTICATED',
      );
    }

    const { id, fullName } = account;
    return {
      profile: { id, fullName, email: account.email },
      token: await this.sessions.issue(id, rememberMe),
      rememberMe,
    };
  }
}
