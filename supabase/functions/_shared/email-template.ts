export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function buildReminderEmail(params: {
  title: string
  description: string | null
  scheduledAtUtc: string
  timezone: string
  dashboardUrl: string
}): { subject: string; html: string; text: string } {
  const { title, description, scheduledAtUtc, timezone, dashboardUrl } = params

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: timezone,
  }).format(new Date(scheduledAtUtc))

  const safeTitle = escapeHtml(title)
  const safeDescription = description ? escapeHtml(description) : null
  const safeDate = escapeHtml(formattedDate)
  const safeTimezone = escapeHtml(timezone)
  const safeDashboardUrl = escapeHtml(dashboardUrl)

  const html = `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background-color:#f8fafc;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;padding:32px;">
            <tr><td style="font-size:14px;color:#6366f1;font-weight:600;">Remindly</td></tr>
            <tr><td style="padding-top:16px;font-size:20px;font-weight:600;color:#0f172a;">${safeTitle}</td></tr>
            ${safeDescription ? `<tr><td style="padding-top:8px;font-size:14px;color:#475569;">${safeDescription}</td></tr>` : ''}
            <tr><td style="padding-top:16px;font-size:14px;color:#475569;">Scheduled for ${safeDate} (${safeTimezone}).</td></tr>
            <tr>
              <td style="padding-top:24px;">
                <a href="${safeDashboardUrl}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;padding:10px 20px;border-radius:8px;font-size:14px;font-weight:500;">Open reminder dashboard</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`

  const text = `Remindly

${title}
${description ? description + '\n' : ''}
Scheduled for ${formattedDate} (${timezone}).

Open your reminder dashboard: ${dashboardUrl}`

  return { subject: `Reminder: ${title}`, html, text }
}
