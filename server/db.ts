import { randomUUID } from 'node:crypto';
import type { KaraokeBookingSource } from '../src/types.js';
import { decideHold, planBSumUpPaymentRef } from './planBHoldPolicy.mjs';
import pg from 'pg';
import { supabaseCa } from './supabaseCa.js';
import { isSpecialOpeningDate, isTableServiceDate } from '../src/lib/specialOpening.js';
import { initialTableOpeningTimes, openingTimePrefix, validOpeningTime, permittedTableStart, serviceSlotMinute } from '../src/lib/tableOpeningTimes.js';
import { serviceInstant } from '../src/lib/serviceTime.js';
import { KARAOKE_LATE_FINISH_OPTIONS, KARAOKE_SERVICE_CLOSE, KARAOKE_STARTS, karaokeAllowedByApproval, karaokeFinishesBy, karaokeNeedsLateApproval, karaokePublicFinish } from '../src/lib/karaokeCheckout.js';
import { appliesToKaraoke, appliesToRestaurant, isFullDay, tableBlockClashes, karaokeBlockClashes as karaokeWindowClashes, validWindow } from '../src/lib/tableBlocks.js';
import { fitsBookingCapacity, fitsKaraokeCapacity, getKaraokeRoom, isKaraokeRoom, occupyingStatuses } from '../src/lib/bookingCapacity.js';
export class BookingValidationError extends Error { name = 'BookingValidationError'; }

// Vercel Marketplace provides the Supabase transaction-pooler URL server-side.
const connectionString = process.env.POSTGRES_URL;
const dbUrl = connectionString ? new URL(connectionString) : null;
if (dbUrl) { dbUrl.searchParams.delete('sslmode'); dbUrl.searchParams.delete('pgbouncer'); }
export const db = new pg.Pool({ connectionString: dbUrl?.toString(), ssl: { ca: supabaseCa, rejectUnauthorized: true }, max: 2, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 });
export async function transaction<T>(run: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  if (!connectionString) throw new Error('Supabase database is not configured.');
  const client = await db.connect();
  try { await client.query('BEGIN'); const result = await run(client); await client.query('COMMIT'); return result; }
  catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}
