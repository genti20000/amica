export const KARAOKE_CHECKOUT_LAST_START = '23:00';
export const KARAOKE_CHECKOUT_WINDOW_MINUTES = 35;

export function isKaraokeEnquiryStart(slot: string): boolean {
  // Slots after midnight belong to the same evening's service.
  return slot > KARAOKE_CHECKOUT_LAST_START || slot < '05:00';
}


export const KARAOKE_ONE_HOUR_PER_GUEST_PENCE = 1500;
export const KARAOKE_TWO_HOURS_PER_GUEST_PENCE = 2300;
export const KARAOKE_EXTRA_HOUR_PENCE = 9000;

export function karaokePrice(guests: number, hours: number): number {
  const perGuest = hours === 1 ? KARAOKE_ONE_HOUR_PER_GUEST_PENCE : KARAOKE_TWO_HOURS_PER_GUEST_PENCE;
  return guests * perGuest + Math.max(0, hours - 2) * KARAOKE_EXTRA_HOUR_PENCE;
}
