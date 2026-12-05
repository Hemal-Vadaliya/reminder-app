-- Re-point existing per-user foreign keys to public.users so that removing
-- a user (from either public.users or auth.users — both stay in sync via
-- the triggers in the previous migration) cascades to every associated
-- row in every table, not just auth.users' own cascade.

ALTER TABLE public.reminders
    DROP CONSTRAINT IF EXISTS reminders_user_id_fkey;

ALTER TABLE public.reminders
    ADD CONSTRAINT reminders_user_id_fkey
    FOREIGN KEY (user_id)
    REFERENCES public.users(id)
    ON DELETE CASCADE;

ALTER TABLE public.reminder_notifications
    DROP CONSTRAINT IF EXISTS reminder_notifications_user_id_fkey;

ALTER TABLE public.reminder_notifications
    ADD CONSTRAINT reminder_notifications_user_id_fkey
    FOREIGN KEY (user_id)
    REFERENCES public.users(id)
    ON DELETE CASCADE;

-- Any future table holding a user_id column should reference
-- public.users(id) ON DELETE CASCADE the same way, so that deleting a user
-- here continues to clean up every table automatically.
