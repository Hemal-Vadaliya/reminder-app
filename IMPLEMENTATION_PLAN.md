# Email Reminder App — Implementation Plan

**Project type:** Static web application with a serverless backend  
**Frontend hosting:** GitHub Pages  
**Backend:** Supabase  
**Database:** Supabase PostgreSQL  
**Authentication:** Supabase Auth  
**Email delivery:** Resend  
**Primary objective:** Allow users to create, manage, and receive email notifications for scheduled reminders without maintaining a dedicated server.

---

## 1. Project overview

Build a simple, reliable, responsive reminder application that allows users to:

- Register and log in using their email address and password.
- Create reminders with a title, description, date, and time.
- View upcoming, overdue, completed, and cancelled reminders.
- Edit, complete, cancel, or delete reminders.
- Receive email notifications when reminders become due.
- Access their reminders from desktop and mobile browsers.

The application must continue sending scheduled reminders even when the user closes the website or turns off their device.

The application should be designed for a small number of users initially, with the ability to expand without requiring a major architectural change.

### Important architectural constraint

The frontend must be a static React application hosted on GitHub Pages. GitHub Pages must not be responsible for executing scheduled jobs, sending emails, or securely storing server-side credentials.

Supabase will handle authentication, persistent data storage, and backend processing.

Resend will handle email delivery.

All recurring and scheduled processing must run independently of the user's browser.

---

## 2. Technology stack

Use the following technologies unless there is a compelling technical reason to change one. Document any proposed changes before implementing them.

| Component | Technology |
|---|---|
| Frontend | React |
| Language | TypeScript |
| Build tool | Vite |
| Styling | Tailwind CSS |
| UI components | shadcn/ui where useful |
| Icons | Lucide React |
| Routing | React Router |
| Form validation | Zod |
| Form management | React Hook Form |
| Backend | Supabase Edge Functions |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Scheduled processing | Supabase Cron |
| Email provider | Resend |
| Frontend hosting | GitHub Pages |
| CI/CD | GitHub Actions |
| Package manager | npm |

Use the latest mutually compatible stable versions when creating the project. Commit `package-lock.json` and use reproducible dependency installation.

Avoid unnecessary libraries and excessive abstraction. The application should remain straightforward to maintain.

---

## 3. Existing project setup

The user has already created a Supabase account and one project.

Claude must not create another Supabase project unless explicitly requested.

Before implementing the backend:

1. Inspect the existing repository, if one is provided.
2. Identify the current Supabase project configuration.
3. Inspect existing tables, authentication settings, database policies, and migrations.
4. Identify whether the `reminders` table has already been created.
5. Reuse existing valid configuration.
6. Create migrations for missing components.
7. Avoid destructive database operations or dropping existing tables.

The implementation should be compatible with the existing Supabase project.

If Supabase credentials are unavailable, use clearly named environment variables and explain how the user can obtain the values.

Never request or expose the user's database password, service role key, Resend API key, or other private credentials in source code or chat.

---

# Phase 1 — Project initialization

## 4. Initialize the React application

Create a React + TypeScript + Vite application.

The initial project structure should follow this organization:

```text
reminder-app/
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── layout/
│   │   ├── reminders/
│   │   └── ui/
│   ├── contexts/
│   ├── hooks/
│   ├── lib/
│   │   ├── supabase.ts
│   │   ├── validation.ts
│   │   └── date-time.ts
│   ├── pages/
│   │   ├── LoginPage.tsx
│   │   ├── RegisterPage.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── ReminderPage.tsx
│   │   └── NotFoundPage.tsx
│   ├── services/
│   │   ├── auth.service.ts
│   │   └── reminder.service.ts
│   ├── types/
│   │   └── database.types.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── supabase/
│   ├── migrations/
│   ├── functions/
│   │   ├── create-reminder/
│   │   ├── update-reminder/
│   │   ├── delete-reminder/
│   │   ├── process-reminders/
│   │   └── resend-notification/
│   └── config.toml
├── tests/
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── README.md
└── IMPLEMENTATION_PLAN.md
```

