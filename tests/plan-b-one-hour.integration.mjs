import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { readFile, appendFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const fixture = process.env.TEST_EMBEDDED_POSTGRES_MODULE;
if (!fixture) throw new Error('Provide a local embedded-postgres test module.');
const { default: EmbeddedPostgres } = await import(fixture);
const port = Number(process.env.TEST_POSTGRES_PORT || 25445);
const root = await mkdtemp(join(tmpdir(), 'amica-plan-b-it-'));
const pg = new EmbeddedPostgres({
  databaseDir: join(root, 'db'), port, user: 'postgres', password: 'fixture-only',
  persistent: false, autoRehydrateSymlinks: true,
});
await pg.initialise();
await appendFile(join(root, 'db', 'postgresql.conf'), "\nunix_socket_directories = ''\n");
await pg.start();

const planBSecret = 'fixture-only-plan-b-key-not-used-in-production';
const webhookSecret = 'whsec_fixture';
const nativeFetch = globalThis.fetch;
let db, server;
const stripeSessions = [];
try {
  const client = pg.getPgClient();
  await client.connect();
  await client.query('CREATE ROLE anon; CREATE ROLE authenticated;');
  await client.query(await readFile(new URL('../supabase/migrations/20261008222905_amica_booking_schema.sql', import.meta.url), 'utf8'));
  await client.query("ALTER TABLE blocked_dates ADD COLUMN scope text NOT NULL DEFAULT 'all';");
  await client.end();
  Object.assign(process.env, {
    POSTGRES_URL: `postgres://postgres:fixture-only@127.0.0.1:${port}/postgres`,
    PLAN_B_ENABLED: 'true', PLAN_B_SHARED_SECRET: planBSecret,
    ADMIN_PASSWORD: 'fixture-admin', ADMIN_SESSION_SECRET: 'fixture-admin-session',
    STRIPE_SECRET_KEY: 'sk_live_fixture', STRIPE_WEBHOOK_SECRET: webhookSecret,
    NODE_ENV: 'test', VERCEL: '1',
  });
  globalThis.fetch = (url, options) => {
    if (url === 'https://api.stripe.com/v1/checkout/sessions') {
      const form = new URLSearchParams(options.body);
      assert.equal(form.get('allowed_payment_method_types[0]'), 'card');
      assert.equal(form.has('payment_method_types[0]'), false);
      const id = 'cs_live_fixture' + (stripeSessions.length + 1);
      stripeSessions.push({ id, amount: Number(form.get('line_items[0][price_data][unit_amount]')), bookingId: form.get('metadata[booking_id]') });
      return Promise.resolve(Response.json({ id, url: 'https://checkout.stripe.com/c/pay/' + id }));
    }
    if (!String(url).startsWith('http://127.0.0.1:')) throw new Error('External requests are disabled in booking tests');
    return nativeFetch(url, options);
  };
  const { karaokePrice } = await import('../src/lib/karaokeCheckout.ts');
  assert.equal(karaokePrice(6, 1), 10000);
  assert.equal(karaokePrice(8, 1), 12000);
  const database = await import('../server/db.ts');
  db = database.db;
  db.options.ssl = false;
  const { app } = await import('../server.ts');
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));

  const base = `http://127.0.0.1:${server.address().port}`;
  const next = new Date(Date.now() + 7 * 86_400_000);
  while (next.getUTCDay() !== 5) next.setUTCDate(next.getUTCDate() + 1);
  const date = next.toISOString().slice(0, 10);
  const fetchApi = (path, options) => fetch(base + path, options);
  const send = (path, body, headers = {}, method = 'POST') => fetchApi(path, {
    method, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
  });
  const bridge = (operation, body) => send('/api/internal/plan-b/' + operation, body, { Authorization: 'Bearer ' + planBSecret });
  const guest = { name: 'Fixture Guest', phone: '0000000000', guests: 8, date };
  const checkout = (timeSlot, durationHours, expectedTotalPence) =>
    send('/api/bookings/karaoke/checkout', { formData: { ...guest, timeSlot, durationHours }, expectedTotalPence });

  const availability = hours => fetchApi(`/api/karaoke/availability?date=${date}&hours=${hours}`).then(r => r.json());
  const initial = await availability(2);
  assert.equal(initial.checkoutSlots.at(-1), '21:00');
  assert.equal((await availability(1)).checkoutSlots.at(-1), '22:00');
  assert.equal((await checkout('21:30', 2, 18400)).status, 400);
  assert.equal((await checkout('23:00', 1, 12000)).status, 400);
  assert.equal((await checkout('18:00', 1, 1)).status, 409);
  assert.equal(stripeSessions.length, 0);

  assert.equal((await checkout('18:00', 1, 12000)).status, 201);
  assert.equal((await checkout('21:00', 2, 18400)).status, 201);
  assert.deepEqual(stripeSessions.map(session => session.amount), [12000, 18400]);
  const session = stripeSessions[1];
  const body = JSON.stringify({ type: 'checkout.session.completed', data: { object: {
    id: session.id, metadata: { booking_id: session.bookingId, booking_type: 'karaoke' },
    payment_status: 'paid', amount_total: session.amount, currency: 'gbp',
  } } });
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac('sha256', webhookSecret).update(timestamp + '.' + body).digest('hex');
  const settled = await fetchApi('/api/stripe/webhook', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': `t=${timestamp},v1=${signature}` }, body,
  });
  assert.equal(settled.status, 200);
  const nativePayment = await fetchApi('/api/bookings/payment-status?session_id=' + session.id).then(r => r.json());
  assert.equal(nativePayment.state, 'paid');

  const hold = {
    requestId: randomUUID(), date, slot: '23:30', guests: 10, durationMinutes: 60,
    amountPence: 16000, guest_name: 'Fixture LKC Guest', email: '', phone: '0000000000',
  };
  assert.equal((await send('/api/internal/plan-b/availability', { date, guests: 10, hours: 1 })).status, 401);
  assert.equal((await bridge('hold', { ...hold, slot: '22:00' })).status, 409);
  assert.equal((await bridge('hold', hold)).status, 409);
  const beforeApproval = await bridge('availability', { date, guests: 10, hours: 1 }).then(r => r.json());
  assert.ok(beforeApproval.pendingApprovalSlots.includes('23:30'));
  assert.ok(!beforeApproval.slots.includes('23:30'));

  const licencePath = '/api/admin/karaoke/licensing/' + date;
  const approval = { authorisedUntil: '02:30', reference: 'Fixture licensing authorisation', approvedBy: 'Fixture Manager' };
  assert.equal((await send(licencePath, approval, {}, 'PUT')).status, 401);
  const login = await send('/api/admin/login', { password: 'fixture-admin' });
  assert.equal(login.status, 200);
  const admin = { Cookie: login.headers.get('set-cookie').split(';')[0] };
  const readLicence = () => fetchApi(licencePath, { headers: admin }).then(response => response.json());
  assert.deepEqual(await readLicence(), { success: true, approval: null });
  const savedLicence = await send(licencePath, approval, admin, 'PUT');
  assert.equal(savedLicence.status, 200);
  assert.equal((await savedLicence.json()).success, true);
  assert.equal((await readLicence()).approval.reference, approval.reference);
  const specialDay = new Date(next);
  specialDay.setUTCDate(specialDay.getUTCDate() + 4);
  const specialDate = specialDay.toISOString().slice(0, 10);
  const openingPath = '/api/admin/special-openings/' + specialDate;
  const specialAvailability = () => fetchApi('/api/karaoke/availability?hours=2&date=' + specialDate).then(r => r.json());
  const specialCheckout = () => send('/api/bookings/karaoke/checkout', {
    formData: { ...guest, date: specialDate, timeSlot: '21:00', durationHours: 2 }, expectedTotalPence: 18400,
  });
  assert.deepEqual((await specialAvailability()).slots, []);
  assert.equal((await specialCheckout()).status, 400);
  assert.equal((await send(openingPath, { open: true }, admin, 'PUT')).status, 200);
  assert.equal((await specialAvailability()).checkoutSlots.at(-1), '21:00');
  assert.equal((await specialCheckout()).status, 201);
  assert.equal((await bridge('hold', { ...hold, date: specialDate, slot: '21:00' })).status, 409);
  assert.equal((await send('/api/admin/karaoke/licensing/' + specialDate, approval, admin, 'PUT')).status, 200);
  assert.equal((await bridge('hold', { ...hold, date: specialDate, requestId: randomUUID() })).status, 200);
  assert.equal((await send(openingPath, { open: false }, admin, 'PUT')).status, 409);

  const publicSettings = await fetchApi('/api/system/settings').then(r => r.json());
  assert.ok(!Object.keys(publicSettings.settings).some(key => key.startsWith('karaoke_licence:')));
  const approvedAvailability = await bridge('availability', { date, guests: 10, hours: 1 }).then(r => r.json());
  assert.ok(approvedAvailability.slots.includes('23:30'));
  assert.ok(approvedAvailability.pendingApprovalSlots.includes('02:00'));
  assert.ok((await availability(1)).slots.every(slot => slot <= '22:00'));

  const reserved = await bridge('hold', hold);
  assert.equal(reserved.status, 200);
  const reservation = await reserved.json();
  assert.equal((await bridge('hold', { ...hold, requestId: randomUUID(), slot: '00:00' })).status, 409);
  const checkoutId = randomUUID();
  assert.equal((await bridge('bind', { bookingId: reservation.bookingId, checkoutId, checkoutExpiresAt: Date.now() + 60_000 })).status, 200);
  const confirmation = await bridge('settle', { bookingId: reservation.bookingId, event: { type: 'paid', checkoutId, amount: 16000, currency: 'GBP' } });
  assert.equal((await confirmation.json()).state, 'confirmed');

  const list = await fetchApi('/api/bookings?date=' + date, { headers: admin }).then(r => r.json());
  assert.equal(list.data.find(row => row.bookingId === reservation.bookingId)?.source, 'London Karaoke Club');
  const audit = await fetchApi('/api/bookings/' + reservation.bookingId, { headers: admin }).then(r => r.json());
  assert.equal(JSON.parse(audit.auditLogs.find(row => row.action === 'KARAOKE_LATE_SESSION_APPROVED').details).reference, approval.reference);
  const manual = (timeSlot, source, headers = admin) => send('/api/admin/bookings', { source, formData: {
    ...guest, timeSlot, durationHours: 1, seatingArea: 'Karaoke Room',
  } }, headers);
  assert.equal((await manual('02:00')).status, 400);
  assert.equal((await manual('17:00', 'London Karaoke Club', {})).status, 401);
  assert.equal((await manual('17:00', 'Unrecognised source')).status, 400);
  const directManual = await manual('00:30', 'AMICA Soho');
  assert.equal(directManual.status, 201);
  const directBooking = (await directManual.json()).booking;
  assert.equal(directBooking.source, 'AMICA Soho');
  assert.equal(directBooking.formData.totalPricePence, 12000);
  const partnerManual = await manual('17:00', 'London Karaoke Club');
  assert.equal(partnerManual.status, 201);
  const partnerBooking = (await partnerManual.json()).booking;
  assert.equal(partnerBooking.source, 'London Karaoke Club');
  assert.equal(partnerBooking.formData.totalPricePence, undefined);
  assert.equal((await manual('17:00', 'AMICA Soho')).status, 400);
  assert.equal((await send('/api/bookings/' + partnerBooking.bookingId + '/status', { status: 'Cancelled' }, admin, 'PATCH')).status, 200);
  const archived = await fetchApi('/api/bookings/' + partnerBooking.bookingId, { headers: admin }).then(r => r.json());
  assert.equal(archived.booking.status, 'Cancelled');
  assert.equal(archived.booking.source, 'London Karaoke Club');
  assert.equal((await manual('17:00', 'AMICA Soho')).status, 201);
  assert.equal((await send(licencePath, { ...approval, authorisedUntil: '00:00' }, admin, 'PUT')).status, 400);
  assert.equal((await send('/api/system/settings', { settings: { karaoke_public_finish: '23:30' } }, admin)).status, 400);
  assert.equal((await send('/api/system/settings', { settings: { karaoke_public_finish: '22:00' } }, admin)).status, 200);
  assert.equal((await availability(2)).publicFinish, '22:00');
  assert.equal((await checkout('20:30', 2, 18400)).status, 400);
  assert.equal((await database.getReservationByPaymentSession(session.id)).status, 'Confirmed');

  console.log('Passed public Stripe quotes and signed settlement, cutoff enforcement, authenticated LKC late payment and source, licensing audits, staff booking, shared conflicts and reservation preservation.');
} finally {
  globalThis.fetch = nativeFetch;
  if (server) await new Promise(resolve => server.close(resolve));
  if (db) await db.end();
  await pg.stop();
}
