import {remember, recoveryPoints, recoveryPlan, evaluateScale, pilotBrief} from './logic.mjs';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
window.lucide?.createIcons();

const menu = $('[data-menu]');
menu?.addEventListener('click', () => {
  const expanded = menu.getAttribute('aria-expanded') === 'true';
  menu.setAttribute('aria-expanded', String(!expanded));
  $('#navigation').classList.toggle('open', !expanded);
});
$$('#navigation a').forEach(link => link.addEventListener('click', () => {
  menu?.setAttribute('aria-expanded', 'false');
  $('#navigation').classList.remove('open');
}));

const dialog = $('#pilot-dialog');
$$('[data-pilot]').forEach(button => button.addEventListener('click', () => {
  $('#pilot-status').textContent = '';
  dialog.showModal();
}));
$('[data-close]')?.addEventListener('click', () => dialog.close());
dialog?.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
$('#pilot-form')?.addEventListener('submit', event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.target));
  try {
    const text = pilotBrief(document.body.dataset.product, values);
    const url = URL.createObjectURL(new Blob([text], {type:'text/markdown;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${document.body.dataset.product.toLowerCase()}-sales-brief.md`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('#pilot-status').textContent = 'Your brief is ready. Attach it to your email to davletvm@gmail.com.';
  } catch (error) { $('#pilot-status').textContent = error.message; }
});

$$('[data-copy]').forEach(button => button.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(document.getElementById(button.dataset.copy).textContent);
    const text = button.querySelector('span') || button;
    text.textContent = 'Copied';
    setTimeout(() => { text.textContent = 'Copy'; }, 2000);
  } catch { button.textContent = 'Select the code to copy'; }
}));

// Developer docs: language tabs, synced across every sample and remembered.
function setLang(lang, save = true) {
  $$('[data-code-group]').forEach(group => {
    const panel = group.querySelector(`[data-lang-panel="${lang}"]`);
    if (!panel) return;
    group.querySelectorAll('[data-lang-panel]').forEach(p => { p.hidden = p !== panel; });
    group.querySelectorAll('[data-lang]').forEach(t => t.setAttribute('aria-selected', String(t.dataset.lang === lang)));
    const copy = group.querySelector('[data-copy]');
    if (copy) copy.dataset.copy = panel.id;
  });
  if (save) persist('remnexa-lang', lang);
}
$$('.dx-tabs [data-lang]').forEach(tab => tab.addEventListener('click', () => {
  const top = tab.getBoundingClientRect().top;
  setLang(tab.dataset.lang);
  window.scrollBy(0, tab.getBoundingClientRect().top - top); // keep the clicked tab still
}));
$$('.dx-tabs').forEach(list => list.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  const tabs = [...list.querySelectorAll('[data-lang]')];
  const next = tabs[(tabs.indexOf(document.activeElement) + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
  next.focus(); next.click();
}));
try {
  const saved = JSON.parse(localStorage.getItem('remnexa-lang'));
  if (saved && $('.dx-tabs')) setLang(saved, false);
} catch {}
if ($('.dx-nav') && 'IntersectionObserver' in window) {
  const spy = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    $$('.dx-nav a.is-active').forEach(a => a.classList.remove('is-active'));
    $(`.dx-nav a[href="#${entry.target.id}"]`)?.classList.add('is-active');
  }), {rootMargin: '-120px 0px -70% 0px'});
  $$('.dx-article').forEach(article => spy.observe(article));
}

function persist(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { $('[data-demo-status]').textContent = 'Browser storage unavailable. This session still works.'; }
}
function restore(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value && typeof value === 'object' ? value : fallback;
  } catch { return fallback; }
}

