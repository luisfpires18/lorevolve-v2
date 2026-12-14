'use server';

import { renameAccount } from '../../modules/account/server';

export async function renameAction(data: FormData) {
  renameAccount(String(data.get('name')));
}
