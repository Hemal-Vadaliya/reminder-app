// Supabase Edge Function: process-reminders
// Invoked on a schedule (Supabase Cron) to find due reminders, atomically
// claim their notification records, send the email via Resend, and record
// the outcome. Must never be reachable by ordinary users.

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { buildReminderEmail } from '../_shared/email-template.ts'
import { sendEmailViaResend } from '../_shared/resend-client.ts'

const BATCH_SIZE = 25
const MAX_ATTEMPTS = 5
const BASE_RETRY_DELAY_SECONDS = 60

function retryDelaySeconds(attemptCount: number): number {
  // Exponential backoff: 60s, 120s, 240s, 480s, ...
  return BASE_RETRY_DELAY_SECONDS * 2 ** Math.max(0, attemptCount - 1)
}

Deno.serve(async (req) => {
  const expectedSecret = Deno.env.get('SCHEDULED_FUNCTION_SECRET')
  const providedSecret = req.headers.get('x-scheduled-function-secret')

  if (!expectedSecret || providedSecret !== expectedSecret) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const resendFromAddress = Deno.env.get('RESEND_FROM_ADDRESS')
  const dashboardBaseUrl = Deno.env.get('DASHBOARD_URL')

  if (!supabaseUrl || !serviceRoleKey || !resendFromAddress || !dashboardBaseUrl) {
    return new Response(JSON.stringify({ error: 'Server is missing required configuration' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey)

  const { data: claimed, error: claimError } = await supabase.rpc('claim_due_notifications', {
    p_batch_size: BATCH_SIZE,
    p_max_attempts: MAX_ATTEMPTS,
  })

  if (claimError) {
    console.error('Failed to claim due notifications', claimError)
    return new Response(JSON.stringify({ error: 'Failed to claim notifications' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const results = {
    claimed: claimed?.length ?? 0,
    sent: 0,
    failed: 0,
  }

  for (const notification of claimed ?? []) {
    if (!notification.user_email) {
      await supabase.rpc('mark_notification_failed', {
        p_notification_id: notification.notification_id,
        p_error: 'User has no email address on file',
        p_retry_delay_seconds: retryDelaySeconds(notification.attempt_count),
      })
      results.failed += 1
      continue
    }

    // Each user's reminders are sent through their own Resend account (so
    // Resend's sandbox "only to your own address" restriction is satisfied
    // per-user). There is no shared fallback key: a user who hasn't
    // configured one gets a clear, specific failure instead of silently
    // reusing another account's key.
    if (!notification.resend_api_key_secret_id) {
      await supabase.rpc('mark_notification_failed', {
        p_notification_id: notification.notification_id,
        p_error: 'No Resend API key configured for this user',
        p_retry_delay_seconds: retryDelaySeconds(notification.attempt_count),
      })
      results.failed += 1
      continue
    }

    const { data: userResendApiKey, error: secretError } = await supabase.rpc(
      'get_decrypted_secret',
      { p_secret_id: notification.resend_api_key_secret_id },
    )

    if (secretError || !userResendApiKey) {
      await supabase.rpc('mark_notification_failed', {
        p_notification_id: notification.notification_id,
        p_error: 'Failed to retrieve Resend API key',
        p_retry_delay_seconds: retryDelaySeconds(notification.attempt_count),
      })
      results.failed += 1
      continue
    }

    const email = buildReminderEmail({
      title: notification.title,
      description: notification.description,
      scheduledAtUtc: notification.scheduled_at,
      timezone: notification.timezone,
      dashboardUrl: dashboardBaseUrl,
    })

    const sendResult = await sendEmailViaResend(userResendApiKey, resendFromAddress, {
      to: notification.user_email,
      subject: email.subject,
      html: email.html,
      text: email.text,
      idempotencyKey: notification.notification_id,
    })

    if (sendResult.ok) {
      await supabase.rpc('mark_notification_sent', {
        p_notification_id: notification.notification_id,
        p_provider_message_id: sendResult.messageId ?? null,
      })
      results.sent += 1
    } else {
      await supabase.rpc('mark_notification_failed', {
        p_notification_id: notification.notification_id,
        p_error: sendResult.error ?? 'Unknown error',
        p_retry_delay_seconds: retryDelaySeconds(notification.attempt_count),
      })
      results.failed += 1
      console.error(`Failed to send reminder ${notification.reminder_id}:`, sendResult.error)
    }
  }

  return new Response(JSON.stringify(results), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
})