The exact structure can be adjusted if a cleaner design is justified.

### Development commands

The application must support:

```bash
npm install
npm run dev
npm run build
npm run preview
npm run lint
npm run typecheck
npm run test
```

Ensure all commands are configured and working before proceeding.

---

# Phase 2 — Database and authentication

## 5. Database design

Use PostgreSQL as the persistent data store.

The primary table is `public.reminders`.

### 5.1 Reminders table

Use the following schema as the target design:

```sql
CREATE TABLE public.reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    title TEXT NOT NULL
        CHECK (
            char_length(trim(title)) BETWEEN 1 AND 200
        ),

    description TEXT,

    scheduled_at TIMESTAMPTZ NOT NULL,

    timezone TEXT NOT NULL DEFAULT 'UTC',

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'completed',
                'cancelled'
            )
        ),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Create indexes:

```sql
CREATE INDEX reminders_user_id_idx
ON public.reminders(user_id);

CREATE INDEX reminders_due_idx
ON public.reminders(scheduled_at)
WHERE status = 'pending';

CREATE INDEX reminders_user_schedule_idx
ON public.reminders(user_id, scheduled_at);
```

Add a database trigger to automatically update `updated_at` whenever a reminder is modified.

### 5.2 Database rules

- A reminder must belong to an authenticated user.
- Users must only access their own reminders.
- A reminder must have a valid title and scheduled time.
- A completed reminder must not trigger a notification.
- A cancelled reminder must not trigger a notification.
- A deleted reminder must not trigger a notification.
- The database must use UTC timestamps for scheduled processing.
- The user's timezone must be stored separately for displaying and interpreting local times.

Use database migrations for schema changes.

Do not rely on manually changing the database without creating a corresponding migration.

## 6. Row Level Security

Enable Row Level Security on every table containing user-specific data.

For the reminders table, implement the following policies:

- Authenticated users can select only their own reminders.
- Authenticated users can insert reminders only for themselves.
- Authenticated users can update only their own reminders.
- Authenticated users can delete only their own reminders.

The ownership condition must use:

```sql
auth.uid() = user_id
```

The `user_id` must never be accepted as an authoritative identity from the frontend.

The backend must derive the authenticated user's identity from the verified Supabase JWT.

Create integration tests that verify user A cannot access, edit, or delete user B's reminders.

## 7. Authentication

Implement:

- Registration using email and password.
- Login using email and password.
- Logout.
- Session persistence.
- Protected dashboard routes.
- Password reset.
- Email verification support.

Use Supabase Auth.

The frontend must display loading, success, and error states for authentication actions.

### Authentication behavior

Unauthenticated users must be redirected to the login page when accessing protected routes.

After successful login, redirect users to the dashboard.

After logout, clear the active application state and return to the login page.

Handle expired sessions gracefully.

Do not expose protected reminder data before the authentication session has been verified.

---

# Phase 3 — Frontend implementation

## 8. UI and user experience

Build a modern, minimal, professional reminder application.

The design should feel like a polished productivity tool rather than a generic admin dashboard.

### Design principles

- Responsive desktop and mobile layouts.
- Clean typography.
- Clear visual hierarchy.
- Subtle shadows and borders.
- Consistent spacing.
- Accessible colors and controls.
- Smooth but restrained transitions.
- Clear loading and empty states.
- No unnecessary visual clutter.

Use a neutral light theme as the default.

Dark mode can be implemented if it does not delay the core functionality.

### 8.1 Main dashboard

The dashboard should contain:

**Header**
- Application logo and name.
- User account menu.
- Logout action.
- Create reminder button.

**Summary cards**
- Total upcoming reminders.
- Due today.
- Overdue reminders.
- Completed reminders.

**Reminder list**
- Upcoming reminders.
- Overdue reminders.
- Completed reminders.
- Cancelled reminders.

**Filters**
- All.
- Upcoming.
- Overdue.
- Completed.
- Cancelled.

**Search**
- Search by reminder title or description.

The dashboard must be usable on mobile devices without horizontal scrolling.

### 8.2 Reminder creation form

The reminder form must contain:

| Field | Requirements |
|---|---|
| Title | Required, maximum 200 characters |
| Description | Optional |
| Date | Required |
| Time | Required |
| Timezone | Default to the user's detected timezone |
| Email notification | Enabled by default |
| Recurrence | Not required in the first release |

Include:

- Form validation.
- Clear error messages.
- Save and cancel buttons.
- Loading state while saving.
- Success feedback after creation.

Prevent users from accidentally submitting duplicate requests when the save button is clicked repeatedly.

### 8.3 Reminder card

Each reminder card should show:

- Title.
- Description, if present.
- Scheduled date and time.
- Status.
- Notification state, where applicable.

Available actions:

- Edit.
- Mark as completed.
- Cancel.
- Delete.

Require confirmation before deleting a reminder.

### 8.4 Dashboard behavior

Use the database as the source of truth.

After creating, editing, completing, cancelling, or deleting a reminder, update the dashboard appropriately.

Avoid maintaining duplicate copies of reminder data in unrelated components.

Use a shared state strategy or query caching library if justified. For this small application, React hooks and a lightweight service layer are sufficient.

Provide meaningful empty states such as:

"No reminders yet. Create your first reminder to get started."

---

# Phase 4 — Date and time handling

## 9. Timezone requirements

Timezone handling is a critical part of the application.

The frontend must detect the user's current timezone using the browser:

```typescript
Intl.DateTimeFormat().resolvedOptions().timeZone
```

Use the detected timezone as the default when creating a reminder.

The user must be able to select another supported timezone if needed.

When saving a reminder:

1. Read the selected local date and time.
2. Interpret it in the selected timezone.
3. Convert it to a UTC timestamp.
4. Store the UTC timestamp in `scheduled_at`.
5. Store the selected timezone in `timezone`.

When displaying a reminder:

1. Read the UTC timestamp.
2. Convert it to the selected timezone.
3. Display the date and time in a human-readable format.

Do not assume all users are in the same timezone.

Use a timezone-aware library such as `date-fns-tz` if necessary.

### 9.1 Daylight saving time

Handle daylight saving time correctly.

If a selected local time does not exist because clocks move forward, ask the user to choose another time.

If a selected local time occurs twice because clocks move backward, make the interpretation explicit rather than silently choosing an ambiguous occurrence.

Store the actual UTC instant after the user confirms the selected time.

---

# Phase 5 — Backend and notification processing

## 10. Backend architecture

Use Supabase Edge Functions for server-side operations.

The frontend must never communicate directly with Resend.

The frontend must never contain a Resend API key or Supabase service role key.

Use Edge Functions for operations requiring privileged access or server-side processing.

Recommended functions:

| Function | Purpose |
|---|---|
| `create-reminder` | Validate and create a reminder |
| `update-reminder` | Update an existing reminder |
| `delete-reminder` | Delete a reminder |
| `process-reminders` | Find and process due reminders |
| `resend-notification` | Retry a failed notification |

The CRUD functions must verify the user's authentication token.

The scheduled processor must use a protected server-side credential.

## 11. Notification database design

Create a separate notification table to track delivery.

Suggested table: `public.reminder_notifications`.

Fields:

```text
id
reminder_id
user_id
scheduled_at
status
attempt_count
provider_message_id
last_error
created_at
updated_at
sent_at
```

The status should support:

```text
pending
processing
sent
failed
```

Use a unique constraint to prevent duplicate notifications for the same reminder occurrence.

For example, a unique key on:

```text
reminder_id + scheduled_at
```

For one-time reminders, there should only be one notification record per reminder.

Do not expose this table to ordinary users.

Enable RLS and restrict direct access to the backend.

### 11.1 Notification delivery state

A reminder and its notification are different concepts.

A reminder may exist while its email is pending, processing, sent, or failed.

The reminder's completion status must not be used as the only indicator of email delivery.

Keep notification delivery state separate from reminder completion state.

---

## 12. Email delivery with Resend

Use Resend for email delivery.

Create a Resend account and obtain an API key.

Store the API key as a Supabase Edge Function secret.

Never place it in:

- React source code.
- Vite environment variables.
- GitHub Actions frontend build variables.
- Public GitHub repository files.
- Browser local storage.

The backend must read the key from its server-side environment.

Use a verified sender domain for production email delivery.

If the free Resend plan supports testing with a restricted sender address, use it for initial testing. Do not assume that a personal Gmail address can be used as a production sender.

### 12.1 Email content

Each email should contain:

- Application name.
- Reminder title.
- Reminder description, if present.
- Scheduled date and time.
- User's timezone.
- A link to open the reminder in the application.

Example:

**Subject:** Reminder: Pay electricity bill

Hello,

This is your scheduled reminder.

**Pay electricity bill**

Pay the monthly electricity bill.

Scheduled for December 10, 2026 at 9:00 AM America/Chicago.

Open your reminder dashboard to manage this reminder.

### 12.2 Email design

Use a clean, responsive HTML email.

Also provide a plain-text version.

Avoid unnecessary images or external assets.

Escape all user-generated content before inserting it into HTML.

Do not allow reminder descriptions to inject HTML or scripts into the email.

---

## 13. Scheduled reminder processor

Implement `process-reminders` as a Supabase Edge Function.

Use Supabase Cron to invoke it on a regular schedule.

Recommended initial interval: every minute.

The processor must find reminders that are due and whose notifications have not been successfully sent.

The processor must not depend on a user's browser being open.

### 13.1 Processing logic

The processor should:

1. Authenticate the scheduled invocation.
2. Retrieve a batch of due reminders.
3. Exclude completed and cancelled reminders.
4. Create or claim notification records atomically.
5. Prevent another worker from processing the same notification simultaneously.
6. Send the email through Resend.
7. Record the provider response.
8. Mark successful notifications as sent.
9. Record failures and retry information.
10. Continue processing other reminders if one email fails.

Use database transactions or atomic claim operations to avoid duplicate processing.

Do not perform the following unsafe sequence:

1. Query due reminders.
2. Send emails.
3. Mark reminders as sent.

That sequence can produce duplicate emails if two processors run simultaneously.

### 13.2 Failure handling

Implement:

- Retry attempts for transient failures.
- Exponential backoff.
- Maximum retry count.
- Logging of delivery failures.
- A way to inspect failed notifications.
- Protection against duplicate email delivery.

Do not retry permanent errors indefinitely.

Use Resend's idempotency support where available and appropriate.

A successful HTTP response from Resend means the provider accepted the email, not necessarily that it reached the recipient's inbox.

Track provider message IDs where available.

### 13.3 Reminder updates during processing

If a reminder is cancelled or completed before its email is sent, the processor must avoid sending it.

If the reminder's scheduled time changes, the old pending notification must not be sent at the previous time.

The processor should revalidate the reminder state before dispatching an email.

If the reminder is deleted, pending notification records must be removed or made ineligible for delivery.

---

# Phase 6 — Security

## 14. Security requirements

Treat security as a mandatory implementation requirement.

### 14.1 Secrets

Use environment variables for frontend configuration:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Use Supabase Edge Function secrets for backend credentials:

```text
RESEND_API_KEY
SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY
SCHEDULED_FUNCTION_SECRET
```

Only the credentials actually required by a function should be made available to it.

Do not commit `.env` files containing real credentials.

Create `.env.example` with placeholder values.

### 14.2 Input validation

Validate all inputs on both frontend and backend.

Reject:

- Empty titles.
- Excessively long titles.
- Invalid dates.
- Invalid timezone identifiers.
- Malformed user IDs.
- Invalid reminder statuses.
- Requests that attempt to change reminder ownership.

Never trust frontend validation alone.

### 14.3 Authorization

All reminder operations must verify ownership.

The backend must not trust a user ID supplied in the request body.

Use the authenticated user ID from the verified JWT.

For scheduled processing, use a separate privileged path that cannot be invoked by ordinary users.

### 14.4 Abuse prevention

Implement reasonable protections against:

- Excessive reminder creation.
- Excessive email delivery.
- Repeated notification requests.
- Unauthorized scheduled function calls.
- Unbounded database queries.

Use pagination and bounded batch sizes.

Avoid exposing stack traces, API keys, or internal database errors to users.

---

# Phase 7 — GitHub Pages deployment

## 15. GitHub Pages configuration

Deploy the frontend to GitHub Pages.

Use GitHub Actions to build and deploy the React application.

The repository should contain the complete source code, database migrations, Edge Functions, and documentation.

Do not commit secrets.

### 15.1 Vite configuration

Configure the Vite `base` path to match the GitHub repository name.

For example:

```typescript
export default defineConfig({
  base: "/reminder-app/",
  plugins: [react()],
});
```

If the repository name changes, update the base path accordingly.

Do not hardcode the repository name in multiple unrelated files.

### 15.2 GitHub Actions

Create a workflow that:

1. Checks out the repository.
2. Sets up Node.js.
3. Installs dependencies using `npm ci`.
4. Runs linting.
5. Runs TypeScript checks.
6. Runs automated tests.
7. Builds the frontend.
8. Deploys the build output to GitHub Pages.

Only deploy when all required checks pass.

Configure GitHub Pages to use GitHub Actions as the deployment source.

### 15.3 Frontend environment variables

Configure these GitHub Actions variables:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
```

