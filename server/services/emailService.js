const nodemailer = require('nodemailer');

let cachedTransporter = null;
let cachedConfigKey = '';

function getSmtpConfig() {
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '').trim();
  const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? String(process.env.SMTP_SECURE).toLowerCase() === 'true'
      : port === 465;
  const from = String(process.env.SMTP_FROM || (user ? `GrowSmart <${user}>` : '')).trim();

  return { host, port, secure, user, pass, from };
}

function isSmtpConfigured() {
  const { user, pass } = getSmtpConfig();
  return Boolean(user && pass);
}

function getTransporter() {
  const cfg = getSmtpConfig();
  if (!cfg.user || !cfg.pass) {
    const err = new Error(
      'Real email service is not configured. Please set SMTP_USER and SMTP_PASS in server/.env.'
    );
    err.statusCode = 503;
    throw err;
  }

  const key = `${cfg.host}:${cfg.port}:${cfg.secure}:${cfg.user}`;
  if (!cachedTransporter || cachedConfigKey !== key) {
    cachedTransporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: {
        user: cfg.user,
        pass: cfg.pass
      }
    });
    cachedConfigKey = key;
  }

  return { transporter: cachedTransporter, from: cfg.from };
}

/**
 * Send a 6-digit OTP verification email via configured SMTP provider.
 */
