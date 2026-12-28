// Explicitly allow only the two official public checkout origins.
export function checkoutOriginAllowed(origin: string | undefined): boolean {
  return origin === undefined || origin === 'https://www.amicasoho.com' || origin === 'https://tickets.amicasoho.com';
}
// Availability must not advertise more than the existing 80-person event guard permits.
export function remainingPartyCapacity(stock: number, soldOrHeld: number, otherReservedCovers: number): number {
  if (![stock, soldOrHeld, otherReservedCovers].every(n => Number.isSafeInteger(n) && n >= 0)) return 0;
  return Math.max(0, Math.min(stock, 80 - soldOrHeld - otherReservedCovers));
}

// Owner explicitly confirmed on 27 Dec 2026, 18:51 GMT: no more than 60
// existing guests at any point from 22:00, including other channels and karaoke.
// Fingerprint covers the then-current active NYE and overnight reservations.
// This event-specific release never raises the venue ceiling or changes bookings.
export const verifiedNyeRoster = 'eafb7b820d5000baa6831cfa2e279a9d';
export function verifiedPartyCapacity(stock: number, soldOrHeld: number, otherReservedCovers: number,
  roster: string, newParty: number, dinner: number, legacyParty: number, legacyDinner: number): number {
  if (![stock,soldOrHeld,otherReservedCovers,newParty,dinner,legacyParty,legacyDinner].every(n=>Number.isSafeInteger(n)&&n>=0)) return 0;
  const quota = Math.max(0,20-newParty);
  // Any changed allocation pauses the special release. Do not assume a new booking departs before 10.
  if(roster!==verifiedNyeRoster || dinner!==16 || legacyParty!==2 || legacyDinner!==0)
    return 0;
  return Math.max(0,Math.min(stock,quota,80-60-newParty));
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
