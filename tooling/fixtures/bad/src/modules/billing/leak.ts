import { secret } from '../account/internal';
import { users } from '../account/schema';

export const leak = secret + users;
