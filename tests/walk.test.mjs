import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registrationDetails,paymentDetails,normalisePhone,bookableDates,walkDateLabel,kampalaToday,walkCalendar,registrationMessage,isReference} from '../src/assets/platform/walk-model.js';

const series = {name:'Walk with the Walking Rotarian',minimumUGX:25000,maxGroupSize:200,meetingPoint:'Shell Kira',checkInTime:'6:45 am',startTime:'7:00 am',route:'Shell Kira to Kasangati and back',distanceKm:13,
  dates:[{date:'2026-11-28',status:'open'},{date:'2026-12-05',status:'full'},{date:'2026-12-12',status:'open'},{date:'2026-12-19',status:'cancelled'}]};
const base = {name:'Amina Walker',phone:'0772 123 456',date:'2026-12-12',consentData:'on',consentRisk:'on'};
const TODAY = '2026-12-01';

test('the shipped walk series file is valid and starts with the founding walk',()=>{
  const s = JSON.parse(fs.readFileSync(new URL('../src/data/walk-series.json', import.meta.url),'utf8'));
  assert.equal(s.minimumUGX,25000);
  assert.equal(s.dates[0].date,'2026-11-28');
  for (const d of s.dates) { assert.match(d.date,/^\d{4}-\d{2}-\d{2}$/); assert.ok(['open','full','cancelled'].includes(d.status)); assert.equal(walkDateLabel(d.date).split(' ')[0],'Saturday'); }
});

test('Ugandan numbers normalise to +256 and other countries need a plus sign',()=>{
  for (const n of ['0772123456','772123456','256772123456','+256 772 123 456','(0772) 123-456']) assert.equal(normalisePhone(n),'+256772123456');
  assert.equal(normalisePhone('+254 712 345 678'),'+254712345678');
  for (const n of ['','12345','0412123456','+256412123456','phone']) assert.throws(()=>normalisePhone(n));
});

test('only open dates from today in Kampala can be booked',()=>{
  assert.deepEqual(bookableDates(series,TODAY).map(d=>d.date),['2026-12-12']);
  assert.equal(kampalaToday(new Date('2026-11-27T21:30:00Z')),'2026-11-28');
  assert.throws(()=>registrationDetails({...base,date:'2026-11-28'},series,TODAY),/open walk dates/);
  assert.throws(()=>registrationDetails({...base,date:'2026-12-05'},series,TODAY),/open walk dates/);
  assert.equal(walkDateLabel('2026-11-28'),'Saturday 28 November 2026');
});

test('individuals owe the minimum and groups owe it per walker',()=>{
  const one = registrationDetails(base,series,TODAY);
  assert.equal(one.headcount,1); assert.equal(one.amountDue,25000); assert.equal(one.phone,'+256772123456'); assert.equal(one.type,'individual');
  const team = registrationDetails({...base,type:'group',groupName:'  Kira\nBank team ',headcount:'12'},series,TODAY);
  assert.equal(team.groupName,'Kira Bank team'); assert.equal(team.amountDue,300000);
  for (const headcount of [1,0,2.5,201,'many']) assert.throws(()=>registrationDetails({...base,type:'group',groupName:'Team',headcount},series,TODAY));
  assert.throws(()=>registrationDetails({...base,type:'group',headcount:5},series,TODAY),/group or company/);
});

test('both consents are required and bad emails are refused',()=>{
  assert.throws(()=>registrationDetails({...base,consentData:''},series,TODAY),/details are used/);
  assert.throws(()=>registrationDetails({...base,consentRisk:undefined},series,TODAY),/own risk/);
  assert.throws(()=>registrationDetails({...base,email:'not-an-email'},series,TODAY),/email/);
  assert.equal(registrationDetails({...base,email:'a@b.ug'},series,TODAY).email,'a@b.ug');
  assert.throws(()=>registrationDetails({...base,name:' '},series,TODAY),/full name/);
});

test('ad tags are kept but cleaned',()=>{
  const d = registrationDetails({...base,utm_source:'facebook',utm_campaign:'walk-05dec<script>',utm_content:''},series,TODAY);
  assert.deepEqual(d.source,{utm_source:'facebook',utm_campaign:'walk-05decscript'});
});

test('payments must cover every walker and carry a clean transaction ID',()=>{
  const p = paymentDetails({amount:'30,000',transactionId:' 1234 5678 901 ',payerPhone:''},{headcount:1,minimum:25000});
  assert.deepEqual(p,{amount:30000,transactionId:'12345678901',payerPhone:''});
  assert.throws(()=>paymentDetails({amount:'100000',transactionId:'12345678901'},{headcount:5,minimum:25000}),/UGX 125,000/);
  for (const amount of ['',0,-5,'25000.5','abc']) assert.throws(()=>paymentDetails({amount,transactionId:'12345678901'},{minimum:25000}));
  for (const transactionId of ['','123','12-34-56-78','<b>1234567</b>']) assert.throws(()=>paymentDetails({amount:25000,transactionId},{minimum:25000}),/transaction ID/);
  assert.equal(paymentDetails({amount:25000,transactionId:'mp231128.1234.a12345',payerPhone:'0701 234 567'},{minimum:25000}).payerPhone,'+256701234567');
});

test('references, calendar files and the WhatsApp fallback say the right things',()=>{
  assert.ok(isReference('WR-1128-007')); assert.ok(!isReference('WR-1128-7')); assert.ok(!isReference('x'));
  const ics = walkCalendar(series,'2026-11-28','WR-1128-007');
  assert.match(ics,/DTSTART:20261128T034500Z/); assert.match(ics,/DTEND:20261128T083000Z/); assert.match(ics,/WR-1128-007/); assert.match(ics,/Shell Kira/);
  const msg = registrationMessage(registrationDetails({...base,type:'group',groupName:'Team',headcount:3},series,TODAY),series);
  assert.match(msg,/Saturday 12 December 2026/); assert.match(msg,/Team \(3 walkers\)/); assert.match(msg,/UGX 75,000/); assert.match(msg,/not paid yet/);
});
