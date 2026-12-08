const https = require('https');
const querystring = require('querystring');

// Normalize Sri Lankan and international phone numbers to digits with country code
// e.g. "0771234567" -> "94771234567", "+94 77 123 4567" -> "94771234567"
const normalizePhone = raw => {
  if (!raw) return '';
  let digits = String(raw).replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) {
    digits = digits.slice(1);
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 10) {
    digits = `94${digits.slice(1)}`;
  } else if (digits.length === 9 && digits.startsWith('7')) {
    digits = `94${digits}`;
  }
  return digits;
};

const isPlaceholderPhone = phone => {
  const digits = String(phone || '').replace(/\D/g, '');
  return !digits || digits.length < 9 || /^0+$/.test(digits);
};

const postRequest = (urlStr, body, headers = {}) =>
  new Promise((resolve, reject) => {
    const parsed = new URL(urlStr);
    const payload = typeof body === 'string' ? body : JSON.stringify(body);
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: `${parsed.pathname}${parsed.search}`,
        method: 'POST',
        headers: {
          'Content-Length': Buffer.byteLength(payload),
          ...headers,
        },
        timeout: 10000,
      },
      res => {
        let data = '';
        res.on('data', chunk => {
          data += chunk;
        });
        res.on('end', () => {
          resolve({ statusCode: res.statusCode, body: data });
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('SMS gateway request timed out'));
    });
    req.write(payload);
    req.end();
  });

const sendViaNotifyLk = async (to, message) => {
  const userId = process.env.NOTIFY_LK_USER_ID;
  const apiKey = process.env.NOTIFY_LK_API_KEY;
  const senderId = process.env.NOTIFY_LK_SENDER_ID || 'NotifyDEMO';
  if (!userId || !apiKey) {
    throw new Error('NOTIFY_LK_USER_ID and NOTIFY_LK_API_KEY are required for notify.lk');
  }
  const form = querystring.stringify({
    user_id: userId,
    api_key: apiKey,
    sender_id: senderId,
    to,
    message,
  });
  const res = await postRequest('https://app.notify.lk/api/v1/send', form, {
    'Content-Type': 'application/x-www-form-urlencoded',
  });
  if (res.statusCode < 200 || res.statusCode >= 300) {
    throw new Error(`Notify.lk error (${res.statusCode}): ${res.body}`);
  }
  return { sent: true, provider: 'notifylk', to, response: res.body };
};

const sendViaTextLk = async (to, message) => {
  const apiToken = process.env.TEXT_LK_API_TOKEN;
  const senderId = process.env.TEXT_LK_SENDER_ID || 'TextLKDemo';
  if (!apiToken) {
    throw new Error('TEXT_LK_API_TOKEN is required for text.lk');
  }
  const res = await postRequest(
    'https://app.text.lk/api/v3/sms/send',
    {
      recipient: to,
      sender_id: senderId,
      type: 'plain',
      message,
    },
    {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }
  );
  if (res.statusCode < 200 || res.statusCode >= 300) {
    throw new Error(`Text.lk error (${res.statusCode}): ${res.body}`);
  }
  return { sent: true, provider: 'textlk', to, response: res.body };
};

const sendViaTwilio = async (to, message) => {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) {
    throw new Error('TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER are required');
  }
  const form = querystring.stringify({
    To: `+${to}`,
    From: from,
    Body: message,
  });
  const auth = Buffer.from(`${sid}:${token}`).toString('base64');
  const res = await postRequest(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    form,
    {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    }
  );
  if (res.statusCode < 200 || res.statusCode >= 300) {
    throw new Error(`Twilio error (${res.statusCode}): ${res.body}`);
  }
  return { sent: true, provider: 'twilio', to: `+${to}`, response: res.body };
};

const detectProvider = () => {
  const explicit = (process.env.SMS_PROVIDER || '').trim().toLowerCase();
  if (explicit) return explicit;
  if (process.env.NOTIFY_LK_USER_ID && process.env.NOTIFY_LK_API_KEY) return 'notifylk';
  if (process.env.TEXT_LK_API_TOKEN) return 'textlk';
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) return 'twilio';
  return 'console';
};

const sendSMS = async ({ to, message }) => {
  if (isPlaceholderPhone(to)) {
    return { sent: false, skipped: true, reason: 'No valid recipient phone number' };
  }
  const normalized = normalizePhone(to);
  if (!normalized) {
    return { sent: false, skipped: true, reason: 'Invalid phone number format' };
  }

  const provider = detectProvider();

  try {
    if (provider === 'notifylk') return await sendViaNotifyLk(normalized, message);
    if (provider === 'textlk') return await sendViaTextLk(normalized, message);
    if (provider === 'twilio') return await sendViaTwilio(normalized, message);

    // Console fallback when no SMS gateway credentials are configured yet.
    console.log(`\n[SMS PREVIEW -> +${normalized}]\n${message}\n`);
    return { sent: false, provider: 'console', to: `+${normalized}`, preview: message };
  } catch (err) {
    console.error(`[SMS ERROR (${provider}) -> +${normalized}]:`, err.message);
    return { sent: false, provider, to: `+${normalized}`, error: err.message };
  }
};

const buildTicketSmsMessage = ({
  movieTitle,
  cinemaName,
  date,
  startAt,
  seatLabels,
  bookingRef,
  ticketUrl,
}) => {
  const dateStr = date ? new Date(date).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }) : '';
  const seatsStr = Array.isArray(seatLabels) && seatLabels.length ? seatLabels.join(', ') : '';
  const parts = [
    'Sky Lights Cinema - Booking Confirmed!',
    movieTitle ? `Movie: ${movieTitle}` : null,
    cinemaName ? `Cinema: ${cinemaName}` : null,
    dateStr || startAt ? `Show: ${[dateStr, startAt].filter(Boolean).join(' at ')}` : null,
    seatsStr ? `Seats: ${seatsStr}` : null,
    bookingRef ? `Ref: ${bookingRef}` : null,
    ticketUrl ? `E-Ticket: ${ticketUrl}` : null,
  ].filter(Boolean);
  return parts.join('\n');
};

module.exports = {
  normalizePhone,
  isPlaceholderPhone,
  sendSMS,
  buildTicketSmsMessage,
};
