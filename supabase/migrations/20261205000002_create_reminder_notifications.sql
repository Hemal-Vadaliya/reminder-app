-- Notification delivery tracking, separate from reminder completion state.
-- This table is backend-only: RLS enabled with no policies, so the anon/authenticated
-- roles have zero access; only the service role (used by Edge Functions) can read/write it.

CREATE TABLE IF NOT EXISTS public.reminder_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    reminder_id UUID NOT NULL
        REFERENCES public.reminders(id)
        ON DELETE CASCADE,

    user_id UUID NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    scheduled_at TIMESTAMPTZ NOT NULL,

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'processing', 'sent', 'failed')),

    attempt_count INTEGER NOT NULL DEFAULT 0,

    provider_message_id TEXT,
    last_error TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    sent_at TIMESTAMPTZ,

    UNIQUE (reminder_id, scheduled_at)
);

CREATE INDEX IF NOT EXISTS reminder_notifications_pending_idx
    ON public.reminder_notifications(scheduled_at)
    WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS reminder_notifications_reminder_id_idx
    ON public.reminder_notifications(reminder_id);

DROP TRIGGER IF EXISTS reminder_notifications_set_updated_at ON public.reminder_notifications;
CREATE TRIGGER reminder_notifications_set_updated_at
    BEFORE UPDATE ON public.reminder_notifications
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.reminder_notifications ENABLE ROW LEVEL SECURITY;
-- No policies are defined: ordinary users (anon/authenticated roles) have no
-- access at all. Only Edge Functions using the service role key can read/write.

-- When a reminder is deleted, its notifications cascade-delete automatically
-- (ON DELETE CASCADE above), satisfying "pending notifications must be removed
-- or made ineligible for delivery" when a reminder is deleted.
