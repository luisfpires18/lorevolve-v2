import { db } from '../../platform/db';
import { users } from './schema';

export const renameAccount = (name: string) => db.run(`update ${users} set name = ${name}`);
