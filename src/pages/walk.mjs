import fs from 'node:fs';
import {site} from '../data/site.mjs';
import {esc,rel,img,icons} from '../lib/util.mjs';
import {bookableDates,walkDateLabel,formatUGX} from '../assets/platform/walk-model.js';

// The Kampala weekend walk series. Facts live in src/data/walk-series.json.
export const walkSeries = JSON.parse(fs.readFileSync(new URL('../data/walk-series.json', import.meta.url), 'utf8'));

export function walkPage(){
 const p='/walk/',s=walkSeries,a=to=>rel(p,to);
 // Build time uses no "today" filter beyond what is already past at build; the browser hides past dates again on load.
 const dates=bookableDates(s,new Date().toISOString().slice(0,10));
 const next=dates[0];
 const paymentReady=Boolean(s.momo.code&&s.momo.accountName);
 const endpoint=site.walkEndpoint;
 const min=formatUGX(s.minimumUGX);
 const publicSeries={name:s.name,minimumUGX:s.minimumUGX,maxGroupSize:s.maxGroupSize,meetingPoint:s.meetingPoint,checkInTime:s.checkInTime,startTime:s.startTime,route:s.route,distanceKm:s.distanceKm,whatsappGroupUrl:s.whatsappGroupUrl,momo:s.momo,dates:s.dates};
 const ext=(url,label)=>url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`:'';
 const options=dates.map(d=>`<option value="${esc(d.date)}"${d===next?' selected':''}>${esc(walkDateLabel(d.date))}${d.label?' · '+esc(d.label):''}</option>`).join('');
 const disclosure=s.disclosure?`<p class="wr-walk-disclosure">${esc(s.disclosure)}</p>`:'';
 const payBox=paymentReady
  ?`<dl class="wr-walk-pay"><div><dt>Pay with</dt><dd>${esc(s.momo.network)}</dd></div><div><dt>Merchant code</dt><dd data-walk-copy>${esc(s.momo.code)}</dd></div><div><dt>Account name</dt><dd>${esc(s.momo.accountName)}</dd></div><div><dt>Amount</dt><dd data-walk-due>${min}</dd></div></dl><p class="wr-giving-fine">Check that the account name on your phone matches exactly before you confirm. Never pay a personal number for this walk.</p>`
  :`<p class="wr-walk-pending">The official payment code is being confirmed with the campaign. Register now and the team will send it to you on WhatsApp.</p>`;
 const faq=[
  ['How long is the walk?',`${s.distanceKm} km at a conversational pace: ${esc(s.route)}. ${esc(s.shortRoute)}`],
  ['What does it cost?',`A minimum contribution of ${min} per walker, paid to the official campaign account. You are welcome to give more. Contributions are donations and are not refunded.`],
  ['Where does the money go?',`To ${esc(s.cause)}, through the campaign's official account. The UGX 25 billion five-year figure is the campaign's target, not money received.${s.disclosure?' '+esc(s.disclosure):''}`],
  ['Are refreshments included?',`No. After the walk we regroup at a partner venue${s.venue.name?' ('+esc(s.venue.name)+')':''}, where you can buy breakfast or drinks at your own cost.`],
  ['What should I bring?','Comfortable walking shoes, water, a hat, sunscreen, and your phone with your registration reference.'],
  ['What happens after the walk?','A conversation and questions with Shyaka, then gentle stretches and the Qigong practice he uses after long walks. It is a personal practice, not medical advice.'],
  ['Can I bring my team or company?','Yes. Choose "A group" on the form, add the group name and the number of walkers, and pay once for everyone. For a private walk on another day, write to the team.'],
  ['Is it safe?','We walk on the roadside in a group with a lead and a rear marshal and a first-aid kit. Reflective bibs are given out at check-in. You walk at your own risk, so walk within your fitness and talk to your doctor if you are unsure.'],
  ['What if it rains?','Light rain, we walk. If the walk has to move, the WhatsApp group hears first, by 6 am.'],
  ['Is this a Rotary International event?','No. Shyaka is a Rotarian and is known as the Walking Rotarian. This walk series is organised by his team for Walk for Education, and this is not an official Rotary International website.'],
 ];
 return {path:p,title:'Walk with the Walking Rotarian',current:'get-involved',description:`Walk ${s.distanceKm} km with Mbanda Shyaka, the Walking Rotarian, on Saturday mornings in Kampala. ${min} minimum, paid to the official Walk for Education account.`,body:`
<section class="wr-giving-hero wr-walk-hero"><div class="container"><p class="eyebrow">Saturday mornings in Kampala</p><h1>Walk with the<br><span>Walking Rotarian.</span></h1><p>${s.distanceKm} km from ${esc(s.meetingPoint)}, a conversation with Shyaka, then stretches and Qigong. For ${esc(s.cause)}.</p>${next?`<p class="wr-walk-next"><strong>Next walk:</strong> ${esc(walkDateLabel(next.date))}, check-in ${esc(s.checkInTime)}</p>`:''}<a href="#register" class="button button--clay">Register to walk ${icons.arrow}</a></div><div class="wr-giving-hero__image">${img('campaign-open-road',{ctx:p,alt:'An open road through green hills at morning.',lazy:false,priority:true,sizes:'(min-width: 900px) 55vw, 100vw'})}</div></section>

<section class="block wr-walk-steps" aria-labelledby="walk-how"><div class="container"><p class="eyebrow">How it works</p><h2 id="walk-how">Three steps to Saturday.</h2><ol class="wr-giving-explainer wr-walk-explainer"><li><span>01</span><div><strong>Register</strong><p>Choose your Saturday and tell us who is walking.</p></div></li><li><span>02</span><div><strong>Pay at least ${min}</strong><p>Pay the official campaign account, then enter your MoMo transaction ID.</p></div></li><li><span>03</span><div><strong>Join the WhatsApp group</strong><p>Get the meeting pin, reminders and the weather call before each walk.</p></div></li></ol></div></section>

<section class="block wr-walk-morning" aria-labelledby="walk-morning"><div class="container wr-giving__grid"><div><p class="eyebrow">The morning</p><h2 id="walk-morning">One morning.<br>Thirteen kilometres.</h2><p>Walk beside the man who set out from Nairobi for Walk for Education. Hear the stories from the road, ask your questions, and finish the morning with the gentle practice he uses after long walks.</p>${s.routeMapUrl?`<p>${ext(s.routeMapUrl,'Open the route map')}</p>`:''}</div>
<ol class="wr-walk-schedule"><li><time>${esc(s.checkInTime)}</time><div><strong>Check-in at ${esc(s.meetingPoint)}</strong><p>Show your reference. Collect a reflective bib.</p></div></li><li><time>${esc(s.startTime)}</time><div><strong>Flag-off</strong><p>${esc(s.route)}, ${s.distanceKm} km at a conversational pace. Beginners can turn back early.</p></div></li><li><time>After</time><div><strong>Refreshments</strong><p>${s.venue.name?esc(s.venue.name)+'. ':''}At your own cost.${s.venue.mapUrl?' '+ext(s.venue.mapUrl,'Venue map'):''}</p></div></li><li><time>Then</time><div><strong>Conversation with Shyaka</strong><p>The walk, the purpose, and your questions.</p></div></li><li><time>Close</time><div><strong>Stretches and Qigong</strong><p>A gentle cool-down. A personal practice, not medical advice.</p></div></li></ol></div></section>

<section class="block wr-giving wr-walk-register" id="register"><div class="container wr-giving__grid"><aside><p class="eyebrow">Register</p><h2>Save your place<br>on the road.</h2><p>Your contribution goes to ${esc(s.cause)}, through the campaign's official account. The website never takes your money.</p>${disclosure}<p class="wr-giving-fine">Registration closes at 8 pm on the Friday before each walk. Your place is confirmed when your transaction ID matches the campaign's MoMo statement.</p><p class="wr-giving-fine">Your details are used only to organise this walk. <a href="${a('/privacy/')}#walk">How we handle them</a>.</p></aside>
<div class="wr-giving-card" data-walk data-endpoint="${esc(endpoint)}" data-whatsapp="${esc(site.whatsapp)}" data-payment-ready="${paymentReady}">
<ol class="wr-giving-progress" aria-label="Registration progress"><li aria-current="step" data-walk-progress="details">1 <span>Your details</span></li><li data-walk-progress="pay">2 <span>Pay</span></li><li data-walk-progress="done">3 <span>Confirmed</span></li></ol>
${dates.length&&s.registrationOpen?`<form data-walk-form novalidate><h2>Who is walking?</h2>
<div class="field"><label for="walk-date">Which Saturday?</label><select id="walk-date" name="date" required>${options}</select></div>
<div class="field"><label for="walk-name">Full name</label><input id="walk-name" name="name" autocomplete="name" maxlength="80" required></div>
<div class="field"><label for="walk-phone">WhatsApp number</label><input id="walk-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="40" placeholder="0772 123 456" required></div>
<div class="field"><label for="walk-email">Email <span class="optional">(optional)</span></label><input id="walk-email" name="email" type="email" autocomplete="email" maxlength="120"></div>
<fieldset class="wr-walk-choice"><legend>Distance</legend><label><input type="radio" name="distance" value="full" checked> Full ${s.distanceKm} km</label><label><input type="radio" name="distance" value="short"> Shorter beginner route</label></fieldset>
<fieldset class="wr-walk-choice"><legend>Who is coming?</legend><label><input type="radio" name="type" value="individual" checked> Just me</label><label><input type="radio" name="type" value="group"> A group or company</label></fieldset>
<div data-walk-group hidden><div class="field"><label for="walk-group">Group or company name</label><input id="walk-group" name="groupName" maxlength="100" disabled></div><div class="field"><label for="walk-headcount">Number of walkers, including you</label><input id="walk-headcount" name="headcount" type="number" min="2" max="${s.maxGroupSize}" step="1" inputmode="numeric" value="5" disabled></div></div>
<p class="wr-giving-total" data-walk-total aria-live="polite">${min}</p><p class="wr-giving-rate">Minimum ${min} per walker. You are welcome to give more.</p>
<div class="field field--check"><input id="walk-consent-data" name="consentData" type="checkbox" required><label for="walk-consent-data">The walk team may use my details to organise this walk and contact me about it on WhatsApp.</label></div>
<div class="field field--check"><input id="walk-consent-risk" name="consentRisk" type="checkbox" required><label for="walk-consent-risk">I walk at my own risk and will walk within my fitness.</label></div>
<div class="wr-walk-trap" aria-hidden="true"><label for="walk-website">Leave this empty</label><input id="walk-website" name="website" tabindex="-1" autocomplete="off"></div>
<button class="button button--clay" type="submit" data-walk-submit disabled>Continue to payment ${icons.arrow}</button><p data-walk-error class="wr-error" role="alert"></p></form>
<section data-walk-pay hidden tabindex="-1"><p class="eyebrow">Your reference <strong data-walk-ref></strong></p><h2>Now pay the<br>campaign account.</h2>${payBox}${disclosure}
<form data-walk-payment novalidate${paymentReady?'':' hidden'}><div class="field" data-walk-phone-again hidden><label for="walk-phone-again">The WhatsApp number you registered with</label><input id="walk-phone-again" name="phone" type="tel" inputmode="tel" maxlength="40" disabled></div>
<div class="field"><label for="walk-amount">Amount you paid (UGX)</label><input id="walk-amount" name="amount" type="number" min="${s.minimumUGX}" step="1" inputmode="numeric" required></div>
<div class="field"><label for="walk-txn">MoMo transaction ID</label><input id="walk-txn" name="transactionId" maxlength="40" autocapitalize="characters" spellcheck="false" required><p class="wr-giving-fine">It is in the confirmation SMS from your network.</p></div>
<div class="field"><label for="walk-payer">Phone that paid <span class="optional">(only if different)</span></label><input id="walk-payer" name="payerPhone" type="tel" inputmode="tel" maxlength="40"></div>
<button class="button button--clay" type="submit">Confirm my payment ${icons.arrow}</button><p data-walk-pay-error class="wr-error" role="alert"></p></form>
<p class="wr-giving-fine" data-walk-later>You can finish this later from the link we send you. Your place is held until Friday 8 pm.</p></section>
<section data-walk-done hidden tabindex="-1"><p class="eyebrow">See you on Saturday</p><h2>You are on<br>the list.</h2><p data-walk-done-text>We match your transaction ID with the campaign's MoMo statement before the walk. If anything does not match, we message you on WhatsApp.</p><div class="wr-giving-actions">${s.whatsappGroupUrl?`<a class="button button--clay" href="${esc(s.whatsappGroupUrl)}" target="_blank" rel="noopener noreferrer">Join the WhatsApp group ${icons.arrow}</a>`:''}<button type="button" class="wr-text-link" data-walk-calendar>Add to my calendar</button><button type="button" class="wr-text-link" data-walk-share>Invite a friend</button></div><p data-walk-status role="status" aria-live="polite"></p></section>
<section data-walk-sent hidden tabindex="-1"><p class="eyebrow">Almost there</p><h2>Send your<br>registration.</h2><p>Online registration is not connected yet, so WhatsApp has opened with your details ready. Press Send there and the team will reply with the official payment details.</p><a class="button button--clay" data-walk-wa target="_blank" rel="noopener noreferrer" href="https://wa.me/${esc(site.whatsapp)}">Open WhatsApp again ${icons.arrow}</a></section>
<noscript><p>Register by writing to <a href="https://wa.me/${esc(site.whatsapp)}" target="_blank" rel="noopener noreferrer">the Walking Rotarian team on WhatsApp</a> with your name, your Saturday and the number of walkers.</p></noscript>`
:`<h2>Registration is closed.</h2><p>There is no open walk right now. Follow the <a href="${a('/live/')}">live journal</a> for the next date.</p>`}
</div></div></section>

<section class="block wr-walk-groups" aria-labelledby="walk-groups"><div class="container"><p class="eyebrow">Teams and associations</p><h2 id="walk-groups">Bring your team.</h2><p>Banks, offices, SACCOs, churches and clubs can join any Saturday as a group: one registration and one payment for everyone, at ${min} per walker. For a private walk on another day, <a href="https://wa.me/${esc(site.whatsapp)}" target="_blank" rel="noopener noreferrer">write to the team on WhatsApp</a>.</p></div></section>

<section class="block wr-walk-faq" aria-labelledby="walk-faq"><div class="container reading"><p class="eyebrow">Questions</p><h2 id="walk-faq">Before you walk.</h2>${faq.map(([q,ans])=>`<details><summary>${esc(q)}</summary><p>${ans}</p></details>`).join('')}</div></section>

<section class="wr-giving-closing"><div class="container"><p class="eyebrow">Can't walk on Saturday?</p><h2>Walk beside<br>the purpose.</h2><p>Pledge symbolic steps for Walk for Education instead. Five steps equal one walker's place.</p><a href="${a('/donate/?purpose=education&steps=5')}" class="button button--onink">Pledge your steps ${icons.arrow}</a></div></section>
<script type="application/json" id="walk-series">${JSON.stringify(publicSeries).replace(/</g,'\\u003c')}</script>`};
}
