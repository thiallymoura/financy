import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { validateInput } from '../common/validate-input.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateProfileInput } from './inputs/update-profile.input.js';
import { userProfileSelect } from './models/user-profile.js';
import { fullNameSchema } from './user-validation.js';

const updateProfileSchema = z.object({ fullName: fullNameSchema });

@Injectable()
export class UsersService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  updateProfile(userId: string, input: UpdateProfileInput) {
    const { fullName } = validateInput(updateProfileSchema, input);
    return this.prisma.user.update({
      where: { id: userId },
      data: { fullName },
      select: userProfileSelect,
    });
  }
}
