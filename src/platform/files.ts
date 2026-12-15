import { env } from 'cloudflare:workers';

// The private R2 bucket. Nothing in it is public: objects leave through authenticated handlers.
export const files = env.FILES;
export const images = env.IMAGES;
