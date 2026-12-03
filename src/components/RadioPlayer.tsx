import React,{useEffect,useRef,useState} from 'react';
export function RadioPlayer(){
 const host=useRef<HTMLDivElement>(null);
 const [paused,setPaused]=useState(false);
 useEffect(()=>{
  const parent=host.current;
  if(!parent)return;
  let player: HTMLElement | undefined;
  const loadPlayer=()=>{
   if(player)return;
   player=document.createElement('amica-radio-player');
   parent.appendChild(player);
   if(!customElements.get('amica-radio-player')&&!document.querySelector('script[data-amica-radio]')){
    const script=document.createElement('script');
    script.src='/radio/player.js';
    script.defer=true;
    script.dataset.amicaRadio='true';
    document.head.appendChild(script);
   }
  };
  if(!('IntersectionObserver' in window)){
   loadPlayer();
   return()=>player?.remove();
  }
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){
    observer.disconnect();
    loadPlayer();
   }
  },{rootMargin:'240px'});
  observer.observe(parent);
  return()=>{observer.disconnect();player?.remove();};
 },[]);
 return <section aria-label="AMICA Radio" className="mx-auto max-w-[760px] border-y border-[#D4B887]/30 bg-[#160b0e] px-4 py-5">
   <div className={"amica-radio-art"+(paused?" is-paused":"")} aria-hidden="true">
     <div className="amica-radio-frame amica-radio-vinyl"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="#141014" stroke="#A48A63"/>{Array.from({length:15},(_,i)=><circle key={i} cx="60" cy="60" r={20+i*2.25} fill="none" stroke="#493c42" strokeWidth=".65"/>)}<circle cx="60" cy="60" r="19" fill="#81273b"/><text x="60" y="58" fill="#e3c18a" fontSize="8" fontFamily="Georgia" textAnchor="middle">AMICA</text><circle cx="60" cy="65" r="2" fill="#160d11"/><path d="M22 26A49 49 0 0 1 69 12" stroke="#99836a" opacity=".55" strokeWidth="3" fill="none"/></svg></div>
     <div className="amica-radio-frame amica-radio-logo"><svg viewBox="0 0 120 120"><path d="M23 103V48a37 37 0 0 1 74 0v55" fill="none" stroke="#c7a56c" strokeWidth="2"/><path d="M33 103V48a27 27 0 0 1 54 0v55" fill="none" stroke="#9b7750" strokeWidth=".7"/><path d="M39 42h42L60 66Z M60 66v22M47 88h26" stroke="#e0bb7a" strokeWidth="2" fill="none" strokeLinejoin="round"/><path d="M43 49h34L60 63Z" fill="#9b324a"/><circle cx="70" cy="45" r="5" fill="#d5ac70"/><path d="M73 38l-7 15" stroke="#d5ac70"/><text x="60" y="113" fill="#e3c18a" fontFamily="Georgia" fontSize="9" letterSpacing="3" textAnchor="middle">AMICA</text></svg></div>
     <div className="amica-radio-frame amica-radio-cabaret">
       <svg viewBox="0 0 220 144" xmlns="http://www.w3.org/2000/svg">
         <defs>
           <linearGradient id="cabaretVelvet" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#92354b"/><stop offset=".55" stopColor="#541b2c"/><stop offset="1" stopColor="#2b1019"/></linearGradient>
           <radialGradient id="cabaretGlow"><stop stopColor="#c38c51" stopOpacity=".24"/><stop offset="1" stopColor="#c38c51" stopOpacity="0"/></radialGradient>
           <linearGradient id="cabaretDress" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#a74455"/><stop offset="1" stopColor="#521627"/></linearGradient>
         </defs>
         <ellipse className="cabaret-spotlight" cx="122" cy="68" rx="97" ry="65" fill="url(#cabaretGlow)"/>
         <path d="M16 130V57A94 94 0 0 1 204 57V130" fill="none" stroke="#a37e50" strokeWidth=".75" opacity=".65"/>
         <g stroke="#c4a06b" strokeWidth=".8" opacity=".7"><path d="M25 27l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><path d="M191 48l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g>
         <ellipse cx="113" cy="133" rx="94" ry="5" fill="#080509" opacity=".65"/>
         <path d="M18 121V94Q18 78 31 75Q45 72 53 87L67 97H176Q194 97 200 109V124Z" fill="url(#cabaretVelvet)" stroke="#bd9560" strokeWidth="1.1"/>
         <path d="M23 110Q37 102 66 104L182 104Q193 106 195 113" fill="none" stroke="#c4936b" strokeWidth=".8" opacity=".65"/>
         <path d="M26 124v8m164-8v8" stroke="#c4a06b" strokeWidth="3" strokeLinecap="round"/>
         <g className="cabaret-back-leg">
           <path d="M104 103Q120 93 130 74L152 32" stroke="#33232e" strokeWidth="16" fill="none" strokeLinecap="round"/>
           <path d="M105 102Q121 90 131 74L152 32" stroke="#bba077" strokeWidth=".8" fill="none"/>
           <path d="M145 39l14 7" stroke="#b18a63" strokeWidth="1.4"/>
           <path d="M147 34L149 21Q150 18 155 19L164 24L159 30L154 30L151 36L149 45L146 44L148 36Z" fill="#82233b" stroke="#d8b47c" strokeWidth=".85"/>
         </g>
         <g className="cabaret-front-leg">
           <path d="M100 102Q120 81 126 63L142 15" stroke="#161219" strokeWidth="17" fill="none" strokeLinecap="round"/>
           <path d="M101 102Q120 81 126 63L142 15" stroke="#c8a36e" strokeWidth=".85" fill="none"/>
           <path d="M132 34l15 5" stroke="#b18a63" strokeWidth="1.4"/>
           <path d="M137 19L139 8Q140 4 145 5L153 9Q156 11 154 14L147 17L143 22L140 30L137 29L139 21Z" fill="#a22d45" stroke="#d8b47c" strokeWidth=".85"/>
         </g>
         <path d="M38 94Q44 85 52 83Q62 84 68 91Q80 87 91 88Q101 87 111 96L116 107Q97 115 76 109L49 103Z" fill="url(#cabaretDress)" stroke="#d1ad79" strokeWidth="1"/>
         <path d="M63 94Q77 99 88 94M73 101q11 4 23 1M86 106q11-2 17-7" stroke="#dfb886" strokeWidth=".7" fill="none" opacity=".8"/>
         <path d="M43 89Q36 87 31 79Q27 67 35 62Q42 56 49 63Q57 69 53 78L55 84Z" fill="#d3a177" stroke="#b99064" strokeWidth=".65"/>
         <path d="M30 82Q20 74 24 61Q29 49 41 51Q54 53 55 64Q46 58 42 62Q35 64 35 73Q31 76 30 82Z" fill="#100b10" stroke="#b99064" strokeWidth=".9"/>
         <path d="M25 68q-7 6-4 14q4 7 13 3" stroke="#171017" strokeWidth="7" fill="none" strokeLinecap="round"/>
         <path d="M49 70l6 2-3 3m-5 3q3 1 6-1" stroke="#8d5449" strokeWidth=".8" strokeLinecap="round" fill="none"/>
         <circle cx="39" cy="79" r="2.2" fill="#dfbd83"/>
         <path d="M50 94Q38 100 30 94L23 89" stroke="#d3a177" strokeWidth="5" strokeLinecap="round" fill="none"/>
         <path d="M62 95Q76 90 84 84L98 78" stroke="#d3a177" strokeWidth="4.8" strokeLinecap="round" fill="none"/>
         <g className="cabaret-glass"><path d="M92 65h17l-8.5 11.5zM100.5 76.5v10m-6 0h12" fill="none" stroke="#e2c28d" strokeWidth="1.2" strokeLinejoin="round"/><path d="M95 69h11l-5.5 6z" fill="#a53850"/></g>
         <text x="110" y="141" textAnchor="middle" fill="#d5b47e" fontFamily="Georgia" fontSize="7" letterSpacing="2.5">AMICA · AFTER HOURS</text>
       </svg>
     </div>
   </div><div className="text-center pb-3"><p className="text-[10px] tracking-[.28em] uppercase text-[#D4B887]">The sound of Soho</p><h2 className="font-['Cinzel',serif] text-xl sm:text-2xl text-[#E6C999]">AMICA RADIO</h2><p className="text-xs text-[#CCB08A]">Aperitivo · Jazz · Soul · After Hours</p></div>
   <div ref={host}/><div className="mt-3 flex flex-wrap justify-center items-center gap-4 text-[11px]"><a href="/radio" className="text-[#D4B887] hover:underline">Discover AMICA Radio</a><button type="button" className="amica-radio-pause text-[#CCB08A] underline underline-offset-2 px-2 py-2" aria-pressed={paused} onClick={()=>setPaused(v=>!v)}>{paused?"Resume artwork":"Pause artwork"}</button></div>
 </section>;
}
