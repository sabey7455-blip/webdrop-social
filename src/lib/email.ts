/**
 * Sends a password reset email via the Resend HTTP API (zero extra deps).
 * Configure RESEND_API_KEY and optional EMAIL_FROM in Render/hosting env vars.
 * If RESEND_API_KEY is not configured yet, logs the reset link server-side so
 * local development still works cleanly without crashing.
 */
export async function sendPasswordResetEmail(toEmail: string, resetUrl: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || 'Webdrop <onboarding@resend.dev>';

  if (!apiKey) {
    console.warn(`[Webdrop Password Reset] RESEND_API_KEY not set. Reset link for ${toEmail}: ${resetUrl}`);
    return false;
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from,
        to: [toEmail],
        subject: 'Reset your Webdrop password',
        html: `
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#1d050a;color:#f6e7d6;padding:32px;border-radius:16px;max-width:480px;margin:0 auto;">
            <h2 style="margin:0 0 12px;color:#fcf3e8;">Reset your Webdrop password</h2>
            <p style="margin:0 0 20px;line-height:1.5;color:#e6d0bc;">
              We received a request to reset your password. Click the button below to choose a new password. This link expires in 30 minutes.
            </p>
            <a href="${resetUrl}" style="display:inline-block;background:#f2d8bd;color:#320912;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:9999px;">
              Reset Password
            </a>
            <p style="margin:24px 0 0;font-size:12px;color:#b89c8a;">
              If you did not request this, you can safely ignore this email.
            </p>
          </div>
        `
      })
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error(`[Webdrop Password Reset] Email API error (${res.status}): ${body}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[Webdrop Password Reset] Network error sending email:', err);
    return false;
  }
}
