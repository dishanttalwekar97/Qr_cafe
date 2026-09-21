const Campaign = require('../models/Campaign');
const CampaignRecipient = require('../models/CampaignRecipient');
const Customer = require('../models/Customer');
const Tenant = require('../models/Tenant');
const nodemailer = require('nodemailer');
const path = require('path');
const dotenv = require('dotenv');
const dns = require('dns');

dotenv.config({ path: path.join(__dirname, '../.env') });

const ipv4Lookup = (hostname, options, callback) => {
  if (typeof options === 'function') {
    callback = options;
    options = {};
  }
  return dns.lookup(hostname, { ...options, family: 4 }, callback);
};

const getTransporter = async () => {
  dotenv.config({ path: path.join(__dirname, '../.env') });

  const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = String(process.env.SMTP_USER || '').trim();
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
    console.error('[CampaignWorker] Failed to create test email account:', err.message);
    return { transporter: null, isTest: false };
  }
};

const replaceVariables = (text, vars) => {
  let result = String(text || '');
  for (const [key, val] of Object.entries(vars)) {
    const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'gi');
    result = result.replace(regex, String(val ?? ''));
  }
  return result;
};

const formatCurrency = (amount) => `₹${Number(amount || 0).toFixed(2)}`;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let isProcessing = false;

