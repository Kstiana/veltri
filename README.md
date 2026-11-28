# Veltri

A collaborative project-management workspace for freelancers, agencies, startups and growing teams.

React 19 · TypeScript · Vite · Tailwind CSS v4 · Supabase (Auth, Postgres, Realtime, Storage) · Vercel Functions · Resend · OpenAI

## What's in the box

- Email/password auth with verification, reset, onboarding (profile photo, time zone) and multiple workspaces
- Workspaces with Owner / Admin / Member roles, secure single-use invitations and ownership transfer
- Projects (private or workspace-wide), clients, milestones, members, per-project views: overview, list, board, calendar, files
- Tasks with subtasks, checklists, labels, multiple assignees, estimates, comments with `@mentions`, attachments and an activity trail
- Kanban board with optimistic drag-and-drop and a keyboard/menu alternative, list view with grouping, sorting, column visibility, inline edits and bulk actions
- Internal calendar: month, week, day and agenda; tasks, milestones and events; drag to reschedule with undo; stored in UTC, shown in the user's IANA zone
- In-app inbox, notification preferences, email for the categories you choose, server-side reminders
- Reports from database aggregates (status, completion trend, workload), CSV export for admins
- AI assistant (project summary, Q&A, task breakdown, weekly report) that only reads what the signed-in user can already see and never changes data without confirmation
- Realtime updates for tasks, projects, comments, events, members and notifications
- Light and dark themes, mobile-first down to 280px, reduced-motion support, keyboard-accessible controls

## Getting started

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local` (see below), then run the database migrations and start the app.

```bash
npx supabase start
npx supabase db reset
npm run dev
```

`npm run dev` serves the front end only. To run the `/api` functions locally as well, use `npm run dev:full` (requires the Vercel CLI).

### Environment variables

| Variable | Where | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | browser | Safe to expose. RLS protects the data. |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | server | Same values as above. Used to act as the signed-in user. |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Bypasses RLS. Never prefix with `VITE_`. |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | server only | Verify the sending domain in Resend first. |
| `OPENAI_API_KEY`, `OPENAI_MODEL`, `AI_DAILY_TOKEN_LIMIT` | server only | Model defaults to `gpt-4o-mini`, limit to 200000 tokens per user per UTC day. |
| `APP_BASE_URL` | server only | Public origin, no trailing slash. Used in email links. |
| `INVITATION_TOKEN_SECRET` | server only | Random 32+ bytes. Invitation tokens are stored as HMAC hashes. |
| `CRON_SECRET` | server only | Vercel sends it as a bearer token to the reminder cron. |
| `NOTIFICATION_WEBHOOK_SECRET` | server only | Shared secret for the notification email webhook. |

Keep real values in `.env.local` and in Vercel's Development, Preview and Production environments separately. Only `.env.example` is committed. Rotate any key that is ever committed or exposed.

## Database

Migrations live in `supabase/migrations` and are applied in order:

1. `schema`: tables, constraints, indexes, `updated_at` triggers, the `project_stats` view
2. `access`: security-definer helper functions and row level security on every table
3. `logic`: triggers (activity, mentions, assignments), RPCs (`create_workspace`, role and ownership changes, invitation acceptance, reports, rate limiting, reminders)
4. `realtime_storage`: realtime publication, `attachments` (private) and `avatars` (public) buckets with storage policies

`supabase/seed.sql` creates a clearly labelled demo workspace for a user with the email `demo@veltri.test` if one exists. Users can also create a demo workspace from onboarding; it is flagged in `settings_json` and shown with a banner.

Apply to a hosted project with `npx supabase link --project-ref <ref>` then `npx supabase db push`.

### Permission model in short

- Workspace data is readable only by active members. Project data additionally requires project access: admins and owners always; everyone else when the project is workspace-wide, or when they own it or were added to it.
- Writes need `can_write_project` (not a viewer, workspace not archived). Only admins create projects. Only the owner can delete the workspace or transfer ownership.
- Membership and invitation changes happen only through server-checked functions. Clients cannot insert memberships, read invitation hashes or touch the rate-limit table.
- Mentions and assignments are validated against the target's project access, so a notification never leaks a private project.

### Project progress rule

Progress is finished top-level tasks divided by all non-archived, non-deleted top-level tasks. Subtasks do not count. Reports use the same definition.

## Deployment (Vercel)

1. Import the repo. Vercel detects Vite; `vercel.json` sets the SPA rewrite (excluding `/api`) and security headers.
2. Add the environment variables for each environment.
3. In Supabase, set the Site URL to your production origin and add `/login` and `/reset-password` to the redirect allow-list.
4. Create a Database Webhook on `public.notifications` (INSERT) that POSTs to `https://<your-domain>/api/notifications/email` with the header `Authorization: Bearer <NOTIFICATION_WEBHOOK_SECRET>`. This sends emails for the categories users enabled.
5. Verify your Resend sending domain.
6. Smoke test with two accounts: create a workspace, invite the second account, confirm they cannot see each other's other workspaces.

### Reminders

`vercel.json` schedules `/api/calendar/reminders` once a day because Hobby plans only allow daily crons. Daily runs create due-soon, overdue and event notifications idempotently (`dedupe_key`). For reminders that arrive shortly before an event starts, upgrade to Pro and change the schedule to `*/15 * * * *`; no code changes are needed.

## Testing

```bash
npm run lint
npm run typecheck
npm run test          # unit + token tests
npm run test:e2e      # Playwright smoke tests, builds the app first
```

The row level security suite in `tests/integration/rls.test.ts` runs against a real Supabase stack. Start one with `npx supabase start`, then:

```bash
RLS_TEST_URL=http://127.0.0.1:54321 \
RLS_TEST_PUBLISHABLE_KEY=<anon key> \
RLS_TEST_SERVICE_ROLE_KEY=<service role key> \
npm run test
```

Without those variables the suite is skipped.

## Decisions and deviations from the blueprint

- **Files use Supabase Storage, not UploadThing.** The blueprint allows either. Supabase gives private buckets, signed URLs and storage policies that reuse the same RLS rules as the `attachments` table. Uploads go: `POST /api/uploads/create` (authorise, validate, signed URL) → browser uploads with progress → `POST /api/uploads/complete` (verify the object, write metadata). `provider` is stored so another backend can be added later. `UPLOADTHING_TOKEN` is therefore not needed.
- **Guest role deferred.** The first release ships Owner, Admin and Member. Private projects cover most "limited access" needs.
- **Recurring events, Google Calendar sync, billing and offline sync** are out of scope for v1.
- **Tasks have multiple assignees** through `task_assignees`, replacing the single `assignee_id` column in the logical schema.
- **Account deletion** is included (`/api/account/delete`). It refuses while you own a workspace that still has other members.
- **Motion** uses CSS transitions and keyframes that respect `prefers-reduced-motion`; `framer-motion` was not needed.
- **Rate limits** are stored in Postgres (`check_rate_limit`) so they work across serverless instances.

## Known limitations

- Reminders are only as timely as the cron schedule (see above).
- Realtime does not cover invitations; the list refreshes after your own actions and when members change.
- Editing a comment re-renders mentions as plain text unless you pick them again.
- The AI assistant sends task titles, statuses, dates and descriptions to OpenAI when you run a tool. Review your data-processing terms before enabling it for client data.
- No CSP header is set yet; add one once your font and asset hosts are final.
