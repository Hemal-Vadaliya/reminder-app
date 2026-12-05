-- Adds retry backoff timing, then a SECURITY DEFINER function that atomically
-- creates and claims due notifications for the scheduled processor. Only the
-- service role may execute it; ordinary users have no direct access.

ALTER TABLE public.reminder_notifications
    ADD COLUMN IF NOT EXISTS next_attempt_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.claim_due_notifications(
    p_batch_size INTEGER,
    p_max_attempts INTEGER
)
RETURNS TABLE (
    notification_id UUID,
    reminder_id UUID,
    user_id UUID,
    user_email TEXT,
    title TEXT,
    description TEXT,
    scheduled_at TIMESTAMPTZ,
    timezone TEXT,
    attempt_count INTEGER
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
    WITH ensured AS (
        -- Create a notification row for every due, pending, one-time reminder
        -- that doesn't already have one. The unique (reminder_id, scheduled_at)
        -- constraint makes this safe to run on every invocation.
        INSERT INTO public.reminder_notifications (reminder_id, user_id, scheduled_at)
        SELECT r.id, r.user_id, r.scheduled_at
        FROM public.reminders r
        WHERE r.status = 'pending'
          AND r.scheduled_at <= now()
        ON CONFLICT (reminder_id, scheduled_at) DO NOTHING
        RETURNING 1
    ),
    claimed_ids AS (
        -- A notification is only eligible if its reminder is still pending AND
        -- its scheduled_at still matches the reminder's current scheduled_at.
        -- If the reminder was rescheduled, the old notification row's
        -- scheduled_at will no longer match, so it is never claimed or sent.
        SELECT n.id
        FROM public.reminder_notifications n
        JOIN public.reminders r ON r.id = n.reminder_id
        WHERE n.status IN ('pending', 'failed')
          AND n.scheduled_at <= now()
          AND n.attempt_count < p_max_attempts
          AND (n.next_attempt_at IS NULL OR n.next_attempt_at <= now())
          AND r.status = 'pending'
          AND r.scheduled_at = n.scheduled_at
        ORDER BY n.scheduled_at
        LIMIT p_batch_size
        FOR UPDATE OF n SKIP LOCKED
    ),
    updated AS (
        UPDATE public.reminder_notifications n
        SET status = 'processing',
            attempt_count = n.attempt_count + 1
        FROM claimed_ids
        WHERE n.id = claimed_ids.id
        RETURNING n.id, n.reminder_id, n.user_id, n.scheduled_at, n.attempt_count
    )
    SELECT
        u.id,
        u.reminder_id,
        u.user_id,
        au.email,
        r.title,
        r.description,
        u.scheduled_at,
        r.timezone,
        u.attempt_count
    FROM updated u
    JOIN public.reminders r ON r.id = u.reminder_id
    JOIN auth.users au ON au.id = u.user_id;
$$;

REVOKE ALL ON FUNCTION public.claim_due_notifications(INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_due_notifications(INTEGER, INTEGER) TO service_role;
