# Universal Conversation Format (UCF) v1

A conversation includes:
- `schema_version`: currently `1.0`
- `id`: stable conversation UUID
- `source`: provider and source URL
- `title`, `created_at`
- `messages`: ordered messages with role, content parts, timestamps and metadata
- `attachments`: user-approved attachment descriptors
- `metadata`: provider-specific fields that cannot be normalized

Roles: system, developer, user, assistant, tool. Preserve unknown provider-specific data in metadata. Never store authentication tokens or secrets.