These values will be embedded in the frontend build and are not secrets.

Do not configure `RESEND_API_KEY` as a frontend build variable.

### 15.4 SPA routing

Configure React Router to work with the GitHub Pages deployment path.

Ensure that refreshing a dashboard route does not produce a 404 error.

Use a suitable GitHub Pages SPA fallback strategy and document its limitations.

---

# Phase 8 — Testing and quality assurance

## 16. Required testing

Implement automated tests and perform manual end-to-end verification.

### 16.1 Frontend tests

Test:

- Registration.
- Login.
- Logout.
- Protected routes.
- Reminder creation.
- Reminder editing.
- Reminder completion.
- Reminder cancellation.
- Reminder deletion.
- Search and filtering.
- Form validation.
- Empty states.
- Loading states.
- Mobile responsiveness.

### 16.2 Backend tests

Test:

- Valid reminder creation.
- Invalid reminder rejection.
- Ownership enforcement.
- RLS behavior.
- Scheduled reminder selection.
- Notification claiming.
- Successful email delivery.
- Failed email delivery.
- Retry behavior.
- Duplicate prevention.
- Cancelled reminders.
- Completed reminders.
- Deleted reminders.
- Reminder rescheduling.

### 16.3 Timezone tests

Test reminders across:

- Different timezones.
- Daylight saving time changes.
- Midnight boundaries.
- UTC date boundaries.
- Invalid local times.
- Ambiguous local times.

