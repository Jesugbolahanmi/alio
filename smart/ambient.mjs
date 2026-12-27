// Shared decorative background; it cannot intercept a wallet or checkout action.
let instance;
export function mountAmbient(){
 if(instance)return instance;
 const layer=document.createElement('div');layer.className='alio-ambient';layer.setAttribute('aria-hidden','true');document.body.prepend(layer);
 const pause=document.createElement('button');pause.type='button';pause.className='ambient-toggle';pause.textContent='Pause background';pause.setAttribute('aria-pressed','false');
 const footer=document.querySelector('footer');(footer?.querySelector(':scope > div')||footer||document.body).append(pause);
 let paused=false,onscreen=true;const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const sync=()=>{layer.toggleAttribute('data-paused',paused||document.hidden||!onscreen||reduced.matches);pause.disabled=reduced.matches;pause.textContent=reduced.matches?'Background motion off':paused?'Resume background':'Pause background';pause.setAttribute('aria-pressed',String(paused||reduced.matches))};
 pause.onclick=()=>{paused=!paused;sync()};document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);
 const observer=new IntersectionObserver(e=>{onscreen=e[0].isIntersecting;sync()});observer.observe(layer);sync();
 instance={setView(view){document.body.dataset.cobaltView=view;sync()},destroy(){observer.disconnect();document.removeEventListener('visibilitychange',sync);reduced.removeEventListener('change',sync);layer.remove();pause.remove();instance=null}};return instance;
}
