import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { directCheckoutMode, verifyStripeWebhook, validStripeCheckoutUrl, amicaStripeSessionMode, isolatedStripeTestDatabase } from '../server/amicaStripe.js';

const testEnv = {AMICA_KARAOKE_STRIPE_MODE:'test',STRIPE_SECRET_KEY:'rk_test_fixture', STRIPE_WEBHOOK_SECRET:'whsec_fixture', AMICA_STRIPE_TEST_POSTGRES_URL:'postgres://fixture@localhost:25252/test_only'};
test('checkout fails closed and test/live keys cannot cross environments', () => {
  assert.equal(directCheckoutMode({}),null);
  assert.equal(directCheckoutMode({...testEnv,VERCEL_ENV:'preview'}),'test');
  assert.equal(directCheckoutMode({...testEnv,VERCEL_ENV:'production'}),null);
  assert.equal(directCheckoutMode({...testEnv,STRIPE_SECRET_KEY:'rk_live_fixture'}),null);
  assert.equal(directCheckoutMode({...testEnv,AMICA_STRIPE_TEST_POSTGRES_URL:undefined}),null);
  assert.equal(isolatedStripeTestDatabase({...testEnv,POSTGRES_URL:'postgres://fixture:other@localhost:25252/test_only'}),null);
  assert.equal(directCheckoutMode({...testEnv,AMICA_KARAOKE_STRIPE_MODE:'live',STRIPE_SECRET_KEY:'rk_live_fixture',VERCEL_ENV:'preview'}),null);
  assert.equal(directCheckoutMode({...testEnv,AMICA_KARAOKE_STRIPE_MODE:'live',STRIPE_SECRET_KEY:'rk_live_fixture',VERCEL_ENV:'production'}),'live');
});
test('signed notifications must match the original bytes and are time-bounded', () => {
  const time=1000, raw=Buffer.from('{"type":"checkout.session.completed"}'), secret='whsec_fixture';
  const sig=createHmac('sha256',secret).update(time+'.').update(raw).digest('hex');
  assert.equal(verifyStripeWebhook(raw,'t=1000,v1='+sig,secret,1_000_000),true);
  assert.equal(verifyStripeWebhook(raw,'t=1000, v1='+sig,secret,1_300_001),false);
  assert.equal(verifyStripeWebhook(raw,'t=not-a-number,v1='+sig,secret,1_000_000),false);
  assert.equal(verifyStripeWebhook(Buffer.from('{}'),'t=1000,v1='+sig,secret,1_000_000),false);
});
test('checkout redirects and session modes allow only provider formats',()=>{
  assert.equal(validStripeCheckoutUrl('https://checkout.stripe.com/c/pay/example'),true);
  assert.equal(validStripeCheckoutUrl('https://checkout.stripe.com.example.invalid/pay'),false);
  assert.equal(validStripeCheckoutUrl('https://user@checkout.stripe.com/pay'),false);
  assert.equal(amicaStripeSessionMode('cs_live_sample'),'live');
  assert.equal(amicaStripeSessionMode('sumup:sample'),null);
});