### 16.4 End-to-end acceptance test

The following scenario must work:

1. Register a new user.
2. Log in.
3. Create a reminder scheduled approximately two minutes in the future.
4. Close the browser.
5. Wait for the scheduled processor to run.
6. Confirm the email is delivered.
7. Open the application again.
8. Confirm the reminder appears in the dashboard.
9. Edit the reminder.
10. Confirm the updated details appear.
11. Complete the reminder.
12. Confirm it is no longer eligible for email delivery.

Also verify that a second user cannot access the first user's reminder.

---

# Phase 9 — Deployment and documentation

## 17. Required documentation

Create a detailed `README.md` containing:

- Project overview.
- Technology stack.
- Prerequisites.
- Local setup instructions.
- Environment variable setup.
- Supabase configuration.
- Database migration instructions.
- Resend configuration.
- Edge Function deployment.
- Cron configuration.
- GitHub Pages deployment.
- Testing instructions.
- Common errors and troubleshooting.
- Security notes.

Create a separate `IMPLEMENTATION_PLAN.md` containing this implementation specification.

Document every manual configuration step that cannot be automated safely.

The user should be able to reproduce the deployment from the README without needing undocumented instructions.

---

# Phase 10 — Implementation sequence

## 18. Build in manageable milestones

Claude should implement the application in the following order.

