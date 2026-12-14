// Result of the rename action, shared by the action and its form.
export interface RenameState {
  saved?: boolean;
  error?: string;
  // The rejected input, so the form keeps what the user typed.
  name?: string;
}
