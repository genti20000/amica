// Shared browser player for the homepage and Radio page.
(function(){
  if(customElements.get('amica-radio-player'))return;
  class AmicaRadioPlayer extends HTMLElement{
    connectedCallback(){
      if(this.shadowRoot)return;
      const root=this.attachShadow({mode:'open'});
      root.innerHTML='<style>:host{display:block;color:#ecdac0;font:inherit}*{box-sizing:border-box}.station{display:flex;align-items:center;gap:14px;max-width:650px;margin:auto;text-align:left}.disc{width:43px;height:43px;flex:0 0 43px;border-radius:50%;background:repeating-radial-gradient(circle,#201014 0 2px,#4d3436 3px 4px,#241418 5px 7px);border:1px solid #bb935d;position:relative}.disc:after{content:"";position:absolute;inset:15px;border-radius:50%;background:#b99762}.content{flex:1;min-width:0}.title{letter-spacing:.18em;font-size:11px;color:#e8c58f;font-weight:600}.status{font-size:12px;color:#d1b99d;margin-top:4px;line-height:1.35}.action{border:1px solid #b99762;background:transparent;color:#f1d5a4;padding:10px 14px;min-height:44px;text-decoration:none;cursor:pointer;font:inherit;font-size:12px;white-space:nowrap}.action:focus-visible,a:focus-visible{outline:2px solid #e8c58f;outline-offset:3px}.action[hidden],audio[hidden]{display:none}.audio{width:100%;max-width:650px;margin:12px auto 0;display:block}.link{font-size:12px;color:#e8c58f;text-decoration:underline;white-space:nowrap}.controls{display:flex;align-items:center;gap:10px;flex-wrap:wrap}@media(max-width:420px){.station{gap:9px}.disc{width:34px;height:34px;flex-basis:34px}.disc:after{inset:11px}.action{padding:8px}.status{font-size:11px}}</style><div class="station"><div class="disc" aria-hidden="true"></div><div class="content"><div class="title">AMICA RADIO</div><div class="status" aria-live="polite">Checking broadcast availability…</div></div><div class="controls"><button type="button" class="action" hidden>Listen</button><a class="link" href="/radio">Discover radio</a></div></div><audio class="audio" controls preload="none" hidden aria-label="AMICA Radio audio player"></audio>';
      const audio=root.querySelector('audio'), button=root.querySelector('button'), status=root.querySelector('.status'), link=root.querySelector('a');
      if(this.hasAttribute('full'))link.hidden=true;
      let source=null, active=false, recorded=false, trackTitle='';
      const announce=t=>{status.textContent=t;};
      const reset=()=>{active=false;audio.pause();audio.removeAttribute('src');audio.load();audio.hidden=true;button.textContent='Listen';};
      const fail=()=>{reset();announce('Broadcast unavailable. Please try again later.');};
      audio.addEventListener('playing',()=>{if(active){announce(recorded?'Now playing: '+trackTitle:'Listening to AMICA Radio');button.textContent='Stop';}});
      audio.addEventListener('pause',()=>{if(active){announce('Paused');button.textContent='Resume';}});
      audio.addEventListener('waiting',()=>{if(active)announce('Connecting to AMICA Radio…');});
      audio.addEventListener('error',()=>{if(active)fail();});
      audio.addEventListener('ended',()=>{if(active){reset();announce(recorded?'Ready to replay: '+trackTitle:'Ready to listen');}});
      button.addEventListener('click',async()=>{
        if(!source)return;
        if(active&&!audio.paused){reset();announce('Ready to listen');return;}
        if(!active){active=true;audio.hidden=false;audio.src=source;}
        try{await audio.play();}catch{fail();}
      });
      this._stop=reset;
      fetch('/radio/config.json',{cache:'no-store',credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('config');return r.json();}).then(c=>{
        let url;
        try{url=new URL(c.streamUrl);}catch{}
        if(c.enabled!==true||!url||url.protocol!=='https:'||url.username||url.password){announce('Broadcast not yet available');return;}
        source=url.href;
        recorded=c.mode==='recorded';
        trackTitle=typeof c.trackTitle==='string'&&c.trackTitle.trim()?c.trackTitle:'AMICA Originals';
        audio.loop=recorded&&c.loop===true;
        button.hidden=false;
        announce(recorded?'AMICA Originals · '+trackTitle:(typeof c.programme==='string'&&c.programme.trim()?c.programme:'Ready to listen'));
      }).catch(()=>announce('Broadcast availability could not be checked.'));
    }
    disconnectedCallback(){if(this._stop)this._stop();}
  }
  customElements.define('amica-radio-player',AmicaRadioPlayer);
})();
