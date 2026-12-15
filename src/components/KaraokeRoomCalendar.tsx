import React,{useEffect,useState} from 'react';
import {nextDefaultServiceDate,serviceInstant} from '../lib/serviceTime';
import { KARAOKE_LATE_FINISH_OPTIONS, karaokeAllowedByApproval, karaokePrice } from '../lib/karaokeCheckout';
import { fetchKaraokeLicence, saveAdminBooking, saveKaraokeLicence, type KaraokeLicenceApproval } from '../data/bookingStorage';
import {BookingConfirmation, KaraokeBookingSource} from '../types';
import { KARAOKE_ROOMS, getKaraokeRoom } from '../lib/bookingCapacity';
export function KaraokeRoomCalendar({onSelect,onSaved,reservationRevision}:{onSelect:(b:BookingConfirmation)=>void;onSaved:()=>void;reservationRevision:number}){
 const [date,select]=useState(nextDefaultServiceDate),[revision,refresh]=useState(0);
 const [roomId,setRoomId]=useState('Karaoke Room');
 const chosenRoom=getKaraokeRoom(roomId) ?? KARAOKE_ROOMS[0];
 const [hours,setHours]=useState(2),[start,choose]=useState(''),[busy,saving]=useState(false),[message,say]=useState('');
 const [source, setSource] = useState<KaraokeBookingSource>('AMICA Soho');
 const [entry,edit]=useState({name:'',phone:'',email:'',guests:8,dietaryNotes:''});
 const [snapshot,set]=useState<{date:string;hours:number;roomId:string;reservationRevision:number;bookings:BookingConfirmation[];slots:string[];approval:KaraokeLicenceApproval|null}|null>(null),[error,fail]=useState(false);
 const [licence, setLicence] = useState({ authorisedUntil: '', reference: '', approvedBy: '' });
 const [savingLicence, setSavingLicence] = useState(false);
 const [licenceMessage, setLicenceMessage] = useState('');
 useEffect(()=>{if(!date)return; const controller=new AbortController();let sequence=0;
 async function update(){const seq=++sequence;try{
 const read=async(url:string)=>{const r=await fetch(url,{signal:controller.signal,cache:'no-store'});if(!r.ok)throw Error();return r.json()};
 const [b,a,approval]=await Promise.all([read('/api/bookings?date='+date),read('/api/admin/karaoke/availability?hours='+hours+'&date='+date+'&room='+encodeURIComponent(roomId)),fetchKaraokeLicence(date,controller.signal)]);
 if(!b.success||!Array.isArray(b.data)||!Array.isArray(a.slots))throw Error();
 if(!controller.signal.aborted && seq===sequence){set({date,hours,roomId,reservationRevision,slots:a.slots,approval,bookings:(b.data as BookingConfirmation[]).filter(x=>x.formData.seatingArea===roomId && x.status!=='Cancelled').sort((x,y)=>serviceInstant(date,x.formData.timeSlot)-serviceInstant(date,y.formData.timeSlot))});fail(false)}
 }catch{if(!controller.signal.aborted && seq===sequence){set(null);fail(true)}}}
 fail(false);set(null);void update();const timer=setInterval(update,30000);window.addEventListener('focus',update);return()=>{controller.abort();clearInterval(timer);window.removeEventListener('focus',update)};
 },[date,revision,hours,roomId,reservationRevision]);
 const shown=snapshot?.date===date && snapshot.hours===hours && snapshot.roomId===roomId && snapshot.reservationRevision===reservationRevision?snapshot:null;
 const needsLicence = Boolean(start && !karaokeAllowedByApproval(date, start, hours * 60, shown?.approval?.authorisedUntil));

 async function recordApproval(event: React.FormEvent) {
   event.preventDefault();
   setSavingLicence(true);
   setLicenceMessage('');
   try {
     const approval = await saveKaraokeLicence(date, licence);
     set(previous => previous?.date === date ? { ...previous, approval } : previous);
     setLicenceMessage('Management authorisation recorded.');
     setLicence({ authorisedUntil: '', reference: '', approvedBy: '' });
     refresh(x => x + 1);
   } catch (error) {
     setLicenceMessage(error instanceof Error ? error.message : 'Could not record management authorisation.');
   } finally {
     setSavingLicence(false);
   }
 }

 async function submit(e:React.FormEvent){e.preventDefault();if(busy||needsLicence||!shown?.slots.includes(start))return;saving(true);say('');
 try{const id='AMICA-'+crypto.randomUUID();const row=await saveAdminBooking({bookingId:id,source,qrCodeValue:'AMICA-SOHO-'+id,createdAt:new Date().toISOString(),formData:{...entry,date,timeSlot:start,durationHours:hours,seatingArea:roomId,specialOccasion:'Private Karaoke Room'}});
 say(chosenRoom.label+' reserved for '+row.formData.name+' at '+start+'.');choose('');setSource('AMICA Soho');edit({name:'',phone:'',email:'',guests:8,dietaryNotes:''});onSaved();
 }catch(e){say(e instanceof Error?e.message:'Could not save this reservation.');}finally{saving(false);refresh(x=>x+1)}}
 return <section className="space-y-4 rounded-xl border border-violet-500/50 bg-violet-950/25 p-4"><h2 className="flex items-center gap-2 text-xl font-semibold text-violet-200"><span aria-hidden="true" className="h-3 w-3 rounded-full bg-violet-400"/>Private karaoke rooms</h2>
 <div role="group" aria-label="Karaoke room" className="grid grid-cols-2 gap-2">{KARAOKE_ROOMS.map(option=><button key={option.id} type="button" disabled={busy||savingLicence} aria-pressed={roomId===option.id} onClick={()=>{setRoomId(option.id);setSource('AMICA Soho');edit(prev=>({...prev,guests:Math.min(prev.guests,option.maxGuests)}));choose('');say('')}} className={'min-h-12 rounded-lg border px-3 py-2 text-sm font-semibold '+(roomId===option.id?'border-violet-300 bg-violet-700 text-white':'border-violet-500/40 text-violet-200')}>{option.label} <span className="block text-xs font-normal">8–{option.maxGuests} guests</span></button>)}</div>
 <div className="flex flex-wrap items-center gap-3"><label>Service date <input disabled={busy||savingLicence} type="date" className="min-h-11 rounded border px-2" value={date} onChange={e=>{if(e.target.value){select(e.target.value);choose('');say('');setLicence({authorisedUntil:'',reference:'',approvedBy:''});setLicenceMessage('')}}}/></label><button type="button" onClick={()=>refresh(x=>x+1)} className="min-h-11 underline">Refresh</button></div>
 <label className="block">Session length <select disabled={busy} className="min-h-11 rounded border px-2" value={hours} onChange={e=>{setHours(Number(e.target.value));choose('');say('')}}>{Array.from({length:10},(_,i)=>i+1).map(h=><option key={h} value={h}>{h} {h===1?'hour':'hours'}</option>)}</select></label>
 {message && <p role="status">{message}</p>}
 {error?<p role="alert">Could not load the room calendar. Refresh to retry.</p>:!shown?<p role="status">Loading room calendar…</p>:<>
 <h3 className="font-semibold">Room reservations</h3>{shown.bookings.length===0?<p>No room reservations recorded for this service date.</p>:shown.bookings.map(b=><button key={b.bookingId} type="button" className={`mb-2 block w-full rounded-lg border border-l-4 px-3 py-3 text-left ${b.source === 'London Karaoke Club' ? 'border-yellow-500/60 border-l-yellow-400 bg-yellow-950/60 text-yellow-100 hover:bg-yellow-900/70' : 'border-violet-500/50 border-l-violet-400 bg-violet-950/60 text-violet-100 hover:bg-violet-900/70'}`} onClick={()=>onSelect(b)}>{b.formData.timeSlot} · {b.formData.durationHours??2}h · {b.formData.name} · {b.formData.guests} guests · {b.status}{b.source && <span className={`ml-2 inline-block rounded px-2 py-0.5 text-xs ${b.source === 'London Karaoke Club' ? 'bg-yellow-800' : 'bg-violet-700'}`}>{b.source}</span>}</button>)}
 <details open={needsLicence || undefined} className="rounded-lg border border-violet-500/40 p-3">
   <summary className="cursor-pointer font-semibold">Late-night licensing authorisation</summary>
   {shown.approval && <p className="mt-2 text-sm">Authorised through {shown.approval.authorisedUntil} by {shown.approval.approvedBy}. Reference {shown.approval.reference}.</p>}
   <form onSubmit={recordApproval} className="mt-3 space-y-3">
     <p className="text-sm">Record the licensing authorisation management has verified for {date}. Staff and London Karaoke Club bookings finishing after 23:00 must be covered by this record.</p>
     <fieldset disabled={savingLicence} className="grid gap-3 sm:grid-cols-2">
       <label>Authorised finish time
         <select required className="block min-h-11 w-full rounded border px-2" value={licence.authorisedUntil} onChange={e=>setLicence({...licence,authorisedUntil:e.target.value})}>
           <option value="">Choose a time</option>
           {KARAOKE_LATE_FINISH_OPTIONS.map(time=><option key={time}>{time}</option>)}
         </select>
       </label>
       <label>Approving manager<input required maxLength={80} className="block min-h-11 w-full rounded border px-2" value={licence.approvedBy} onChange={e=>setLicence({...licence,approvedBy:e.target.value})}/></label>
       <label className="sm:col-span-2">Verified licensing reference<input required maxLength={250} className="block min-h-11 w-full rounded border px-2" value={licence.reference} onChange={e=>setLicence({...licence,reference:e.target.value})}/></label>
     </fieldset>
     <button type="submit" disabled={savingLicence} className="min-h-11 rounded border border-violet-400 px-4">Record authorisation</button>
   </form>
 </details>
 {licenceMessage && <p role="status">{licenceMessage}</p>}
 <h3 className="font-semibold">Book the private room manually</h3>
 <p>Choose an available start for {chosenRoom.label} ({hours} {hours===1?'hour':'hours'}).</p>
 <div className="flex flex-wrap gap-2">{shown.slots.map(slot=><button key={slot} type="button" disabled={busy} aria-pressed={start===slot} onClick={()=>{choose(slot);say('')}} className={'min-h-11 rounded border border-violet-500/50 px-3 '+(start===slot?'bg-violet-500 text-white':'bg-violet-950/40 text-violet-200 hover:bg-violet-900/60')}>{slot}</button>)}</div>
 {!shown.slots.length && <p>No available starts for this session length.</p>}</>}
 {start && <form className="space-y-3" onSubmit={submit}><h3>{chosenRoom.label} · {date} · {start} · {hours}h</h3>
 <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
 <label>Booking source
   <select className="block min-h-11 rounded border px-2" value={source} onChange={e=>setSource(e.target.value === 'London Karaoke Club' ? 'London Karaoke Club' : 'AMICA Soho')}>
     <option>AMICA Soho</option>
     {roomId === 'Karaoke Room' && <option>London Karaoke Club</option>}
   </select>
 </label>
 {(['name','phone','email','dietaryNotes'] as const).map((key,i)=><label key={key}>{['Guest name','Phone','Email (optional)','Notes (optional)'][i]}<input className="block min-h-11 w-full rounded border px-2" type={key==='email'?'email':key==='phone'?'tel':'text'} required={i<2} maxLength={[100,30,128,2000][i]} value={entry[key]} onChange={e=>edit({...entry,[key]:e.target.value})}/></label>)}
 <label>Guests<select className="block min-h-11 rounded border px-2" value={entry.guests} onChange={e=>edit({...entry,guests:Number(e.target.value)})}>{Array.from({length:chosenRoom.maxGuests-chosenRoom.minGuests+1},(_,i)=>i+chosenRoom.minGuests).map(n=><option key={n}>{n}</option>)}</select></label></fieldset>
 <p>{source === 'AMICA Soho' && <>Room total £{karaokePrice(entry.guests,hours)/100}. </>}Saving reserves the room without collecting payment.</p>
 {shown && !shown.slots.includes(start) && <p role="alert">This start is no longer available. Please choose another.</p>}
 {needsLicence && <p role="alert">Record verified licensing authorisation covering the full session before confirming.</p>}
 <button disabled={busy||needsLicence||!shown?.slots.includes(start)} className="min-h-11 rounded border border-violet-400 bg-violet-600 px-4 text-white disabled:opacity-50" type="submit">{busy?'Saving…':'Confirm room reservation'}</button> <button disabled={busy} type="button" onClick={()=>choose('')}>Cancel</button></form>}</section>;
}