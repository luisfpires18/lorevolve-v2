export { authMessage, postAuth, safeNext, type AuthFailure } from './client';

export interface Actor {
  id: string;
  name: string;
  email: string;
}
