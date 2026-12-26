import { tableOpeningTime, tableStartSlots } from '../lib/tableOpeningTimes.js';
import { isTableServiceDate } from '../lib/specialOpening.js';
import { KARAOKE_ROOMS, getKaraokeRoom } from '../lib/bookingCapacity.js';
import { londonDate, nextDefaultServiceDate, serviceInstant } from '../lib/serviceTime';
import {
  karaokeMaxHours,
  karaokePublicFinish,
  KARAOKE_SERVICE_CLOSE,
  KARAOKE_STARTS,
  karaokePrice,
  KARAOKE_ONE_HOUR_PER_GUEST_PENCE,
  KARAOKE_TWO_HOURS_PER_GUEST_PENCE,
  KARAOKE_EXTRA_HOUR_PENCE,
} from '../lib/karaokeCheckout';
import { appliesToKaraoke, appliesToRestaurant, karaokeBlockClashes, isFullDay, findTableBlock } from '../lib/tableBlocks.js';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { PageId, BookingFormData, BookingConfirmation } from '../types';
import {
  saveBooking,
  fetchBlockedDates,
  fetchSystemSettings,
  fetchSpecialOpenings,
  fetchTableOpeningTimes,
  BlockedDateItem,
  SystemSettings,
  DEFAULT_SETTINGS
} from '../data/bookingStorage';
import {
  Calendar as CalendarIcon,
  Clock,
  Users,
  AlertCircle,
  ArrowRight,
  Ban,
  ChevronLeft,
  ChevronRight,
  X,
  ShieldCheck
} from 'lucide-react';

const PRE_THEATRE_OCCASION = 'Pre-theatre dining';
const NYE_DINNER_OCCASION = 'New Year\'s Eve Dinner';
const NYE_DINNER_DATE = '2026-12-31';
const NYE_DINNER_PRICE_PENCE = 5500;

