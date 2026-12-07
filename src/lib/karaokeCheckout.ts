export const KARAOKE_CHECKOUT_LAST_START = '23:00';
export const KARAOKE_CHECKOUT_WINDOW_MINUTES = 35;

export function isKaraokeEnquiryStart(slot: string): boolean {
  // Slots after midnight belong to the same evening's service.
  return slot > KARAOKE_CHECKOUT_LAST_START || slot < '05:00';
}
