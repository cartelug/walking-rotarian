// Rules for the Walk with the Walking Rotarian registration form.
// Shared by the /walk/ page build, the browser form and tests/walk.test.mjs.
// The Apps Script in integrations/walk-registrations repeats the same checks on the server.

const clean = (value, max) => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const ticked = value => value === true || value === 'on' || value === 'true' || value === 'yes';

export const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

/** "2026-11-28" -> "Saturday 28 November 2026". Reads the date as written, with no time-zone shift. */
export function walkDateLabel(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS.at(day)} ${d} ${MONTHS.at(m - 1)} ${y}`;
}

/** Today's date in Kampala (UTC+3, no daylight saving) as YYYY-MM-DD. */
export function kampalaToday(now = new Date()) {
  return new Date(now.getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Walks people can still register for: open, and not before today in Kampala. */
export function bookableDates(series, today = kampalaToday()) {
  return (series.dates || []).filter(d => d.status === 'open' && d.date >= today);
}

export const formatUGX = n => 'UGX ' + Number(n).toLocaleString('en-US');

export function amountDue(headcount, minimum) {
  return headcount * minimum;
}

/**
 * Normalise a phone number. Ugandan mobiles in any common form become +2567XXXXXXXX.
 * Other international numbers must start with + and have 10 to 15 digits.
 */
export function normalisePhone(input) {
  const raw = clean(input, 40);
  const digits = raw.replace(/[\s().-]/g, '');
  let m = digits.match(/^(?:\+?256|0)?(7\d{8})$/);
  if (m) return '+256' + m[1];
  m = digits.match(/^\+(\d{10,15})$/);
  if (m && !m[1].startsWith('256')) return '+' + m[1];
  throw new Error('Enter a WhatsApp number such as 0772 123 456 or +256 772 123 456.');
}

export function isReference(ref) {
  return /^WR-\d{4}-\d{3,4}$/.test(String(ref || ''));
}

/** Step 1: who is walking, when, and their consent. Throws an Error with a message people can act on. */
export function registrationDetails(input, series, today = kampalaToday()) {
  const name = clean(input.name, 80);
  if (name.length < 2) throw new Error('Please add your full name.');
  const phone = normalisePhone(input.phone);
  const email = clean(input.email, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error('Check the email address, or leave it empty.');
  const walk = bookableDates(series, today).find(d => d.date === input.date);
  if (!walk) throw new Error('Choose one of the open walk dates.');
  const distance = input.distance === 'short' ? 'short' : 'full';
  const type = input.type === 'group' ? 'group' : 'individual';
  let groupName = '', headcount = 1;
  if (type === 'group') {
    groupName = clean(input.groupName, 100);
    if (!groupName) throw new Error('Add the name of your group or company.');
    headcount = Number(input.headcount);
    const max = series.maxGroupSize || 200;
    if (!Number.isSafeInteger(headcount) || headcount < 2 || headcount > max) throw new Error(`A group is 2 to ${max} walkers. For one person, choose Just me.`);
  }
  if (!ticked(input.consentData)) throw new Error('Please agree to how your details are used for this walk.');
  if (!ticked(input.consentRisk)) throw new Error('Please confirm that you walk at your own risk.');
  const source = {};
  for (const key of ['utm_source','utm_medium','utm_campaign','utm_content']) {
    const value = clean(input[key], 64).replace(/[^\w.-]/g, '');
    if (value) source[key] = value;
  }
  const minimum = series.minimumUGX;
  return { name, phone, email, date: walk.date, dateLabel: walkDateLabel(walk.date), distance, type, groupName, headcount, amountDue: amountDue(headcount, minimum), source };
}

/** Step 2: what was paid, and the MoMo transaction ID that proves it. */
export function paymentDetails(input, { headcount = 1, minimum }) {
  const amount = Number(String(input.amount ?? '').replace(/[,\s]/g, ''));
  const due = amountDue(headcount, minimum);
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Enter the amount you paid in whole shillings.');
  if (amount < due) throw new Error(`The minimum for ${headcount === 1 ? 'one walker' : headcount + ' walkers'} is ${formatUGX(due)}.`);
  if (amount > 100000000) throw new Error('For a gift above UGX 100,000,000, please contact the team directly.');
  const transactionId = clean(input.transactionId, 40).replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z0-9.]{6,30}$/.test(transactionId)) throw new Error('Copy the transaction ID exactly as it appears in your MoMo SMS (letters and numbers).');
  const payerPhone = clean(input.payerPhone, 40) ? normalisePhone(input.payerPhone) : '';
  return { amount, transactionId, payerPhone };
}

/** A calendar file for one walk. Times are Kampala time (UTC+3). */
export function walkCalendar(series, date, reference) {
  const stamp = (iso, hh, mm) => iso.replace(/-/g, '') + 'T' + String(hh - 3).padStart(2, '0') + String(mm).padStart(2, '0') + '00Z';
  const text = s => String(s).replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//The Walking Rotarian//Walk series//EN','BEGIN:VEVENT',
    `UID:${reference || date}@walking-rotarian`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART:${stamp(date, 6, 45)}`, `DTEND:${stamp(date, 11, 30)}`,
    `SUMMARY:${text(series.name)}`,
    `LOCATION:${text(series.meetingPoint)}`,
    `DESCRIPTION:${text(`Check-in ${series.checkInTime}, flag-off ${series.startTime}. ${series.route}, ${series.distanceKm} km.${reference ? ' Your reference: ' + reference + '.' : ''}`)}`,
    'END:VEVENT','END:VCALENDAR'].join('\r\n');
}

/** WhatsApp message used when the online form is not connected yet. */
export function registrationMessage(details, series) {
  return ['Hello Walking Rotarian team,', '', `I would like to join *${series.name}*.`, '',
    `*Name:* ${details.name}`, `*WhatsApp:* ${details.phone}`, ...(details.email ? [`*Email:* ${details.email}`] : []),
    `*Walk:* ${details.dateLabel}`, `*Distance:* ${details.distance === 'short' ? 'Shorter beginner route' : series.distanceKm + ' km'}`,
    ...(details.type === 'group' ? [`*Group:* ${details.groupName} (${details.headcount} walkers)`] : []),
    `*Minimum contribution:* ${formatUGX(details.amountDue)}`, '',
    'Please confirm the official payment details. I have not paid yet.'].join('\n');
}
