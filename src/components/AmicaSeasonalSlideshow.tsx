import React, { useEffect, useState } from 'react';
import { NyePromotion } from './NyePromotion';

const slideDurations=[16000,6000,4000] as const;
const expiry=Date.parse('2027-01-01T03:00:00Z');
const isSeasonal=()=>Date.now()<expiry;
export function AmicaSeasonalSlideshow(){
 const [seasonal,setSeasonal]=useState(isSeasonal);
 const [slide,setSlide]=useState(0);
 const [paused,setPaused]=useState(()=>typeof window!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
 const [interacting,setInteracting]=useState(false);
 const [hidden,setHidden]=useState(()=>typeof document!=='undefined'&&document.hidden);
 useEffect(()=>{
  const refresh=()=>{setSeasonal(isSeasonal());setHidden(document.hidden)};
  refresh();document.addEventListener('visibilitychange',refresh);
  const timer=window.setInterval(refresh,60000);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
 },[]);
 useEffect(()=>{
  if(!seasonal||paused||interacting||hidden)return;
  const timer=window.setTimeout(()=>setSlide(x=>(x+1)%slideDurations.length),slideDurations[slide]);
  return()=>clearTimeout(timer);
 },[seasonal,paused,interacting,hidden,slide]);
 const choose=(n:number)=>{setSlide(n);setPaused(true)};
 const showPoster=seasonal&&slide===0;
 const showNye=seasonal&&slide===1;
 const showEntrance=!seasonal||slide===2;
 return <div className={seasonal?'amica-slideshow':'amica-slideshow amica-slideshow-ended'} role="region" aria-label="AMICA Soho highlights"
 onMouseEnter={()=>setInteracting(true)} onMouseLeave={()=>setInteracting(false)}
 onFocusCapture={()=>setInteracting(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setInteracting(false)}}>
  <div className="amica-slide-stage">
   {seasonal&&<div className={'amica-slide amica-slide-poster'+(showPoster?' is-active':'')} aria-hidden={!showPoster} inert={!showPoster}>
    <a className="amica-nye-slide-link amica-poster-slide-link" href="/party-tickets" aria-label="AMICA New Year’s Eve poster. Dinner sales closed. £20 party tickets from 10pm.">
     <img width={1056} height={1489} src="/images/amica-nye-original-2026.jpg" alt="AMICA Soho New Year’s Eve Party, Thursday 31 December 2026. Dinner sales closed; £20 party tickets from 10pm." fetchPriority="high"/>
     <span className="amica-nye-sales-closed">DINNER SALES CLOSED · £20 PARTY TICKETS FROM 10PM</span>
    </a>
   </div>}
   {seasonal&&<div className={'amica-slide amica-slide-nye'+(showNye?' is-active':'')} aria-hidden={!showNye} inert={!showNye}>
    <a className="amica-nye-slide-link" href="/party-tickets" aria-label="New Year’s Eve, 31 December: £20 party tickets from 10pm. Dinner sales closed.">
      <img className="amica-nye-slide-desktop" width={1536} height={864} src="/images/amica-wonderland-home.jpg" alt="You’re invited. Down the Rabbit Hole. AMICA Soho, 31 December 2026. Dinner sales closed; £20 party tickets from 10pm." fetchPriority="low"/>
      <span className="amica-nye-sales-closed">DINNER SALES CLOSED · £20 PARTY TICKETS FROM 10PM</span>
      <div className="amica-nye-slide-mobile">
       <div className="amica-nye-mobile-art" aria-hidden="true"><img width={1536} height={864} src="/images/amica-wonderland-home.jpg" alt=""/></div>
       <div className="amica-nye-mobile-copy"><span>AMICA SOHO · 31 DEC 2026</span><strong>You’re invited.</strong><em>Down the Rabbit Hole</em><p>Party £20 · From 10pm · Dinner sales closed</p><span className="amica-nye-mobile-btn">Choose your adventure ↗</span></div>
      </div>
    </a>
   </div>}
   <div className={'amica-slide amica-slide-entrance'+(showEntrance?' is-active':'')} aria-hidden={!showEntrance} inert={!showEntrance}>
    {seasonal&&<NyePromotion />}
    <figure className="amica-entrance-frame">
    <img src="/images/amica-entrance-retouched.jpg" alt="AMICA Soho’s burgundy canopy and entrance at 23 Frith Street, framed by plants and warm lights" width={1091} height={1441} loading={seasonal?'lazy':'eager'} fetchPriority={seasonal?'low':'high'}/>
    {seasonal&&<figcaption>23 FRITH STREET · SOHO</figcaption>}
    </figure>
   </div>
  </div>
  {seasonal&&<div className="amica-slide-controls" aria-label="Slideshow controls">
   <button type="button" aria-pressed={showPoster} onClick={()=>choose(0)}><span className="slide-dot"/> NYE poster</button>
   <button type="button" aria-pressed={showNye} onClick={()=>choose(1)}><span className="slide-dot"/> Wonderland</button>
   <button type="button" aria-pressed={showEntrance} onClick={()=>choose(2)}><span className="slide-dot"/> Entrance</button>
   <button type="button" aria-label={paused?'Play slideshow':'Pause slideshow'} onClick={()=>setPaused(x=>!x)}>{paused?'▶':'Ⅱ'}</button>
  </div>}
 </div>
}