export async function logAudit(bookingId: string, action: string, actor: string, details: string, client: pg.Pool | pg.PoolClient = db) {
  await client.query('INSERT INTO booking_audit_logs (booking_id, action, actor, details, created_at) VALUES ($1,$2,$3,$4,$5)', [bookingId,action,actor,details,new Date().toISOString()]);
}
export interface ReservationRow {
  id: number;
  booking_id: string;
  booking_source?: KaraokeBookingSource | null;
  guest_name: string;
  email: string;
  phone: string;
  guests: number;
  reservation_date: string;
  time_slot: string;
  duration_minutes: number;
  total_price_pence: number | null;
  payment_status: string;
  payment_session_id: string | null;
  seating_area: string;
  special_occasion: string | null;
  dietary_notes: string | null;
  status: string;
  table_number: string | null;
  qr_code_value: string;
  ip_address: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingAuditRow {
  id: number;
  booking_id: string;
  action: string;
  actor: string;
  details: string | null;
  created_at: string;
}

export interface BlockedDateRow {
  scope?: 'all' | 'main' | 'karaoke';
  id: number;
  blocked_date: string;
  is_full_day: number;
  start_time: string | null;
  end_time: string | null;
  reason: string;
  notes: string | null;
  created_at: string;
}


export async function getAllReservations(filters?: { search?: string; date?: string; status?: string; guests?: number }): Promise<ReservationRow[]> {
  const where: string[] = []; const values: unknown[] = [];
  const param = (v: unknown) => { values.push(v); return '$' + values.length; };
  if (filters?.search) { const n=param('%'+filters.search+'%'); where.push(`(guest_name ILIKE ${n} OR email ILIKE ${n} OR phone ILIKE ${n} OR booking_id ILIKE ${n})`); }
  if (filters?.date) where.push('reservation_date = '+param(filters.date));
  if (filters?.status && filters.status !== 'all') where.push('status = '+param(filters.status));
  if (filters?.guests) where.push('guests = '+param(filters.guests));
  return (await db.query('SELECT * FROM reservations'+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY reservation_date, time_slot, id DESC',values)).rows;
}
export async function getReservationById(bookingId: string): Promise<{ reservation: ReservationRow | null; auditLogs: BookingAuditRow[] }> {
  const [booking, audit] = await Promise.all([db.query('SELECT * FROM reservations WHERE booking_id=$1',[bookingId]), db.query('SELECT * FROM booking_audit_logs WHERE booking_id=$1 ORDER BY id DESC',[bookingId])]);
  return {reservation: booking.rows[0] || null, auditLogs: audit.rows};
}

// LKC holds use the existing reservations table so direct AMICA bookings and closures
// see the same occupancy. The prefix is reserved for the authenticated integration.
const PLAN_B_PREFIX='LKC-PLANB-';
export const PLAN_B_TTL_MS=12*60*1000;
const isPlanB=(id:string)=>id.startsWith(PLAN_B_PREFIX);

export function getKaraokeBookingSource(reservation: Pick<ReservationRow, 'booking_id' | 'seating_area' | 'booking_source'>): KaraokeBookingSource | undefined {
  if (!isKaraokeRoom(reservation.seating_area)) return undefined;
  return isPlanB(reservation.booking_id) ? 'London Karaoke Club' : reservation.booking_source ?? 'AMICA Soho';
}

// Partner prices are needed for settlement, but should not appear in AMICA booking views.
export function getReservationDisplayPrice(reservation: Pick<ReservationRow, 'booking_id' | 'seating_area' | 'booking_source' | 'total_price_pence'>): number | null {
  return getKaraokeBookingSource(reservation) === 'London Karaoke Club' ? null : reservation.total_price_pence;
}
function requirePlanB() {
  if (process.env.PLAN_B_ENABLED !== 'true') throw new BookingValidationError('PLAN B is disabled.');
}
function planBExpiry(row:ReservationRow) {
  return new Date(row.created_at).getTime()+PLAN_B_TTL_MS;
}
async function expirePlanBHolds(client:pg.PoolClient) {
  // Only called while the shared booking advisory lock is held. Never expire native AMICA checkout.
  const rows=await client.query("UPDATE reservations SET status='Cancelled',payment_status='expired',updated_at=now() WHERE booking_id LIKE 'LKC-PLANB-%' AND status='Pending Payment' AND payment_status='pending' AND created_at::timestamptz <= clock_timestamp()-interval '12 minutes' RETURNING booking_id");
  for(const row of rows.rows) await logAudit(row.booking_id,'PLAN_B_HOLD_EXPIRED','LKC_INTEGRATION','Temporary hold expired.',client);
}
export async function reapPlanBHolds() {
  await transaction(async client=>{
    await client.query('SELECT pg_advisory_xact_lock(230017)');
    await expirePlanBHolds(client);
  });
}
export const karaokeLicencePrefix = 'karaoke_licence:';
type KaraokeLicenceApproval = { authorisedUntil: string; reference: string; approvedBy: string; recordedAt: string };
type KaraokeSession = { reservation_date: string; time_slot: string; duration_minutes?: number };

export async function getKaraokeLicence(date: string, client: pg.Pool | pg.PoolClient = db): Promise<KaraokeLicenceApproval | null> {
  const result = await client.query('SELECT value FROM venue_settings WHERE key=$1', [karaokeLicencePrefix + date]);
  return result.rows[0] ? JSON.parse(result.rows[0].value) : null;
}

export async function setKaraokeLicence(date: string, input: Omit<KaraokeLicenceApproval, 'recordedAt'>) {
  const { authorisedUntil } = input;
  if (!KARAOKE_LATE_FINISH_OPTIONS.includes(authorisedUntil) ||
      typeof input.reference !== 'string' || !input.reference.trim() || input.reference.length > 250 ||
      typeof input.approvedBy !== 'string' || !input.approvedBy.trim() || input.approvedBy.length > 80) {
    throw new BookingValidationError('Enter the verified licensing reference, authorised finish time and approving manager.');
  }
  await ensureReservationPricingColumns();
  return transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(230017)');
    if (!(await acceptsServiceDate(client, date))) throw new BookingValidationError('Open this service date first.');
    const active = await client.query(
      "SELECT time_slot,duration_minutes FROM reservations WHERE reservation_date=$1 AND seating_area IN ('Karaoke Room', 'Karaoke Room 2') AND status=ANY($2::text[])",
      [date, occupyingStatuses],
    );
    if (active.rows.some(row => !karaokeAllowedByApproval(date, row.time_slot, row.duration_minutes, authorisedUntil))) {
      throw new BookingValidationError('An existing reservation ends after this time. Resolve it before shortening the authorisation.');
    }
    const approval = { authorisedUntil, reference: input.reference.trim(), approvedBy: input.approvedBy.trim(), recordedAt: new Date().toISOString() };
    await client.query(
      'INSERT INTO venue_settings (key,value,updated_at) VALUES ($1,$2,$3) ON CONFLICT (key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at',
      [karaokeLicencePrefix + date, JSON.stringify(approval), approval.recordedAt],
    );
    await logAudit('SYSTEM_SETTINGS', 'KARAOKE_LICENCE_APPROVED', 'ADMIN_PORTAL', JSON.stringify({ date, ...approval }), client);
    return approval;
  });
}

async function recordKaraokeApproval(client: pg.PoolClient, id: string, session: KaraokeSession) {
  const { reservation_date: date, time_slot: start, duration_minutes: minutes = 120 } = session;
  if (!karaokeNeedsLateApproval(date, start, minutes)) return;
  const approval = await getKaraokeLicence(date, client);
  if (!approval || !karaokeAllowedByApproval(date, start, minutes, approval.authorisedUntil)) {
    throw new BookingValidationError('Management must record verified licensing authorisation covering the full late-night session.');
  }
  await logAudit(id, 'KARAOKE_LATE_SESSION_APPROVED', 'ADMIN_PORTAL', JSON.stringify({ date, ...approval }), client);
}

const karaokeBlockClashes=(rows:any[],slot:string,hours:number)=>rows.some(r=>karaokeWindowClashes(r,slot,hours*60));
export async function karaokeSlots(date:string,hours:number,staff=false,roomId='Karaoke Room'):Promise<string[]> {
  const room=getKaraokeRoom(roomId);
  if(!room) throw new BookingValidationError('Unknown karaoke room.');
  if (!(await acceptsServiceDate(db, date))) return [];
  await ensureReservationPricingColumns();
  if(process.env.PLAN_B_ENABLED==='true') await reapPlanBHolds();
  const [booked,blocks,settings]=await Promise.all([
    db.query('SELECT guests,reservation_date,time_slot,duration_minutes,seating_area FROM reservations WHERE seating_area=$1 AND reservation_date=$2 AND status=ANY($3::text[])',[roomId,date,occupyingStatuses]),
    db.query("SELECT is_full_day,start_time,end_time,to_jsonb(blocked_dates)->>'scope' AS scope FROM blocked_dates WHERE blocked_date=$1",[date]),getVenueSettings()
  ]);
  const cutoff=staff?0:Number(settings.cutoff_hours??1);
  return KARAOKE_STARTS.filter(slot=>{
    const start=serviceInstant(date,slot);
    return start>=Date.now()+(Number.isFinite(cutoff)&&cutoff>=0?cutoff:1)*3600000 && karaokeFinishesBy(date, slot, hours * 60, KARAOKE_SERVICE_CLOSE) && !karaokeBlockClashes(blocks.rows,slot,hours) && fitsKaraokeCapacity({reservation_date:date,time_slot:slot,guests:room.minGuests,duration_minutes:hours*60,seating_area:roomId},booked.rows);
  });
}

async function assertCapacity(client: pg.PoolClient, candidate: Pick<ReservationRow, 'guests' | 'reservation_date' | 'time_slot'> & Partial<Pick<ReservationRow, 'seating_area' | 'duration_minutes'>>, excludeId = '') {
  const rows = await client.query(`SELECT guests, reservation_date, time_slot, seating_area, duration_minutes FROM reservations
    WHERE reservation_date BETWEEN (($1::date - 1)::text) AND (($1::date + 1)::text)
    AND status = ANY($2::text[]) AND booking_id <> $3`, [candidate.reservation_date, occupyingStatuses, excludeId]);
  const isKaraoke = isKaraokeRoom(candidate.seating_area);
  const relevant = rows.rows.filter(row => isKaraoke ? row.seating_area === candidate.seating_area : !isKaraokeRoom(row.seating_area));
  if(isKaraoke && karaokeBlockClashes((await client.query("SELECT is_full_day,start_time,end_time,to_jsonb(blocked_dates)->>'scope' AS scope FROM blocked_dates WHERE blocked_date=$1",[candidate.reservation_date])).rows,candidate.time_slot,(candidate.duration_minutes??120)/60)) throw new BookingValidationError('The room is blocked during this session.');
  if (isKaraoke && !fitsKaraokeCapacity(candidate, relevant)) throw new BookingValidationError('The karaoke room is already reserved during this session. Please choose another time.');
  if (!isKaraoke && !fitsBookingCapacity(candidate, relevant)) throw new BookingValidationError('There are not enough tables available for this two-hour reservation. Please choose another time or contact the venue.');
}
let pricingColumnsReady: Promise<void> | undefined;
async function ensureReservationPricingColumns() {
  if (!pricingColumnsReady) {
    pricingColumnsReady = (async () => {
      await db.query('ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS duration_minutes smallint NOT NULL DEFAULT 120');
      await db.query('ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS total_price_pence integer');
      await db.query("ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS payment_status varchar(20) NOT NULL DEFAULT 'unpaid'");
      await db.query('ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS payment_session_id text');
      await db.query('ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS booking_source text');
    })().catch((error) => { pricingColumnsReady = undefined; throw error; });
  }
  await pricingColumnsReady;
}
export async function createReservation(data: { booking_id?: string; booking_source?: KaraokeBookingSource; guest_name: string; email: string; phone: string; guests: number; reservation_date: string; time_slot: string; seating_area: string; special_occasion?: string; dietary_notes?: string; ip_address?: string; actor?: string; bypassCutoff?: boolean; duration_minutes?: number; total_price_pence?: number; statusOverride?: string; paymentStatus?: string }, internalPlanB=false, transactionClient?: pg.PoolClient): Promise<ReservationRow> {
  if (data.booking_id && isPlanB(data.booking_id) !== internalPlanB) throw new BookingValidationError('Invalid booking reference.');
  if (internalPlanB) requirePlanB();
  // The NYE checkout already owns its transaction; schema is installed before use.
  if (!transactionClient) await ensureReservationPricingColumns();
  const save = async (client: pg.PoolClient) => {
    // Serialize booking creation with blackout changes to avoid a check/write race.
    await client.query('SELECT pg_advisory_xact_lock(230017)');
    if (process.env.PLAN_B_ENABLED==='true') await expirePlanBHolds(client);
    if (internalPlanB) {
      const prior=(await client.query('SELECT * FROM reservations WHERE booking_id=$1 FOR UPDATE',[data.booking_id])).rows[0] as ReservationRow|undefined;
      if(prior){
        if(prior.reservation_date!==data.reservation_date || prior.time_slot!==data.time_slot || prior.guests!==data.guests || prior.duration_minutes!==data.duration_minutes || prior.total_price_pence!==data.total_price_pence || prior.email!==data.email.trim() || prior.phone!==data.phone.trim() || prior.guest_name!==data.guest_name.trim()) throw new BookingValidationError('Booking reference already used with different details.');
        if(prior.status!=='Pending Payment'||prior.payment_status!=='pending') throw new BookingValidationError('Booking reference is no longer available.');
        return prior;
      }
      if(serviceInstant(data.reservation_date,data.time_slot)<=Date.now()+PLAN_B_TTL_MS) throw new BookingValidationError('Not enough time for checkout before the session.');
    }
    if (!(await acceptsServiceDate(client, data.reservation_date))) {
      throw new BookingValidationError('The venue is closed on the selected date.');
    }
    if (!isKaraokeRoom(data.seating_area)) {
      const openings=await getTableOpeningTimes(client);
      const allowLegacyStaffLateSlots=Boolean(data.bypassCutoff) && !isSpecialOpeningDate(data.reservation_date);
      if (!permittedTableStart(data.reservation_date,data.time_slot,openings,allowLegacyStaffLateSlots)) {
        throw new BookingValidationError('Choose a table reservation within the opening hours for this date.');
      }
    }
    const blocked = await isDateBlocked(data.reservation_date,data.time_slot,client,isKaraokeRoom(data.seating_area),data.duration_minutes??120);
    if (blocked.blocked) throw new BookingValidationError('This service date or time is unavailable.');
    const settings=Object.fromEntries((await client.query('SELECT key,value FROM venue_settings')).rows.map(r=>[r.key,r.value]));
    const cutoff=Number(settings.cutoff_hours ?? 1);
    if (!data.bypassCutoff && serviceInstant(data.reservation_date,data.time_slot)<Date.now()+(Number.isFinite(cutoff)&&cutoff>=0?cutoff:1)*3600000) throw new BookingValidationError('Please choose a later reservation time. The booking cutoff has passed.');
    if(!isKaraokeRoom(data.seating_area) && (data.guests < Number(settings.min_pax||1) || data.guests > Number(settings.max_pax||20))) throw new BookingValidationError('Please choose a supported party size.');
    const durationMinutes = data.duration_minutes ?? 120;
    if (!Number.isInteger(durationMinutes) || durationMinutes < (isKaraokeRoom(data.seating_area) ? 60 : 120) || durationMinutes > 600 || durationMinutes % 60 !== 0) throw new BookingValidationError(isKaraokeRoom(data.seating_area) ? 'Karaoke reservations must last at least one hour.' : 'Table reservations must last at least two hours.');
    if (isKaraokeRoom(data.seating_area) && data.actor === 'GUEST_KARAOKE_CHECKOUT' &&
        !karaokeFinishesBy(data.reservation_date, data.time_slot, durationMinutes, karaokePublicFinish(settings.karaoke_public_finish))) {
      throw new BookingValidationError('This session finishes after online booking hours. Enquire with AMICA.');
    }
    await assertCapacity(client, { ...data, duration_minutes: durationMinutes });
    const status=data.statusOverride || (settings.auto_confirm==='false'?'Pending':'Confirmed');
    const paymentStatus=data.paymentStatus || 'unpaid';
    const id = data.booking_id || 'AMICA-'+randomUUID(); const now=new Date().toISOString();
    const result = await client.query(`INSERT INTO reservations (booking_id, guest_name, email, phone, guests, reservation_date, time_slot, seating_area, special_occasion, dietary_notes, status, qr_code_value, ip_address, created_at, updated_at, duration_minutes, total_price_pence, payment_status, payment_session_id, booking_source) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$14,$11,$12,$13,$13,$15,$16,$17,NULL,$18) RETURNING *`,[id,data.guest_name.trim(),data.email.trim(),data.phone.trim(),data.guests,data.reservation_date,data.time_slot,data.seating_area,data.special_occasion||'',data.dietary_notes||'',`AMICA-SOHO-${id}`,data.ip_address||null,now,status,durationMinutes,data.total_price_pence??null,paymentStatus,data.booking_source??null]);
    if (isKaraokeRoom(data.seating_area) && data.actor !== 'GUEST_KARAOKE_CHECKOUT') {
      await recordKaraokeApproval(client, id, { ...data, duration_minutes: durationMinutes });
    }
    await logAudit(id,status==='Pending Payment'?'RESERVATION_PENDING_PAYMENT':status==='Pending'?'RESERVATION_PENDING':'RESERVATION_CONFIRMED',data.actor||'GUEST_WEB_BOOKING',status==='Pending Payment'?'Reservation is awaiting secure payment.':`Reservation saved for ${data.guests} guests.`,client);
    return result.rows[0];
  };
  return transactionClient ? save(transactionClient) : transaction(save);
}
// These functions are server-only. Do not expose via an unauthenticated route.
export async function createPlanBHold(input:{requestId:string;guest_name:string;email:string;phone:string;guests:number;date:string;slot:string;durationMinutes:number;amountPence:number}) {
  requirePlanB();
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.requestId)) throw new BookingValidationError('Invalid request ID.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(input.date)||!Number.isFinite(Date.parse(input.date+'T12:00:00Z'))||new Date(input.date+'T12:00:00Z').toISOString().slice(0,10)!==input.date) throw new BookingValidationError('Invalid service date.');
  if(!KARAOKE_STARTS.includes(input.slot)||!Number.isInteger(input.durationMinutes)||input.durationMinutes<60||input.durationMinutes>600||input.durationMinutes%60!==0||serviceInstant(input.date,input.slot)+input.durationMinutes*60000>serviceInstant(input.date,'03:00')) throw new BookingValidationError('Invalid karaoke service window.');
  if(!Number.isInteger(input.guests)||input.guests<8||input.guests>15||!Number.isSafeInteger(input.amountPence)||input.amountPence<1||input.amountPence>1000000) throw new BookingValidationError('Invalid guest count or payment amount.');
  if(typeof input.guest_name!=='string'||!input.guest_name.trim()||input.guest_name.length>100||typeof input.phone!=='string'||!input.phone.trim()||input.phone.length>30||typeof input.email!=='string'||input.email.length>128) throw new BookingValidationError('Invalid contact details.');
  const reservation=await createReservation({booking_id:PLAN_B_PREFIX+input.requestId.toLowerCase(),guest_name:input.guest_name,email:input.email,phone:input.phone,guests:input.guests,reservation_date:input.date,time_slot:input.slot,duration_minutes:input.durationMinutes,total_price_pence:input.amountPence,seating_area:'Karaoke Room',special_occasion:'LKC PLAN B',actor:'LKC_INTEGRATION',statusOverride:'Pending Payment',paymentStatus:'pending'},true);
  return {bookingId:reservation.booking_id,expiresAt:planBExpiry(reservation),checkoutId:reservation.payment_session_id?.startsWith('sumup:')?reservation.payment_session_id.slice(6):null};
}
export async function bindPlanBCheckout(id:string,checkoutId:string,checkoutExpiresAt:number) {
  requirePlanB();
  const paymentRef=planBSumUpPaymentRef(checkoutId);
  if(!isPlanB(id)||!paymentRef||!Number.isSafeInteger(checkoutExpiresAt)) throw new BookingValidationError('Invalid checkout.');
  return transaction(async client=>{
    await client.query('SELECT pg_advisory_xact_lock(230017)');
    const row=(await client.query('SELECT * FROM reservations WHERE booking_id=$1 FOR UPDATE',[id])).rows[0] as ReservationRow|undefined;
    if(!row||row.status!=='Pending Payment'||row.payment_status!=='pending'||planBExpiry(row)<=Date.now()||checkoutExpiresAt<=Date.now()||checkoutExpiresAt>planBExpiry(row)) throw new BookingValidationError('Hold or checkout expired.');
    if(row.payment_session_id&&row.payment_session_id!==paymentRef) throw new BookingValidationError('Checkout already attached.');
    const existing=await client.query('SELECT 1 FROM reservations WHERE payment_session_id=$1 AND booking_id<>$2 LIMIT 1',[paymentRef,id]);
    if(existing.rowCount) throw new BookingValidationError('Checkout reference already used.');
    await client.query('UPDATE reservations SET payment_session_id=$1,updated_at=now() WHERE booking_id=$2',[paymentRef,id]);
    return {bookingId:id,expiresAt:planBExpiry(row)};
  });
}
export async function settlePlanBHold(id:string,event:{type:'paid'|'release'|'expire';paymentRef?:string;amount?:number;currency?:string;checkoutTerminal?:boolean}) {
  // Must remain usable for in-flight payments even if new bookings are switched off.
  if(!isPlanB(id)) throw new BookingValidationError('Invalid PLAN B reference.');
  return transaction(async client=>{
    await client.query('SELECT pg_advisory_xact_lock(230017)');
    const row=(await client.query('SELECT * FROM reservations WHERE booking_id=$1 FOR UPDATE',[id])).rows[0] as ReservationRow|undefined;
    if(!row) throw new BookingValidationError('Hold not found.');
    const state=row.status==='Pending Payment'&&row.payment_status==='pending'?'held':row.payment_status==='paid'?'confirmed':row.payment_status==='expired'?'expired':'released';
    if(event.type==='release'&&row.payment_session_id&&event.paymentRef!==row.payment_session_id) throw new BookingValidationError('Checkout reference does not match.');
    const decision=decideHold({state,expiresAt:planBExpiry(row),paymentRef:row.payment_session_id,expectedAmount:row.total_price_pence},event,Date.now());
    if(decision.action==='confirm'){
      await assertCapacity(client,row,id);
      await client.query("UPDATE reservations SET status='Confirmed',payment_status='paid',updated_at=now() WHERE booking_id=$1",[id]);
      await logAudit(id,'PLAN_B_CONFIRMED','LKC_INTEGRATION','Verified payment confirmed.',client);
    } else if(state==='held'&&(decision.state==='expired'||decision.state==='released')){
      await client.query("UPDATE reservations SET status='Cancelled',payment_status=$2,updated_at=now() WHERE booking_id=$1",[id,decision.state==='expired'?'expired':'failed']);
      await logAudit(id,'PLAN_B_HOLD_RELEASED','LKC_INTEGRATION',decision.action,client);
    }
    // LKC must persist refund_required and reconcile it with SumUp idempotently.
    return {bookingId:id,...decision};
  });
}
export async function attachKaraokePaymentSession(bookingId: string, sessionId: string): Promise<void> {
  if(isPlanB(bookingId)) throw new BookingValidationError('Use the PLAN B checkout binding.');
  await ensureReservationPricingColumns();
  const result = await db.query("UPDATE reservations SET payment_session_id=$1, updated_at=$2 WHERE booking_id=$3 AND status='Pending Payment' AND payment_status='pending' RETURNING booking_id", [sessionId,new Date().toISOString(),bookingId]);
  if (!result.rows.length) throw new Error('The pending karaoke reservation could not be linked to checkout.');
}
export async function getReservationByPaymentSession(sessionId: string): Promise<ReservationRow | null> {
  await ensureReservationPricingColumns();
  return (await db.query("SELECT * FROM reservations WHERE payment_session_id=$1 AND booking_id NOT LIKE 'LKC-PLANB-%' LIMIT 1",[sessionId])).rows[0] || null;
}
export async function changeKaraokePaymentState(sessionId: string, state: 'paid' | 'expired' | 'failed'): Promise<{reservation: ReservationRow | null; changed: boolean}> {
  await ensureReservationPricingColumns();
  return transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(230017)');
    const current=(await client.query("SELECT * FROM reservations WHERE payment_session_id=$1 AND booking_id NOT LIKE 'LKC-PLANB-%' FOR UPDATE",[sessionId])).rows[0] as ReservationRow | undefined;
    if(!current) return {reservation:null,changed:false};
    if(current.payment_status!=='pending' || current.status!=='Pending Payment') return {reservation:current,changed:false};
    const paid=state==='paid';
    const status=paid?'Confirmed':'Cancelled';
    const result=await client.query('UPDATE reservations SET status=$1,payment_status=$2,updated_at=$3 WHERE booking_id=$4 RETURNING *',[status,state,new Date().toISOString(),current.booking_id]);
    await logAudit(current.booking_id,paid?'KARAOKE_PAYMENT_CONFIRMED':'KARAOKE_PAYMENT_'+state.toUpperCase(),'STRIPE_WEBHOOK',paid?'Stripe payment completed.':'Stripe checkout did not complete.',client);
    return {reservation:result.rows[0],changed:true};
  });
}
export async function failKaraokeCheckout(bookingId: string): Promise<void> {
  if(isPlanB(bookingId)) throw new BookingValidationError('Use PLAN B settlement.');
  await ensureReservationPricingColumns();
  await transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(230017)');
    const result=await client.query("UPDATE reservations SET status='Cancelled',payment_status='failed',updated_at=$1 WHERE booking_id=$2 AND status='Pending Payment' AND payment_status='pending' RETURNING booking_id",[new Date().toISOString(),bookingId]);
    if(result.rows.length) await logAudit(bookingId,'KARAOKE_CHECKOUT_FAILED','STRIPE_CHECKOUT','Checkout session could not be created.',client);
  });
}
export async function cancelPendingKaraokePayment(bookingId: string, actor='GUEST_KARAOKE_CHECKOUT'): Promise<ReservationRow | null> {
  if(isPlanB(bookingId)) throw new BookingValidationError('Use PLAN B settlement.');
  await ensureReservationPricingColumns();
  return transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(230017)');
    const result=await client.query("UPDATE reservations SET status='Cancelled',payment_status='expired',updated_at=$1 WHERE booking_id=$2 AND status='Pending Payment' AND payment_status='pending' RETURNING *",[new Date().toISOString(),bookingId]);
    if(!result.rows.length)return null;
    await logAudit(bookingId,'KARAOKE_CHECKOUT_CANCELLED',actor,'Guest returned from Stripe without completing payment.',client);
    return result.rows[0];
  });
}