async function sendOtpEmail({ to, otp, purposeLabel = 'Email Verification' }) {
  const { transporter, from } = getTransporter();
  const cfg = getSmtpConfig();

  const subject = `Your GrowSmart Verification Code (${purposeLabel})`;
  const text = [
    `Hi,`,
    ``,
    `Your verification code for ${purposeLabel} on GrowSmart is: ${otp}`,
    ``,
    `This code will expire in 10 minutes. Please do not share it with anyone.`,
    ``,
    `If you did not request this code, you can ignore this email.`,
    ``,
    `Regards,`,
    `GrowSmart Team`
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 20px; background-color: #f8fafc; font-family: Arial, Helvetica, sans-serif; color: #1e293b;">
  <div style="max-width: 520px; margin: 0 auto; padding: 24px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px;">
    <p style="margin: 0 0 12px 0; font-size: 16px; font-weight: 700; color: #0b1528;">GrowSmart</p>
    <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.6; color: #334155;">
      Hi,<br /><br />
      Please use the following 6-digit verification code to complete your <strong>${purposeLabel}</strong>:
    </p>
    <div style="margin: 18px 0; padding: 14px 18px; background-color: #f1f5f9; border-radius: 8px; text-align: center; font-size: 24px; font-weight: 700; letter-spacing: 5px; color: #0f172a;">
      ${otp}
    </div>
    <p style="margin: 0 0 12px 0; font-size: 13px; line-height: 1.5; color: #475569;">
      This code is valid for 10 minutes. For your security, never share this code with anyone.
    </p>
    <p style="margin: 16px 0 0 0; font-size: 12px; color: #64748b;">
      If you did not request this verification, you can safely ignore this message.<br />
      — GrowSmart Team
    </p>
  </div>
</body>
</html>`;

  await transporter.sendMail({
    from,
    replyTo: cfg.user,
    to,
    subject,
    text,
    html
  });
}

/**
 * Send Demat Account Opening / KYC Approval / Credential Reset email to client.
 */
async function sendDematCredentialsEmail({
  to,
  fullName = 'Investor',
  clientCode = '',
  email = '',
  password = '',
  securityPin = '',
  dematDetails = null,
  mustChangePassword = false,
  purpose = 'DEMAT_OPENED'
}) {
  if (!to || !isSmtpConfigured()) {
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  try {
    const { transporter, from } = getTransporter();
    const cfg = getSmtpConfig();
    const loginBase = String(process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/$/, '');
    const loginUrl = `${loginBase}/login`;

    const subject =
      purpose === 'CREDENTIALS_RESET'
        ? 'Your GrowSmart Login Credentials Updated'
        : purpose === 'KYC_APPROVED'
        ? 'Congratulations! Your GrowSmart Demat Account is Active'
        : 'Welcome to GrowSmart — Your Demat Account Details';

    const heading =
      purpose === 'CREDENTIALS_RESET'
        ? 'Account Credentials Updated'
        : purpose === 'KYC_APPROVED'
        ? 'Demat Account Activated'
        : 'Demat Account Opened Successfully';

    const lines = [
      `Hi ${fullName},`,
      '',
      purpose === 'CREDENTIALS_RESET'
        ? 'Your GrowSmart account login credentials have been updated by the Administrator.'
        : purpose === 'KYC_APPROVED'
        ? 'Your KYC verification is complete and your Demat account is now active.'
        : 'Your GrowSmart Demat account has been registered successfully.',
      '',
      clientCode ? `Client ID: ${clientCode}` : '',
      email ? `Login Email: ${email}` : '',
      password ? `Temporary Password: ${password}` : '',
      securityPin ? `Security PIN: ${securityPin}` : '',
      dematDetails?.demat_account_no ? `Demat Account No: ${dematDetails.demat_account_no}` : '',
      dematDetails?.depository ? `Depository: ${dematDetails.depository} (${dematDetails.dp_name || ''})` : '',
      '',
      mustChangePassword ? 'Important: Please change your temporary password immediately after logging in.' : '',
      `Login here: ${loginUrl}`,
      '',
      'Regards,',
      'GrowSmart Desk'
    ].filter(Boolean);

    const rowsHtml = [
      clientCode
        ? `<div style="padding:10px 0;border-bottom:1px solid #e2e8f0;">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#64748b;margin-bottom:3px;">Client ID</div>
            <div style="font-size:14px;font-weight:700;color:#0b1528;font-family:monospace;word-break:break-word;">${clientCode}</div>
           </div>`
        : '',
      email
        ? `<div style="padding:10px 0;border-bottom:1px solid #e2e8f0;">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#64748b;margin-bottom:3px;">Login Email</div>
            <div style="font-size:14px;font-weight:700;color:#0b1528;word-break:break-all;">${email}</div>
           </div>`
        : '',
      password
        ? `<div style="padding:10px 0;border-bottom:1px solid #e2e8f0;">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#64748b;margin-bottom:3px;">Temporary Password</div>
            <div style="font-size:14px;font-weight:700;color:#0d52f4;font-family:monospace;word-break:break-all;">${password}</div>
           </div>`
        : '',
      securityPin
        ? `<div style="padding:10px 0;border-bottom:1px solid #e2e8f0;">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#64748b;margin-bottom:3px;">6-Digit Security PIN</div>
            <div style="font-size:14px;font-weight:700;color:#0d52f4;font-family:monospace;">${securityPin}</div>
           </div>`
        : '',
      dematDetails?.demat_account_no
        ? `<div style="padding:10px 0;border-bottom:1px solid #e2e8f0;">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#64748b;margin-bottom:3px;">Demat A/C No</div>
            <div style="font-size:14px;font-weight:700;color:#059669;font-family:monospace;word-break:break-all;">${dematDetails.demat_account_no}</div>
           </div>`
        : '',
      dematDetails?.depository
        ? `<div style="padding:10px 0 2px 0;">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#64748b;margin-bottom:3px;">Depository / DP</div>
            <div style="font-size:13.5px;font-weight:600;color:#0b1528;line-height:1.4;word-break:break-word;">${dematDetails.depository}${dematDetails.dp_name ? ` · ${dematDetails.dp_name}` : ''}</div>
           </div>`
        : ''
    ]
      .filter(Boolean)
      .join('');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin:0;padding:12px;background-color:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <div style="max-width:540px;margin:0 auto;padding:20px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;box-sizing:border-box;">
    <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#0d52f4;">GrowSmart</p>
    <h2 style="margin:0 0 12px 0;font-size:18px;line-height:1.3;color:#0b1528;">${heading}</h2>
    <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#334155;">
      Hi <strong>${fullName}</strong>,<br />
      ${
        purpose === 'CREDENTIALS_RESET'
          ? 'Your GrowSmart login credentials have been updated by the Administrator.'
          : purpose === 'KYC_APPROVED'
          ? 'Your KYC verification has been approved and your Demat account is now active.'
          : 'Your GrowSmart Demat account has been opened. Please find your account credentials below:'
      }
    </p>
    <div style="margin:16px 0;padding:6px 16px 12px 16px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
      ${rowsHtml}
    </div>
    ${
      mustChangePassword
        ? `<p style="margin:12px 0;padding:10px 12px;background-color:#fffbeb;border:1px solid #fde68a;border-radius:8px;font-size:12.5px;line-height:1.5;color:#92400e;">
            <strong>Security Notice:</strong> Please change your temporary password immediately after your first login.
           </p>`
        : ''
    }
    <div style="margin:20px 0 8px 0;">
      <a href="${loginUrl}" style="display:inline-block;padding:12px 24px;background-color:#0b1528;color:#ffffff;text-decoration:none;font-size:13.5px;font-weight:700;border-radius:8px;">
        Login to Your Account
      </a>
    </div>
    <p style="margin:18px 0 0 0;font-size:12px;line-height:1.5;color:#64748b;">
      If you have any questions, please contact our support desk.<br />
      — GrowSmart Team
    </p>
  </div>
</body>
</html>`;

    await transporter.sendMail({
      from,
      replyTo: cfg.user,
      to,
      subject,
      text: lines.join('\n'),
      html
    });
    return { sent: true };
  } catch (err) {
    console.error('[FINVEXA EMAIL ERROR] sendDematCredentialsEmail:', err.message);
    return { sent: false, error: err.message };
  }
}

module.exports = {
  isSmtpConfigured,
  sendOtpEmail,
  sendDematCredentialsEmail
};
