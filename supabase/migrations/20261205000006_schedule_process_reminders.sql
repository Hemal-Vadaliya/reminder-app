-- Schedules the process-reminders Edge Function to run every minute via
-- Supabase Cron (pg_cron + pg_net). The function verifies the
-- x-scheduled-function-secret header itself, so only this trusted path can
-- trigger reminder processing.
--
-- IMPORTANT: Before running this migration, replace the two placeholder
-- values below:
--   <PROJECT_URL>              e.g. https://fjzavfuogsgqahotzcuu.supabase.co
--   <SCHEDULED_FUNCTION_SECRET> the same value stored as the Edge Function
--                               secret SCHEDULED_FUNCTION_SECRET
-- Do not commit the real secret value to source control; this migration
-- file should only ever contain the placeholder.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
    'process-reminders-every-minute',
    '* * * * *',
    $$
    SELECT net.http_post(
        url := '<PROJECT_URL>/functions/v1/process-reminders',
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'x-scheduled-function-secret', '<SCHEDULED_FUNCTION_SECRET>'
        ),
        body := '{}'::jsonb
    );
    $$
);