export async function updateReservationStatus(id: string, status: string, actor='ADMIN_PORTAL', notes=''): Promise<ReservationRow | null> {
  if (isPlanB(id)) throw new BookingValidationError('Manage PLAN B reservations through the LKC integration.');
  if (!['Confirmed','Auto-Confirmed','Pending','Seated','Completed','Cancelled','No-Show'].includes(status)) throw new Error('Invalid reservation status.');
  return transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(230017)');
    const current = (await client.query('SELECT * FROM reservations WHERE booking_id=$1', [id])).rows[0];
    if (!current) return null;
    if (occupyingStatuses.includes(status)) {
      if (!occupyingStatuses.includes(current.status) && current.reservation_date >= new Date().toLocaleDateString('en-CA', {timeZone:'Europe/London'}) &&
          !(await acceptsServiceDate(client, current.reservation_date))) {
        throw new BookingValidationError('The venue is closed on the reservation date.');
      }
      if (!occupyingStatuses.includes(current.status) && !isKaraokeRoom(current.seating_area) && current.reservation_date >= new Date().toLocaleDateString('en-CA',{timeZone:'Europe/London'})) {
        if (!permittedTableStart(current.reservation_date,current.time_slot,await getTableOpeningTimes(client),!isSpecialOpeningDate(current.reservation_date))) throw new BookingValidationError('The reservation starts outside opening hours.');
      }
      await assertCapacity(client, current, id);
      if (isKaraokeRoom(current.seating_area) && !occupyingStatuses.includes(current.status)) {
        await recordKaraokeApproval(client, id, current);
      }
    }
    const result = await client.query('UPDATE reservations SET status=$1, updated_at=$2 WHERE booking_id=$3 RETURNING *', [status,new Date().toISOString(),id]);
    await logAudit(id,'STATUS_CHANGED',actor,`${status}. ${notes}`,client);
    return result.rows[0];
  });
}
export async function deleteReservation(id: string, actor='ADMIN_PORTAL', reason='Admin cancellation') {
  if(isPlanB(id)) throw new BookingValidationError('Manage PLAN B reservations through the LKC integration.');
  return transaction(async client => { const result=await client.query("UPDATE reservations SET status='Cancelled', updated_at=$2 WHERE booking_id=$1 RETURNING *",[id,new Date().toISOString()]); if(!result.rows.length)return false; await logAudit(id,'CANCELLED_AND_ARCHIVED',actor,reason,client); return true; });
}
export async function getDatabaseMetadata() {
  const r=await db.query(`SELECT count(*)::int AS "totalBookings", count(*) FILTER (WHERE status IN ('Confirmed','Auto-Confirmed'))::int AS "autoConfirmed", count(*) FILTER (WHERE status='Seated')::int AS seated, coalesce(sum(guests),0)::int AS "totalGuests" FROM reservations`);
  const a=await db.query('SELECT count(*)::int AS count FROM booking_audit_logs'); const b=await db.query('SELECT count(*)::int AS count FROM blocked_dates');
  return {database:'Supabase PostgreSQL',filePath:'Managed Supabase database',sizeBytes:0,...r.rows[0],totalAuditLogs:a.rows[0].count,totalBlockedDates:b.rows[0].count,openingHours:'17:00 – 03:00 (Wednesday to Saturday)'};
}
export async function getBlockedDates(): Promise<BlockedDateRow[]> { return (await db.query('SELECT * FROM blocked_dates ORDER BY blocked_date, id DESC')).rows; }
const serviceMinutes=(v:string)=>{const [h,m]=v.split(':').map(Number);return (h<5?h+24:h)*60+m;};
export async function isDateBlocked(date: string, slot?: string, client: pg.Pool | pg.PoolClient = db, karaoke=false, durationMinutes=120): Promise<{blocked:boolean; reason?:string}> {
  const rows=(await client.query('SELECT * FROM blocked_dates WHERE blocked_date=$1',[date])).rows;
  for(const r of rows) {
    const blocked=karaoke ? appliesToKaraoke(r) && (isFullDay(r) || (slot && karaokeWindowClashes(r,slot,durationMinutes))) : appliesToRestaurant(r) && (isFullDay(r) || (slot && tableBlockClashes(r,slot,durationMinutes)));
    if(blocked)return {blocked:true,reason:r.reason};
  }
  return {blocked:false};
}
export async function addBlockedDate(data:{blocked_date:string;is_full_day:boolean;start_time?:string;end_time?:string;reason:string;notes?:string;actor?:string;scope?:'all'|'main'|'karaoke'}): Promise<BlockedDateRow> {
  if(!data.is_full_day && !validWindow(data.start_time,data.end_time)) throw new BookingValidationError('Choose a start and end within the 12:00–03:00 service window.');
  return transaction(async client=>{
    await client.query('SELECT pg_advisory_xact_lock(230017)');
    if(process.env.PLAN_B_ENABLED==='true') await expirePlanBHolds(client);
    const scope = data.scope ?? (data.is_full_day ? 'all' : 'main');
    if (!['all','main','karaoke'].includes(scope)) throw new BookingValidationError('Invalid closure area.');
    const block={scope,is_full_day:data.is_full_day?1:0,start_time:data.start_time,end_time:data.end_time};
    const existing=await client.query('SELECT seating_area,time_slot,duration_minutes FROM reservations WHERE reservation_date=$1 AND status=$2',[data.blocked_date,'Pending Payment']);
    if(existing.rows.some(row=>isKaraokeRoom(row.seating_area) ? karaokeWindowClashes(block,row.time_slot,row.duration_minutes??120) : tableBlockClashes(block,row.time_slot,row.duration_minutes??120))) throw new BookingValidationError('A checkout is in progress for this area. Wait for it to finish, then try saving the block again.');
    const values=[data.blocked_date,data.is_full_day?1:0,data.is_full_day?null:data.start_time,data.is_full_day?null:data.end_time,data.reason,data.notes||null,new Date().toISOString(),scope];
    const r=await client.query('INSERT INTO blocked_dates (blocked_date,is_full_day,start_time,end_time,reason,notes,created_at,scope) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',values);
    await logAudit('SYSTEM_SETTINGS','BLOCKED_DATE_ADDED',data.actor||'ADMIN_PORTAL',data.blocked_date+' '+scope+(data.is_full_day?' full day':` ${data.start_time}–${data.end_time}`),client);
    return r.rows[0];
  });
}
export async function removeBlockedDate(value:number|string, actor='ADMIN_PORTAL') {
  return transaction(async client=>{await client.query('SELECT pg_advisory_xact_lock(230017)');const key=/^\d+$/.test(String(value))?'id':'blocked_date';const r=await client.query(`DELETE FROM blocked_dates WHERE ${key}=$1 RETURNING id`,[value]);if(!r.rows.length)return false;await logAudit('SYSTEM_SETTINGS','BLOCKED_DATE_REMOVED',actor,String(value),client);return true;});
}
export const specialOpeningPrefix = 'table_special_opening:';
async function acceptsServiceDate(client: pg.Pool | pg.PoolClient, date: string) {
  if (isTableServiceDate(date, [])) return true;
  if (!isSpecialOpeningDate(date)) return false;
  const result = await client.query("SELECT 1 FROM venue_settings WHERE key=$1 AND value='true'", [specialOpeningPrefix + date]);
  return Boolean(result.rowCount);
}

