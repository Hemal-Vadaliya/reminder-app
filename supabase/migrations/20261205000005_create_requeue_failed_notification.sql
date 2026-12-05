-- Lets an authenticated user re-queue their own failed notification for
-- another delivery attempt on the next scheduled processor run. Ownership is
-- enforced by joining through reminders, not by trusting client input.

CREATE OR REPLACE FUNCTION public.requeue_failed_notification(p_reminder_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_owner UUID;
BEGIN
    SELECT user_id INTO v_owner FROM public.reminders WHERE id = p_reminder_id;

    IF v_owner IS NULL OR v_owner != auth.uid() THEN
        RAISE EXCEPTION 'Not found or not authorized';
    END IF;

    UPDATE public.reminder_notifications
    SET status = 'pending',
        next_attempt_at = NULL
    WHERE reminder_id = p_reminder_id
      AND status = 'failed';
END;
$$;

REVOKE ALL ON FUNCTION public.requeue_failed_notification(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.requeue_failed_notification(UUID) TO authenticated;