// Analytics is optional and never participates in the booking/payment outcome.
type PublicAnalytics = {
  bookingStart?: (preTheatre: boolean) => void;
  bookingSaved?: (status: string, preTheatre: boolean) => void;
  checkoutStarted?: (kind: 'dinner' | 'party', quantity: number, orderId: string) => void;
};
const analytics = () => (window as Window & { amicaAnalytics?: PublicAnalytics }).amicaAnalytics;
const formatPounds = (pence: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(pence / 100);

interface BookPageProps {
  onNavigate: (page: PageId) => void;
  onBookingComplete: (confirmation: BookingConfirmation) => void;
  savedPairingsCount: number;
  isKaraokeBooking?: boolean;
}

export const BookPage: React.FC<BookPageProps> = ({ onBookingComplete, savedPairingsCount, isKaraokeBooking = false }) => {
  const todayStr = useMemo(() => londonDate(), []);
  const isNyeDinner = !isKaraokeBooking && todayStr <= NYE_DINNER_DATE && new URLSearchParams(window.location.search).get('occasion') === 'nye';

  const [formData, setFormData] = useState<BookingFormData>({
    date: isNyeDinner ? NYE_DINNER_DATE : nextDefaultServiceDate(),
    timeSlot: '19:00',
    guests: isKaraokeBooking ? 8 : 2,
    durationHours: 2,
    seatingArea: isKaraokeBooking ? KARAOKE_ROOMS[0].id : 'Vault Dining',
    name: '',
    email: '',
    phone: '',
    dietaryNotes: '',
    specialOccasion: isNyeDinner ? NYE_DINNER_OCCASION : !isKaraokeBooking && new URLSearchParams(window.location.search).get('occasion') === 'pre-theatre'
      ? PRE_THEATRE_OCCASION
      : 'Casual Dining & Drinks'
  });

  useEffect(() => {
    if (!isKaraokeBooking) {
      try { analytics()?.bookingStart?.(formData.specialOccasion === PRE_THEATRE_OCCASION); } catch (_) {}
    }
  }, [isKaraokeBooking]);

  const showNyeDinnerPrice = !isKaraokeBooking && formData.date === NYE_DINNER_DATE;
  const nyeDateSelected = showNyeDinnerPrice;
  const nyeCheckoutAttempt = useRef<{ key: string; id: string } | null>(null);

  const [specialOpenings, setSpecialOpenings] = useState<string[]>([]);
  const [tableOpeningTimes,setTableOpeningTimes] = useState<Record<string,string>>({});
  const [blockedDates, setBlockedDates] = useState<BlockedDateItem[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [availabilityReady, setAvailabilityReady] = useState(false);
  const [availabilityNow, setAvailabilityNow] = useState(() => Date.now());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);

  const [room,setRoom]=useState<{key:string,slots:string[],checkoutSlots:string[],online:boolean,publicFinish:string}|null>(null);
  const [roomError,setRoomError]=useState(false);
  const roomKey=formData.date+':'+(formData.durationHours??2)+':'+formData.seatingArea;
  const selectedKaraokeRoom = getKaraokeRoom(formData.seatingArea) ?? KARAOKE_ROOMS[0];
  useEffect(()=>{
    if(!isKaraokeBooking)return;
    const controller=new AbortController();
    const check=async()=>{try{
      const r=await fetch('/api/karaoke/availability?date='+encodeURIComponent(formData.date)+'&hours='+(formData.durationHours??2)+'&room='+encodeURIComponent(formData.seatingArea),{cache:'no-store',signal:controller.signal});
      if(!r.ok) throw Error();const data=await r.json(); if(!Array.isArray(data.slots) || !Array.isArray(data.checkoutSlots))throw Error();
      if(!controller.signal.aborted){setRoom({key:roomKey,slots:data.slots,checkoutSlots:data.checkoutSlots,online:data.checkoutEnabled===true,publicFinish:karaokePublicFinish(data.publicFinish)});setRoomError(false);}
    }catch{if(!controller.signal.aborted){setRoom(null);setRoomError(true);}}};
    setRoomError(false);void check();const timer=setInterval(check,30000);window.addEventListener('focus',check);
    return ()=>{controller.abort();clearInterval(timer);window.removeEventListener('focus',check);};
  },[isKaraokeBooking,roomKey]);
  const available=room?.key===roomKey?room.slots:null;
  const checkoutSlots = room?.key === roomKey ? room.checkoutSlots : null;
  const publicFinish = room?.publicFinish ?? karaokePublicFinish(settings.karaoke_public_finish);
  const maxPublicHours = isKaraokeBooking ? karaokeMaxHours(formData.date, formData.timeSlot, publicFinish) : 2;
  const maxEnquiryHours = isKaraokeBooking ? karaokeMaxHours(formData.date, formData.timeSlot, KARAOKE_SERVICE_CLOSE) : 2;
  const enquiryOnly = isKaraokeBooking && maxPublicHours === 0;
  const karaokeEnquiry = isKaraokeBooking && (enquiryOnly || roomError || (available !== null && !room?.online));
  const roomUnavailable = isKaraokeBooking && !checkoutSlots?.includes(formData.timeSlot);
  const [requestedEnquiryHours, setRequestedEnquiryHours] = useState<number | null>(null);
  const enquiryHours = Math.min(requestedEnquiryHours ?? formData.durationHours ?? 2, maxEnquiryHours);
  const enquiryDetails = encodeURIComponent([
    'Private karaoke room enquiry',
    'Room: ' + selectedKaraokeRoom.label,
    'Preferred service date: ' + formData.date,
    'Start (London time): ' + formData.timeSlot,
    `Duration: ${enquiryHours} ${enquiryHours === 1 ? 'hour' : 'hours'}`,
    'Guests: ' + formData.guests,
  ].join('\n'));
  // Custom Pop-Up Date Picker State
  const maxDurationHours = enquiryOnly ? maxEnquiryHours : maxPublicHours;
  const karaokeHours = formData.durationHours ?? 2;
  const karaokeTotalPence = karaokePrice(formData.guests, karaokeHours);
  const guestRate = karaokeHours === 1 ? KARAOKE_ONE_HOUR_PER_GUEST_PENCE : KARAOKE_TWO_HOURS_PER_GUEST_PENCE;

  useEffect(() => {
    if (isKaraokeBooking && (formData.durationHours ?? 2) > maxDurationHours) {
      setFormData((current) => ({ ...current, durationHours: maxDurationHours }));
    }
  }, [isKaraokeBooking, maxDurationHours, formData.durationHours]);

  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [pickerMonth, setPickerMonth] = useState<Date>(() => new Date(formData.date + 'T00:00:00'));

  useEffect(() => {
    let active = true;
    Promise.all([fetchBlockedDates(), fetchSystemSettings(), fetchSpecialOpenings(), isKaraokeBooking ? Promise.resolve({}) : fetchTableOpeningTimes()]).then(([dates, s, openings, times]) => {
      if (!active) return;
      setBlockedDates(dates);
      setSettings(s);
      setSpecialOpenings(openings);
      setTableOpeningTimes(times);
      setAvailabilityReady(true);
    }).catch(() => { if (active) setErrorMessage('Availability could not be loaded. Please refresh before booking.'); });
    return () => { active = false; };
  }, [isKaraokeBooking]);
  useEffect(() => {
    if (isKaraokeBooking) return;
    const refreshClock = () => setAvailabilityNow(Date.now());
    const timer = window.setInterval(refreshClock, 30000);
    window.addEventListener('focus', refreshClock);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refreshClock); };
  }, [isKaraokeBooking]);

  useEffect(() => {
    if (!isKaraokeBooking) return;
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment');
    if (payment === 'cancelled') {
      const bookingId = params.get('booking_id');
      window.history.replaceState(null, '', '/karaoke-booking');
      if (bookingId) fetch('/api/bookings/karaoke/cancel-checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bookingId }) }).catch(() => {});
      setErrorMessage('Payment was not completed, so the room is not confirmed. You can choose another slot and try again.');
      return;
    }
    if (payment !== 'success') return;
    const sessionId = params.get('session_id');
    window.history.replaceState(null, '', '/karaoke-booking');
    if (!sessionId) { setErrorMessage('We could not verify the payment reference. Please contact AMICA SOHO before booking again.'); return; }
    setIsVerifyingPayment(true);
    setErrorMessage(null);
    let active = true;
    const verify = async () => {
      for (let attempt = 0; attempt < 30 && active; attempt++) {
        try {
          const response = await fetch('/api/bookings/payment-status?session_id=' + encodeURIComponent(sessionId), { cache: 'no-store' });
          const result = await response.json().catch(() => null);
          if (result?.success && result.state === 'paid' && result.booking) { onBookingComplete(result.booking as BookingConfirmation); return; }
          if (result?.success && result.state === 'expired') { setIsVerifyingPayment(false); setErrorMessage('The checkout expired before payment completed. Please choose a slot and try again.'); return; }
        } catch { /* retry while Stripe delivers the webhook */ }
        await new Promise((resolve) => window.setTimeout(resolve, 2000));
      }
      if (active) setErrorMessage('Payment verification is taking longer than usual. Please do not submit another booking; contact reservations@amicasoho.com and quote your Stripe receipt.');
    };
    void verify();
    return () => { active = false; };
  }, [isKaraokeBooking, onBookingComplete]);

  // Formatted selected date display
  const formattedSelectedDate = useMemo(() => {
    if (!formData.date) return 'Select Date';
    const d = new Date(formData.date + 'T00:00:00');
    return d.toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }, [formData.date]);

  const isClosedDay = !isTableServiceDate(formData.date, specialOpenings);

  // A partial dining closure does not disable the service date.
  const mainSlotBlock = (date: string, slot: string) => findTableBlock(blockedDates,date,slot,120);
  const relevantBlocks = useMemo(() => blockedDates.filter(isKaraokeBooking ? appliesToKaraoke : appliesToRestaurant), [blockedDates,isKaraokeBooking]);
  const selectedDateBlock = useMemo(() => {
    if (!isKaraokeBooking) return findTableBlock(relevantBlocks,formData.date,formData.timeSlot,120);
    return relevantBlocks.find(b => b.blocked_date === formData.date && karaokeBlockClashes(b,formData.timeSlot,(formData.durationHours??2)*60));
  }, [relevantBlocks,formData.date,formData.timeSlot,formData.durationHours,isKaraokeBooking]);
  const isSelectedDateBlocked = Boolean(selectedDateBlock);

  // Keep the current time only if it remains bookable. Never silently choose a different time.
  const cutoffHours = Number(settings.cutoff_hours ?? 1);
  const cutoffMs = (Number.isFinite(cutoffHours) && cutoffHours >= 0 ? cutoffHours : 1) * 3600000;
  const mainAvailableSlots = !isKaraokeBooking && availabilityReady && !isClosedDay
    ? tableStartSlots(formData.date,tableOpeningTimes).filter(slot => (!nyeDateSelected || slot >= '17:00' && slot <= '21:30') && !mainSlotBlock(formData.date, slot) &&
        serviceInstant(formData.date, slot) >= availabilityNow + cutoffMs)
    : [];
  const mainTimeUnavailable = !isKaraokeBooking && !mainAvailableSlots.includes(formData.timeSlot);
  const bookingSelectionUnavailable = nyeDateSelected || isClosedDay || (isKaraokeBooking ? isSelectedDateBlocked : mainTimeUnavailable);
  const fullDayClosure = !isKaraokeBooking && relevantBlocks.some(b => b.blocked_date === formData.date && isFullDay(b));

  // Calendar Grid Calculation for Pop-up Picker
  const pickerDays = useMemo(() => {
    const year = pickerMonth.getFullYear();
    const month = pickerMonth.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    let startDayOfWeek = firstDay.getDay() - 1;
    if (startDayOfWeek === -1) startDayOfWeek = 6;

    const days = [];

    // Prev month padding
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const pDay = prevMonthLastDay - i;
      const pDate = new Date(year, month - 1, pDay);
      const y = pDate.getFullYear();
      const m = String(pDate.getMonth() + 1).padStart(2, '0');
      const d = String(pDay).padStart(2, '0');
      days.push({
        dayNumber: pDay,
        dateStr: `${y}-${m}-${d}`,
        isCurrentMonth: false,
        dayOfWeek: pDate.getDay()
      });
    }

    // Current month days
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const cDate = new Date(year, month, d);
      const mStr = String(month + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      days.push({
        dayNumber: d,
        dateStr: `${year}-${mStr}-${dStr}`,
        isCurrentMonth: true,
        dayOfWeek: cDate.getDay()
      });
    }

    // Next month padding
    const remaining = (7 - (days.length % 7)) % 7;
    for (let n = 1; n <= remaining; n++) {
      const nDate = new Date(year, month + 1, n);
      const y = nDate.getFullYear();
      const m = String(nDate.getMonth() + 1).padStart(2, '0');
      const d = String(n).padStart(2, '0');
      days.push({
        dayNumber: n,
        dateStr: `${y}-${m}-${d}`,
        isCurrentMonth: false,
        dayOfWeek: nDate.getDay()
      });
    }

    return days;
  }, [pickerMonth]);

  const monthYearHeader = useMemo(() => {
    return pickerMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  }, [pickerMonth]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || roomUnavailable) return;
    if (nyeDateSelected) { setErrorMessage('NYE dinner ticket sales are closed. Party tickets are available from 10pm.'); return; }
    setErrorMessage(null);

    if (!formData.name.trim() || !formData.phone.trim()) return;

    if (isClosedDay) {
      setErrorMessage('AMICA SOHO is closed on the selected date. Please choose an available date.');
      return;
    }

    if (isSelectedDateBlocked || (!isKaraokeBooking && (!availabilityReady || mainTimeUnavailable || serviceInstant(formData.date, formData.timeSlot) < Date.now() + cutoffMs))) {
      setErrorMessage('Please choose an available time or another date.');
      return;
    }

    if(nyeDateSelected){
      const ticket = { kind: 'dinner', quantity: formData.guests, name: formData.name, email: formData.email, phone: formData.phone, tableTime: formData.timeSlot, dietaryNotes: formData.dietaryNotes };
      const key = JSON.stringify(ticket);
      if(nyeCheckoutAttempt.current?.key !== key) nyeCheckoutAttempt.current = { key, id: crypto.randomUUID() };
      setIsSubmitting(true);
      fetch('/api/nye/checkout', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({...ticket,requestId:nyeCheckoutAttempt.current.id}) })
        .then(async response => {
          const result = await response.json().catch(() => null);
          if(!response.ok || !result?.url) {
            if(response.status===409 && result?.error === 'This checkout expired. Start another order.') nyeCheckoutAttempt.current = null;
            throw new Error(result?.error || 'Unable to open Stripe checkout. Please try again.');
          }
          const destination = new URL(result.url, window.location.origin);
          if(destination.origin !== 'https://checkout.stripe.com' && !(destination.origin === window.location.origin && destination.pathname === '/tickets/'))
            throw new Error('Unable to open Stripe checkout. Please try again.');
          if (destination.origin === 'https://checkout.stripe.com') {
            try { analytics()?.checkoutStarted?.('dinner', ticket.quantity, nyeCheckoutAttempt.current!.id); } catch (_) {}
          }
          window.location.assign(destination.href);
        })
        .catch(error=>setErrorMessage(error instanceof Error ? error.message : 'Unable to open Stripe checkout. Please try again.'))
        .finally(()=>setIsSubmitting(false));
      return;
    }

    const bookingId = 'AMICA-' + crypto.randomUUID();

    const confirmation: BookingConfirmation = {
      bookingId,
      formData: {
        ...formData,
        seatingArea: isKaraokeBooking ? 'Karaoke Room' : 'Vault Dining',
        ...(isKaraokeBooking ? { durationHours: formData.durationHours ?? 2, totalPricePence: karaokeTotalPence, specialOccasion: 'Private Karaoke Room' } : {})
      },
      createdAt: new Date().toISOString(),
      qrCodeValue: `AMICA-SOHO-${bookingId}-${formData.date}-${formData.guests}PAX`,
      status: 'Confirmed'
    };

    if (isKaraokeBooking) {
      setIsSubmitting(true);
      fetch('/api/bookings/karaoke/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ formData, expectedTotalPence: karaokeTotalPence }) })
        .then(async (response) => { const result = await response.json().catch(() => null); if (!response.ok || !result?.success || !result.checkoutUrl) throw new Error(result?.error || 'Secure checkout could not be started.'); window.location.assign(result.checkoutUrl); })
        .catch((error) => setErrorMessage(error instanceof Error ? error.message : 'Secure checkout could not be started.'))
        .finally(() => setIsSubmitting(false));
      return;
    }

    setIsSubmitting(true);
    // Show confirmation only after the server has saved the reservation.
    saveBooking(confirmation, 'table').then((saved) => {
      try { analytics()?.bookingSaved?.(saved.status || '', saved.formData.specialOccasion === PRE_THEATRE_OCCASION); } catch (_) {}
      onBookingComplete(saved);
    }).catch((error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Reservation could not be saved. Please try again.');
    }).finally(() => setIsSubmitting(false));
  };

  return (
    <div className="booking-page max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5">
      
      {/* Compact Header with H1 Fade-In */}
      <div className="text-center space-y-1">
        <h1 className={`text-[#FDFBF7] animate-hero-fade-in ${isKaraokeBooking ? 'font-sans text-2xl sm:text-4xl font-semibold tracking-tight' : "font-['Cinzel',serif] text-2xl sm:text-4xl tracking-wider font-light"}`}>
          {isKaraokeBooking ? 'Private Karaoke Room Booking' : <>Reserve a Table at <span className="text-[#E8CCA0]">AMICA SOHO</span></>}
        </h1>
        {!isKaraokeBooking && <p className="text-xs text-[#DFBE7B]/85 font-sans">Usually Wednesday – Saturday · 5:00 PM – 3:00 AM</p>}
        {isKaraokeBooking && <a href="/?book=true" className="inline-flex min-h-10 items-center text-xs text-[#DFBE7B] underline underline-offset-4 hover:text-[#FFEAA7]">Looking for a table? Book here</a>}

        {savedPairingsCount > 0 && (
          <div className="inline-flex items-center gap-2 px-3 py-0.5 bg-[#200A0E] border border-[#C5A059] text-[#DFBE7B] text-xs rounded-full mt-1">
            <span>You have {savedPairingsCount} saved menu pairing{savedPairingsCount > 1 ? 's' : ''} attached to your session</span>
          </div>
        )}
      </div>

      {isKaraokeBooking && (
        <p role="status" className="rounded-lg border border-[#DFBE7B]/30 p-3 text-sm">
          {roomError ? 'Availability could not be loaded.' : checkoutSlots === null ? 'Checking the private room…' : !room?.online
            ? 'Online payment is currently unavailable.'
            : checkoutSlots.length ? `Book online for sessions finishing by ${publicFinish} London time.`
            : 'No online starts for this date and duration. Choose another date or a shorter session.'}
        </p>
      )}
      {/* Main Form starting directly with Date, Time, and Guests */}
      <form onSubmit={handleSubmit} className="bg-gradient-to-b from-[#180307] via-[#120205] to-[#0A0103] border border-[#DFBE7B]/40 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-6 relative overflow-hidden">
        
        {/* Ambient Glow */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#DFBE7B]/5 rounded-full blur-3xl pointer-events-none" />

        {showNyeDinnerPrice && (
          <section aria-label="New Year’s Eve dinner pricing" className="relative rounded-xl border border-[#DFBE7B]/60 bg-[#2D1118] p-4 font-sans">
            <p className="text-base font-semibold text-[#FFEAA7]">New Year’s Eve dinner ticket sales are closed</p>
            <p className="mt-1 text-sm text-[#FDFBF7]/90">£20 party-only tickets are available from 10pm. Existing dinner bookings remain unchanged.</p>
            <p className="mt-2 text-sm"><a className="text-[#FFEAA7] underline" href="/tickets?kind=party#amica-group-tickets">Party only · £20</a> <span aria-hidden="true"> · </span> <a className="text-[#FFEAA7] underline" href="/tickets?kind=dinner#amica-group-tickets">Pay for an existing dinner reservation</a></p>
          </section>
        )}

        {/* Room selection is before date/time, with independent live availability. */}
        {isKaraokeBooking && (
          <fieldset className="relative z-10 space-y-3">
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#DFBE7B]">Choose your private room</legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {KARAOKE_ROOMS.map(roomOption => (
                <button
                  key={roomOption.id}
                  type="button"
                  aria-pressed={formData.seatingArea === roomOption.id}
                  onClick={() => {
                    setFormData(current => ({ ...current, seatingArea: roomOption.id, guests: Math.min(current.guests, roomOption.maxGuests) }));
                    setRoom(null);
                    setErrorMessage(null);
                  }}
                  className={`min-h-20 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DFBE7B] ${formData.seatingArea === roomOption.id ? 'border-[#DFBE7B] bg-[#42202A] shadow-[0_0_15px_rgba(223,190,123,0.15)]' : 'border-[#DFBE7B]/30 bg-[#100406] hover:border-[#DFBE7B]/75'}`}
                >
                  <span className="block text-base font-semibold text-[#FFEAA7]">{roomOption.label}</span>
                  <span className="mt-1 block text-xs text-[#E5CEAC]">{roomOption.minGuests}–{roomOption.maxGuests} guests · Private hire</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {/* Global Error Banner */}
        {errorMessage && (
          <div role="alert" className="bg-red-950/90 border-2 border-red-500 text-red-200 p-3.5 rounded-xl text-xs flex items-center gap-2.5 animate-fadeIn">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* =========================================================================
            1. RESERVATION DATE (POPUP PICKER - NO TEXT IN CELLS)
           ========================================================================= */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 border-b border-[#DFBE7B]/20 pb-2">
            <span className="w-6 h-6 rounded-full bg-[#DFBE7B] text-[#120205] text-xs font-bold font-sans flex items-center justify-center">1</span>
            <h3 className="font-['Cinzel',serif] text-lg sm:text-xl text-[#FDFBF7] tracking-wider">
              Select Date
            </h3>
          </div>

          <div>
            <label className="block text-xs font-sans text-[#DFBE7B] uppercase tracking-wider mb-1 font-semibold">
              Date *
            </label>

            {/* Custom Pop-up Trigger Button */}
            <button
              type="button"
              onClick={() => {
                setPickerMonth(new Date(formData.date + 'T00:00:00'));
                setIsDatePickerOpen(true);
              }}
              className="w-full px-4 py-3 bg-[#0D0204] border border-[#DFBE7B]/40 hover:border-[#DFBE7B] rounded-lg text-sm sm:text-base text-[#FFEAA7] focus:outline-none focus:border-[#DFBE7B] font-['Cinzel',serif] font-semibold flex items-center justify-between shadow-inner cursor-pointer transition-all active:scale-[0.99]"
            >
              <div className="flex items-center gap-2.5">
                <CalendarIcon className="w-4 h-4 text-[#DFBE7B]" />
                <span>{formattedSelectedDate}</span>
              </div>
              <span className="booking-date-change text-[10px] font-sans px-2.5 py-1 rounded bg-[#200A0E] border border-[#DFBE7B]/30 text-[#DFBE7B] uppercase tracking-wider font-bold">
                Change Date ▾
              </span>
            </button>

            <input type="hidden" name="date" value={formData.date} />
          </div>

          {!isKaraokeBooking && availabilityReady && !isClosedDay && tableOpeningTime(formData.date,tableOpeningTimes)!=='17:00' && (
            <p className="text-[#DFBE7B] text-sm font-sans" role="status">Special hours for this date: {tableOpeningTime(formData.date,tableOpeningTimes)} – 03:00 (next morning).</p>
          )}
          {/* Closed Day Notice */}
          {isClosedDay && (
            <div className="bg-[#2D0911] border border-amber-500/60 rounded-xl p-3 text-xs font-sans space-y-0.5 shadow-lg animate-fadeIn">
              <div className="flex items-center gap-2 text-amber-400 font-bold uppercase tracking-wider text-[11px]">
                <Ban className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Venue Closed on Selected Date</span>
              </div>
              <p className="text-[#FDFBF7] text-xs leading-relaxed">
                Please choose an available date in the calendar.
              </p>
            </div>
          )}

          {/* Only a full-day closure belongs beside the date. */}
          {!isClosedDay && (fullDayClosure || (isKaraokeBooking && selectedDateBlock && isFullDay(selectedDateBlock))) && (
            <p role="status" className="text-[#DFBE7B] text-xs font-sans">No reservations available on this date. Please choose another date.</p>
          )}
        </div>

        {/* =========================================================================
            CUSTOM DATE POP-UP PICKER MODAL (NO TEXT IN DAY CELLS)
           ========================================================================= */}
        {isDatePickerOpen && (
          <div
            className="booking-calendar-overlay fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsDatePickerOpen(false);
            }}
          >
            <div role="dialog" aria-modal="true" aria-label="Select reservation date" className="booking-calendar relative w-full max-w-md bg-gradient-to-b from-[#1C0409] via-[#120205] to-[#0A0103] border-2 border-[#DFBE7B] rounded-2xl p-5 text-[#FDFBF7] shadow-2xl space-y-4">
              
              {/* Top Accent Line */}
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#DFBE7B] via-[#C5A059] to-[#DFBE7B] rounded-t-2xl" />

              {/* Close Button */}
              <button
                type="button"
                onClick={() => setIsDatePickerOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-full bg-[#200A0E] border border-[#DFBE7B]/30 hover:border-[#DFBE7B] text-[#DFBE7B] hover:text-[#FFEAA7] cursor-pointer transition-colors"
                aria-label="Close date picker"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Modal Title */}
              <div className="text-center pr-6">
                <span className="text-[9px] font-sans uppercase tracking-[0.25em] text-[#DFBE7B] font-bold block mb-0.5">
                  AMICA SOHO
                </span>
                <h3 className="font-['Cinzel',serif] text-xl text-[#FFEAA7]">
                  Select Reservation Date
                </h3>
              </div>

              {/* Month Navigation */}
              <div className="flex items-center justify-between bg-[#140306] border border-[#DFBE7B]/30 rounded-xl p-2">
                <button
                  type="button"
                  onClick={() => {
                    setPickerMonth(new Date(pickerMonth.getFullYear(), pickerMonth.getMonth() - 1, 1));
                  }}
                  className="p-2 text-[#DFBE7B] hover:text-[#FFEAA7] hover:bg-[#200A0E] rounded-lg cursor-pointer transition-colors"
                  title="Previous Month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <span className="font-['Cinzel',serif] text-sm font-semibold text-[#FFEAA7] tracking-wider">
                  {monthYearHeader}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setPickerMonth(new Date(pickerMonth.getFullYear(), pickerMonth.getMonth() + 1, 1));
                  }}
                  className="p-2 text-[#DFBE7B] hover:text-[#FFEAA7] hover:bg-[#200A0E] rounded-lg cursor-pointer transition-colors"
                  title="Next Month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Days Header */}
              <div className="grid grid-cols-7 gap-1 text-center font-sans text-[10px] font-bold uppercase tracking-wider text-[#DFBE7B] border-b border-[#DFBE7B]/20 pb-2">
                <span>Mon</span>
                <span>Tue</span>
                <span>Wed</span>
                <span>Thu</span>
                <span>Fri</span>
                <span>Sat</span>
                <span>Sun</span>
              </div>

              {/* Days Grid - CLEAN NUMBER CELLS ONLY (NO TEXT IN CELLS) */}
              <div className="grid grid-cols-7 gap-1.5">
                {pickerDays.map((cell, idx) => {
                  const isSelected = cell.dateStr === formData.date;
                  const isPast = cell.dateStr < todayStr;
                  const isClosedSchedule = !isTableServiceDate(cell.dateStr, specialOpenings);
                  const isBlocked = (!isKaraokeBooking && cell.dateStr === NYE_DINNER_DATE) || relevantBlocks.some((b) => b.blocked_date === cell.dateStr && isFullDay(b));

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isPast || isBlocked || isClosedSchedule}
                      onClick={() => {
                        setFormData({ ...formData, date: cell.dateStr });
                        setErrorMessage(null);
                        setIsDatePickerOpen(false);
                      }}
                      className={`h-11 rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center relative ${
                        isSelected
                          ? 'bg-gradient-to-r from-[#C5A059] via-[#DFBE7B] to-[#C5A059] text-[#120205] border-[#FFEAA7] font-bold shadow-[0_0_15px_rgba(223,190,123,0.5)] scale-105 z-10'
                          : isPast
                          ? 'bg-[#0A0103]/40 border-zinc-800 text-zinc-600 cursor-not-allowed opacity-30'
                          : isBlocked
                          ? 'bg-[#2D0911] border-red-500/60 text-red-300 opacity-60 cursor-not-allowed'
                          : isClosedSchedule
                          ? 'bg-[#0A0103]/60 border-[#DFBE7B]/10 text-[#DFBE7B]/30 cursor-not-allowed opacity-40'
                          : 'bg-[#180307] border-[#DFBE7B]/30 hover:border-[#DFBE7B] text-[#FDFBF7] hover:bg-[#200A0E]'
                      }`}
                    >
                      <span className="font-mono text-sm font-bold">
                        {cell.dayNumber}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Modal Footer Controls */}
              <div className="pt-2 border-t border-[#DFBE7B]/20 flex items-center justify-between text-xs font-sans">
                <button
                  type="button"
                  onClick={() => {
                    setFormData({ ...formData, date: todayStr });
                    setPickerMonth(new Date());
                    setErrorMessage(null);
                    setIsDatePickerOpen(false);
                  }}
                  className="px-3 py-1.5 rounded bg-[#200A0E] hover:bg-[#321118] border border-[#DFBE7B]/40 text-[#DFBE7B] text-xs uppercase tracking-wider cursor-pointer"
                >
                  Select Today
                </button>

                <button
                  type="button"
                  onClick={() => setIsDatePickerOpen(false)}
                  className="px-4 py-1.5 rounded bg-gradient-to-r from-[#C5A059] to-[#DFBE7B] text-[#120205] font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  Confirm Date
                </button>
              </div>

            </div>
          </div>
        )}

        {/* =========================================================================
            2. TIME SLOT DROPDOWN
           ========================================================================= */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 border-b border-[#DFBE7B]/20 pb-2">
            <span className="w-6 h-6 rounded-full bg-[#DFBE7B] text-[#120205] text-xs font-bold font-sans flex items-center justify-center">2</span>
            <h3 className="font-['Cinzel',serif] text-lg sm:text-xl text-[#FDFBF7] tracking-wider">
              Select Time
            </h3>
          </div>

          <div>
            <label className="block text-xs font-sans text-[#DFBE7B] uppercase tracking-wider mb-1 font-semibold">
              Time Slot *
            </label>
            <div className="relative">
              <select
                value={isKaraokeBooking ? formData.timeSlot : mainTimeUnavailable ? '' : formData.timeSlot}
                disabled={!isKaraokeBooking && (!availabilityReady || mainAvailableSlots.length === 0)}
                required
                onChange={(e) => {
                  const slot = e.target.value;
                  if (!slot) return;
                  setErrorMessage(null);
                  const maxHours = isKaraokeBooking
                    ? karaokeMaxHours(formData.date, slot, publicFinish) || karaokeMaxHours(formData.date, slot, KARAOKE_SERVICE_CLOSE)
                    : 2;
                  setFormData({ ...formData, timeSlot: slot, durationHours: Math.min(formData.durationHours ?? 2, maxHours) });
                }}
                className="w-full px-4 py-3 bg-[#0D0204] border border-[#DFBE7B]/40 hover:border-[#DFBE7B] rounded-lg text-sm sm:text-base text-[#FFEAA7] focus:outline-none focus:border-[#DFBE7B] font-['Cinzel',serif] font-semibold appearance-none cursor-pointer shadow-inner transition-all pr-10"
              >
                {!isKaraokeBooking && <option value="" disabled>{!availabilityReady ? 'Checking availability…' : mainAvailableSlots.length ? 'Select an available time' : 'No times available'}</option>}
                {(isKaraokeBooking ? KARAOKE_STARTS : mainAvailableSlots).map((slot) => {
                  const maxHours = isKaraokeBooking ? karaokeMaxHours(formData.date, slot, publicFinish) : 2;
                  const isEnquiry = isKaraokeBooking && !maxHours;
                  const shorterSession = isKaraokeBooking && maxHours > 0 && maxHours < karaokeHours;
                  const unavailable = isKaraokeBooking && !isEnquiry && !shorterSession && !(room?.online ? checkoutSlots : available)?.includes(slot);
                  return (
                    <option disabled={unavailable} key={slot} value={slot} className="bg-[#120205] text-[#FFEAA7]">
                      {slot}{isEnquiry ? ' — enquire' : unavailable && checkoutSlots ? ' — unavailable' : ''}
                    </option>
                  );
                })}
              </select>
              <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#DFBE7B]">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            {!isKaraokeBooking && availabilityReady && !isClosedDay && !fullDayClosure && mainTimeUnavailable && (
              <p role="status" className="mt-2 text-[#DFBE7B] text-xs font-sans">{mainAvailableSlots.length ? 'Please choose one of the available times.' : 'No online reservations remain for this date. Please choose another date.'}</p>
            )}
            {isKaraokeBooking && selectedDateBlock && !isFullDay(selectedDateBlock) && <p role="status" className="mt-2 text-[#DFBE7B] text-xs font-sans">Please choose another available time or date.</p>}
          </div>
        </div>

        {/* =========================================================================
            3. GUESTS DROPDOWN (1 TO 20 PAX)
           ========================================================================= */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 border-b border-[#DFBE7B]/20 pb-2">
            <span className="w-6 h-6 rounded-full bg-[#DFBE7B] text-[#120205] text-xs font-bold font-sans flex items-center justify-center">3</span>
            <h3 className="font-['Cinzel',serif] text-lg sm:text-xl text-[#FDFBF7] tracking-wider">
              Select Guests
            </h3>
          </div>

          <div>
            <label className="block text-xs font-sans text-[#DFBE7B] uppercase tracking-wider mb-1 font-semibold">
              Number of Guests *
            </label>
            <div className="relative">
              <select
                value={formData.guests}
                onChange={(e) => setFormData({ ...formData, guests: Number(e.target.value) })}
                className="w-full px-4 py-3 bg-[#0D0204] border border-[#DFBE7B]/40 hover:border-[#DFBE7B] rounded-lg text-sm sm:text-base text-[#FFEAA7] focus:outline-none focus:border-[#DFBE7B] font-['Cinzel',serif] font-semibold appearance-none cursor-pointer shadow-inner transition-all pr-10"
              >
                {Array.from({ length: isKaraokeBooking ? selectedKaraokeRoom.maxGuests - selectedKaraokeRoom.minGuests + 1 : 20 }, (_, i) => i + (isKaraokeBooking ? selectedKaraokeRoom.minGuests : 1)).map((num) => (
                  <option key={num} value={num} className="bg-[#120205] text-[#FFEAA7]">
                    {num} {num === 1 ? 'Guest' : 'Guests'}
                  </option>
                ))}
              </select>
              <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#DFBE7B]">
                <Users className="w-4 h-4" />
              </div>
            </div>
          </div>
        </div>

        {isKaraokeBooking && (
          <div className="space-y-3 rounded-xl border border-[#DFBE7B]/25 bg-[#0D0204]/80 p-4">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="karaoke-duration" className="text-xs font-sans text-[#DFBE7B] uppercase tracking-wider font-semibold">Session length</label>
              <select id="karaoke-duration" value={formData.durationHours ?? 2} onChange={(e) => setFormData({ ...formData, durationHours: Number(e.target.value) })} className="min-h-11 rounded-lg border border-[#DFBE7B]/40 bg-[#0D0204] px-3 text-sm text-[#FDFBF7] font-sans">
                {Array.from({ length: Math.max(1, maxDurationHours) }, (_, i) => i + 1).map((hours) => <option key={hours} value={hours}>{hours} {hours === 1 ? 'hour' : 'hours'}</option>)}
              </select>
            </div>
            {!karaokeEnquiry && <p className="text-xs font-sans text-[#FFEAA7]">Pay the full booking total securely with Stripe to confirm the room.</p>}
          </div>
        )}

        {/* =========================================================================
            4. GUEST CONTACT & OCCASION
           ========================================================================= */}
        {!karaokeEnquiry && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 border-b border-[#DFBE7B]/20 pb-2">
            <span className="w-6 h-6 rounded-full bg-[#DFBE7B] text-[#120205] text-xs font-bold font-sans flex items-center justify-center">4</span>
            <h3 className="font-['Cinzel',serif] text-lg sm:text-xl text-[#FDFBF7] tracking-wider">
              Guest Contact & Details
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-sans text-[#DFBE7B] uppercase tracking-wider mb-1 font-semibold">
                Lead Guest Full Name *
              </label>
              <input
                type="text"
                autoComplete="name"
                name="name"
                aria-label="Lead guest full name"
                required
                placeholder="Sofia Loren"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0D0204] border border-[#DFBE7B]/30 rounded-lg text-sm text-[#FDFBF7] placeholder-[#DFBE7B]/30 focus:outline-none focus:border-[#DFBE7B] font-sans"
              />
            </div>

            <div>
              <label className="block text-xs font-sans text-[#DFBE7B] uppercase tracking-wider mb-1 font-semibold">
                {nyeDateSelected ? 'Email Address *' : 'Email Address (optional)'}
              </label>
              <input
                type="email"
                autoComplete="email"
                name="email"
                inputMode="email"
                aria-label={nyeDateSelected ? 'Email address (required)' : 'Email address (optional)'}
                required={nyeDateSelected}
                placeholder="sofia@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0D0204] border border-[#DFBE7B]/30 rounded-lg text-sm text-[#FDFBF7] placeholder-[#DFBE7B]/30 focus:outline-none focus:border-[#DFBE7B] font-sans"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-sans text-[#DFBE7B] uppercase tracking-wider mb-1 font-semibold">
                Mobile Phone *
              </label>
              <input
                type="tel"
                autoComplete="tel"
                name="phone"
                inputMode="tel"
                aria-label="Mobile phone"
                required
                placeholder="+44 7987 654321"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0D0204] border border-[#DFBE7B]/30 rounded-lg text-sm text-[#FDFBF7] placeholder-[#DFBE7B]/30 focus:outline-none focus:border-[#DFBE7B] font-sans"
              />
            </div>

            {!isKaraokeBooking && <div>
              <label className="block text-xs font-sans text-[#DFBE7B] uppercase tracking-wider mb-1 font-semibold">
                Special Occasion
              </label>
              <select
                value={formData.specialOccasion}
                onChange={(e) => setFormData({ ...formData, specialOccasion: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0D0204] border border-[#DFBE7B]/30 rounded-lg text-sm text-[#FDFBF7] focus:outline-none focus:border-[#DFBE7B] font-sans cursor-pointer"
              >
                <option value="Casual Dining & Drinks" className="bg-[#120205] text-[#FFEAA7]">Casual Dining & Drinks</option>
                {showNyeDinnerPrice && <option value={NYE_DINNER_OCCASION}>{NYE_DINNER_OCCASION}</option>}
                <option value={PRE_THEATRE_OCCASION} className="bg-[#120205] text-[#FFEAA7]">{PRE_THEATRE_OCCASION}</option>
                <option value="Birthday Celebration" className="bg-[#120205] text-[#FFEAA7]">Birthday Celebration</option>
                <option value="Anniversary / Date Night" className="bg-[#120205] text-[#FFEAA7]">Anniversary / Date Night</option>
                <option value="Group Celebration (Feasting)" className="bg-[#120205] text-[#FFEAA7]">Group Celebration / Party (1–20 Pax)</option>
                <option value="Corporate / Client Entertaining" className="bg-[#120205] text-[#FFEAA7]">Corporate / Client Entertaining</option>
              </select>
            </div>}
          </div>

          {!isKaraokeBooking && <div>
            <label className="block text-xs font-sans text-[#DFBE7B] uppercase tracking-wider mb-1 font-semibold">
              Dietary Requirements / Special Requests
            </label>
            <input
              type="text"
              placeholder="e.g. 2 Vegan guests, 1 Nut allergy..."
              value={formData.dietaryNotes}
              onChange={(e) => setFormData({ ...formData, dietaryNotes: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0204] border border-[#DFBE7B]/30 rounded-lg text-sm text-[#FDFBF7] placeholder-[#DFBE7B]/30 focus:outline-none focus:border-[#DFBE7B] font-sans"
            />
          </div>}
        </div>
        )}

        {/* =========================================================================
            SUBMIT CTA
           ========================================================================= */}
        <div className="pt-2 border-t border-[#DFBE7B]/25 space-y-3">
          {!bookingSelectionUnavailable && (
          <div className="border rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs bg-[#1A0509] border-[#DFBE7B]/40">
            <div className="space-y-0.5 font-sans">
                <>
                  <span className="text-[#DFBE7B] font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <CalendarIcon className="w-4 h-4 text-[#DFBE7B]" />
                    Reservation Summary
                  </span>
                  <p className="text-[#FDFBF7]/90 text-[11px]">
                    {formData.date} · {formData.timeSlot} · {formData.guests} {formData.guests === 1 ? 'Guest' : 'Guests'}
                    {isKaraokeBooking && <> · {selectedKaraokeRoom.label}</>}
                    {isKaraokeBooking && <> · {karaokeHours} {karaokeHours === 1 ? 'hour' : 'hours'}</>}
                  </p>
                  {showNyeDinnerPrice && (
                    <p className="mt-1 text-sm font-semibold text-[#FFEAA7]">
                      NYE dinner: {formData.guests} × {formatPounds(NYE_DINNER_PRICE_PENCE)} = {formatPounds(formData.guests * NYE_DINNER_PRICE_PENCE)} · Includes party entry
                    </p>
                  )}
                  {isKaraokeBooking && <>
                    <p className="mt-1 text-[11px] text-[#DFBE7B]/85">{karaokeHours === 1 ? '1 hour' : 'First 2 hours'}: {formData.guests} × {formatPounds(guestRate)}{karaokeHours > 2 ? ` · Extra hours: ${karaokeHours - 2} × ${formatPounds(KARAOKE_EXTRA_HOUR_PENCE)}` : ''}</p>
                    <p className="mt-1 text-sm font-semibold text-[#FFEAA7]">{karaokeEnquiry ? 'Session total' : 'Total to pay'}: {formatPounds(karaokeTotalPence)}</p>
                  </>}
                </>
            </div>
          </div>
          )}

          {!karaokeEnquiry && (
          <>
          <button
            type="submit"
            disabled={roomUnavailable || isSubmitting || isVerifyingPayment || bookingSelectionUnavailable}
            className={`w-full py-3.5 px-6 rounded-lg font-sans font-bold text-xs sm:text-sm tracking-[0.24em] uppercase transition-all duration-200 flex items-center justify-center gap-2.5 ${
              bookingSelectionUnavailable
                ? 'bg-zinc-800 text-zinc-500 border border-zinc-700 cursor-not-allowed'
                : 'bg-gradient-to-r from-[#C5A059] via-[#DFBE7B] to-[#C5A059] hover:from-[#DFBE7B] hover:via-[#FFEAA7] hover:to-[#DFBE7B] text-[#120205] cursor-pointer shadow-[0_6px_24px_rgba(197,160,89,0.35)] active:scale-[0.99]'
            }`}
          >
            {isClosedDay ? (
              <>
                <Ban className="w-4 h-4" />
                <span>Closed on Selected Date</span>
              </>
            ) : nyeDateSelected ? (<>
                <Ban className="w-4 h-4" /><span>Dinner sales closed</span>
              </>) : bookingSelectionUnavailable ? (
              <>
                <Ban className="w-4 h-4" />
                <span>{!isKaraokeBooking && !availabilityReady ? 'Checking availability' : !isKaraokeBooking && mainAvailableSlots.length ? 'Select a time' : 'Unavailable'}</span>
              </>
            ) : (
              <>
                <CalendarIcon className="w-4 h-4" />
                <span>{isVerifyingPayment ? 'Verifying payment…' : isKaraokeBooking || nyeDateSelected ? 'Continue to secure payment' : 'Reserve Table'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-center gap-1 text-[10px] text-[#DFBE7B]/70 font-sans text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[#DFBE7B]" />
            <span>{isKaraokeBooking ? 'Secure Stripe checkout · Room confirmed after successful payment' : showNyeDinnerPrice ? 'Dinner sales closed · Party tickets from 10pm' : 'Tables reserved for 2 hours · No deposit required'}</span>
          </div>
          </>
          )}
        </div>

      </form>

      {isKaraokeBooking && (
        <section aria-labelledby="karaoke-late-enquiry" className="space-y-4 rounded-2xl border border-[#DFBE7B]/45 bg-gradient-to-br from-[#2B0D13] to-[#100407] p-5 sm:p-7">
          <h2 id="karaoke-late-enquiry" className="font-['Cinzel',serif] text-lg text-[#FFEAA7] sm:text-xl">Looking for a late-night private event?</h2>
          <p className="text-sm text-[#FDFBF7]/85">Contact our reservations team to discuss your requirements.</p>
          <label className="block text-sm text-[#DFBE7B]">
            Requested duration for your enquiry
            <select value={enquiryHours} onChange={(e) => setRequestedEnquiryHours(Number(e.target.value))} className="mt-1 block min-h-11 w-full rounded border border-[#DFBE7B]/40 bg-[#100407] px-3 text-[#FDFBF7] sm:w-auto">
              {Array.from({ length: maxEnquiryHours }, (_, i) => i + 1).map(hours => <option key={hours} value={hours}>{hours} {hours === 1 ? 'hour' : 'hours'}</option>)}
            </select>
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <a className="inline-flex min-h-11 items-center justify-center rounded bg-[#DFBE7B] px-4 text-sm font-semibold text-[#120205]" href={'https://wa.me/447459959699?text=' + enquiryDetails} target="_blank" rel="noopener noreferrer">Enquire on WhatsApp</a>
            <a className="inline-flex min-h-11 items-center justify-center rounded border border-[#D4B887]/60 px-4 text-sm text-[#FFEAA7]" href={'mailto:reservations@amicasoho.com?subject=Private%20karaoke%20room%20enquiry&body=' + enquiryDetails}>Email reservations</a>
          </div>
        </section>
      )}
    </div>
  );
};
