import test from 'node:test';
import assert from 'node:assert/strict';
import { submissionTarget } from '../../customer-panel/src/config/submission.js';
import { validateEmailConfig } from '../../functions/src/email-config.js';

test('Spark submissions use same-origin Vercel API and emulators use callable transport',()=>{
 assert.equal(submissionTarget({},'submitContactMessage'),'/api/submitContactMessage');
 assert.equal(submissionTarget({apiOrigin:'https://old-api.example.com'},'submitBooking'),'/api/submitBooking');
 assert.equal(submissionTarget({useEmulators:true},'submitBooking'),null);
 assert.equal(submissionTarget({plan:'blaze'},'submitBooking'),null);
});

test('Formspree endpoint defaults to configured free form and rejects non-Formspree URLs',()=>{
 assert.equal(validateEmailConfig({}),'https://formspree.io/f/xvkrozbj');
 assert.equal(validateEmailConfig({FORMSPREE_ENDPOINT:'https://formspree.io/f/xvkrozbj'}),'https://formspree.io/f/xvkrozbj');
 assert.throws(()=>validateEmailConfig({FORMSPREE_ENDPOINT:'https://attacker.example/f/x'}),/Formspree form URL/);
});
