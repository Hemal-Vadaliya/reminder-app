-- Batched version: returns the latest notification status for every
-- reminder owned by the calling user, avoiding one round-trip per card.

CREATE OR REPLACE FUNCTION public.list_my_notification_statuses()
RETURNS TABLE (
    reminder_id UUID,
    status TEXT,
    attempt_count INTEGER,
    last_error TEXT,
    sent_at TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT DISTINCT ON (n.reminder_id)
        n.reminder_id, n.status, n.attempt_count, n.last_error, n.sent_at
    FROM public.reminder_notifications n
    WHERE n.user_id = auth.uid()
    ORDER BY n.reminder_id, n.scheduled_at DESC;
$$;

REVOKE ALL ON FUNCTION public.list_my_notification_statuses() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_my_notification_statuses() TO authenticated;