export async function getSpecialOpenings(): Promise<string[]> {
  const {rows} = await db.query("SELECT key FROM venue_settings WHERE starts_with(key,$1) AND value='true' ORDER BY key", [specialOpeningPrefix]);
  return rows.map(row => String(row.key).slice(specialOpeningPrefix.length)).filter(isSpecialOpeningDate);
}

export async function setSpecialOpening(date: string, open: boolean) {
  await transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(230017)');
    const key = specialOpeningPrefix + date;
    if (open) {
      if ((await isDateBlocked(date, undefined, client)).blocked) {
        throw new BookingValidationError('Remove the full-day block before opening this date.');
      }
      const changed = await client.query("INSERT INTO venue_settings (key,value,updated_at) VALUES ($1,'true',$2) ON CONFLICT (key) DO NOTHING", [key,new Date().toISOString()]);
      if (changed.rowCount) await logAudit('SYSTEM_SETTINGS','SPECIAL_OPENING_ADDED','ADMIN_PORTAL',date,client);
    } else {
      const bookings = await client.query("SELECT 1 FROM reservations WHERE reservation_date=$1 AND status=ANY($2::text[]) LIMIT 1", [date,occupyingStatuses]);
      if (bookings.rowCount) throw new BookingValidationError('This date has active reservations. Resolve them before removing the special opening.');
      const changed = await client.query('DELETE FROM venue_settings WHERE key=$1', [key]);
      if (changed.rowCount) await logAudit('SYSTEM_SETTINGS','SPECIAL_OPENING_REMOVED','ADMIN_PORTAL',date,client);
    }
  });
}

