/**
 * Walk with the Walking Rotarian: registration ledger.
 *
 * A Google Apps Script web app bound to a private Google Sheet. The /walk/ page posts
 * here; nothing about registrations is stored on GitHub or on the public website.
 * Setup steps: integrations/walk-registrations/README.md
 *
 * The checks below repeat src/assets/platform/walk-model.js. Keep them in step.
 */

var MINIMUM_UGX = 25000;
var MAX_GROUP = 200;
var HEADERS = ['Reference', 'Created', 'Status', 'Walk date', 'Name', 'WhatsApp', 'Email', 'Distance', 'Type',
  'Group name', 'Headcount', 'Amount due', 'Amount paid', 'MoMo transaction ID', 'Paying phone', 'Payment entered',
  'Source', 'Medium', 'Campaign', 'Content', 'Consent', 'Checked in', 'Notes'];
var COL = {}; HEADERS.forEach(function (h, i) { COL[h] = i + 1; });

// ---- web app -----------------------------------------------------------

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var body = JSON.parse(e.postData.contents);
    if (body.website) return reply({ ok: true, reference: 'WR-0000-000' }); // spam robots fill the hidden field
    if (body.action === 'register') return reply(register(body));
    if (body.action === 'payment') return reply(payment(body));
    return reply({ ok: false, error: 'Unknown request.' });
  } catch (err) {
    return reply({ ok: false, error: err && err.userMessage ? err.userMessage : 'The registration was not saved. Please try again in a minute.' });
  } finally {
    lock.releaseLock();
  }
}

/** GET ?action=counts returns walkers registered per date, for a "places taken" display. No personal data. */
function doGet(e) {
  if (!e || !e.parameter || e.parameter.action !== 'counts') return reply({ ok: true });
  var rows = sheet().getDataRange().getValues().slice(1), counts = {};
  rows.forEach(function (r) {
    if (r[COL['Status'] - 1] === 'Cancelled') return;
    var d = isoDate(r[COL['Walk date'] - 1]);
    counts[d] = (counts[d] || 0) + Number(r[COL['Headcount'] - 1] || 1);
  });
  return reply({ ok: true, counts: counts });
}

// ---- actions -----------------------------------------------------------

function register(b) {
  var name = clean(b.name, 80); if (name.length < 2) fail('Please add your full name.');
  var phone = phoneOf(b.phone);
  var email = clean(b.email, 120); if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail('Check the email address, or leave it empty.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.date))) fail('Choose one of the open walk dates.');
  var type = b.type === 'group' ? 'group' : 'individual';
  var headcount = type === 'group' ? Number(b.headcount) : 1;
  if (type === 'group' && (!clean(b.groupName, 100) || headcount % 1 !== 0 || headcount < 2 || headcount > MAX_GROUP)) fail('Check the group name and the number of walkers.');
  var due = headcount * MINIMUM_UGX;
  var s = b.source || {};
  var ref = nextReference(b.date);
  sheet().appendRow([ref, new Date(), 'Started', b.date, name, phone, email, b.distance === 'short' ? 'Short' : 'Full', type === 'group' ? 'Group' : 'Individual',
    type === 'group' ? clean(b.groupName, 100) : '', headcount, due, '', '', '', '',
    clean(s.utm_source, 64), clean(s.utm_medium, 64), clean(s.utm_campaign, 64), clean(s.utm_content, 64), 'Data + own risk', false, '']);
  if (email) sendStartedEmail(email, name, ref, b.date, due);
  return { ok: true, reference: ref, amountDue: due };
}

function payment(b) {
  var ref = String(b.reference || '');
  if (!/^WR-\d{4}-\d{3,4}$/.test(ref)) fail('That reference is not valid.');
  var phone = phoneOf(b.phone);
  var amount = Number(b.amount);
  var txn = String(b.transactionId || '').replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z0-9.]{6,30}$/.test(txn)) fail('Copy the transaction ID exactly as it appears in your MoMo SMS.');
  var sh = sheet(), values = sh.getDataRange().getValues(), rowIndex = -1;
  for (var i = 1; i < values.length; i++) {
    if (values[i][COL['MoMo transaction ID'] - 1] === txn && values[i][0] !== ref) fail('That transaction ID is already used by another registration. Message the team on WhatsApp if this is a mistake.');
    if (values[i][0] === ref) rowIndex = i;
  }
  if (rowIndex < 0) fail('We could not find that reference. Please register again or message the team.');
  var row = values[rowIndex];
  if (String(row[COL['WhatsApp'] - 1]).replace(/\D/g, '') !== phone.replace(/\D/g, '')) fail('That WhatsApp number does not match the registration.');
  var due = Number(row[COL['Amount due'] - 1]);
  if (amount % 1 !== 0 || amount < due) fail('The minimum for this registration is UGX ' + due.toLocaleString() + '.');
  var r = rowIndex + 1;
  sh.getRange(r, COL['Status']).setValue('Unchecked');
  sh.getRange(r, COL['Amount paid']).setValue(amount);
  sh.getRange(r, COL['MoMo transaction ID']).setValue(txn);
  sh.getRange(r, COL['Paying phone']).setValue(b.payerPhone ? phoneOf(b.payerPhone) : '');
  sh.getRange(r, COL['Payment entered']).setValue(new Date());
  var email = row[COL['Email'] - 1];
  if (email) sendPaidEmail(email, row[COL['Name'] - 1], ref, isoDate(row[COL['Walk date'] - 1]));
  return { ok: true, headcount: row[COL['Headcount'] - 1] };
}

