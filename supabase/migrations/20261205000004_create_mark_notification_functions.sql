-- Functions used by the process-reminders Edge Function to record delivery
-- outcomes after calling Resend. Restricted to the service role.

CREATE OR REPLACE FUNCTION public.mark_notification_sent(
    p_notification_id UUID,
    p_provider_message_id TEXT
)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    UPDATE public.reminder_notifications
    SET status = 'sent',
        provider_message_id = p_provider_message_id,
        sent_at = now(),
        last_error = NULL
    WHERE id = p_notification_id;
$$;

CREATE OR REPLACE FUNCTION public.mark_notification_failed(
    p_notification_id UUID,
    p_error TEXT,
    p_retry_delay_seconds INTEGER
)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    UPDATE public.reminder_notifications
    SET status = 'failed',
        last_error = p_error,
        next_attempt_at = now() + make_interval(secs => p_retry_delay_seconds)
    WHERE id = p_notification_id;
$$;

REVOKE ALL ON FUNCTION public.mark_notification_sent(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_notification_failed(UUID, TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_notification_sent(UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.mark_notification_failed(UUID, TEXT, INTEGER) TO service_role;
