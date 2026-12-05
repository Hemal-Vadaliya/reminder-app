-- Per-user Resend API key, stored encrypted via Supabase Vault.
--
-- Resend's sandbox sender (onboarding@resend.dev) only delivers to the
-- account's own signup address until a domain is verified. Letting each user
-- supply their own Resend API key at signup works around this: every user's
-- reminders are then sent through *their own* Resend account, so Resend's
-- "only to your own address" restriction is naturally satisfied for each
-- user individually, without anyone needing a verified domain.
--
-- The raw key is never stored in a plain column — only the resulting Vault
-- secret's id is kept on public.users.

ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS resend_api_key_secret_id UUID REFERENCES vault.secrets(id) ON DELETE SET NULL;

-- The optional resend_api_key is passed as signup metadata (see
-- src/services/auth.service.ts, options.data.resend_api_key) so it reaches
-- auth.users.raw_user_meta_data regardless of whether email confirmation is
-- required — this trigger fires immediately on signup either way.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, vault, pg_temp
AS $$
DECLARE
    v_api_key TEXT;
    v_secret_id UUID;
BEGIN
    INSERT INTO public.users (id, email)
    VALUES (NEW.id, NEW.email)
    ON CONFLICT (id) DO NOTHING;

    v_api_key := NEW.raw_user_meta_data->>'resend_api_key';
    IF v_api_key IS NOT NULL AND length(trim(v_api_key)) > 0 THEN
        v_secret_id := vault.create_secret(v_api_key, 'resend_api_key:' || NEW.id::text);
        UPDATE public.users SET resend_api_key_secret_id = v_secret_id WHERE id = NEW.id;
    END IF;

    RETURN NEW;
END;
$$;

-- Clean up the Vault secret before removing a user, so a deleted user never
-- leaves an orphaned encrypted secret behind.
CREATE OR REPLACE FUNCTION public.handle_public_user_deleted()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, vault, pg_temp
AS $$
BEGIN
    IF OLD.resend_api_key_secret_id IS NOT NULL THEN
        DELETE FROM vault.secrets WHERE id = OLD.resend_api_key_secret_id;
    END IF;
    DELETE FROM auth.users WHERE id = OLD.id;
    RETURN OLD;
END;
$$;

-- Lets the scheduled processor (service_role only) resolve a user's own
-- decrypted Resend API key by secret id, without granting it broad access
-- to the vault schema itself.
CREATE OR REPLACE FUNCTION public.get_decrypted_secret(p_secret_id UUID)
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, vault, pg_temp
AS $$
    SELECT decrypted_secret FROM vault.decrypted_secrets WHERE id = p_secret_id;
$$;

REVOKE ALL ON FUNCTION public.get_decrypted_secret(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_decrypted_secret(UUID) TO service_role;

-- claim_due_notifications must also return each notification's resend_api_key
-- secret id so the processor can look up the right key per user. Postgres
-- doesn't allow changing a function's RETURNS TABLE columns via CREATE OR
-- REPLACE, so drop and recreate.
DROP FUNCTION IF EXISTS public.claim_due_notifications(INTEGER, INTEGER);

CREATE FUNCTION public.claim_due_notifications(
    p_batch_size INTEGER,
    p_max_attempts INTEGER
)
RETURNS TABLE (
    notification_id UUID,
    reminder_id UUID,
    user_id UUID,
    user_email TEXT,
    resend_api_key_secret_id UUID,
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
        INSERT INTO public.reminder_notifications (reminder_id, user_id, scheduled_at)
        SELECT r.id, r.user_id, r.scheduled_at
        FROM public.reminders r
        WHERE r.status = 'pending'
          AND r.scheduled_at <= now()
        ON CONFLICT (reminder_id, scheduled_at) DO NOTHING
        RETURNING 1
    ),
    claimed_ids AS (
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
        pu.resend_api_key_secret_id,
        r.title,
        r.description,
        u.scheduled_at,
        r.timezone,
        u.attempt_count
    FROM updated u
    JOIN public.reminders r ON r.id = u.reminder_id
    JOIN auth.users au ON au.id = u.user_id
    JOIN public.users pu ON pu.id = u.user_id;
$$;

REVOKE ALL ON FUNCTION public.claim_due_notifications(INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_due_notifications(INTEGER, INTEGER) TO service_role;