/** Run from the editor (or on a timer): copies the Check tab's result into each row's Status. */
function applyChecks() {
  var sh = sheet(), check = SpreadsheetApp.getActive().getSheetByName('Check');
  var results = {}; check.getRange(2, 1, Math.max(check.getLastRow() - 1, 1), 7).getValues().forEach(function (r) { if (r[0]) results[r[0]] = r[6]; });
  var values = sh.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    var st = values[i][COL['Status'] - 1], res = results[values[i][0]];
    if (!res || st === 'Cancelled' || st === 'Started' || res === 'No ID yet') continue;
    if (res !== st) sh.getRange(i + 1, COL['Status']).setValue(res);
  }
}

// ---- one-time setup ------------------------------------------------------

/** Run once from the Apps Script editor. Creates the tabs, headers and formulas. Safe to run again. */
function setup() {
  var ss = SpreadsheetApp.getActive();
  var reg = ss.getSheetByName('Registrations') || ss.insertSheet('Registrations');
  reg.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
  reg.setFrozenRows(1);
  reg.getRange(2, COL['Checked in'], 2000, 1).insertCheckboxes();
  reg.getRange(2, COL['MoMo transaction ID'], 2000, 1).setNumberFormat('@');
  reg.getRange(2, COL['Walk date'], 2000, 1).setNumberFormat('@');
  reg.getRange(2, COL['WhatsApp'], 2000, 1).setNumberFormat('@'); // keeps +256 numbers as text
  reg.getRange(2, COL['Paying phone'], 2000, 1).setNumberFormat('@');

  var st = ss.getSheetByName('Statement') || ss.insertSheet('Statement');
  st.getRange(1, 1, 1, 5).setValues([['Transaction ID', 'Date and time', 'Amount (UGX)', 'Sender phone', 'Sender name']]).setFontWeight('bold');
  st.setFrozenRows(1);
  st.getRange(2, 1, 5000, 1).setNumberFormat('@');

  var ck = ss.getSheetByName('Check') || ss.insertSheet('Check');
  ck.clear();
  ck.getRange(1, 1, 1, 7).setValues([['Reference', 'Walk date', 'Name', 'Amount due', 'MoMo transaction ID', 'On statement (UGX)', 'Result']]).setFontWeight('bold');
  ck.setFrozenRows(1);
  ck.getRange('A2').setFormula('=IFERROR(FILTER({Registrations!A2:A, Registrations!D2:D, Registrations!E2:E, Registrations!L2:L, Registrations!N2:N}, Registrations!A2:A<>"", Registrations!C2:C<>"Cancelled"), "")');
  ck.getRange('F2').setFormula('=ARRAYFORMULA(IF(E2:E="", "", IFERROR(VLOOKUP(TO_TEXT(E2:E), {ARRAYFORMULA(TO_TEXT(Statement!A2:A)), Statement!C2:C}, 2, FALSE), "")))');
  ck.getRange('G2').setFormula('=ARRAYFORMULA(IF(A2:A="", "", IF(E2:E="", "No ID yet", IF(COUNTIF(E2:E, E2:E)>1, "Duplicate", IF(F2:F="", "Not found", IF(F2:F<D2:D, "Amount short", "Verified"))))))');

  var db = ss.getSheetByName('Dashboard') || ss.insertSheet('Dashboard');
  db.clear();
  db.getRange('A1').setValue('Verified walkers and money per walk').setFontWeight('bold');
  db.getRange('A2').setFormula('=QUERY(Registrations!A:W, "select D, sum(K), sum(M) where C = \'Verified\' or C = \'Checked in\' group by D label D \'Walk date\', sum(K) \'Walkers\', sum(M) \'Verified UGX\'", 1)');
  db.getRange('E1').setValue('Settlement split').setFontWeight('bold');
  db.getRange('E2:F4').setValues([['Verified UGX', '=SUMIFS(Registrations!M:M, Registrations!C:C, "Verified")'], ['Campaign 75%', '=F2*0.75'], ['Walk team 25%', '=F2*0.25']]);
  db.getRange('E6').setValue('Registrations by source').setFontWeight('bold');
  db.getRange('E7').setFormula('=QUERY(Registrations!A:W, "select Q, count(A), sum(K) where A is not null group by Q label Q \'Source\', count(A) \'Registrations\', sum(K) \'Walkers\'", 1)');
}

