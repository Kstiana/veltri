import { Resend } from 'resend';
import { required } from './env.js';

export function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

interface EmailContent {
  preheader: string;
  title: string;
  paragraphs: string[];
  ctaLabel: string;
  ctaUrl: string;
  footnote: string;
}

export function renderEmail(content: EmailContent): { html: string; text: string } {
  const paragraphs = content.paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#20252B;">${escapeHtml(p)}</p>`).join('');
  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(content.title)}</title></head>
<body style="margin:0;padding:0;background:#F7F7F2;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(content.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F7F2;padding:32px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td style="padding:0 4px 20px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:800;letter-spacing:3px;color:#20252B;">VELTRI</td></tr>
<tr><td style="background:#FFFFFF;border:1px solid #E5E7E2;border-radius:16px;padding:32px 28px;font-family:Arial,Helvetica,sans-serif;">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:#20252B;">${escapeHtml(content.title)}</h1>
${paragraphs}
<p style="margin:24px 0;"><a href="${escapeHtml(content.ctaUrl)}" style="display:inline-block;background:#4263EB;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:16px;padding:14px 24px;border-radius:10px;">${escapeHtml(content.ctaLabel)}</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#66717D;">If the button doesn’t work, copy this link into your browser:<br><span style="word-break:break-all;">${escapeHtml(content.ctaUrl)}</span></p>
</td></tr>
<tr><td style="padding:20px 4px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#66717D;">${escapeHtml(content.footnote)}</td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = `${content.title}\n\n${content.paragraphs.join('\n\n')}\n\n${content.ctaLabel}: ${content.ctaUrl}\n\n${content.footnote}`;
  return { html, text };
}

export async function sendEmail(input: { to: string; subject: string; html: string; text: string; idempotencyKey: string }): Promise<boolean> {
  const resend = new Resend(required('RESEND_API_KEY'));
  try {
    const { error } = await resend.emails.send(
      { from: required('RESEND_FROM_EMAIL'), to: input.to, subject: input.subject, html: input.html, text: input.text },
      { idempotencyKey: input.idempotencyKey },
    );
    if (error) {
      console.error('Email send failed:', error.name);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Email send threw:', error instanceof Error ? error.name : 'unknown');
    return false;
  }
}

export function invitationEmail(input: { inviter: string; workspace: string; role: string; url: string }) {
  return renderEmail({
    preheader: `${input.inviter} invited you to ${input.workspace} on Veltri`,
    title: `Join ${input.workspace} on Veltri`,
    paragraphs: [
      `${input.inviter} invited you to collaborate in ${input.workspace} as ${input.role === 'admin' ? 'an admin' : 'a member'}.`,
      'The link works once and expires in 7 days. Use the email address this message was sent to when you sign in.',
    ],
    ctaLabel: 'Accept invitation',
    ctaUrl: input.url,
    footnote: 'You received this because someone invited you to a Veltri workspace. If you weren’t expecting it, you can ignore this email.',
  });
}

export function notificationEmail(input: { title: string; body: string; workspace: string; url: string; ctaLabel: string }) {
  return renderEmail({
    preheader: input.body || input.title,
    title: input.title,
    paragraphs: [input.body || 'Open Veltri to see the details.', `Workspace: ${input.workspace}`],
    ctaLabel: input.ctaLabel,
    ctaUrl: input.url,
    footnote: 'You can change which notifications reach your email in Veltri under Settings, then Preferences.',
  });
}