const processCampaignQueue = async () => {
  if (isProcessing) return;
  isProcessing = true;

  try {
    const now = new Date();
    // Find scheduled campaigns that are ready
    const scheduledReady = await Campaign.find({
      status: 'SCHEDULED',
      scheduledAt: { $lte: now },
    });

    for (const campaign of scheduledReady) {
      campaign.status = 'QUEUED';
      await campaign.save();
    }

    // Find campaigns queued or sending
    const activeCampaigns = await Campaign.find({
      status: { $in: ['QUEUED', 'SENDING'] },
    });

    if (!activeCampaigns.length) {
      isProcessing = false;
      return;
    }

    const { transporter, isTest } = await getTransporter();
    if (!transporter) {
      isProcessing = false;
      return;
    }

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

    for (const campaign of activeCampaigns) {
      // Re-verify current campaign status in case it was cancelled
      const currentCampaign = await Campaign.findById(campaign._id);
      if (!currentCampaign || ['CANCELLED', 'COMPLETED', 'FAILED'].includes(currentCampaign.status)) {
        continue;
      }

      if (currentCampaign.status === 'QUEUED') {
        currentCampaign.status = 'SENDING';
        await currentCampaign.save();
      }

      const tenant = await Tenant.findById(currentCampaign.tenantId).select('name').lean();
      const cafeName = tenant?.name || 'Smart QR Cafe';
      const fromAddress = process.env.SMTP_FROM || `"${cafeName}" <salesqrcafe@gmail.com>`;

      // Get PENDING recipients in batches of 20
      const recipients = await CampaignRecipient.find({
        campaignId: currentCampaign._id,
        status: 'PENDING',
      }).limit(20);

      if (!recipients.length) {
        // All recipients processed
        const [sent, failed, skipped] = await Promise.all([
          CampaignRecipient.countDocuments({ campaignId: currentCampaign._id, status: 'SENT' }),
          CampaignRecipient.countDocuments({ campaignId: currentCampaign._id, status: 'FAILED' }),
          CampaignRecipient.countDocuments({ campaignId: currentCampaign._id, status: 'SKIPPED' }),
        ]);

        currentCampaign.sentCount = sent;
        currentCampaign.failedCount = failed;
        currentCampaign.skippedCount = skipped;
        currentCampaign.status =
          failed > 0 && sent > 0
            ? 'PARTIALLY_COMPLETED'
            : failed > 0 && sent === 0
              ? 'FAILED'
              : 'COMPLETED';

        await currentCampaign.save();
        console.log(`[CampaignWorker] Campaign "${currentCampaign.name}" (${currentCampaign._id}) finished. Sent: ${sent}, Failed: ${failed}, Skipped: ${skipped}`);
        continue;
      }

      for (const recipient of recipients) {
        // Double check cancellation
        const check = await Campaign.findById(currentCampaign._id).select('status').lean();
        if (check?.status === 'CANCELLED') break;

        // Check if customer opted out of marketing
        const customer = await Customer.findOne({
          tenantId: currentCampaign.tenantId,
          email: recipient.email,
        }).select('marketingOptIn name').lean();

        if (customer && customer.marketingOptIn === false) {
          recipient.status = 'SKIPPED';
          recipient.errorMessage = 'Customer unsubscribed from marketing emails';
          await recipient.save();
          currentCampaign.skippedCount += 1;
          await currentCampaign.save();
          continue;
        }

        const discountFormatted =
          currentCampaign.discountType === 'percentage'
            ? `${currentCampaign.discountValue}%`
            : formatCurrency(currentCampaign.discountValue);

        const validUntilFormatted = currentCampaign.endDate
          ? new Date(currentCampaign.endDate).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
          : 'Limited Period';

        const variables = {
          customer_name: recipient.customerName || customer?.name || 'Valued Guest',
          cafe_name: cafeName,
          offer_title: currentCampaign.offerTitle,
          discount: discountFormatted,
          coupon_code: currentCampaign.couponCode || 'PROMO',
          valid_until: validUntilFormatted,
        };

        const personalizedSubject = replaceVariables(currentCampaign.subject, variables);
        const personalizedBody = replaceVariables(currentCampaign.emailBody, variables);

        const unsubscribeUrl = `${frontendUrl}/unsubscribe?tenantId=${currentCampaign.tenantId}&email=${encodeURIComponent(recipient.email)}`;

        const html = `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>${personalizedSubject}</title>
          </head>
          <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px 12px; color: #1e293b;">
            <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08); border: 1px solid #e2e8f0;">
              
              <!-- Brand Accent Bar -->
              <div style="height: 6px; background: linear-gradient(90deg, #ea580c 0%, #f97316 50%, #eab308 100%);"></div>

              <!-- Header Card -->
              <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 32px 24px; text-align: center; color: #ffffff;">
                <div style="display: inline-block; background: rgba(249, 115, 22, 0.2); border: 1px solid rgba(249, 115, 22, 0.4); padding: 6px 14px; border-radius: 20px; font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: #fdba74; margin-bottom: 12px;">
                  🎁 SPECIAL PROMOTIONAL OFFER
                </div>
                <h1 style="margin: 0; font-size: 26px; font-weight: 800; color: #ffffff;">${cafeName}</h1>
              </div>

              <!-- Email Main Body -->
              <div style="padding: 30px 24px; line-height: 1.6; font-size: 15px; color: #334155;">
                ${personalizedBody}

                <!-- Offer Banner Box -->
                <div style="margin: 28px 0; background: linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%); border: 2px dashed #f97316; border-radius: 14px; padding: 20px; text-align: center;">
                  <p style="margin: 0; font-size: 13px; font-weight: 700; text-transform: uppercase; color: #ea580c; letter-spacing: 1px;">EXCLUSIVE DISCOUNT</p>
                  <h2 style="margin: 6px 0; font-size: 24px; font-weight: 900; color: #9a3412;">${currentCampaign.offerTitle}</h2>
                  
                  ${currentCampaign.couponCode
            ? `
                  <div style="margin-top: 14px;">
                    <span style="display: inline-block; background: #0f172a; color: #ffffff; padding: 10px 20px; border-radius: 8px; font-size: 18px; font-weight: 800; letter-spacing: 2px; border: 1px solid #334155;">
                      ${currentCampaign.couponCode}
                    </span>
                    <p style="margin: 6px 0 0 0; font-size: 12px; color: #7c2d12;">Use this coupon code at checkout</p>
                  </div>`
            : ''
          }

                  <p style="margin: 14px 0 0 0; font-size: 12px; font-weight: 600; color: #9a3412;">
                    Offer valid until: <strong>${validUntilFormatted}</strong>
                  </p>
                </div>
              </div>

              <!-- Footer with Unsubscribe -->
              <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 20px 24px; text-align: center; font-size: 12px; color: #64748b;">
                <p style="margin: 0 0 8px 0;">Sent with ❤️ by <strong>${cafeName}</strong></p>
                <p style="margin: 0;">
                  Don't want to receive promotional offers? 
                  <a href="${unsubscribeUrl}" target="_blank" style="color: #ea580c; text-decoration: underline;">Unsubscribe from marketing emails</a>.
                </p>
              </div>

            </div>
          </body>
          </html>
        `;

        try {
          const mailOptions = {
            from: fromAddress,
            to: recipient.email,
            subject: personalizedSubject,
            html,
          };

          const info = await transporter.sendMail(mailOptions);
          recipient.status = 'SENT';
          recipient.sentAt = new Date();
          await recipient.save();

          currentCampaign.sentCount += 1;
          await currentCampaign.save();

          if (isTest) {
            console.log(`[CampaignWorker] Test email sent to ${recipient.email}. Preview: ${nodemailer.getTestMessageUrl(info)}`);
          }
        } catch (err) {
          recipient.status = 'FAILED';
          recipient.failedAt = new Date();
          recipient.errorMessage = String(err.message || err).slice(0, 300);
          await recipient.save();

          currentCampaign.failedCount += 1;
          await currentCampaign.save();
        }

        // Rate limit delay between emails
        await delay(200);
      }
    }
  } catch (err) {
    console.error('[CampaignWorker] Error processing campaign queue:', err);
  } finally {
    isProcessing = false;
  }
};

const startCampaignWorker = () => {
  console.log('🚀 Marketing Campaign Worker initialized.');
  setInterval(processCampaignQueue, 20000); // Check queue every 20 seconds
};

module.exports = {
  processCampaignQueue,
  startCampaignWorker,
};