// ---- helpers ---------------------------------------------------------------

function sheet() { return SpreadsheetApp.getActive().getSheetByName('Registrations'); }
function reply(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function fail(message) { var e = new Error(message); e.userMessage = message; throw e; }
function clean(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).replace(/^[=+\-@]/, "'$&"); }
function isoDate(v) { return v instanceof Date ? Utilities.formatDate(v, 'Africa/Kampala', 'yyyy-MM-dd') : String(v); }

function phoneOf(v) {
  var d = String(v || '').replace(/[\s().-]/g, '');
  var m = d.match(/^(?:\+?256|0)?(7\d{8})$/); if (m) return '+256' + m[1];
  m = d.match(/^\+(\d{10,15})$/); if (m && m[1].indexOf('256') !== 0) return '+' + m[1];
  fail('Enter a WhatsApp number such as 0772 123 456.');
}

function nextReference(date) {
  var mmdd = String(date).slice(5, 7) + String(date).slice(8, 10);
  var n = sheet().getDataRange().getValues().filter(function (r) { return String(r[0]).indexOf('WR-' + mmdd + '-') === 0; }).length + 1;
  return 'WR-' + mmdd + '-' + ('00' + n).slice(-3);
}

// ---- emails (sent from the Google account that owns the script) ------------

function pageUrl(ref) { return PropertiesService.getScriptProperties().getProperty('PAGE_URL') + '?ref=' + encodeURIComponent(ref) + '#register'; }

function sendStartedEmail(to, name, ref, date, due) {
  var props = PropertiesService.getScriptProperties();
  var code = props.getProperty('MOMO_CODE'), account = props.getProperty('MOMO_ACCOUNT');
  MailApp.sendEmail(to, 'Your walk reference ' + ref, [
    'Hello ' + name + ',', '',
    'Thank you for registering for Walk with the Walking Rotarian on ' + date + '.',
    'Your reference: ' + ref, 'Minimum contribution: UGX ' + due.toLocaleString(), '',
    code ? 'Pay to the official campaign account: merchant code ' + code + ', account name ' + account + '. Never pay a personal number.' : 'The team will send the official payment details on WhatsApp.',
    '', 'After paying, enter your MoMo transaction ID here: ' + pageUrl(ref), '',
    'Registration closes at 8 pm on the Friday before the walk.', '', 'The Walking Rotarian team'
  ].join('\n'));
}

function sendPaidEmail(to, name, ref, date) {
  MailApp.sendEmail(to, 'Payment received for ' + ref, [
    'Hello ' + name + ',', '',
    'We have your transaction ID for the walk on ' + date + ' (reference ' + ref + ').',
    'We match it with the campaign MoMo statement before the walk. If anything does not match, we will message you on WhatsApp.', '',
    'Check-in is at 6:45 am at Shell Kira. Bring water, a hat and comfortable shoes.', '', 'The Walking Rotarian team'
  ].join('\n'));
}