### Milestone 1: Project setup

- Initialize React + TypeScript + Vite.
- Configure Tailwind CSS.
- Set up routing.
- Create the base layout.
- Implement linting and type checking.
- Verify the production build.

### Milestone 2: Supabase integration

- Connect the existing Supabase project.
- Create or verify the reminders table.
- Add migrations.
- Enable RLS.
- Implement authentication.
- Implement reminder CRUD operations.
- Verify user ownership restrictions.

### Milestone 3: Dashboard

- Build the reminder dashboard.
- Implement reminder cards.
- Implement filtering and search.
- Add reminder creation and editing forms.
- Implement completion, cancellation, and deletion.
- Add loading and error states.

### Milestone 4: Email backend

- Create the notification table.
- Implement email templates.
- Integrate Resend.
- Implement the scheduled processor.
- Configure Supabase Cron.
- Implement retries and duplicate prevention.
- Verify email delivery.

### Milestone 5: Production deployment

- Configure GitHub Pages.
- Create the GitHub Actions workflow.
- Deploy the frontend.
- Configure authentication redirect URLs.
- Configure production environment variables.
- Test the deployed application.

### Milestone 6: Final verification

- Run the complete test suite.
- Verify security and authorization.
- Verify email delivery.
- Verify timezone handling.
- Verify mobile responsiveness.
- Update documentation.
- Provide a final implementation summary.

