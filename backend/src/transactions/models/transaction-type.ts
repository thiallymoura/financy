import { registerEnumType } from '@nestjs/graphql';
import { TransactionType } from '../../generated/prisma/enums.js';

registerEnumType(TransactionType, { name: 'TransactionType' });
