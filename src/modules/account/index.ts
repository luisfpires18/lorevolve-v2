export { authMessage, postAuth, safeNext, sessionUserId, type AuthFailure } from './client';

export interface Actor {
  id: string;
  name: string;
  email: string;
}
