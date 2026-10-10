const path = require('path');
const dotenv = require('dotenv');
const dns = require('dns');
const nodemailer = require('nodemailer');
const Tenant = require('../models/Tenant');

/**
 * Custom DNS lookup forcing IPv4 resolution to prevent ENETUNREACH errors on cloud platforms without IPv6 (like Render).
 */
const ipv4Lookup = (hostname, options, callback) => {
  if (typeof options === 'function') {
    callback = options;
    options = {};
  }
  return dns.lookup(hostname, { ...options, family: 4 }, callback);
};

/**
 * Get nodemailer transporter using environment variables or automatic Ethereal test account fallback.
 */
const getTransporter = async () => {
  // Ensure fresh environment variables are loaded
  dotenv.config({ path: path.join(__dirname, '../.env') });

  const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim().replace(/^["']|["']$/g, '');
  const portStr = String(process.env.SMTP_PORT || '587').trim().replace(/^["']|["']$/g, '');
  const port = Number(portStr) || 587;
  const user = String(process.env.SMTP_USER || '').trim().replace(/^["']|["']$/g, '');
  // Strip all spaces and quotes from Gmail App Password
  const pass = String(process.env.SMTP_PASS || '').trim().replace(/^["']|["']$/g, '').replace(/\s+/g, '');

  if (user && pass) {
    const isGmail = host.includes('gmail') || user.endsWith('@gmail.com');
    const targetHost = isGmail ? 'smtp.gmail.com' : host;

    // Config A: User specified host & port (e.g. 465 or 587)
    const primaryConfig = {
      host: targetHost,
      port: port,
      secure: port === 465,
      requireTLS: port === 587,
      auth: { user, pass },
      family: 4,
      lookup: ipv4Lookup,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      tls: {
        rejectUnauthorized: false,
        servername: targetHost,
      },
    };

    // Config B: Fallback port 587 (TLS/STARTTLS - most reliable on Render/Cloud)
    const fallbackConfig = {
      host: targetHost,
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user, pass },
      family: 4,
      lookup: ipv4Lookup,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      tls: {
        rejectUnauthorized: false,
        servername: targetHost,
      },
    };

    try {
      const transporterA = nodemailer.createTransport(primaryConfig);
      await transporterA.verify();
      return { transporter: transporterA, isTest: false };
    } catch (errA) {
      console.warn('[EmailService] Primary SMTP verify failed:', errA.message || errA, '- Attempting Port 587 STARTTLS fallback...');
      try {
        const transporterB = nodemailer.createTransport(fallbackConfig);
        await transporterB.verify();
        console.log('[EmailService] ✅ Port 587 STARTTLS fallback succeeded!');
        return { transporter: transporterB, isTest: false };
      } catch (errB) {
        console.error('[EmailService] ❌ Fallback SMTP verify also failed:', errB.message || errB);
        // Return transporterA anyway so sendMail attempts dispatch and logs exact error
        return { transporter: nodemailer.createTransport(primaryConfig), isTest: false };
      }
    }
  }

  // Fallback to Ethereal test account for instant testing preview without requiring credentials
  try {
    const testAccount = await nodemailer.createTestAccount();
    return {
      transporter: nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      }),
      isTest: true,
    };
  } catch (err) {
    console.error('[EmailService] Failed to create test email account:', err.message);
    return { transporter: null, isTest: false };
  }
};

/**
 * Format currency for email template
 */
const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(Number(amount || 0));

/**
 * Dispatch email via HTTP API (Resend, Brevo, SendGrid) to bypass cloud SMTP port blocking (Render free tier blocks ports 25, 465, 587).
 */
const sendEmailViaHTTP = async ({ to, subject, html, text, cafeName }) => {
  const resendKey = String(process.env.RESEND_API_KEY || '').trim().replace(/^["']|["']$/g, '');
  const brevoKey = String(process.env.BREVO_API_KEY || '').trim().replace(/^["']|["']$/g, '');
  const sendgridKey = String(process.env.SENDGRID_API_KEY || '').trim().replace(/^["']|["']$/g, '');

  // 1. Resend HTTP API (Port 443 HTTPS - Free 3,000 emails/mo)
  if (resendKey) {
    console.log(`[EmailService] Dispatching email to ${to} via Resend HTTP API (Port 443)...`);
    const rawFrom = String(process.env.SMTP_FROM || '').trim().replace(/^["']|["']$/g, '');
    const fromAddress = rawFrom || `${cafeName || 'Smart QR Cafe'} <onboarding@resend.dev>`;
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [to],
        subject: subject,
        html: html,
        text: text,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(`Resend API Error (${response.status}): ${data.message || JSON.stringify(data)}`);
    }
    return { success: true, messageId: data.id, provider: 'Resend' };
  }

  // 2. Brevo (Sendinblue) HTTP API (Port 443 HTTPS - Free 300 emails/day)
  if (brevoKey) {
    console.log(`[EmailService] Dispatching email to ${to} via Brevo HTTP API (Port 443)...`);
    const senderEmail = String(process.env.SMTP_USER || 'salesqrcafe@gmail.com').trim().replace(/^["']|["']$/g, '');
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: cafeName || 'Smart QR Cafe', email: senderEmail },
        to: [{ email: to }],
        subject: subject,
        htmlContent: html,
        textContent: text,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(`Brevo API Error (${response.status}): ${data.message || JSON.stringify(data)}`);
    }
    return { success: true, messageId: data.messageId || 'brevo-sent', provider: 'Brevo' };
  }

  // 3. SendGrid HTTP API (Port 443 HTTPS)
  if (sendgridKey) {
    console.log(`[EmailService] Dispatching email to ${to} via SendGrid HTTP API (Port 443)...`);
    const senderEmail = String(process.env.SMTP_USER || 'salesqrcafe@gmail.com').trim().replace(/^["']|["']$/g, '');
    const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${sendgridKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: to }] }],
        from: { email: senderEmail, name: cafeName || 'Smart QR Cafe' },
        subject: subject,
        content: [
          { type: 'text/plain', value: text },
          { type: 'text/html', value: html },
        ],
      }),
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`SendGrid API Error (${response.status}): ${errorText}`);
    }
    return { success: true, messageId: 'sendgrid-' + Date.now(), provider: 'SendGrid' };
  }

  return null; // Return null if no HTTP API key is set (fallback to standard SMTP)
};

/**
 * Send order bill / receipt email to customer
 * @param {Object} order - Order document
 * @param {String} [overrideCafeName] - Optional override cafe name
 */
const sendOrderBillEmail = async (order, overrideCafeName) => {
  try {
    const customerEmail = order.customerEmail || order.email;
    if (!customerEmail || !customerEmail.trim()) {
      console.log('[EmailService] Order has no customerEmail. Bill email skipped. Order ID:', order._id);
      return;
    }

    console.log(`[EmailService] Processing bill email for Order #${String(order._id).slice(-6)} -> Sending to ${customerEmail}...`);

    let cafeName = overrideCafeName;
    if (!cafeName && order.tenantId) {
      const tenant = await Tenant.findById(order.tenantId).select('name').lean();
      if (tenant?.name) {
        cafeName = tenant.name;
      }
    }
    if (!cafeName) {
      cafeName = 'Smart QR Cafe';
    }

    const { transporter, isTest } = await getTransporter();
    if (!transporter) {
      console.log(`[EmailService] Transporter unavailable. Bill email skipped.`);
      return;
    }

    const rawFrom = String(process.env.SMTP_FROM || '').trim().replace(/^["']|["']$/g, '');
    const fromAddress = rawFrom || `"${cafeName}" <${process.env.SMTP_USER || 'salesqrcafe@gmail.com'}>`;
    const orderIdShort = String(order._id).slice(-6).toUpperCase();
    const orderDate = new Date(order.createdAt || Date.now()).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const itemsHtml = (order.items || [])
      .map(
        (item, index) => `
        <tr style="background-color: ${index % 2 === 0 ? '#ffffff' : '#f8fafc'};">
          <td style="padding: 14px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-weight: 600; font-size: 14px;">
            ${item.name}
          </td>
          <td style="padding: 14px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; text-align: center; font-size: 14px;">
            <span style="background: #f1f5f9; padding: 4px 12px; border-radius: 12px; font-weight: 700; color: #0f172a;">${item.quantity}</span>
          </td>
          <td style="padding: 14px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; text-align: right; font-size: 14px;">
            ${formatCurrency(item.price)}
          </td>
          <td style="padding: 14px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; text-align: right; font-weight: 700; font-size: 14px;">
            ${formatCurrency(item.price * item.quantity)}
          </td>
        </tr>
      `
      )
      .join('');

    const itemsText = (order.items || [])
      .map((item) => `- ${item.name} x ${item.quantity} @ ${formatCurrency(item.price)} = ${formatCurrency(item.price * item.quantity)}`)
      .join('\n');

    const paymentMethodLabel =
      order.paymentMethod === 'cod'
        ? 'Cash on Counter'
        : order.paymentMethod === 'upi'
          ? 'UPI Payment'
          : 'Online Payment';

    // Format display payment status to show COMPLETED instead of PENDING when placing an order
    const paymentStatusDisplay = order.paymentStatus === 'paid'
      ? 'COMPLETED'
      : order.paymentMethod === 'cod'
        ? 'COMPLETED (PAY AT COUNTER)'
        : 'COMPLETED';

    const orderStatusDisplay = (order.status || 'CONFIRMED').toUpperCase();

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Order Receipt - ${cafeName}</title>
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f6f3ee; margin: 0; padding: 24px 12px; color: #1f1a16;">
        <div style="max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 12px 32px rgba(31, 26, 22, 0.08); border: 1px solid #eadfce;">
          
          <!-- Top Accent Gradient Bar -->
          <div style="height: 6px; background: linear-gradient(90deg, #ff9a3e 0%, #e96918 50%, #d97706 100%);"></div>

          <!-- Header Card (Warm Light Cafe Banner) -->
          <div style="background: linear-gradient(135deg, #e96918 0%, #ca7a22 100%); padding: 32px 24px; text-align: center; color: #ffffff;">
            <div style="display: inline-block; background: rgba(255, 255, 255, 0.2); border: 1px solid rgba(255, 255, 255, 0.4); padding: 5px 16px; border-radius: 20px; font-size: 11px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase; color: #ffffff; margin-bottom: 12px;">
              ☕ OFFICIAL RECEIPT & TAX INVOICE
            </div>
            <h1 style="margin: 0; font-size: 28px; font-weight: 900; letter-spacing: -0.5px; color: #ffffff;">${cafeName}</h1>
            <p style="margin: 6px 0 0 0; color: #fff3e6; font-size: 14px; font-weight: 500;">Smart QR Table Dining Service</p>
          </div>

          <!-- Content Padding -->
          <div style="padding: 28px 24px;">
            
            <!-- Order Meta Highlights Card -->
            <div style="background: #fffcf8; border: 1px solid #eadfce; border-radius: 16px; padding: 20px; margin-bottom: 24px;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="vertical-align: top; width: 50%;">
                    <p style="margin: 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #8c7a6b; letter-spacing: 0.5px;">ORDER ID</p>
                    <p style="margin: 4px 0 0 0; font-size: 22px; font-weight: 900; color: #1f1a16;">#${orderIdShort}</p>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: #5c4e43; font-weight: 600;">
                      📍 <strong>Table:</strong> Table #${order.tableNumber}
                    </p>
                  </td>
                  <td style="vertical-align: top; width: 50%; text-align: right;">
                    <p style="margin: 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #8c7a6b; letter-spacing: 0.5px;">DATE & TIME</p>
                    <p style="margin: 4px 0 0 0; font-size: 13px; font-weight: 700; color: #1f1a16;">${orderDate}</p>
                    <div style="margin-top: 10px; display: inline-block; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; padding: 5px 14px; border-radius: 12px; font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">
                      ✓ ${orderStatusDisplay}
                    </div>
                  </td>
                </tr>
              </table>
            </div>

            <!-- Customer Info Section -->
            <div style="margin-bottom: 24px;">
              <div style="border-left: 4px solid #e96918; padding-left: 10px; margin-bottom: 12px;">
                <h3 style="margin: 0; font-size: 15px; font-weight: 800; color: #1f1a16;">Customer Details</h3>
              </div>
              <div style="background: #ffffff; border: 1px solid #eadfce; border-radius: 14px; padding: 16px 18px;">
                <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                  <tr>
                    <td style="padding: 6px 0; color: #706254; width: 35%; font-weight: 500;">Customer Name:</td>
                    <td style="padding: 6px 0; color: #1f1a16; font-weight: 700;">${order.customerName}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #706254; font-weight: 500;">Phone Number:</td>
                    <td style="padding: 6px 0; color: #1f1a16; font-weight: 700;">${order.phone}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #706254; font-weight: 500;">Email Address:</td>
                    <td style="padding: 6px 0; color: #d97706; font-weight: 700;">${customerEmail}</td>
                  </tr>
                  ${order.instructions
                    ? `
                  <tr>
                    <td style="padding: 6px 0; color: #706254; font-weight: 500;">Special Instructions:</td>
                    <td style="padding: 6px 0; color: #e96918; font-weight: 700;">"${order.instructions}"</td>
                  </tr>`
                    : ''
                  }
                </table>
              </div>
            </div>

            <!-- Items Table Section -->
            <div style="margin-bottom: 24px;">
              <div style="border-left: 4px solid #e96918; padding-left: 10px; margin-bottom: 12px;">
                <h3 style="margin: 0; font-size: 15px; font-weight: 800; color: #1f1a16;">Ordered Items Summary</h3>
              </div>
              <div style="border: 1px solid #eadfce; border-radius: 14px; overflow: hidden;">
                <table style="width: 100%; border-collapse: collapse;">
                  <thead>
                    <tr style="background: #f7f0e6; color: #1f1a16; border-bottom: 1px solid #eadfce;">
                      <th style="padding: 12px 16px; text-align: left; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">Item</th>
                      <th style="padding: 12px 16px; text-align: center; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">Qty</th>
                      <th style="padding: 12px 16px; text-align: right; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">Price</th>
                      <th style="padding: 12px 16px; text-align: right; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${itemsHtml}
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Grand Total & Payment Card (Warm Light Box) -->
            <div style="background: #fffcf8; border: 1.5px solid #fcd34d; border-radius: 16px; padding: 20px 24px; color: #1f1a16; margin-bottom: 24px; box-shadow: 0 4px 16px rgba(233, 105, 24, 0.06);">
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="padding: 6px 0; color: #706254; font-size: 14px; font-weight: 500;">Payment Method:</td>
                  <td style="padding: 6px 0; text-align: right; font-weight: 700; color: #1f1a16; font-size: 14px;">${paymentMethodLabel}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #706254; font-size: 14px; font-weight: 500;">Payment Status:</td>
                  <td style="padding: 6px 0; text-align: right; font-weight: 800; color: #059669; text-transform: uppercase; font-size: 14px; letter-spacing: 0.5px;">
                    ✓ ${paymentStatusDisplay}
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="border-top: 1px solid #eadfce; padding-top: 12px; margin-top: 12px;"></td>
                </tr>
                <tr>
                  <td style="font-size: 18px; font-weight: 800; color: #1f1a16;">Grand Total:</td>
                  <td style="text-align: right; font-size: 26px; font-weight: 900; color: #e96918;">
                    ${formatCurrency(order.totalPrice)}
                  </td>
                </tr>
              </table>
            </div>

            <!-- Gratitude Footer -->
            <div style="text-align: center; border-top: 1px solid #eadfce; padding-top: 24px; color: #706254; font-size: 13px;">
              <p style="margin: 0; font-size: 15px; font-weight: 800; color: #1f1a16;">Thank you for dining with us! 🍽️</p>
              <p style="margin: 6px 0 0 0; color: #706254; font-weight: 500;">We hope you enjoy your delicious meal at ${cafeName}.</p>
              <div style="margin-top: 18px; font-size: 11px; color: #8c7a6b; font-weight: 500;">
                Powered by Smart QR Cafe Digital Ordering System • ${new Date().getFullYear()}
              </div>
            </div>

          </div>
        </div>
    `;

    const text = `
====================================================
  ${cafeName} - OFFICIAL FOOD ORDER RECEIPT
====================================================
Order ID: #${orderIdShort}
Table: Table #${order.tableNumber}
Date: ${orderDate}
Status: ${orderStatusDisplay}

CUSTOMER DETAILS:
Name: ${order.customerName}
Phone: ${order.phone}
Email: ${customerEmail}
${order.instructions ? `Notes: ${order.instructions}\n` : ''}
ORDER ITEMS:
${itemsText}

----------------------------------------------------
Payment Method: ${paymentMethodLabel}
Payment Status: ${paymentStatusDisplay}
GRAND TOTAL: ${formatCurrency(order.totalPrice)}
====================================================
Thank you for dining with us!
    `;

    const subject = `Food Order Bill #${orderIdShort} - ${cafeName}`;

    // Try HTTP API dispatch first (Resend, Brevo, SendGrid - bypasses Render port 465/587 blocking)
    const httpResult = await sendEmailViaHTTP({
      to: customerEmail,
      subject,
      html,
      text,
      cafeName,
    });

    if (httpResult?.success) {
      console.log(`[EmailService] ✅ Bill email successfully sent to ${customerEmail} via ${httpResult.provider}. Message ID: ${httpResult.messageId}`);
      return;
    }

    const { transporter, isTest } = await getTransporter();
    if (!transporter) {
      console.log(`[EmailService] Transporter unavailable. Bill email skipped.`);
      return;
    }

    const rawFrom = String(process.env.SMTP_FROM || '').trim().replace(/^["']|["']$/g, '');
    const fromAddress = rawFrom || `"${cafeName}" <${process.env.SMTP_USER || 'salesqrcafe@gmail.com'}>`;

    const mailOptions = {
      from: fromAddress,
      to: customerEmail,
      subject,
      text,
      html,
    };

    console.log(`[EmailService] Dispatching email to ${customerEmail} via SMTP...`);
    const info = await transporter.sendMail(mailOptions);

    if (isTest) {
      const previewUrl = nodemailer.getTestMessageUrl(info);
      console.log(`\n======================================================`);
      console.log(`[EmailService] TEST BILL EMAIL SENT TO: ${customerEmail}`);
      console.log(`[EmailService] PREVIEW LIVE EMAIL BILL HERE: ${previewUrl}`);
      console.log(`======================================================\n`);
    } else {
      console.log(`[EmailService] ✅ Bill email successfully sent to ${customerEmail}. Message ID: ${info.messageId}`);
    }
  } catch (error) {
    console.error(`[EmailService] ❌ Failed to send bill email for Order`);
    if (error.code) {
      console.error(`[EmailService] SMTP connection error code: ${error.code}`);
    }
    console.error(`[EmailService] Details:`, error.message || error);
  }
};

/**
 * Send a test email for diagnostics
 */
const sendTestEmail = async (targetEmail) => {
  const user = String(process.env.SMTP_USER || '').trim().replace(/^["']|["']$/g, '');
  const to = targetEmail || user || 'salesqrcafe@gmail.com';
  const subject = 'Smart QR Cafe - Email Test';
  const html = '<h2 style="color:#e96918;">Smart QR Cafe Email Test</h2><p>Your deployment email configuration is working!</p>';
  const text = 'Smart QR Cafe Email Test: Your deployment email configuration is working!';

  // Try HTTP API first
  const httpResult = await sendEmailViaHTTP({ to, subject, html, text, cafeName: 'Smart QR Cafe' });
  if (httpResult?.success) {
    return {
      success: true,
      messageId: httpResult.messageId,
      provider: httpResult.provider,
      to,
      isTest: false,
    };
  }

  const { transporter, isTest } = await getTransporter();
  if (!transporter) {
    throw new Error('Transporter unavailable. Check SMTP environment variables or add RESEND_API_KEY / BREVO_API_KEY.');
  }

  const rawFrom = String(process.env.SMTP_FROM || '').trim().replace(/^["']|["']$/g, '');
  const fromAddress = rawFrom || `"Smart QR Cafe" <${user || 'salesqrcafe@gmail.com'}>`;

  console.log(`[EmailService] Testing SMTP connection to ${to}...`);

  // Verify connection configuration
  await transporter.verify();

  const info = await transporter.sendMail({
    from: fromAddress,
    to,
    subject,
    text,
    html,
  });

  return {
    success: true,
    messageId: info.messageId,
    isTest,
    to,
    previewUrl: isTest ? nodemailer.getTestMessageUrl(info) : null,
  };
};

module.exports = {
  sendOrderBillEmail,
  sendTestEmail,
};
