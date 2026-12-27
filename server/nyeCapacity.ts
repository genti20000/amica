// Explicitly allow only the two official public checkout origins.
export function checkoutOriginAllowed(origin: string | undefined): boolean {
  return origin === undefined || origin === 'https://www.amicasoho.com' || origin === 'https://tickets.amicasoho.com';
}
// Availability must not advertise more than the existing 80-person event guard permits.
export function remainingPartyCapacity(stock: number, soldOrHeld: number, otherReservedCovers: number): number {
  if (![stock, soldOrHeld, otherReservedCovers].every(n => Number.isSafeInteger(n) && n >= 0)) return 0;
  return Math.max(0, Math.min(stock, 80 - soldOrHeld - otherReservedCovers));
}
