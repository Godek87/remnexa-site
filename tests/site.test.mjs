import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {products} from '../products.mjs';
import {remember,pilotBrief,memoryType} from '../shared/logic.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dir=resolve(root,'dist');
const [p]=products;
test('Single product',()=>{
  assert.equal(products.length,1);
  assert.equal(p.slug,'remnexa');
});
test('Complete local navigation',()=>{
  for(const page of ['index.html','docs.html','developers.html','pricing.html']){
    const html=readFileSync(resolve(dir,page),'utf8');
    assert.ok(html.includes(`data-product="${p.name}"`));
    assert.ok(html.includes('lang="en"'));
    for(const match of html.matchAll(/(?:href|src)="([^"]+)"/g)){
      const target=match[1];
      if(!target.startsWith('./')&&!target.startsWith('#'))continue;
      const [file,hash]=target.split('#');
      const dest=resolve(dir,file||page);
      assert.ok(existsSync(dest),`missing ${target}`);
      if(hash)assert.ok(readFileSync(dest,'utf8').includes(`id="${hash}"`),`missing anchor ${hash}`);
    }
  }
});
test('No parent attribution, no pilot wording, no outbound submission from scripts',()=>{
  for(const file of ['index.html','docs.html','developers.html','pricing.html','product-guide.md']){
    const text=readFileSync(resolve(dir,file),'utf8').replace(/id="pilot-[a-z]+"|#pilot-[a-z]+|data-pilot|pilot-(title|status)/g,'');
    assert.doesNotMatch(text,/by Brain Engine|Part of Brain Engine|© 2026 Brain Engine/i);
    assert.doesNotMatch(text,/\bpilots?\b|evaluation stage|local alpha/i,file);
  }
  const html=readFileSync(resolve(dir,'index.html'),'utf8');
  assert.ok([...html.matchAll(/data-section="([^"]+)"/g)].length>=8);
  const js=readFileSync(resolve(root,'shared/site.js'),'utf8');
  assert.doesNotMatch(js,/\bfetch\s*\(|XMLHttpRequest|sendBeacon|mailto:/);
});
test('Memory correction and forgetting',()=>{
  assert.equal(remember().recalled.value,'Lisbon');
  const updated=remember(true);
  assert.equal(updated.recalled.value,'Porto');
  assert.deepEqual(updated.history.map(x=>x.value),['Lisbon','Porto']);
  assert.equal(remember(true,true).recalled,null);
  assert.equal(typeof memoryType,'function');
});
test('Sales brief validation',()=>{
  const text=pilotBrief(p.name,{team:'Example Team',useCase:'Evaluate our scoped workflow with a controlled dataset.',deployment:'Private infrastructure'});
  assert.ok(text.includes(`${p.name} — sales brief`));
  assert.ok(text.includes('Plan: Team'));
  assert.ok(text.includes('Not submitted.'));
  assert.throws(()=>pilotBrief('Remnexa',{team:'X',useCase:'short'}));
});
test('Documented capability boundaries and source attribution',()=>{
  const html=readFileSync(resolve(dir,'docs.html'),'utf8');
  assert.ok(html.includes('id="limits"'));
  assert.ok(html.includes('id="sources"'));
  assert.ok(html.includes('Self-hosted · Commercial license'));
  for(const source of p.sources)assert.ok(html.includes(source));
  assert.ok(html.includes('mailto:davletvm@gmail.com'));
  assert.doesNotMatch(html,/api_key\s*=\s*["'][^"']+/);
  assert.ok(p.docs.find(x=>x[0]==='limits')[2].includes('1,000'));
});

test('Developer documentation covers API and both SDKs',()=>{
  const html=readFileSync(resolve(dir,'developers.html'),'utf8');
  for(const id of ['quickstart','search','results','reference','endpoints','errors','limits','troubleshooting','mcp'])assert.ok(html.includes(`id="${id}"`),id);
  for(const lang of ['python','typescript','curl','claude-code','claude-desktop','cursor'])assert.ok(html.includes(`data-lang="${lang}"`),lang);
  for(const m of html.matchAll(/data-copy="([^"]+)"/g))assert.ok(html.includes(`id="${m[1]}"`),`copy target ${m[1]}`);
  const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length,'duplicate ids');
  assert.ok(html.includes('id="docs-search"')&&html.includes('id="docs-empty"'));
  assert.doesNotMatch(html,/application\.[A-Za-z0-9_-]{12,}/,'no real key in docs');
});
test('Pricing page lists three plans and a sales contact',()=>{
  const html=readFileSync(resolve(dir,'pricing.html'),'utf8');
  for(const plan of ['Starter','Team','Enterprise'])assert.ok(html.includes(`<h2>${plan}</h2>`),plan);
  assert.ok(html.includes('$490')&&html.includes('$1,900')&&html.includes('data-annual="$417"'));
  assert.ok(html.includes('mailto:davletvm@gmail.com'));
  assert.ok(readFileSync(resolve(dir,'index.html'),'utf8').includes('href="./pricing.html"'));
});
