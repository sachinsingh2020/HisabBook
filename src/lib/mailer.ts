import nodemailer from "nodemailer";

interface SendInviteEmailParams {
  to: string;
  inviterName: string;
  workspaceName: string;
  inviteUrl: string;
}

export async function sendInviteEmail({
  to,
  inviterName,
  workspaceName,
  inviteUrl,
}: SendInviteEmailParams): Promise<{ sent: boolean; error?: string }> {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const service = process.env.SMTP_SERVICE || "gmail";

  if (!user || !pass) {
    return { sent: false, error: "SMTP credentials not configured." };
  }

  try {
    const transporter = nodemailer.createTransport({
      service,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: `"HisabBook" <${user}>`,
      to,
      subject: `${inviterName} invited you to "${workspaceName}" on HisabBook`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
          <h2 style="color: #0f766e; margin-top: 0;">HisabBook — Family Hisab Invite</h2>
          <p style="font-size: 15px; color: #374151; line-height: 1.6;">
            Namaste! <strong>${inviterName}</strong> ne aapko <strong>"${workspaceName}"</strong> family workspace join karne ke liye invite kiya hai.
          </p>
          <p style="font-size: 14px; color: #4b5563;">
            Join karne ke baad aap sabhi family members ke saath live common fund aur udhaar ka hisab dekh aur manage kar sakenge.
          </p>
          <div style="margin: 24px 0; text-align: center;">
            <a href="${inviteUrl}" style="background-color: #0f766e; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
              Join Workspace
            </a>
          </div>
          <p style="font-size: 12px; color: #6b7280;">
            Agar button kaam na kare to ye link copy karke browser mein kholein:<br/>
            <a href="${inviteUrl}" style="color: #0f766e; word-break: break-all;">${inviteUrl}</a>
          </p>
        </div>
      `,
    });

    return { sent: true };
  } catch (err) {
    console.error("Email send failed:", err);
    return { sent: false, error: err instanceof Error ? err.message : "Failed to send email" };
  }
}
