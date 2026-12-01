import type { Request, Response } from 'express';
import type { UserProfile } from '../users/models/user-profile.js';

export interface GraphqlContext {
  req: Request;
  res: Response;
  currentUser?: UserProfile;
}