---

# Phase 11 — Definition of done

The application is considered complete when all the following conditions are met:

- The frontend is deployed and accessible through GitHub Pages.
- Users can register, log in, and log out.
- Users can create, view, edit, complete, cancel, and delete reminders.
- Reminder data persists in Supabase.
- Users cannot access other users' reminders.
- Email notifications are sent independently of the browser.
- Emails are sent at the intended local time.
- Cancelled and completed reminders are not sent.
- Failed notifications are recorded and retried safely.
- Duplicate email delivery is prevented as far as the provider and processing design allow.
- The application works on desktop and mobile.
- No private credentials are exposed in the frontend or repository.
- Database migrations and deployment instructions are documented.
- The application can be deployed from a clean checkout.

---

# Phase 12 — Cost and free-tier constraints

The application should be designed to operate within the free tiers of its services.

Use:

- GitHub Pages for static frontend hosting.
- Supabase Free for authentication, database, and serverless backend.
- Resend Free for email delivery.

Avoid paid services and unnecessary infrastructure.

Do not introduce:

- A dedicated virtual machine.
- A separate paid database.
- A paid hosting platform.
- A paid scheduling service.
- A separate authentication provider.

Monitor free-tier usage and document any limits that may affect reliability.

Do not claim that the application can send unlimited emails or provide unlimited uptime for free.

---

# Final instructions to Claude

Implement this project incrementally and maintain a working application at every milestone.

Before starting:

1. Inspect the existing repository.
2. Inspect the existing Supabase configuration if available.
3. Identify what has already been completed.
4. Identify any missing information or credentials.
5. Present a concise implementation plan and the first milestone's tasks.

Then begin implementation.

Do not stop after generating a plan or architecture diagram. The objective is to produce a working application with source code, database migrations, backend functions, tests, and deployment documentation.

If a step requires manual user action, such as configuring a Supabase secret or enabling GitHub Pages, provide exact instructions and wait for confirmation when that action is necessary to continue.

Do not assume that credentials, services, database tables, or deployment settings exist without verifying them.

Prioritize correctness, security, reliability, and simplicity over unnecessary features.

**Initial scope:** One-time email reminders only. Recurring reminders, push notifications, WhatsApp notifications, calendar integration, and advanced collaboration features are outside the first release.

The final result should be a simple, reliable, free-tier-friendly reminder application that can be maintained and extended without a dedicated backend server.