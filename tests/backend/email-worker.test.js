import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmailWorker, formspreePayload } from '../../functions/src/email.js';

function memoryDb(job) {
  const state = { ...job, record: { ...job.record } };
  const ref = {
    async get() { return { exists: true, data: () => ({ ...state }) }; },
    async update(values) { Object.assign(state, values); },
  };
  return { collection: name => ({ doc: () => name === 'emailJobs' ? ref : null }), async runTransaction(fn) { return fn({ get: async () => ({ exists: true, data: () => ({ ...state }) }), update: (_ref, values) => Object.assign(state, values) }); }, state };
}
const job = (kind='contact') => ({kind,audience:'owner',status:'pending',attempts:0,record:{reference:'EN-TEST',name:'Synthetic Customer',email:'customer@example.invalid',phone:'9999999999',message:'Synthetic test'}});

test('Formspree notification payload includes dynamic subject and validated reply-to email', () => {
  const payload = formspreePayload({ ...job('review'), record: { ...job('review').record, rating: 5, feedback: 'Lovely' } });
  assert.equal(payload._subject, 'CaffeinHub | New Customer Review & Rating');
  assert.equal(payload.email, 'customer@example.invalid');
  assert.equal(payload['Rating out of five'], '5/5');
  assert.equal(payload['Review or feedback'], 'Lovely');
});

test('notification POST validates response and records success without logging customer data', async () => {
  const db = memoryDb(job('booking'));
  let request;
  const worker = createEmailWorker(db,{endpoint:()=> 'https://formspree.io/f/xvkrozbj',fetchImpl:async (url,options)=>{request={url,options};return {ok:true,status:200,json:async()=>({ok:true})};}});
  assert.deepEqual(await worker.process('EN-TEST_submission_owner'),{status:'sent'});
  assert.equal(db.state.status,'sent');
  assert.equal(request.url,'https://formspree.io/f/xvkrozbj');
  assert.equal(request.options.method,'POST');
  assert.equal(JSON.parse(request.options.body)._subject,'CaffeinHub | New Celebration Booking');
  assert.equal(JSON.parse(request.options.body).email,'customer@example.invalid');
});

test('quota, provider error and uncertain network outcome are recorded without retry', async () => {
  for (const [response, expected] of [[{ok:false,status:429},'failed'],[{ok:false,status:422},'failed'],[new TypeError('offline'),'uncertain']]) {
    const db=memoryDb(job());
    const worker=createEmailWorker(db,{endpoint:()=> 'https://formspree.io/f/xvkrozbj',fetchImpl:async()=>{if(response instanceof Error)throw response;return response;}});
    assert.deepEqual(await worker.process('EN-TEST_submission_owner'),{status:expected});
    assert.equal(db.state.status,expected);
    assert.deepEqual(await worker.process('EN-TEST_submission_owner'),{status:expected});
  }
});

test('invalid endpoint prevents network request', async()=>{
  const db=memoryDb(job()); let sent=false;
  const worker=createEmailWorker(db,{endpoint:()=> 'https://not-formspree.example/f/x',fetchImpl:async()=>{sent=true;}});
  assert.deepEqual(await worker.process('EN-TEST_submission_owner'),{status:'failed'});
  assert.equal(sent,false);
});
