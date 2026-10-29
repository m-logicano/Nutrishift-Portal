import { Resend } from 'resend';

let resendClient: Resend | null = null;

function getResendClient(): Resend | null {
  if (!resendClient && process.env.RESEND_API_KEY) {
    resendClient = new Resend(process.env.RESEND_API_KEY);
  }
  return resendClient;
}

export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const client = getResendClient();

  if (!client) {
    console.warn(`[Notification Email] RESEND_API_KEY not set. Mock sending to ${to}: ${subject}`);
    return true;
  }

  try {
    const fromAddress = process.env.EMAIL_FROM || 'Nutrishift Clinic <noreply@nutri-shift.com>';
    const result = await client.emails.send({
      from: fromAddress,
      to,
      subject,
      html,
    });

    if (result.error) {
      console.error('[Resend Error]:', result.error);
      throw new Error(`Email delivery failed: ${result.error.message}`);
    }

    return true;
  } catch (err) {
    console.error(`[Notification Email Failed to ${to}]:`, err);
    throw err;
  }
}
