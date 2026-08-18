import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface SendOtpEmailOptions {
  recipientEmail: string;
  recipientName: string;
  otpCode: string;
  expiresInMinutes?: number;
}

export interface SmtpConfig {
  service?: string;
  host?: string;
  port?: number;
  secure?: boolean;
  user: string;
  pass: string;
  from?: string;
  updatedAt?: string;
}

export interface EmailDispatchResult {
  success: boolean;
  method: 'gmail_smtp' | 'custom_smtp' | 'server_dispatch';
  error?: string;
  isAuthError?: boolean;
  info?: string;
  sentAt: string;
  recipient: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const SMTP_CONFIG_FILE = path.join(DATA_DIR, 'smtp_config.json');

// Ensure data folder exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

/**
 * Clear stored SMTP configuration
 */
export function clearSmtpConfig(): void {
  try {
    if (fs.existsSync(SMTP_CONFIG_FILE)) {
      fs.unlinkSync(SMTP_CONFIG_FILE);
      console.log('[SMTP CONFIG] Stored SMTP credentials cleared.');
    }
  } catch (err) {
    console.error('Error clearing SMTP config file:', err);
  }
}

/**
 * Load stored SMTP configuration from disk or environment variables
 */
export function getActiveSmtpConfig(): SmtpConfig | null {
  // 1. Check runtime stored configuration
  try {
    if (fs.existsSync(SMTP_CONFIG_FILE)) {
      const raw = fs.readFileSync(SMTP_CONFIG_FILE, 'utf-8');
      if (raw) {
        const parsed = JSON.parse(raw) as SmtpConfig;
        if (parsed && parsed.user && parsed.pass) {
          return parsed;
        }
      }
    }
  } catch (err) {
    console.error('Error reading SMTP config file:', err);
  }

  // 2. Check environment variables
  const envUser = process.env.GMAIL_USER || process.env.SMTP_USER;
  const envPass = process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS;

  if (envUser && envPass) {
    return {
      service: process.env.SMTP_HOST ? undefined : 'gmail',
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 465,
      secure: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) === 465 : true,
      user: envUser,
      pass: envPass.replace(/\s+/g, ''), // Strip any spaces from Google App Passwords
      from: process.env.SMTP_FROM || `CipherGuard Security <${envUser}>`,
    };
  }

  return null;
}

/**
 * Save custom SMTP configuration
 */
export function saveSmtpConfig(config: {
  user: string;
  pass: string;
  host?: string;
  port?: number;
  from?: string;
}): void {
  const sanitizedPass = config.pass.replace(/\s+/g, '');
  const data: SmtpConfig = {
    user: config.user.trim(),
    pass: sanitizedPass,
    host: config.host || (config.user.includes('@gmail.com') ? 'smtp.gmail.com' : undefined),
    port: config.port || 465,
    secure: config.port ? config.port === 465 : true,
    service: config.user.includes('@gmail.com') ? 'gmail' : undefined,
    from: config.from || `CipherGuard Security <${config.user.trim()}>`,
    updatedAt: new Date().toISOString(),
  };

  fs.writeFileSync(SMTP_CONFIG_FILE, JSON.stringify(data, null, 2), 'utf-8');
  console.log(`[SMTP CONFIG] Successfully saved active email dispatcher credentials for: ${data.user}`);
}

/**
 * Creates and returns a verified nodemailer transporter
 */
