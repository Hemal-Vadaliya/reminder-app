-- Reminders table: stores one-time email reminders created by authenticated users.

CREATE TABLE IF NOT EXISTS public.reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    title TEXT NOT NULL
        CHECK (char_length(trim(title)) BETWEEN 1 AND 200),

    description TEXT,

    scheduled_at TIMESTAMPTZ NOT NULL,

    timezone TEXT NOT NULL DEFAULT 'UTC',

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'completed', 'cancelled')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS reminders_user_id_idx
    ON public.reminders(user_id);

CREATE INDEX IF NOT EXISTS reminders_due_idx
    ON public.reminders(scheduled_at)
    WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS reminders_user_schedule_idx
    ON public.reminders(user_id, scheduled_at);

-- Keep updated_at current on every modification.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS reminders_set_updated_at ON public.reminders;
CREATE TRIGGER reminders_set_updated_at
    BEFORE UPDATE ON public.reminders
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- Row Level Security: a user may only ever see or modify their own reminders.
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS reminders_select_own ON public.reminders;
CREATE POLICY reminders_select_own
    ON public.reminders
    FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS reminders_insert_own ON public.reminders;
CREATE POLICY reminders_insert_own
    ON public.reminders
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS reminders_update_own ON public.reminders;
CREATE POLICY reminders_update_own
    ON public.reminders
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS reminders_delete_own ON public.reminders;
CREATE POLICY reminders_delete_own
    ON public.reminders
    FOR DELETE
    USING (auth.uid() = user_id);
