const{chromium}=require('playwright');const fs=require('fs');
const P={liquid:'ChIJfeQ1ZHQNyGERblxWB7UcQTc'};
const b0=JSON.parse(fs.readFileSync('data/businesses.json'));for(const s of ['reasonable-painters-llc-columbus-ga','wilson-scott-ii-landscape-new-london-ct','kindness-air-gulf-shores-al','district-power-phoenix-az'])P[s]=b0.find(x=>x.slug===s).id;
(async()=>{const b=await chromium.launch();await Promise.all(Object.entries(P).map(async([k,id])=>{const x=await b.newContext({locale:'en-US',viewport:{width:1280,height:1000}});const p=await x.newPage();const out=[k];
 const hits=[];p.on('response',async r=>{if(/preview\/place|maps\/rpc|search\?tbm=map/.test(r.url())){const t=await r.text().catch(()=>'');hits.push([r.url().slice(0,70),t.length,(t.match(/.{80}(?:Open 24 hours|\d\s?[AP]M[–-]\d).{80}/)||[''])[0]])}});
 try{const name=(b0.find(x=>x.id===id)||{}).name||'x';await p.goto('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(name)+'&query_place_id='+id+'&hl=en',{timeout:45000});await p.waitForTimeout(8000);
 out.push(p.url().slice(0,160));const t=await p.locator('body').innerText();out.push(t.slice(0,900).replace(/\n+/g,' | '));
 out.push('LABELS '+JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label')).filter(s=>/hour|open|close|monday/i.test(s)).slice(0,12))));
 const h=await p.content();out.push('INIT '+(h.match(/.{80}Open 24 hours.{80}/)||['none'])[0]);out.push('NET '+JSON.stringify(hits));await p.screenshot({path:'shot-'+k+'.png'})}catch(e){out.push(String(e).slice(0,300))}
 console.log('#### '+out.join('\n'))}));await b.close()})();
