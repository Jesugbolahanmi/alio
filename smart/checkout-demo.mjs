// Presentation-only example. No wallet, network, storage or payment dependencies.
export const EXAMPLE = Object.freeze([
 Object.freeze({code:'USDC',quantity:'3.00',equivalent:'3.00',maximum:'3.00'}),
 Object.freeze({code:'XLM',quantity:'25.00',equivalent:'4.00',maximum:'25.20'}),
 Object.freeze({code:'EURC',quantity:'2.80',equivalent:'3.00',maximum:'2.82'})
]);
export const DURATION=14000;
export const STAGES=Object.freeze(['Connect','Combine','Approve','Done']);
const starts=[0,2500,6500,9500],ends=[2500,6500,9500,14000];
const clamp=n=>Math.max(0,Math.min(1,n));
export function demoFrame(time){
 const elapsed=((time%DURATION)+DURATION)%DURATION;
 const stage=elapsed<2500?0:elapsed<6500?1:elapsed<9500?2:3;
 return {elapsed,stage,progress:starts.map((s,i)=>clamp((elapsed-s)/(ends[i]-s))),local:elapsed-starts[stage]};
}
export function routePoint(index,progress){
 const t=clamp(progress),u=1-t,y=[22,66,110][index];
 return {x:u*u*u*0+3*u*u*t*90+3*u*t*t*135+t*t*t*220,y:u*u*u*y+3*u*u*t*y+3*u*t*t*66+t*t*t*66};
}
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
export function assetIcon(code){const n=el('span',code==='USDC'?'$':code==='XLM'?'≋':code==='EURC'?'€':code.slice(0,1),'asset-icon asset-icon--'+(['USDC','XLM','EURC'].includes(code)?code.toLowerCase():'other'));n.setAttribute('aria-hidden','true');return n;}
export function createPaymentDemo(){
 const root=el('section',undefined,'payment-demo');root.setAttribute('aria-label','How to pay with Alio demonstration');
 const heading=el('div',undefined,'demo-heading');heading.append(el('h2','How to pay with Alio'),el('span','Demo only','demo-badge'));root.append(heading);
 const steps=el('div',undefined,'demo-steps'),bars=[],stepButtons=[];
 STAGES.forEach((name,i)=>{const button=el('button',name,'demo-step');button.type='button';button.setAttribute('aria-label','Show example step '+(i+1)+': '+name);const track=el('span',undefined,'demo-step-track'),bar=el('span');track.setAttribute('aria-hidden','true');track.append(bar);button.append(track);steps.append(button);bars.push(bar);stepButtons.push(button)});root.append(steps);
 const scene=el('div',undefined,'demo-scene'),panels=[];root.append(scene);
 for(let i=0;i<4;i++){const panel=el('div',undefined,'demo-stage demo-stage--'+i);scene.append(panel);panels.push(panel)}
 panels[0].append(el('p','Example wallet balances','demo-caption'));
 panels[1].append(el('p','USDC equivalents · illustrative rates','demo-caption'));
 const reviewHead=el('div',undefined,'demo-review-heading');reviewHead.append(el('p','Example review','demo-caption'),el('b','Merchant gets 10 USDC'));panels[2].append(reviewHead);
 const reveals=[];
 for(const [i,a] of EXAMPLE.entries()){
  const row=el('div',undefined,'demo-asset');row.append(assetIcon(a.code),el('b',a.code),el('span',a.quantity+' '+a.code));panels[0].append(row);reveals.push(row);
  const review=el('div',undefined,'demo-asset');review.append(assetIcon(a.code),el('b',a.quantity+' '+a.code),el('span','Maximum '+a.maximum));panels[2].append(review);
 }
 const combine=el('div',undefined,'demo-combine'),sources=el('div',undefined,'demo-sources');
 EXAMPLE.forEach(a=>{const row=el('div',undefined,'demo-source');row.append(assetIcon(a.code),el('b',a.code),el('strong',a.equivalent+' USDC'));sources.append(row)});
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 220 132');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');svg.classList.add('demo-routes');
 const dots=[];[22,66,110].forEach((y,i)=>{const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',`M0 ${y} C90 ${y} 135 66 220 66`);path.setAttribute('stroke',['#8170f4','#229ddd','#18ae94'][i]);svg.append(path);const dot=document.createElementNS(svg.namespaceURI,'circle');dot.setAttribute('r','4');dot.setAttribute('fill',['#7160ed','#229ddd','#18ae94'][i]);svg.append(dot);dots.push(dot)});
 const target=el('div',undefined,'demo-target');target.append(el('span','Merchant gets'),el('strong','10 USDC'));combine.append(sources,svg,target);panels[1].append(combine);
 const approval=el('span','✓ Review and approve','demo-approval');panels[2].append(approval);
 const done=el('div',undefined,'demo-done'),check=el('span','✓','demo-check'),doneCopy=el('div');doneCopy.append(el('p','Payment complete'),el('strong','10 USDC'),el('small','Illustrative receipt / No funds moved.'));done.append(check,doneCopy);panels[3].append(done);
 const controls=el('div',undefined,'demo-controls'),toggle=el('button','Pause'),replay=el('button','↻ Replay'),count=el('span','1 of 4');toggle.type=replay.type='button';toggle.setAttribute('aria-label','Pause payment demonstration');replay.setAttribute('aria-label','Replay payment demonstration');controls.append(toggle,replay,count);root.append(controls);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let elapsed=0,previous=null,frameId=0,visible=false,userPaused=false,destroyed=false,lastStage=-1;
 function paint(){const f=demoFrame(elapsed);root.dataset.elapsed=String(Math.round(f.elapsed));root.dataset.stage=STAGES[f.stage].toLowerCase();
  if(lastStage!==f.stage){count.textContent=(f.stage+1)+' of 4';panels.forEach((p,i)=>p.setAttribute('aria-hidden',String(i!==f.stage)));stepButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===f.stage)));lastStage=f.stage}
  bars.forEach((b,i)=>b.style.transform=`scaleX(${f.progress[i]})`);
  panels.forEach((p,i)=>{const local=f.elapsed-starts[i],duration=ends[i]-starts[i];p.style.opacity=i===f.stage?String(.85+.15*Math.min(clamp(local/180),clamp((duration-local)/180))):'0';p.style.visibility=i===f.stage?'visible':'hidden'});
  // The final frame fades into the first without changing geometry or scrolling.
  if(f.local<180)panels[f.stage].style.opacity=String(.85+.15*clamp(f.local/180));
  if(f.elapsed>13000){const blend=(f.elapsed-13000)/1000;panels[3].style.opacity=String(1-blend);panels[0].style.visibility='visible';panels[0].style.opacity=String(blend)}
  reveals.forEach((r,i)=>{const a=.8+.2*clamp((f.local-i*120)/260);r.style.opacity=reduced.matches?'1':String(a);r.style.transform=reduced.matches?'none':`translateY(${(1-a)*6}px)`});
  dots.forEach((dot,i)=>{const p=routePoint(i,reduced.matches?1:clamp((f.local-180-i*220)/1250));dot.setAttribute('cx',String(p.x));dot.setAttribute('cy',String(p.y))});
  approval.style.opacity=String(reduced.matches?1:clamp((f.local-800)/400));check.style.transform=reduced.matches?'none':`scale(${.94+.06*clamp(f.local/300)})`;
 }
 function shouldRun(){return !destroyed&&visible&&!document.hidden&&!userPaused&&!reduced.matches}
 function tick(now){frameId=0;if(!shouldRun()){previous=null;return}if(previous!==null)elapsed=(elapsed+now-previous)%DURATION;previous=now;paint();frameId=requestAnimationFrame(tick)}
 function schedule(){cancelAnimationFrame(frameId);frameId=0;previous=null;root.dataset.playing=String(shouldRun());if(shouldRun())frameId=requestAnimationFrame(tick);toggle.textContent=reduced.matches?'Play steps manually':userPaused?'Resume':'Pause';toggle.disabled=reduced.matches;toggle.setAttribute('aria-label',reduced.matches?'Play steps manually':userPaused?'Resume payment demonstration':'Pause payment demonstration')}
 toggle.onclick=()=>{userPaused=!userPaused;schedule()};replay.onclick=()=>{elapsed=0;userPaused=false;paint();schedule()};stepButtons.forEach((b,i)=>b.onclick=()=>{elapsed=starts[i]+200;paint();schedule()});
 const visibility=()=>schedule(),motion=()=>{paint();schedule()};document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',motion);
 const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;schedule()},{threshold:.3});observer.observe(root);paint();schedule();
 return {element:root,destroy(){destroyed=true;cancelAnimationFrame(frameId);observer.disconnect();document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',motion);toggle.onclick=replay.onclick=null;stepButtons.forEach(b=>b.onclick=null)}};
}
