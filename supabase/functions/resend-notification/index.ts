// Supabase Edge Function: resend-notification
// Lets an authenticated user retry a failed notification for their own
// reminder. Verifies the caller's JWT, confirms ownership, then re-queues
// the notification so the next process-reminders cron run attempts delivery.

import { createClient } from 'jsr:@supabase/supabase-js@2'

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')

  if (!supabaseUrl || !anonKey) {
    return new Response(JSON.stringify({ error: 'Server is missing required configuration' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  let reminderId: string | undefined
  try {
    const body = await req.json()
    reminderId = typeof body?.reminderId === 'string' ? body.reminderId : undefined
  } catch {
    // ignore, handled below
  }

  if (!reminderId) {
    return new Response(JSON.stringify({ error: 'reminderId is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Use the caller's own JWT so RLS/SECURITY DEFINER ownership checks run as
  // that user — the server never trusts a user ID supplied in the request.
  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  })

  const { error } = await supabase.rpc('requeue_failed_notification', {
    p_reminder_id: reminderId,
  })

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
})
