'use server';

import { users } from '../modules/account/server';

export async function renameAction() {
  await Promise.resolve(users);
}
