/* DARE Motion System: reveal, gentle parallax, progress and soft navigation */
(()=>{'use strict';
const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const root=document.documentElement;
const progress=document.createElement('div');progress.className='dare-progress';progress.setAttribute('aria-hidden','true');document.body.appendChild(progress);
let ticking=false;
const update=()=>{const max=document.documentElement.scrollHeight-innerHeight;progress.style.width=(max>0?Math.min(100,scrollY/max*100):0)+'%';ticking=false};
addEventListener('scroll',()=>{if(!ticking){requestAnimationFrame(update);ticking=true}},{passive:true});addEventListener('resize',update,{passive:true});update();
const selectors=['.hero','.heading','.section-head','.search-card','.research-assistant-panel','.feature','.tile','.springer-card','.research-card','.card','.cta','.stats','.filters','.cards','.quick','.ai-layout'];
const seen=new WeakSet();
const observe=el=>{if(seen.has(el))return;seen.add(el);el.classList.add('dare-reveal');if(reduce){el.classList.add('is-visible');return}if(!('IntersectionObserver'in window)){el.classList.add('is-visible');return}observer.observe(el)};
const observer=reduce?null:new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target)}}),{threshold:.08,rootMargin:'0px 0px -36px 0px'});
const scan=()=>document.querySelectorAll(selectors.join(',')).forEach((el,i)=>{if(el.closest('header nav'))return;el.style.setProperty('--dare-delay',Math.min(i%5,4)*55+'ms');observe(el)});
root.classList.add('dare-motion-ready');scan();
if('MutationObserver'in window)new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1){if(node.matches&&selectors.some(s=>node.matches(s)))observe(node);node.querySelectorAll&&node.querySelectorAll(selectors.join(',')).forEach(observe)}}).observe(document.body,{childList:true,subtree:true});
if(!reduce&&matchMedia('(hover:hover) and (pointer:fine)').matches){const hero=document.querySelector('header');if(hero){let raf=0;addEventListener('pointermove',e=>{if(innerWidth<900)return;if(raf)return;raf=requestAnimationFrame(()=>{hero.style.setProperty('--dare-parallax',((e.clientY/innerHeight)-.5)*-9+'px');raf=0})},{passive:true})}}
document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a||reduce||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target||a.hasAttribute('download'))return;let u;try{u=new URL(a.href,location.href)}catch{return}if(u.origin!==location.origin||u.hash&&u.pathname===location.pathname)return;if(!document.body.classList.contains('dare-page-exit')){e.preventDefault();document.body.classList.add('dare-page-exit');setTimeout(()=>location.assign(u.href),145)}});
})();