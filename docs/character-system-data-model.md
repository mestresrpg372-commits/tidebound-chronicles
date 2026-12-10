# Character system — database implementation brief

## Purpose

Add the first persistent character workflow to GRAND LINE RPG. The Mestre is the final authority for what becomes official in a campaign. Players author their own character concepts, but a character is not playable until the required review and approval steps are complete.

This document is an implementation brief for Lovable. It is not a migration. Database changes must be made through Lovable, in accordance with `AGENTS.md`.

## Existing foundation

The current database already contains:

- `rooms`: campaigns and their master owner.
- `room_members`: players participating in a campaign.
- `room_invites`: invitations and responses.
- `profiles`: player display information.
- `user_roles`: global application roles.
- `audit_log`: room-scoped activity history.
- `is_room_master(_room)` and `is_room_member(_room)`: room access checks.

Reuse these structures and functions. Do not duplicate room membership or role systems.

## Required character workflow

1. A player who is an active member of a room creates a character draft for that room.
2. The player fills in the fields enabled by the character form, including their written origin and background.
3. The player submits the draft. The submitted version becomes read-only for the player while it is under review.
4. The system can prepare a proposed opening introduction, but it must remain pending and must not become campaign canon or be shown as an active story event until the Mestre approves it.
5. The Mestre can approve or reject the character and the proposed introduction independently, with review notes.
6. Only an approved character can enter the playable roster.
7. After approval, players may change only explicitly permitted progression fields, such as unspent point allocation or skill selections within the limits granted by the Mestre. Identity, origin, history, images, missions, and official outcomes remain under Mestre control.

## Suggested data model

### `characters`

- `id`: UUID primary key.
- `room_id`: UUID foreign key to `rooms.id`.
- `owner_id`: UUID foreign key to `profiles.id`.
- `name`: required character name.
- `age`: integer, validated as positive.
- `race`: text or reference to a future race catalogue.
- `origin_text`: player-authored origin.
- `appearance_text`: character description.
- `personality_text`: personality description.
- `background_text`: history and relevant background.
- `status`: `draft`, `pending_review`, `approved`, or `rejected`.
- `review_notes`: nullable Mestre feedback.
- `reviewed_by`, `reviewed_at`: nullable review metadata.
- `created_at`, `updated_at`: timestamps.

A player may own at most one active character per room unless the Mestre explicitly enables multiple characters in that room.

### `character_introductions`

- `id`: UUID primary key.
- `character_id`: UUID foreign key to `characters.id`.
- `content`: proposed opening introduction.
- `status`: `pending_master_approval`, `approved`, or `rejected`.
- `generated_at`: timestamp.
- `reviewed_by`, `reviewed_at`, `review_notes`: nullable Mestre review metadata.

An introduction is not an official event until its status is `approved`.

### `character_progression`

- `character_id`: UUID primary key and foreign key to `characters.id`.
- `available_points`: integer.
- `allocated_points`: JSON object or normalized allocation rows.
- `skill_choices`: JSON array or normalized selection rows.
- `allowed_changes`: server-controlled list of fields the player may still edit.
- `updated_at`: timestamp.

The Mestre/server grants available points and allowed choices. Do not trust client-submitted point totals or skill limits.

### Character images

Use a separate image field or table with explicit ownership metadata. Only the Mestre for that room may set or replace the official character image. Do not accept an image URL as authoritative merely because it came from the browser.

## Required authorization rules

Enforce permissions in Postgres RLS and trusted server-side functions, not only in React components.

- Only an active room member may create a character in that room.
- A player may read and edit their own draft.
- A player may not edit a submitted, approved, or rejected character's protected identity/background fields.
- Only the Mestre of the specific room may read all room characters, review submissions, approve/reject, edit official images, and control official missions.
- Only the Mestre or trusted server-side generation flow may create or modify proposed introductions.
- Players must not be able to set their own character or introduction status to approved.
- Players must not be able to grant themselves points, change point limits, bypass skill prerequisites, or edit Mestre-controlled fields.
- Use narrowly scoped RPCs for submit, approve, reject, point grants, and permitted progression updates.
- Write significant actions to `audit_log`, including character submission, approval/rejection, introduction approval/rejection, image changes, and progression grants.

## UI requirements after schema is available

### Player room

- Show the player's character status.
- Provide a guided character form while the character is a draft.
- Lock protected fields after submission.
- Show review feedback when rejected.
- Show the proposed opening introduction as awaiting Mestre approval.
- Show only progression controls explicitly enabled by the Mestre.

### Mestre room

- Show pending character submissions.
- Open a full character review view.
- Approve or reject with optional notes.
- Review the proposed opening introduction separately.
- Control the official image and future mission assignment.
- View the room's approved character roster and audit history.

## Important implementation constraints

- Keep all AI generation behind Lovable's AI gateway or trusted backend. Never expose `LOVABLE_API_KEY` or provider secrets in browser code.
- Do not add migrations or edit generated Supabase type files by hand.
- After Lovable updates the database, regenerate the Supabase types through the project's normal workflow.
- Keep the existing rule: Mestre decisions define campaign canon; the application enforces those decisions rather than inventing authority of its own.
