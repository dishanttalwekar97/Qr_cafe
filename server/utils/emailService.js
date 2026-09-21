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

  const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = String(process.env.SMTP_USER || '').trim();
  // Strip all spaces from Gmail App Password in case copied with spaces (e.g., "abcd efgh ijkl mnop")
  const pass = String(process.env.SMTP_PASS || '').trim().replace(/\s+/g, '');

  if (user && pass) {
    const isGmail = host.includes('gmail') || user.endsWith('@gmail.com');
    const targetHost = isGmail ? 'smtp.gmail.com' : host;
    const isSecure = port === 465;

    const transportConfig = {
      host: targetHost,
      port: port,
      secure: isSecure,
      auth: { user, pass },
      family: 4,
      lookup: ipv4Lookup,
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 20000,
      tls: {
        rejectUnauthorized: false,
        servername: targetHost,
      },
    };

    return {
      transporter: nodemailer.createTransport(transportConfig),
      isTest: false,
    };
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

    const itemsHtml = order.items
      .map(
        (item, index) => `
        <tr style="background-color: ${index % 2 === 0 ? '#ffffff' : '#f8fafc'};">
          <td style="padding: 14px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-weight: 600; font-size: 14px;">
            ${item.name}
          </td>
          <td style="padding: 14px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; text-align: center; font-size: 14px;">
            <span style="background: #f1f5f9; padding: 4px 10px; border-radius: 12px; font-weight: 700; color: #0f172a;">${item.quantity}</span>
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

    const itemsText = order.items
      .map((item) => `- ${item.name} x ${item.quantity} @ ${formatCurrency(item.price)} = ${formatCurrency(item.price * item.quantity)}`)
      .join('\n');

    const paymentMethodLabel =
      order.paymentMethod === 'cod'
        ? 'Cash on Counter'
        : order.paymentMethod === 'upi'
          ? 'UPI Payment'
          : 'Razorpay / Online';

    const isPaid = order.paymentStatus === 'paid';
    const statusBg = isPaid ? '#dcfce7' : '#fef3c7';
    const statusColor = isPaid ? '#15803d' : '#b45309';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Food Order Bill - ${cafeName}</title>
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 24px 12px; color: #1e293b;">
        <div style="max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08); border: 1px solid #e2e8f0;">
          
          <!-- Top Orange Decorative Bar -->
          <div style="height: 6px; background: linear-gradient(90deg, #f97316 0%, #ea580c 50%, #f59e0b 100%);"></div>

          <!-- Header Card -->
          <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 32px 24px; text-align: center; color: #ffffff;">
            <div style="display: inline-block; background: rgba(249, 115, 22, 0.15); border: 1px solid rgba(249, 115, 22, 0.3); padding: 8px 16px; border-radius: 20px; font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: #fb923c; margin-bottom: 12px;">
              ☕ OFFICIAL RECEIPT & TAX INVOICE
            </div>
            <h1 style="margin: 0; font-size: 28px; font-weight: 800; tracking: -0.5px; color: #ffffff;">${cafeName}</h1>
            <p style="margin: 6px 0 0 0; color: #94a3b8; font-size: 14px;">Smart QR Table Dining Service</p>
          </div>

          <!-- Content Padding -->
          <div style="padding: 28px 24px;">
            
            <!-- Order Meta Highlights Card -->
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 20px; margin-bottom: 24px;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="vertical-align: top; width: 50%;">
                    <p style="margin: 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: 0.5px;">ORDER ID</p>
                    <p style="margin: 4px 0 0 0; font-size: 18px; font-weight: 800; color: #0f172a;">#${orderIdShort}</p>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: #475569;">
                      📍 <strong>Table Number:</strong> Table #${order.tableNumber}
                    </p>
                  </td>
                  <td style="vertical-align: top; width: 50%; text-align: right;">
                    <p style="margin: 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: 0.5px;">DATE & TIME</p>
                    <p style="margin: 4px 0 0 0; font-size: 13px; font-weight: 600; color: #1e293b;">${orderDate}</p>
                    <div style="margin-top: 10px; display: inline-block; background: ${statusBg}; color: ${statusColor}; padding: 4px 12px; border-radius: 12px; font-size: 12px; font-weight: 700; text-transform: uppercase;">
                      ${order.status}
                    </div>
                  </td>
                </tr>
              </table>
            </div>

            <!-- Customer Info Section -->
            <div style="margin-bottom: 28px;">
              <div style="border-left: 4px solid #f97316; padding-left: 10px; margin-bottom: 12px;">
                <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #0f172a;">Customer Details</h3>
              </div>
              <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px;">
                <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; width: 35%;">Customer Name:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${order.customerName}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b;">Phone Number:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${order.phone}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b;">Email Address:</td>
                    <td style="padding: 6px 0; color: #2563eb; font-weight: 600;">${customerEmail}</td>
                  </tr>
                  ${order.instructions
        ? `
                  <tr>
                    <td style="padding: 6px 0; color: #64748b;">Special Instructions:</td>
                    <td style="padding: 6px 0; color: #d97706; font-weight: 600;">"${order.instructions}"</td>
                  </tr>`
        : ''
      }
                </table>
              </div>
            </div>

            <!-- Items Table Section -->
            <div style="margin-bottom: 28px;">
              <div style="border-left: 4px solid #f97316; padding-left: 10px; margin-bottom: 12px;">
                <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #0f172a;">Ordered Items Summary</h3>
              </div>
              <div style="border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
                <table style="width: 100%; border-collapse: collapse;">
                  <thead>
                    <tr style="background: #0f172a; color: #ffffff;">
                      <th style="padding: 12px 16px; text-align: left; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Item</th>
                      <th style="padding: 12px 16px; text-align: center; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Qty</th>
                      <th style="padding: 12px 16px; text-align: right; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Price</th>
                      <th style="padding: 12px 16px; text-align: right; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${itemsHtml}
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Grand Total & Payment Card -->
            <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); border-radius: 14px; padding: 22px; color: #ffffff; margin-bottom: 28px; box-shadow: 0 4px 15px rgba(15, 23, 42, 0.15);">
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="padding: 4px 0; color: #94a3b8; font-size: 14px;">Payment Method:</td>
                  <td style="padding: 4px 0; text-align: right; font-weight: 600; color: #ffffff; font-size: 14px;">${paymentMethodLabel}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #94a3b8; font-size: 14px;">Payment Status:</td>
                  <td style="padding: 4px 0; text-align: right; font-weight: 700; color: ${isPaid ? '#4ade80' : '#fbbf24'}; text-transform: uppercase; font-size: 14px;">
                    ${order.paymentStatus}
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="border-top: 1px solid #334155; padding-top: 12px; margin-top: 12px;"></td>
                </tr>
                <tr>
                  <td style="font-size: 18px; font-weight: 800; color: #ffffff;">Grand Total:</td>
                  <td style="text-align: right; font-size: 26px; font-weight: 900; color: #f97316;">
                    ${formatCurrency(order.totalPrice)}
                  </td>
                </tr>
              </table>
            </div>

            <!-- Gratitude Footer -->
            <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 24px; color: #64748b; font-size: 13px;">
              <p style="margin: 0; font-size: 15px; font-weight: 700; color: #0f172a;">Thank you for dining with us! 🍽️</p>
              <p style="margin: 6px 0 0 0; color: #64748b;">We hope you enjoy your delicious meal at ${cafeName}.</p>
              <div style="margin-top: 20px; font-size: 11px; color: #94a3b8;">
                Powered by Smart QR Cafe Digital Ordering System • ${new Date().getFullYear()}
              </div>
            </div>

          </div>
        </div>
      </body>
      </html>
    `;

    const text = `
====================================================
  ${cafeName} - OFFICIAL FOOD ORDER RECEIPT
====================================================
Order ID: #${orderIdShort}
Table: Table #${order.tableNumber}
Date: ${orderDate}
Status: ${order.status}

CUSTOMER DETAILS:
Name: ${order.customerName}
Phone: ${order.phone}
Email: ${customerEmail}
${order.instructions ? `Notes: ${order.instructions}\n` : ''}
ORDER ITEMS:
${itemsText}

----------------------------------------------------
Payment Method: ${paymentMethodLabel}
Payment Status: ${order.paymentStatus}
GRAND TOTAL: ${formatCurrency(order.totalPrice)}
====================================================
Thank you for dining with us!
    `;

    const mailOptions = {
      from: fromAddress,
      to: customerEmail,
      subject: `Food Order Bill #${orderIdShort} - ${cafeName}`,
      text,
      html,
    };

    console.log(`[EmailService] Dispatching email to ${customerEmail}...`);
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
    console.error(`[EmailService] ❌ Failed to send bill email for Order #${orderIdShort}`);
    if (error.code) {
      console.error(`[EmailService] SMTP connection error code: ${error.code}`);
    }
    console.error(`[EmailService] Details:`, error.message || error);
  }
};

module.exports = {
  sendOrderBillEmail,
};