export async function getTableOpeningTimes(client: pg.Pool | pg.PoolClient = db): Promise<Record<string,string>> {
  const result=await client.query('SELECT key,value FROM venue_settings WHERE starts_with(key,$1)',[openingTimePrefix]);
  const times: Record<string,string>={...initialTableOpeningTimes};
  for(const row of result.rows) {
    const date=String(row.key).slice(openingTimePrefix.length);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && validOpeningTime(row.value)) times[date]=String(row.value);
  }
  return times;
}
export async function setTableOpeningTime(date:string,time:string) {
  if (!validOpeningTime(time)) throw new BookingValidationError('Choose a half-hour opening time between 12:00 and 23:00.');
  await transaction(async client=>{
    await client.query('SELECT pg_advisory_xact_lock(230017)');
    if (!(await acceptsServiceDate(client, date))) throw new BookingValidationError('Open this service date first.');
    if ((await isDateBlocked(date,undefined,client)).blocked) throw new BookingValidationError('Remove the full-day closure before changing opening hours.');
    const rows=await client.query("SELECT time_slot FROM reservations WHERE reservation_date=$1 AND seating_area NOT IN ('Karaoke Room','Karaoke Room 2') AND status=ANY($2::text[])",[date,occupyingStatuses]);
    if (rows.rows.some(row=>serviceMinutes(String(row.time_slot)) < serviceSlotMinute(time))) throw new BookingValidationError('An existing active reservation starts before the proposed opening time. Keep its current opening hours or resolve that booking first.');
    await client.query('INSERT INTO venue_settings (key,value,updated_at) VALUES ($1,$2,$3) ON CONFLICT (key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at',[openingTimePrefix+date,time,new Date().toISOString()]);
    await logAudit('SYSTEM_SETTINGS','TABLE_OPENING_TIME_UPDATED','ADMIN_PORTAL',date+' '+time,client);
  });
}
export async function getVenueSettings(): Promise<Record<string,string>> { return Object.fromEntries((await db.query('SELECT key,value FROM venue_settings WHERE NOT starts_with(key,$1) AND NOT starts_with(key,$2) AND NOT starts_with(key,$3)', [specialOpeningPrefix,openingTimePrefix,karaokeLicencePrefix])).rows.map(r=>[r.key,r.value])); }
export async function updateVenueSettingsBatch(settings: Record<string,string>, actor='ADMIN_PORTAL') {
  await transaction(async client=>{await client.query('SELECT pg_advisory_xact_lock(230017)'); for(const [key,value] of Object.entries(settings))await client.query('INSERT INTO venue_settings (key,value,updated_at) VALUES ($1,$2,$3) ON CONFLICT (key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at',[key,String(value),new Date().toISOString()]);await logAudit('SYSTEM_SETTINGS','SETTINGS_UPDATED',actor,Object.keys(settings).join(', '),client);});return getVenueSettings();
}
