import React from 'react';
export function NyePromotion(){
 const [now,tick]=React.useState(Date.now);
 React.useEffect(()=>{const id=setInterval(()=>tick(Date.now()),1000);return ()=>clearInterval(id)},[]);
 const t=Math.max(0,Math.ceil((Date.UTC(2027,0,1)-now)/1000));
 if(now>=Date.UTC(2027,0,1,3))return null;
 return <aside aria-label="New Year’s Eve in Soho" style={{background:'radial-gradient(ellipse,#4b0e0b,#080302 76%)',position:'relative',width:'100%',flexShrink:0}}>
 <style>{`
 .gala26{width:min(100%,max(360px,62svh),720px);margin:auto;position:relative;container-type:inline-size}
 .gala26 a{position:absolute;display:block}
 .gala26 a:focus-visible{outline:3px solid white;outline-offset:-3px}
 .gala26 .shine{inset:81.4% 14% 10.9%;border-radius:2cqw;overflow:hidden}
 @media(prefers-reduced-motion:no-preference){
 .gala26 .shine:after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 33%,#fff9 50%,transparent 67%);animation:galaGloss 5s infinite}
 @keyframes galaGloss{0%,65%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
 }
 `}</style>
 <div className="gala26">
 <img style={{width:'100%',height:'auto',display:'block'}} width="1077" height="1460" src="/tickets/gala30.jpg" alt="AMICA Soho, Thursday 31 December 2026. Party tickets £20 per person from 10pm. DJ, bubbly reception and midnight countdown at 23 Frith Street."/>
 <div role="timer" style={{position:'absolute',inset:'60.9% 17.4% 29.9%',background:'#170704',display:'flex',alignItems:'center',justifyContent:'center',gap:'1.1cqw',color:'#ffe2ab',font:'bold 5.6cqw Georgia',textAlign:'center'}}>
 {t?[86400,3600,60,1].map((unit,i)=><span key={unit} style={{flex:1,border:'1px solid #e9b966',borderRadius:'1.4cqw',lineHeight:1.1,padding:'1cqw 0'}}>{String(Math.floor(t/unit)%[100,24,60,60][i]).padStart(2,'0')}<small style={{display:'block',font:'1.55cqw Arial',letterSpacing:'.2cqw'}}>{['DAYS','HOURS','MINUTES','SECONDS'][i]}</small></span>):'Happy New Year!'}
 </div>
 <a className="shine" href="/party-tickets#amica-group-tickets" aria-label="Book party tickets £20"/>
 <a style={{inset:'90% 63% 2% 5%'}} href="#explore-amica" aria-label="Explore AMICA Soho"/>
 <a style={{inset:'90% 31% 2% 37%'}} href="/menus" aria-label="Food and drinks menus"/>
 <a style={{inset:'90% 4% 2% 69%'}} href="/private-hire" aria-label="Private hire"/>
 </div></aside>
}