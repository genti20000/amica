import React, {useEffect,useRef} from 'react';
export function RadioPlayer(){
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=document.createElement('amica-radio-player');
    const parent=host.current;
    parent?.appendChild(el);
    if(!customElements.get('amica-radio-player')&&!document.querySelector('script[data-amica-radio]')){
      const script=document.createElement('script');script.src='/radio/player.js';script.defer=true;script.dataset.amicaRadio='true';document.head.appendChild(script);
    }
    return()=>{el.remove();};
  },[]);
  return <section aria-label="AMICA Radio" className="mx-auto max-w-[760px] border-y border-[#D4B887]/30 bg-[#160b0e] px-4 py-4">
    <div ref={host}/><noscript><a href="/radio" className="text-[#D4B887]">Discover AMICA Radio</a></noscript>
    <div className="mt-2 text-center text-[11px]"><a href="/radio" className="text-[#D4B887] hover:underline">The sound of AMICA</a></div>
  </section>;
}
