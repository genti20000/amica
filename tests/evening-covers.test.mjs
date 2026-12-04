import assert from 'node:assert/strict';
import test from 'node:test';
import { eveningCovers } from '../src/lib/eveningCovers.js';
const date='2026-12-05';
const booking=(bookingId,timeSlot,guests,status='Confirmed',seatingArea='Restaurant',serviceDate=date)=>({bookingId,status,formData:{date:serviceDate,timeSlot,guests,seatingArea}});
test('adds restaurant and karaoke once, including after midnight on the same service date',()=>{
  const first=booking('a','17:00',4);
  const covers=eveningCovers([first,first,booking('b','18:30:00',8,'Auto-Confirmed','Karaoke Room'),booking('c','00:30',5,'Seated'),booking('d','01:00',3,'Completed')],date,['01:00','17:00','18:30','00:00','00:30']);
  assert.deepEqual([covers.total,covers.dinner,covers.karaoke,covers.reservations],[20,12,8,4]);
  assert.deepEqual([...covers.running],[['17:00',4],['18:30',12],['00:00',12],['00:30',17],['01:00',20]]);
});
test('excludes other dates, cancellations, no-shows and unconfirmed or unpaid holds',()=>{
  const covers=eveningCovers([booking('a','18:00',9,'Cancelled'),booking('b','18:30',2,'No-Show'),booking('c','19:00',12,'Pending Payment'),booking('d','19:00',4,'Pending'),booking('e','19:00',2,'Confirmed','Restaurant','2026-12-06')],date,['18:00','20:00']);
  assert.equal(covers.total,0);
  assert.equal(covers.running.get('20:00'),0);
});
