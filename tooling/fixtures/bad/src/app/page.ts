import { secret } from '../modules/account/internal';
import { db } from '../platform/db';

export const page = secret + db;
