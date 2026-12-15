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

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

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