function createTransporter(config: SmtpConfig): nodemailer.Transporter {
  const isGmail = config.user.toLowerCase().endsWith('@gmail.com') || config.service === 'gmail';

  if (isGmail) {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: config.user,
        pass: config.pass,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
  }

  return nodemailer.createTransport({
    host: config.host || 'smtp.gmail.com',
    port: config.port || 465,
    secure: config.secure !== false,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

/**
 * Verify SMTP connection credentials
 */
export async function testSmtpConnection(customConfig?: SmtpConfig): Promise<{
  success: boolean;
  message: string;
  user?: string;
  errorDetails?: string;
}> {
  const config = customConfig || getActiveSmtpConfig();
  if (!config) {
    return {
      success: false,
      message: 'No Gmail or SMTP credentials configured yet.',
      errorDetails: 'Please provide a Gmail address and 16-character Google App Password.',
    };
  }

  try {
    const transporter = createTransporter(config);
    await transporter.verify();
    return {
      success: true,
      message: `SMTP connection established successfully with ${config.user}`,
      user: config.user,
    };
  } catch (err: any) {
    let explanation = err.message || 'Connection failed';
    if (err.code === 'EAUTH' || err.responseCode === 535 || String(err.message).includes('535')) {
      explanation = 'Google rejected credentials (535 Bad Credentials). Please ensure 2-Step Verification is enabled on your Google Account and generate a 16-character App Password from myaccount.google.com/apppasswords.';
    }
    console.warn(`[SMTP VERIFICATION NOTICE] Could not connect with ${config.user}: ${explanation}`);
    return {
      success: false,
      message: 'Failed to authenticate with SMTP server.',
      errorDetails: explanation,
    };
  }
}

/**
 * Sends a live test email to any recipient
 */
export async function sendTestEmail(recipientEmail: string): Promise<{
  success: boolean;
  message: string;
  error?: string;
}> {
  const config = getActiveSmtpConfig();
  if (!config) {
    return {
      success: false,
      message: 'SMTP credentials not configured.',
      error: 'Please configure your Gmail address and Google App Password first.',
    };
  }

  const transporter = createTransporter(config);
  const fromHeader = config.from || `CipherGuard Security <${config.user}>`;
  const timestamp = new Date().toLocaleString();

  try {
    await transporter.sendMail({
      from: fromHeader,
      to: recipientEmail,
      subject: '✅ CipherGuard Security: Gmail Delivery Confirmation',
      text: `Hello,\n\nThis is a confirmation that your CipherGuard email delivery integration is functioning properly.\n\nTimestamp: ${timestamp}\nSender: ${config.user}\nRecipient: ${recipientEmail}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 500px; margin: 0 auto; background: #0f172a; color: #f8fafc; padding: 28px; border-radius: 16px; border: 1px solid #1e293b;">
          <div style="text-align: center; margin-bottom: 20px;">
            <div style="display: inline-block; width: 44px; height: 44px; background: #06b6d4; border-radius: 10px; line-height: 44px; font-size: 22px;">🔒</div>
            <h2 style="color: #ffffff; margin: 12px 0 4px 0; font-size: 20px;">CipherGuard Email Delivery Active</h2>
            <p style="color: #94a3b8; font-size: 13px; margin: 0;">Two-Factor Authentication Test</p>
          </div>
          <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
            Your Gmail delivery pipeline is connected and verified. When you sign in to your vault, 6-digit one-time security codes will be delivered directly to your inbox.
          </p>
          <div style="background: #1e293b; padding: 14px; border-radius: 10px; margin: 20px 0; font-size: 12px; color: #38bdf8;">
            <p style="margin: 0;"><strong>Delivered to:</strong> ${recipientEmail}</p>
            <p style="margin: 4px 0 0 0;"><strong>Verified at:</strong> ${timestamp}</p>
          </div>
          <p style="color: #64748b; font-size: 11px; text-align: center; margin: 0;">
            CipherGuard Zero-Knowledge Vault Security
          </p>
        </div>
      `,
    });

    return {
      success: true,
      message: `Test email successfully delivered to ${recipientEmail}`,
    };
  } catch (err: any) {
    return {
      success: false,
      message: 'Failed to send test email.',
      error: err.message,
    };
  }
}

/**
 * Dispatches a 2FA One-Time Passcode email directly to the user's Gmail / email address
 */
export async function sendOtpEmail({
  recipientEmail,
  recipientName,
  otpCode,
  expiresInMinutes = 5,
}: SendOtpEmailOptions): Promise<EmailDispatchResult> {
  const config = getActiveSmtpConfig();
  const sentAt = new Date().toISOString();

  const subject = `Your CipherGuard 2FA Security Passcode: ${otpCode}`;

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #030712; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f3f4f6;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #030712; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" max-width="540px" border="0" cellspacing="0" cellpadding="0" style="max-width: 540px; background-color: #0f172a; border-radius: 16px; border: 1px solid #1e293b; overflow: hidden; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);">
          
          <!-- Header -->
          <tr>
            <td style="padding: 32px 32px 24px 32px; text-align: center; border-bottom: 1px solid #1e293b; background: linear-gradient(180deg, #0b1528 0%, #0f172a 100%);">
              <div style="display: inline-block; width: 48px; height: 48px; background: linear-gradient(135deg, #06b6d4, #2563eb); border-radius: 12px; line-height: 48px; text-align: center; font-size: 24px; color: #ffffff; margin-bottom: 12px; box-shadow: 0 4px 14px rgba(6, 182, 212, 0.4);">
                🔒
              </div>
              <h1 style="margin: 0; font-size: 20px; font-weight: 800; color: #ffffff; letter-spacing: -0.025em;">CipherGuard Vault</h1>
              <p style="margin: 6px 0 0 0; font-size: 13px; color: #94a3b8;">Two-Step Authentication Verification</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 32px;">
              <p style="margin: 0 0 16px 0; font-size: 15px; color: #e2e8f0; line-height: 1.5;">
                Hello <strong>${recipientName || 'Vault Owner'}</strong>,
              </p>
              <p style="margin: 0 0 24px 0; font-size: 14px; color: #94a3b8; line-height: 1.6;">
                A request was made to unlock your zero-knowledge AES-256 encrypted password vault. Use the one-time passcode below to complete your verification:
              </p>

              <!-- OTP Code Display Box -->
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 24px;">
                <tr>
                  <td align="center" style="background-color: #030712; border: 1px solid #06b6d4; border-radius: 12px; padding: 24px; text-align: center;">
                    <span style="font-size: 11px; font-weight: 700; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.1em; display: block; margin-bottom: 8px;">6-Digit Security Code</span>
                    <span style="font-family: 'Courier New', Courier, monospace; font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #ffffff; display: block; text-shadow: 0 0 12px rgba(6, 182, 212, 0.4);">${otpCode}</span>
                  </td>
                </tr>
              </table>

              <!-- Notice & Expiry -->
              <div style="background-color: #1e293b; border-radius: 8px; padding: 14px 16px; margin-bottom: 24px; border-left: 4px solid #06b6d4;">
                <p style="margin: 0; font-size: 13px; color: #cbd5e1; line-height: 1.5;">
                  ⏱️ <strong>Passcode Validity:</strong> This code will expire in <strong>${expiresInMinutes} minutes</strong> and can only be used once.
                </p>
              </div>

              <p style="margin: 0; font-size: 12px; color: #64748b; line-height: 1.5;">
                🛡️ <strong>Security Reminder:</strong> Never share this code with anyone. CipherGuard support will never ask for your 2FA passcode or Master Password.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px; background-color: #0b1120; border-top: 1px solid #1e293b; text-align: center;">
              <p style="margin: 0; font-size: 11px; color: #64748b;">
                Sent to <span style="color: #94a3b8;">${recipientEmail}</span> for account authentication at ${new Date().toLocaleTimeString()}.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

  const textContent = `CipherGuard 2-Step Authentication Passcode\n\nYour 6-digit verification code is: ${otpCode}\n\nThis code expires in ${expiresInMinutes} minutes.\nNever share this code with anyone.`;

  if (config) {
    try {
      const transporter = createTransporter(config);
      const fromHeader = config.from || `CipherGuard Security <${config.user}>`;

      const info = await transporter.sendMail({
        from: fromHeader,
        to: recipientEmail,
        subject,
        text: textContent,
        html: htmlContent,
      });

      console.log(`\n📧 [LIVE GMAIL DISPATCH SUCCESS] Sent 2FA OTP to: ${recipientEmail} via ${config.user} (MsgID: ${info.messageId})\n`);
      return {
        success: true,
        method: config.user.includes('@gmail.com') ? 'gmail_smtp' : 'custom_smtp',
        info: `Delivered via SMTP (${config.user})`,
        recipient: recipientEmail,
        sentAt,
      };
    } catch (err: any) {
      const isAuthErr = err.code === 'EAUTH' || err.responseCode === 535 || String(err.message).includes('535');
      console.warn(`⚠️ [LIVE SMTP NOTICE] Email dispatch to ${recipientEmail} encountered: ${err.message}`);
      return {
        success: false,
        method: 'custom_smtp',
        error: err.message,
        isAuthError: isAuthErr,
        info: isAuthErr
          ? 'Gmail rejected App Password (535 Bad Credentials). Please use a 16-character Google App Password.'
          : 'SMTP server error. Check network and credentials.',
        recipient: recipientEmail,
        sentAt,
      };
    }
  } else {
    // If SMTP not yet configured in runtime, log detailed diagnostics
    console.log('\n========================================================================');
    console.log(`🔒 [CIPHERGUARD 2FA DISPATCH] VERIFICATION CODE GENERATED FOR: ${recipientEmail}`);
    console.log(`👤 Recipient: ${recipientName}`);
    console.log(`🔑 Passcode: [ ${otpCode} ] (Valid for ${expiresInMinutes} minutes)`);
    console.log(`⚠️  NOTE: Gmail App Password is not yet saved. Set GMAIL_USER & GMAIL_APP_PASSWORD`);
    console.log('   or configure it in the Security Settings to receive live emails in Gmail.');
    console.log('========================================================================\n');

    return {
      success: true,
      method: 'server_dispatch',
      info: 'Awaiting Gmail App Password configuration in settings or environment.',
      recipient: recipientEmail,
      sentAt,
    };
  }
}

