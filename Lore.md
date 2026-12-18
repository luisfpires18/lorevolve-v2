# Lore fields and recovery

## V1 references

The reference is [LorEvolve dev at 6680801](https://github.com/luisfpires18/lorevolve/tree/6680801b582ac0f8d5403a9a257aeefaa436da0e). The sources reviewed include Web `lore/fieldKinds.ts`, `lore/types.ts`, `MentionProse.tsx` and the API's `EntityTypeFields.cs`, `FieldRules.cs` and `TrashTypeMapping.cs`. These mappings describe behavior. M4 imports no V1 data.

| V1 kind         | M4 representation                                                                                  |
| --------------- | -------------------------------------------------------------------------------------------------- |
| ShortText       | `text`, a single line of up to 500 characters                                                      |
| LongText        | `multiline`, up to 10,000 characters with line breaks                                              |
| Number          | `number`, a finite JSON number                                                                     |
| Boolean         | `boolean`, a JSON true or false                                                                    |
| Date            | `date`, a valid YYYY-MM-DD string                                                                  |
| Select          | `choice`, one string from the field's options                                                      |
| MultiSelect     | No equivalent in the scalar field set                                                              |
| EntityReference | Descriptions support structured mentions of entries in this universe. There is no reference field. |
| Image           | An entry has a private image and crop. There is no image field.                                    |
| Audio           | Outside M4                                                                                         |

## Shared behavior

- Keep the universe's authorized revision as the input to preview and commit. The `apply` function returns a new state or throws an error. Create with `create: true` and a fresh lowercase UUID. An edit supplies the full record's editable fields. To clear an optional scalar, omit it from the values on an ordinary edit. The private image operation is independent.
- Types declare only their own definitions. `effectiveFields` walks the parent chain, oldest first. Entries append their own fields. Each definition has its own UUID. The field name and choices must be unique within the effective schema and option list respectively, ignoring case. Every value is keyed by definition ID. Zero and false satisfy required fields.
- A type edit checks the new effective schemas and all active entries below it. A rename retains values. A conflicting name, missing required value, removed value-bearing field, invalid choice or kind change over a stored value blocks the change. To introduce a required field, add it as optional, fill the values and then mark it required.
- During an entry type change, preserve all saved values. Map by ID, then by compatible name and kind. Reject an unmatched value or collision. Add a matching field on the destination type or entry before retrying. The workspace can remove an entry-only or character-only field and its value in one edit by explicitly naming its ID in `removedFieldIds`. The ID must belong to this record and be absent from the submitted definitions and values. This also applies during a type change. Omission alone cannot remove a populated definition. Changes of kind and MCP proposals still require clearing and saving the value first.
- Search combines a case-insensitive name fragment, an optional inclusive type subtree and exact field values using AND. Unknown fields and mismatched value kinds fail. Sorting uses name then immutable ID. The default page has 24 records and the maximum is 100. Only Trash queries return trashed records.
- A mention stores an ID. The reader resolves names in the active universe. New unavailable references fail. Existing unavailable links survive unrelated edits. Backlinks are derived from current active descriptions.
- A trashed entry keeps its values, definitions, image, mentions and a snapshot of the inherited schema. Only active children and active entries block a type move to Trash. Restore parents first or select a new parent. When an entry's original type is missing, recreate a type from its saved fields with new IDs or choose a compatible type. Explicit recovery mappings pair source IDs with destination IDs and take priority over name matching. Incompatible values block recovery without changing Trash.
