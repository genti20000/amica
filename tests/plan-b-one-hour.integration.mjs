import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile,appendFile,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const fixture=process.env.TEST_EMBEDDED_POSTGRES_MODULE;
if(!fixture)throw new Error('Provide a local embedded-postgres test module.');
const {default:EmbeddedPostgres}=await import(fixture);
const port=Number(process.env.TEST_POSTGRES_PORT||25445);
const root=await mkdtemp(join(tmpdir(),'amica-plan-b-it-'));
const pg=new EmbeddedPostgres({databaseDir:join(root,'db'),port,user:'postgres',password:'fixture-only',persistent:false,autoRehydrateSymlinks:true});
await pg.initialise();
await appendFile(join(root,'db','postgresql.conf'),"\nunix_socket_directories = ''\n");
await pg.start();
let db;
try {
  const pre=pg.getPgClient();
  await pre.connect();
  await pre.query('CREATE ROLE anon; CREATE ROLE authenticated;');
  await pre.query(await readFile(new URL('../supabase/migrations/20261008222905_amica_booking_schema.sql',import.meta.url),'utf8'));
  await pre.query("ALTER TABLE blocked_dates ADD COLUMN scope text NOT NULL DEFAULT 'all';");
  await pre.end();
  Object.assign(process.env,{
    POSTGRES_URL:'postgres://postgres:fixture-only@127.0.0.1:'+port+'/postgres',
    PLAN_B_ENABLED:'true',NODE_ENV:'test'
  });
  const mod=await import('../server/db.ts');
  db=mod.db;
  db.options.ssl=false;
  const next=new Date(Date.now()+7*86400000);
  while(next.getUTCDay()!==5)next.setUTCDate(next.getUTCDate()+1);
  const date=next.toISOString().slice(0,10);
  const input={requestId:randomUUID(),date,slot:'19:00',guests:10,durationMinutes:60,amountPence:16000,
    guest_name:'Fixture Guest',email:'fixture@example.invalid',phone:'0000000000'};
  assert.ok((await mod.karaokeSlots(date,1)).includes('19:00'));
  const hold=await mod.createPlanBHold(input);
  const {rows:[record]}=await db.query('SELECT duration_minutes,total_price_pence,status FROM reservations WHERE booking_id=$1',[hold.bookingId]);
  assert.deepEqual(record,{duration_minutes:60,total_price_pence:16000,status:'Pending Payment'});
  assert.equal((await mod.karaokeSlots(date,1)).includes('19:30'),false);
  assert.ok((await mod.karaokeSlots(date,2)).includes('20:00'));
  await assert.rejects(mod.createPlanBHold({...input,requestId:randomUUID(),slot:'19:30'}),/already reserved/);
  await assert.rejects(mod.createReservation({guest_name:input.guest_name,email:input.email,phone:input.phone,guests:10,
    reservation_date:date,time_slot:'21:00',seating_area:'Karaoke Room',duration_minutes:60}),/at least two hours/);
  console.log('Passed: AMICA one-hour £160 hold, overlap protection, two-hour availability, no direct checkout change.');
} finally {
  if(db)await db.end();
  await pg.stop();
}
