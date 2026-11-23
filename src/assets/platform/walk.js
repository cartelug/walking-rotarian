import {registrationDetails,paymentDetails,registrationMessage,walkCalendar,bookableDates,kampalaToday,amountDue,formatUGX,isReference,normalisePhone} from './walk-model.js';

const STORE = 'wr.walk.registration', SOURCE = 'wr.walk.source';
const read = (store, key) => { try { return JSON.parse(store.getItem(key) || 'null'); } catch { return null; } };
const write = (store, key, value) => { try { store.setItem(key, JSON.stringify(value)); } catch {} };

// Meta Pixel and other trackers are optional. They only run if the page has loaded one.
const track = (event, data) => { try { window.fbq?.('track', event, data); } catch {} document.dispatchEvent(new CustomEvent('wr:walk', {detail: {event, ...data}})); };

async function post(endpoint, body) {
  // text/plain keeps this a simple request, which Google Apps Script web apps accept from any site.
  const response = await fetch(endpoint, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(body)});
  let data; try { data = await response.json(); } catch { throw new Error('The registration service did not answer clearly. Please try again.'); }
  if (!data.ok) throw new Error(data.error || 'The registration was not saved. Please try again.');
  return data;
}

export function bindWalk() {
  const root = document.querySelector('[data-walk]'); if (!root) return;
  const seriesEl = document.getElementById('walk-series'); if (!seriesEl) return;
  const series = JSON.parse(seriesEl.textContent);
  const form = root.querySelector('[data-walk-form]'); if (!form) return;
  const f = form.elements, endpoint = root.dataset.endpoint, paymentReady = root.dataset.paymentReady === 'true';
  const pay = root.querySelector('[data-walk-pay]'), payForm = root.querySelector('[data-walk-payment]'), done = root.querySelector('[data-walk-done]'), sent = root.querySelector('[data-walk-sent]');
  const error = root.querySelector('[data-walk-error]'), payError = root.querySelector('[data-walk-pay-error]'), status = root.querySelector('[data-walk-status]');
  const submit = root.querySelector('[data-walk-submit]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  let current = read(localStorage, STORE);

  // Remember where the visitor came from (ad, flyer, WhatsApp) for the registration ledger.
  const params = new URLSearchParams(location.search);
  const fromLink = Object.fromEntries(['utm_source','utm_medium','utm_campaign','utm_content'].map(k => [k, params.get(k)]).filter(([, v]) => v));
  if (Object.keys(fromLink).length) write(sessionStorage, SOURCE, fromLink);
  const source = read(sessionStorage, SOURCE) || {};

  // Hide walks that have passed since the page was built.
  const open = new Set(bookableDates(series, kampalaToday()).map(d => d.date));
  [...f.date.options].forEach(o => { if (!open.has(o.value)) o.remove(); });
  if (!f.date.options.length) { form.innerHTML = '<h2>Registration is closed.</h2><p>There is no open walk right now. Follow the live journal for the next date.</p>'; return; }

  const show = (section, step) => {
    for (const el of [form, pay, done, sent]) el.hidden = el !== section;
    root.querySelectorAll('[data-walk-progress]').forEach(li => li.dataset.walkProgress === step ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current'));
    section.focus?.({preventScroll: true});
    root.scrollIntoView({behavior: motion, block: 'start'});
  };
  const group = () => {
    const isGroup = f.type.value === 'group';
    root.querySelector('[data-walk-group]').hidden = !isGroup;
    f.groupName.disabled = f.headcount.disabled = !isGroup;
    f.groupName.required = f.headcount.required = isGroup;
    total();
  };
  const headcount = () => f.type.value === 'group' ? Number(f.headcount.value) : 1;
  const total = () => {
    const n = headcount();
    root.querySelector('[data-walk-total]').textContent = Number.isSafeInteger(n) && n >= 1 && n <= series.maxGroupSize ? formatUGX(amountDue(n, series.minimumUGX)) + (n > 1 ? ` for ${n} walkers` : '') : `Enter 2 to ${series.maxGroupSize} walkers.`;
  };
  for (const r of form.querySelectorAll('[name=type]')) r.addEventListener('change', group);
  f.headcount.addEventListener('input', total);
  group();
  submit.disabled = false;

  const showPayment = (reg, askPhone) => {
    root.querySelector('[data-walk-ref]').textContent = reg.reference;
    const due = root.querySelector('[data-walk-due]'); if (due) due.textContent = formatUGX(reg.amountDue);
    const amount = payForm.elements.amount; amount.min = reg.amountDue; if (!amount.value) amount.value = reg.amountDue;
    const again = root.querySelector('[data-walk-phone-again]'); again.hidden = !askPhone; payForm.elements.phone.disabled = !askPhone; payForm.elements.phone.required = askPhone;
    show(pay, 'pay');
  };
  const showDone = () => { show(done, 'done'); };

  form.addEventListener('submit', async event => {
    event.preventDefault(); error.textContent = '';
    if (f.website.value) return; // filled only by spam robots
    let details;
    try { details = registrationDetails({...Object.fromEntries(new FormData(form)), ...source}, series); }
    catch (e) { error.textContent = e.message; return; }
    if (!endpoint) {
      // Not connected yet: prepare a WhatsApp message instead, and say plainly that nothing was saved.
      const link = 'https://wa.me/' + root.dataset.whatsapp + '?text=' + encodeURIComponent(registrationMessage(details, series));
      root.querySelector('[data-walk-wa]').href = link; show(sent, 'pay'); window.open(link, '_blank', 'noopener'); track('Lead', {method: 'whatsapp'}); return;
    }
    submit.disabled = true; submit.setAttribute('aria-busy', 'true');
    try {
      const saved = await post(endpoint, {action: 'register', ...details});
      current = {reference: saved.reference, phone: details.phone, headcount: details.headcount, amountDue: saved.amountDue || details.amountDue, date: details.date, dateLabel: details.dateLabel};
      write(localStorage, STORE, current);
      history.replaceState(null, '', '?ref=' + encodeURIComponent(saved.reference) + '#register');
      track('Lead', {value: current.amountDue, currency: 'UGX'});
      showPayment(current, false); // without confirmed payment details this shows the "being confirmed" notice
    } catch (e) { error.textContent = e.message; }
    finally { submit.disabled = false; submit.removeAttribute('aria-busy'); }
  });

  payForm.addEventListener('submit', async event => {
    event.preventDefault(); payError.textContent = '';
    const button = payForm.querySelector('button[type=submit]');
    let details, phone;
    try {
      phone = current?.phone || normalisePhone(payForm.elements.phone.value);
      details = paymentDetails(Object.fromEntries(new FormData(payForm)), {headcount: current?.headcount || 1, minimum: series.minimumUGX});
    } catch (e) { payError.textContent = e.message; return; }
    button.disabled = true;
    try {
      const saved = await post(endpoint, {action: 'payment', reference: current.reference, phone, ...details});
      current = {...current, phone, headcount: saved.headcount || current.headcount, paid: true};
      write(localStorage, STORE, current);
      track('CompleteRegistration', {value: details.amount, currency: 'UGX'});
      showDone();
    } catch (e) { payError.textContent = e.message; }
    finally { button.disabled = false; }
  });

  root.querySelector('[data-walk-calendar]').addEventListener('click', () => {
    const blob = new Blob([walkCalendar(series, current?.date || f.date.value, current?.reference)], {type: 'text/calendar;charset=utf-8'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'walk-with-the-walking-rotarian.ics'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    status.textContent = 'Calendar file downloaded. Open it to add the walk.';
  });
  root.querySelector('[data-walk-share]').addEventListener('click', async () => {
    const url = location.origin + location.pathname + '?utm_source=friend&utm_medium=referral';
    const text = `I'm walking ${series.distanceKm} km with the Walking Rotarian on Saturday. Join me:`;
    try { if (navigator.share) { await navigator.share({title: series.name, text, url}); return; } await navigator.clipboard.writeText(text + ' ' + url); status.textContent = 'Invitation link copied. Paste it into a chat.'; }
    catch { status.textContent = 'Copy this link to invite a friend: ' + url; }
  });

  // Coming back with ?ref= (from the confirmation, or a refresh): continue where they left off.
  const ref = params.get('ref');
  if (endpoint && paymentReady && isReference(ref)) {
    if (current?.reference === ref) current.paid ? showDone() : showPayment(current, false);
    else { current = {reference: ref, headcount: 1, amountDue: series.minimumUGX}; showPayment(current, true); }
  }
}
