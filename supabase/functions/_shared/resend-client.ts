export interface SendEmailParams {
  to: string
  subject: string
  html: string
  text: string
  idempotencyKey: string
}

export interface SendEmailResult {
  ok: boolean
  messageId?: string
  error?: string
}

export async function sendEmailViaResend(
  apiKey: string,
  fromAddress: string,
  params: SendEmailParams,
): Promise<SendEmailResult> {
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': params.idempotencyKey,
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    })

    const body = await response.json().catch(() => null)

    if (!response.ok) {
      const message =
        (body && typeof body === 'object' && 'message' in body && String(body.message)) ||
        `Resend responded with status ${response.status}`
      return { ok: false, error: message }
    }

    const messageId = body && typeof body === 'object' && 'id' in body ? String(body.id) : undefined
    return { ok: true, messageId }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Unknown email send error' }
  }
}
