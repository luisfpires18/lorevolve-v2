import { NameForm } from '../../modules/account/index';
import { renameAction } from './actions';

// Server Component passes the Server Action to the Client Component as a prop.
export default function SettingsPage() {
  return <NameForm action={renameAction} />;
}