if ($('#memory-demo')) {
  const saved = restore('remnexa-illustration-v1', {});
  let corrected = saved.corrected === true;
  let forgotten = saved.forgotten === true;
  const render = () => {
    const data = remember(corrected, forgotten);
    $('#memory-city').textContent = data.recalled?.value ?? 'Withheld';
    $('#memory-answer').textContent = data.recalled
      ? `The delivery city is ${data.recalled.value}.`
      : 'This memory is excluded from recall.';
    $('#memory-source').textContent = data.recalled?.source ?? 'Recall tombstone · history retained';
    $('#revision').textContent = `Revision ${data.history.length}`;
    $('#memory-older').hidden = !corrected;
    $('#memory-forget').disabled = forgotten;
    $('#memory-correct').disabled = corrected || forgotten;
    $('#memory-history').textContent = data.history.map(x => `r${x.revision} · ${x.value}`).join(' → ');
    $('#memory-state').textContent = forgotten ? 'Excluded' : 'Reported';
    persist('remnexa-illustration-v1', {corrected, forgotten});
  };
  $('#memory-correct').addEventListener('click', () => {corrected = true; render();});
  $('#memory-forget').addEventListener('click', () => {forgotten = true; render();});
  $('#memory-reset').addEventListener('click', () => {corrected = false; forgotten = false; render();});
  render();
}

if ($('#storage-demo')) {
  let selection = 1;
  const render = () => {
    const p = recoveryPoints[selection];
    $$('#recovery-points button').forEach((button, i) => button.setAttribute('aria-pressed', String(i === selection)));
    $('#point-time').textContent = p.time;
    $('#point-id').textContent = p.id;
    $('#point-records').textContent = p.records.toLocaleString('en-US');
    $('#clone-output').textContent = 'Choose a recovery point, then preview a recovery clone.';
    $('#clone-result').hidden = true;
  };
  $$('#recovery-points button').forEach((button, i) => button.addEventListener('click', () => {selection = i; render();}));
  $('#prepare-clone').addEventListener('click', () => {
    const plan = recoveryPlan(selection);
    $('#clone-output').textContent = `${plan.snapshot} → ${plan.target}`;
    $('#clone-result').hidden = false;
  });
  render();
}

if ($('#model-demo')) {
  let evaluated = false;
  const render = () => {
    const state = evaluateScale(Number($('#scale').value), evaluated);
    $('#scale-value').textContent = `${$('#scale').value}×`;
    $('#model-formula').textContent = `y = ${$('#scale').value}x`;
    $('#model-output').textContent = `[${state.output.join(', ')}]`;
    $('#eval-state').textContent = state.state;
    $('#eval-state').classList.toggle('verified', evaluated);
    $('#eval-result').textContent = evaluated
      ? `${state.passed} / ${state.cases} example cases passed`
      : 'Configuration changed. Run the example evaluation.';
    $('#eval-bar').style.width = evaluated ? `${state.passed / state.cases * 100}%` : '0%';
    $('#eval-fingerprint').textContent = state.fingerprint;
  };
  $('#scale').addEventListener('input', () => {evaluated = false; render();});
  $('#evaluate').addEventListener('click', () => {evaluated = true; render();});
  render();
}

const search = $('#docs-search');
search?.addEventListener('input', () => {
  const query = search.value.toLowerCase().trim();
  let visible = 0;
  $$('.doc-article').forEach(article => {
    const match = article.textContent.toLowerCase().includes(query);
    article.hidden = !match;
    const link = $(`.docs-nav a[href="#${article.id}"]`);
    if (link) link.hidden = !match;
    if (match) visible++;
  });
  $('#search-status').textContent = query ? `${visible} matching sections` : '';
  $('#docs-empty').hidden = visible > 0;
});

