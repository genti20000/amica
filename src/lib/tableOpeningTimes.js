// Main dining only. A service date covers the evening and following early morning.
/** @type {Record<string,string>} */
export const initialTableOpeningTimes = {'2026-12-18':'15:00'};
export const standardTableOpening = '17:00';
export const openingTimePrefix = 'table_opening_time:';
export const clockSlot = minutes => String(Math.floor(minutes/60)%24).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
export const openingOptions = Array.from({length:23},(_,i)=>clockSlot(720+i*30));
export const validOpeningTime = value => typeof value==='string' && openingOptions.includes(value);
export const serviceSlotMinute = slot => {
 if(typeof slot!=='string'||!/^([01]\d|2[0-3]):(00|30)$/.test(slot))return NaN;
 const [h,m]=slot.split(':').map(Number);return (h<5?h+24:h)*60+m;
};
/** @param {string} date @param {Record<string,string>} overrides */
export function tableOpeningTime(date,overrides={}) {
 const value=overrides[date]??initialTableOpeningTimes[date];
 return validOpeningTime(value)?value:standardTableOpening;
}
/** @param {string} date @param {Record<string,string>} overrides @param {boolean} staff */
export function tableStartSlots(date,overrides={},staff=false) {
 const start=serviceSlotMinute(tableOpeningTime(date,overrides));
 const last=staff?26*60:25*60;
 return Array.from({length:Math.max(0,Math.floor((last-start)/30)+1)},(_,i)=>clockSlot(start+i*30));
}
export const permittedTableStart = (date,slot,overrides={},staff=false) => tableStartSlots(date,overrides,staff).includes(slot);
