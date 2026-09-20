/**
 * Generates personalized marketing email copy based on campaign details and requested tone.
 * Can be powered by Gemini API or fallback rule-based copy engine.
 */
const generateCampaignEmailContent = async ({
  offerTitle = '',
  discountType = 'percentage',
  discountValue = 0,
  couponCode = '',
  targetAudience = 'All Customers',
  tone = 'friendly',
  cafeName = 'Smart QR Cafe',
}) => {
  const discountStr = discountType === 'percentage' ? `${discountValue}%` : `₹${discountValue}`;
  const couponStr = couponCode ? couponCode.trim().toUpperCase() : '';

  let subject = '';
  let heading = '';
  let body = '';
  let cta = '';

  switch (tone) {
    case 'exciting':
      subject = `🎉 {{customer_name}}, special ${discountStr} OFF at {{cafe_name}}!`;
      heading = `Exclusive Offer Just For You! 🚀`;
      body = `<p>Hi <strong>{{customer_name}}</strong>,</p>
<p>Get ready for a treat! We're thrilled to share an exclusive reward with you at <strong>{{cafe_name}}</strong>.</p>
<p>Enjoy an incredible <strong>${discountStr} OFF</strong> on your next visit with our offer: <strong>{{offer_title}}</strong>!</p>
${
  couponStr
    ? `<p>Simply use coupon code: <strong style="color: #ea580c; background: #fff7ed; padding: 4px 8px; border-radius: 4px;">{{coupon_code}}</strong> at checkout.</p>`
    : ''
}
<p>Hurry! This exciting offer is valid until <strong>{{valid_until}}</strong>. Don't miss out on your favorite food & beverages!</p>`;
      cta = `Claim My ${discountStr} OFF`;
      break;

    case 'professional':
      subject = `An Exclusive Offer for {{customer_name}} from {{cafe_name}}`;
      heading = `A Special Customer Courtesy`;
      body = `<p>Dear <strong>{{customer_name}}</strong>,</p>
<p>Thank you for choosing <strong>{{cafe_name}}</strong>. As a token of our appreciation for your valued patronage, we are pleased to present you with a special offer.</p>
<p>Please accept <strong>${discountStr} OFF</strong> on your upcoming order for <strong>{{offer_title}}</strong>.</p>
${
  couponStr
    ? `<p>You may redeem this offer using coupon code <strong>{{coupon_code}}</strong> during your next checkout.</p>`
    : ''
}
<p>This promotional courtesy is valid through <strong>{{valid_until}}</strong>. We look forward to serving you again soon.</p>
<p>Warm regards,<br>The Management Team at <strong>{{cafe_name}}</strong></p>`;
      cta = `Redeem Offer`;
      break;

    case 'short':
      subject = `⚡ {{customer_name}}, ${discountStr} OFF your next order!`;
      heading = `${discountStr} OFF at {{cafe_name}}!`;
      body = `<p>Hi <strong>{{customer_name}}</strong>,</p>
<p>Here's a quick treat: <strong>${discountStr} OFF</strong> on <strong>{{offer_title}}</strong> at <strong>{{cafe_name}}</strong>!</p>
${couponStr ? `<p>Use code: <strong>{{coupon_code}}</strong></p>` : ''}
<p>Valid until <strong>{{valid_until}}</strong>. See you soon!</p>`;
      cta = `Order & Save`;
      break;

    case 'friendly':
    default:
      subject = `Hey {{customer_name}}, we have a treat for you at {{cafe_name}}! ☕`;
      heading = `We Miss You at {{cafe_name}}!`;
      body = `<p>Hi <strong>{{customer_name}}</strong>,</p>
<p>We hope you're having a wonderful day! It's always a pleasure serving you at <strong>{{cafe_name}}</strong>.</p>
<p>To make your next visit extra delightful, we're giving you <strong>${discountStr} OFF</strong> on <strong>{{offer_title}}</strong>!</p>
${
  couponStr
    ? `<p>Use coupon code <strong style="color: #ea580c;">{{coupon_code}}</strong> when placing your order.</p>`
    : ''
}
<p>This special offer is valid until <strong>{{valid_until}}</strong>. Grab your favorite meal and enjoy!</p>`;
      cta = `Enjoy Offer`;
      break;
  }

  return {
    subject,
    heading,
    body,
    cta,
  };
};

module.exports = {
  generateCampaignEmailContent,
};
