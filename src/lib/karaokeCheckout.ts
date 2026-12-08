import { serviceInstant } from './serviceTime.js';
import { serviceSlotMinute, tableStartSlots } from './tableOpeningTimes.js';

export const DEFAULT_KARAOKE_PUBLIC_FINISH = '23:00';
export const KARAOKE_LATE_EVENT_THRESHOLD = '23:00';
export const KARAOKE_SERVICE_CLOSE = '03:00';
export const KARAOKE_CHECKOUT_WINDOW_MINUTES = 35;
export const KARAOKE_STARTS = tableStartSlots('2000-01-01', {}, true);

export const KARAOKE_PUBLIC_FINISH_OPTIONS = ['18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30', '22:00', '22:30', '23:00'];
export const KARAOKE_LATE_FINISH_OPTIONS = ['23:30', '00:00', '00:30', '01:00', '01:30', '02:00', '02:30', '03:00'];

export function karaokePublicFinish(value?: string): string {
  return value && KARAOKE_PUBLIC_FINISH_OPTIONS.includes(value) ? value : DEFAULT_KARAOKE_PUBLIC_FINISH;
}

export function karaokeMaxHours(date: string, start: string, finish: string): number {
  return Math.max(0, Math.floor((serviceInstant(date, finish) - serviceInstant(date, start)) / 3_600_000));
}

export function karaokeFinishesBy(date: string, start: string, minutes: number, finish: string): boolean {
  return serviceInstant(date, start) + minutes * 60_000 <= serviceInstant(date, finish);
}

export function karaokeNeedsLateApproval(date: string, start: string, minutes: number): boolean {
  return !karaokeFinishesBy(date, start, minutes, KARAOKE_LATE_EVENT_THRESHOLD);
}

export function karaokeAllowedByApproval(date: string, start: string, minutes: number, authorisedUntil?: string): boolean {
  return !karaokeNeedsLateApproval(date, start, minutes)
    || Boolean(authorisedUntil && serviceSlotMinute(authorisedUntil) <= serviceSlotMinute(KARAOKE_SERVICE_CLOSE)
      && karaokeFinishesBy(date, start, minutes, authorisedUntil));
}

export const KARAOKE_ONE_HOUR_PER_GUEST_PENCE = 1500;
export const KARAOKE_TWO_HOURS_PER_GUEST_PENCE = 2300;
export const KARAOKE_EXTRA_HOUR_PENCE = 9000;
export const KARAOKE_MINIMUM_CHARGE_PENCE = 10000;

export function karaokePrice(guests: number, hours: number): number {
  const perGuest = hours === 1 ? KARAOKE_ONE_HOUR_PER_GUEST_PENCE : KARAOKE_TWO_HOURS_PER_GUEST_PENCE;
  return Math.max(KARAOKE_MINIMUM_CHARGE_PENCE, guests * perGuest + Math.max(0, hours - 2) * KARAOKE_EXTRA_HOUR_PENCE);
}
