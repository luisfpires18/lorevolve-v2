export {
  authMessage,
  deleteAvatar,
  loadOriginal,
  postAuth,
  safeNext,
  sessionUserId,
  uploadAvatar,
  type AuthFailure,
} from './client';

export { PICTURE_MAX_BYTES as AVATAR_MAX_BYTES } from '../../media/limits';

export const THEMES = ['system', 'light', 'dark'] as const;
type Theme = (typeof THEMES)[number];

export interface Actor {
  id: string;
  name: string;
  email: string;
  theme: Theme;
  accent: string;
  useUniverseAccent: boolean;
  /** Changes whenever the avatar does; null when there is none. */
  avatar: string | null;
}
