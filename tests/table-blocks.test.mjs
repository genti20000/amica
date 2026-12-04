import test from 'node:test';
import assert from 'node:assert/strict';
import {tableBlockClashes,validWindow,findTableBlock,appliesToKaraoke,isFullDay} from '../src/lib/tableBlocks.js';
const date='2026-11-27', b={blocked_date:date,is_full_day:0,start_time:'18:00',end_time:'21:00',scope:'main'};
test('two-hour reservation overlap and precise reopening',()=>{assert.equal(tableBlockClashes(b,'17:00'),true);assert.equal(tableBlockClashes(b,'18:00'),true);assert.equal(tableBlockClashes(b,'20:30'),true);assert.equal(tableBlockClashes(b,'21:00'),false);assert.equal(tableBlockClashes(b,'22:00'),false);assert.equal(tableBlockClashes(b,'16:00'),false);});
test('overnight window',()=>{const x={...b,start_time:'23:00',end_time:'01:00'};assert.equal(validWindow(x.start_time,x.end_time),true);assert.equal(tableBlockClashes(x,'22:00'),true);assert.equal(tableBlockClashes(x,'00:30'),true);assert.equal(tableBlockClashes(x,'01:00'),false);});
test('multiple windows and service dates',()=>{const x={...b,start_time:'22:00',end_time:'23:00'};assert.equal(findTableBlock([b,x],date,'21:00'),x);assert.equal(findTableBlock([b,x],'2026-11-28','19:00'),undefined);});
test('legacy whole venue closures and main-only windows',()=>{assert.equal(appliesToKaraoke(b),false);assert.equal(appliesToKaraoke({...b,scope:undefined}),true);assert.equal(isFullDay({is_full_day:true}),true);assert.equal(tableBlockClashes({is_full_day:1},'23:00'),true);});
test('reject malformed, reversed, zero length and out-of-service windows',()=>{for(const [a,b] of [['21:00','18:00'],['18:00','18:00'],['xx','19:00'],['11:30','19:00'],['23:00','04:00']])assert.equal(validWindow(a,b),false);});

test('London calendar Today and overnight service are distinct at midnight and during BST', async () => {
  const { londonBookingBlockDates } = await import('../src/lib/tableBlocks.js');
  for (const iso of ['2026-12-04T23:24:00Z','2026-12-05T00:01:00Z','2026-07-04T23:01:00Z','2026-07-05T02:00:00Z']) {
    const expected = {
      '2026-12-04T23:24:00Z':['2026-12-04','2026-12-04'],
      '2026-12-05T00:01:00Z':['2026-12-05','2026-12-04'],
      '2026-07-04T23:01:00Z':['2026-07-05','2026-07-04'],
      '2026-07-05T02:00:00Z':['2026-07-05','2026-07-05'],
    }[iso];
    assert.deepEqual(Object.values(londonBookingBlockDates(new Date(iso))),expected);
  }
});

test('full day and timed closures affect only their selected space', async () => {
  const { tableBlockClashes, karaokeBlockClashes } = await import('../src/lib/tableBlocks.js');
  for(const [scope,restaurant,karaoke] of [['main',true,false],['karaoke',false,true],['all',true,true]]) {
    for(const is_full_day of [0,1]) {
      const row={scope,is_full_day,start_time:'23:00',end_time:'02:00'};
      assert.equal(tableBlockClashes(row,'00:00',60),restaurant);
      assert.equal(karaokeBlockClashes(row,'00:00',60),karaoke);
      if(!is_full_day) assert.equal(karaokeBlockClashes(row,'02:00',60),false);
    }
  }
});
