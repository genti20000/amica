import { serviceSlotMinute } from './tableOpeningTimes.js';

const countedStatuses = new Set(['confirmed', 'auto-confirmed', 'seated', 'completed']);
const minuteOf = value => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value)
  ? serviceSlotMinute(value.slice(0, 5)) : NaN;

// The service date (not midnight) groups the evening. This is booked
// headcount, not the number of people physically present at a given time.
export function eveningCovers(bookings, serviceDate, times = []) {
  const seen = new Set();
  const byStart = new Map();
  let dinner = 0, karaoke = 0;
  for (const booking of bookings) {
    const data = booking.formData;
    if (seen.has(booking.bookingId) || data?.date !== serviceDate ||
        !countedStatuses.has(String(booking.status || 'Confirmed').trim().toLowerCase())) continue;
    const guests = Number(data.guests);
    if (!Number.isSafeInteger(guests) || guests < 1) continue;
    seen.add(booking.bookingId);
    if (data.seatingArea === 'Karaoke Room') karaoke += guests;
    else dinner += guests;
    const minute = minuteOf(data.timeSlot);
    if (Number.isFinite(minute)) byStart.set(minute, (byStart.get(minute) ?? 0) + guests);
  }
  const starts = [...byStart].sort(([a], [b]) => a - b);
  let through = 0, index = 0;
  const running = new Map();
  for (const time of [...times].filter(t => Number.isFinite(minuteOf(t))).sort((a, b) => minuteOf(a) - minuteOf(b))) {
    while (index < starts.length && starts[index][0] <= minuteOf(time)) through += starts[index++][1];
    running.set(time, through);
  }
  return { total: dinner + karaoke, dinner, karaoke, reservations: seen.size, running };
}