// The following explorers explain architecture; they do not call a product runtime.
import {memoryType,transferEstimate,architectureScenario} from './logic.mjs';
$$('[data-memory-type]').forEach(button=>button.addEventListener('click',()=>{
  const type=memoryType(button.dataset.memoryType);
  $$('[data-memory-type]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  for(const [id,key] of [['title','title'],['purpose','purpose'],['example','example'],['source','source']])$('#memory-type-'+id).textContent=type[key];
}));
function renderTransfer(){
  try{
    const volume=Number($('#transfer-volume').value), speed=Number($('#transfer-speed').value);
    const result=transferEstimate(volume,speed);
    $('#transfer-time').textContent=result.hours>=48?`${result.days.toFixed(1)} days`:`${result.hours.toFixed(1)} hours`;
    $('#transfer-formula').textContent=`${volume} PB × 8 ÷ ${speed} Gbit/s`;
    $('#transfer-error').textContent='';
  }catch(error){$('#transfer-time').textContent='—';$('#transfer-formula').textContent='';$('#transfer-error').textContent=error.message;}
}
if($('#transfer-volume')){ $('#transfer-volume').addEventListener('input',renderTransfer);$('#transfer-speed').addEventListener('change',renderTransfer);renderTransfer(); }
$$('[data-architecture]').forEach(button=>button.addEventListener('click',()=>{
  const scenario=architectureScenario(button.dataset.architecture);
  $$('[data-architecture]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  $('#architecture-goal').textContent=scenario.goal;
  $('#architecture-boundary').textContent=scenario.boundary;
  $('#architecture-criteria').textContent=scenario.criteria;
  $('#architecture-components').replaceChildren(...scenario.components.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
}));

/* ---- motion: hero console + how-it-works ---- */
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function typeInto(el,text,speed=38){const id=el.dataset.gen=(+el.dataset.gen||0)+1;el.textContent='';for(const ch of text){if(+el.dataset.gen!==id)return;el.textContent+=ch;await wait(speed);}}
const hero=document.querySelector('[data-console]');
if(hero&&!still){
  const q=hero.querySelector('[data-q]'),run=hero.querySelector('[data-run]');
  const chips=[...hero.querySelectorAll('[data-chips] .z-chip')].slice(0,3),steps=[...hero.querySelectorAll('[data-steps] .z-chip')].slice(0,3);
  const asks=['Who owns Project Orion?','What changed in the refund policy since May?','Which method passed the last deploy check?','What did the customer say in the voice note?'];
  (async()=>{for(let n=0;;n++){
    chips.concat(steps).forEach(c=>c.classList.remove('z-on','z-fill'));
    run.textContent='RECALLING';run.classList.add('is-live');
    await typeInto(q,asks[n%asks.length]);await wait(300);
    for(const c of chips){c.classList.add('z-on');await wait(550);}
    run.textContent='RUNNING';
    for(const c of steps){c.classList.add('z-fill');await wait(800);}
    run.classList.remove('is-live');run.textContent='DONE';await wait(1800);
  }})();
}
const how=document.querySelector('[data-how]');
if(how){
  const items=[...how.querySelectorAll('.z-steps li')],scenes=[...how.querySelectorAll('[data-scene]')],typer=how.querySelector('[data-type]');
  const full=typer.textContent,DUR=6000;let cur=0,timer;
  const show=i=>{cur=i;clearTimeout(timer);
    items.forEach((li,k)=>{li.classList.toggle('is-on',k===i);li.querySelector('.z-bar')?.remove();});
    scenes.forEach((s,k)=>s.classList.toggle('is-on',k===i));
    if(still)return;
    const bar=document.createElement('i');bar.className='z-bar';bar.style.setProperty('--dur',DUR+'ms');items[i].append(bar);
    if(i===0)typeInto(typer,full,45);
    timer=setTimeout(()=>show((cur+1)%items.length),DUR);};
  how.querySelectorAll('[data-step]').forEach(b=>b.addEventListener('click',()=>show(+b.dataset.step)));
  new IntersectionObserver((e,o)=>{if(e[0].isIntersecting){show(0);o.disconnect();}},{threshold:.3}).observe(how);
}

// Live memory demo: reveal steps in a loop while visible
const live=document.querySelector('[data-live]');
if(live&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const els=[...live.querySelectorAll('[data-on],[data-off],[data-only],[data-mark]')];
  const LAST=6;let cur=0,timer=null;
  const render=()=>els.forEach(el=>{const d=el.dataset;
    if(d.on)el.classList.toggle('on',cur>=+d.on);
    if(d.off)el.classList.toggle('off',cur>=+d.off);
    if(d.only)el.classList.toggle('on',cur===+d.only);
    if(d.mark)el.classList.toggle('is-mark',cur>=+d.mark);});
  const tick=()=>{cur=cur>=LAST?0:cur+1;render();timer=setTimeout(tick,cur===LAST?5200:cur===0?700:2100);};
  live.classList.add('is-anim');render();
  new IntersectionObserver(e=>{if(e[0].isIntersecting){if(!timer)tick();}else{clearTimeout(timer);timer=null;}},{threshold:.35}).observe(live);
}

$$('[data-billing]').forEach(button => button.addEventListener('click', () => {
  const period = button.dataset.billing;
  $$('[data-billing]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  $$('[data-monthly]').forEach(el => { el.textContent = el.dataset[period]; });
  $$('[data-monthly-note]').forEach(el => { el.textContent = el.dataset[period + 'Note']; });
}));
