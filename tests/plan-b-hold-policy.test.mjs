import test from 'node:test';
import assert from 'node:assert/strict';
import {holdDeadline,decideHold,planBSumUpPaymentRef} from '../server/planBHoldPolicy.mjs';
const base={"expiresAt":2000,"paymentRef":"cs_test_A","expectedAmount":4800};
const cases=[
  [
    "successful payment",
    {
      "type": "paid",
      "paymentRef": "cs_test_A",
      "amount": 4800,
      "currency": "gbp"
    },
    1999,
    "held",
    "confirm",
    "confirmed"
  ],
  [
    "duplicate paid event",
    {
      "type": "paid",
      "paymentRef": "cs_test_A",
      "amount": 4800,
      "currency": "gbp"
    },
    3000,
    "confirmed",
    "noop",
    "confirmed"
  ],
  [
    "late payment at deadline",
    {
      "type": "paid",
      "paymentRef": "cs_test_A",
      "amount": 4800,
      "currency": "gbp"
    },
    2000,
    "held",
    "refund_required",
    "expired"
  ],
  [
    "payment after expiry",
    {
      "type": "paid",
      "paymentRef": "cs_test_A",
      "amount": 4800,
      "currency": "gbp"
    },
    3000,
    "expired",
    "refund_required",
    "expired"
  ],
  [
    "payment after release",
    {
      "type": "paid",
      "paymentRef": "cs_test_A",
      "amount": 4800,
      "currency": "gbp"
    },
    1900,
    "released",
    "refund_required",
    "released"
  ],
  [
    "wrong session",
    {
      "type": "paid",
      "paymentRef": "wrong",
      "amount": 4800,
      "currency": "gbp"
    },
    1000,
    "held",
    "reject_payment",
    "held"
  ],
  [
    "wrong amount",
    {
      "type": "paid",
      "paymentRef": "cs_test_A",
      "amount": 4799,
      "currency": "gbp"
    },
    1000,
    "held",
    "reject_payment",
    "held"
  ],
  [
    "wrong currency",
    {
      "type": "paid",
      "paymentRef": "cs_test_A",
      "amount": 4800,
      "currency": "usd"
    },
    1000,
    "held",
    "reject_payment",
    "held"
  ],
  [
    "premature timeout",
    {
      "type": "expire"
    },
    1999,
    "held",
    "noop",
    "held"
  ],
  [
    "timeout at deadline",
    {
      "type": "expire"
    },
    2000,
    "held",
    "release",
    "expired"
  ],
  [
    "unverified cancellation",
    {
      "type": "release"
    },
    1000,
    "held",
    "keep_held",
    "held"
  ],
  [
    "terminal cancellation",
    {
      "type": "release",
      "checkoutTerminal": true
    },
    1000,
    "held",
    "release",
    "released"
  ],
  [
    "expiry cannot undo confirmation",
    {
      "type": "expire"
    },
    3000,
    "confirmed",
    "noop",
    "confirmed"
  ]
];
for (const [name,event,now,state,action,next] of cases) test(name,()=>assert.deepEqual(decideHold({...base,state},event,now),{action,state:next}));
test('deadline must precede booking',()=>{assert.equal(holdDeadline(1000,2000,3000),2000);assert.throws(()=>holdDeadline(1000,3000,3000));});

test('partner checkout IDs are namespaced and cannot use Stripe IDs',()=>{
  const id = '4e425463-3e1b-431d-83fa-1e51c2925e99';
  assert.equal(planBSumUpPaymentRef(id.toUpperCase()),'sumup:'+id);
  for(const invalid of ['cs_test_A','sumup:'+id,' '+id,undefined]) assert.equal(planBSumUpPaymentRef(invalid),null);
});

test('only the SumUp checkout bound to the hold can confirm it',()=>{
  const paymentRef = planBSumUpPaymentRef('4e425463-3e1b-431d-83fa-1e51c2925e99');
  const hold = {...base,state:'held',paymentRef};
  const paid = {type:'paid',paymentRef,amount:4800,currency:'gbp'};
  assert.deepEqual(decideHold(hold,paid,1999),{action:'confirm',state:'confirmed'});
  assert.equal(decideHold(hold,{...paid,paymentRef:'cs_test_A'},1999).action,'reject_payment');
  assert.equal(decideHold(hold,paid,2000).action,'refund_required');
});
