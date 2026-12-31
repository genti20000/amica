// Explicitly allow only the two official public checkout origins.
export function checkoutOriginAllowed(origin: string | undefined): boolean {
  return origin === undefined || origin === 'https://www.amicasoho.com' || origin === 'https://tickets.amicasoho.com';
}
// Availability must not advertise more than the existing 80-person event guard permits.
export function remainingPartyCapacity(stock: number, soldOrHeld: number, otherReservedCovers: number): number {
  if (![stock, soldOrHeld, otherReservedCovers].every(n => Number.isSafeInteger(n) && n >= 0)) return 0;
  return Math.max(0, Math.min(stock, 80 - soldOrHeld - otherReservedCovers));
}

// Dec 30: 47 peak reservations less 17 confirmed ticket holders and 2 linked
// dinner covers. Reserve 15 Fatsoma places plus all direct paid/held orders.
// 31 Dec 20:35 GMT: 19 party tickets sold or held. Owner approved 25 more,
// knowingly above the 80-person guard. Quota 44 = 19 + 25. Ticket ceiling 62
// keeps dinner 16 and legacy party 2, and leaves those 25 places.
export const verifiedNyeRoster = '1d5e1fd05495c5aa30359dc9e8303333';
export const nyePartyTicketCeiling = 62;
export const nyePartyOrderQuota = 44;
export function verifiedPartyCapacity(stock: number, soldOrHeld: number, otherReservedCovers: number,
  roster: string, newParty: number, dinner: number, legacyParty: number, legacyDinner: number): number {
  if (![stock,soldOrHeld,otherReservedCovers,newParty,dinner,legacyParty,legacyDinner].every(n=>Number.isSafeInteger(n)&&n>=0)) return 0;
  const quota = Math.max(0,nyePartyOrderQuota-newParty);
  // Any changed allocation pauses the special release. Do not assume a new booking departs before 10.
  if(roster!==verifiedNyeRoster || dinner!==16 || legacyParty!==2 || legacyDinner!==0)
    return 0;
  return Math.max(0,Math.min(stock,quota,nyePartyTicketCeiling-soldOrHeld));
}

// Inject transport so expiry races and failed calls are independently testable.
export async function resolveDuePartySession<T extends {status?:string;payment_status?:string}>(
  session:T, due:boolean, belongs:(s:T)=>boolean,
  expire:()=>Promise<T|null>, refresh:()=>Promise<T|null>
):Promise<T|null>{
  if(!belongs(session))return null;
  if(!due||session.status!=='open')return session;
  if(session.payment_status!=='unpaid')return null;
  const terminal=(s:T|null):s is T=>Boolean(s&&belongs(s)&&['expired','complete'].includes(s.status||''));
  const ended=await expire();
  if(terminal(ended))return ended;
  const latest=await refresh();
  return terminal(latest)?latest:null;
}
