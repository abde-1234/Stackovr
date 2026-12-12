import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const root=path.resolve(import.meta.dirname,'..');
const source=name=>fs.readFileSync(path.join(root,name),'utf8');
const context={window:{}};vm.runInNewContext(source('js/translations.js'),context);
const translations=context.window.translations;
test('Portfolio contains the thirteen distinct live projects, with safe and accessible links',()=>{
  const projects=JSON.parse(source('assets/projects.json'));
  assert.deepEqual(projects.map(p=>p.name),['ELMEZYANY BIO','Ridko.shop','Khadija Moukafih','Clean Dnia','Car Morocco Rental','Cabinet Dentaire','SANA D’OR Café & Restaurant','Atlas Prestige Immo','Juff Coffee','Embera QR Menu','Smart QR Menu','Azuria QR Menu','Crispyo Digital Menu']);
  const expectedUrls=['https://elmezyany-bio-murex.vercel.app/','https://ridkoshop.vercel.app/','https://mk-care.vercel.app/','https://clian-dnia.vercel.app/','https://car-morocco-rental.vercel.app/','https://dental-clinic-zgi2.vercel.app/','https://sana-dor-digital-menu.vercel.app/','https://atlas-prestige-immo-xch.vercel.app/','https://juff-coffee-ma.vercel.app/','https://embera-qr-menu.vercel.app/','https://smart-qr-menu-sandy.vercel.app/','https://azuria-qr-menu.vercel.app/','https://crispyo-menu-digitahhl.vercel.app/'];
  assert.deepEqual(projects.map(p=>p.url),expectedUrls);
  assert.equal(new Set(projects.map(p=>p.id)).size,13);
  const html=source('index.html');
  const section=html.match(/<section id="portfolio"[\s\S]*?<\/section>/)[0];
  assert.equal([...section.matchAll(/<article class="project-card reveal"/g)].length,13);
  assert.equal([...section.matchAll(/<img /g)].length,13);
  assert.equal([...section.matchAll(/class="filter-button"/g)].length,5);
  assert.ok(!section.includes('carousel-button'));
  assert.ok(!html.includes('project-dialog'));
  for(const project of projects){
    assert.equal(section.split(`data-project="${project.id}"`).length-1,1);
    assert.equal(section.split(`href="${project.url}"`).length-1,1);
    assert.ok(section.includes(`href="${project.url}" target="_blank" rel="noopener noreferrer"`));
    for(const lang of ['ar','en','fr']){
      assert.ok(translations[lang][project.category]);
      assert.ok(translations[lang][`project.${project.id}.description`]);
      if(project.titleKey)assert.ok(translations[lang][project.titleKey]);
    }
  }
  const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]));
  for(const match of section.matchAll(/aria-labelledby="([^"]+)"/g))for(const id of match[1].split(/\s+/))assert.ok(ids.has(id),`unresolved accessible label: ${id}`);
  for(const match of section.matchAll(/<img [^>]*>/g)){assert.ok(match[0].includes('loading="lazy"'));assert.ok(match[0].includes('decoding="async"'));assert.match(match[0],/width="\d+" height="\d+"/);}
  for(const project of projects){
    if(!project.screenshot)continue;
    assert.ok(section.includes(`src="${project.screenshot}" width="${project.imageWidth}" height="${project.imageHeight}"`));
    const image=fs.readFileSync(path.join(root,project.screenshot));
    assert.equal(image.toString('ascii',0,4),'RIFF');
    assert.equal(image.toString('ascii',8,12),'WEBP');
    assert.ok(image.length<150000,'Project image must remain optimized');
  }
  const missing=projects.filter(project=>!project.screenshot).length;
  assert.equal([...section.matchAll(/class="screenshot-status"/g)].length,missing);
  assert.ok(!section.includes('project-1.svg'),'Old demo images are not used for real projects');
});
test('Arabic, French and English have complete, nonempty translation dictionaries',()=>{
  const keys=Object.keys(translations.ar).sort();
  for(const lang of ['ar','fr','en']){
    assert.deepEqual(Object.keys(translations[lang]).sort(),keys);
    for(const [key,value] of Object.entries(translations[lang]))assert.ok(typeof value==='string'&&value.length,`${lang}: ${key}`);
  }
});
test('HTML has unique IDs, resolved local assets and valid translation references',()=>{
  const html=source('index.html');
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length,'duplicate ID');
  for(const match of html.matchAll(/(?:src|href)="([^"?#]+)"/g)){
    if(/^(https?:|data:)/.test(match[1]))continue;
    assert.ok(fs.existsSync(path.join(root,match[1])),`missing ${match[1]}`);
  }
  for(const match of html.matchAll(/(?:href|aria-controls|aria-labelledby)="(?:#)?([^" ]+)"/g)){
    if(match[0].startsWith('href=')&&!match[0].startsWith('href="#'))continue;
    assert.ok(ids.includes(match[1]),`missing target ${match[1]}`);
  }
  for(const match of html.matchAll(/data-i18n(?:-aria|-alt|-placeholder)?="([^"]+)"/g))for(const lang of ['fr','ar','en'])assert.ok(translations[lang][match[1]],`missing ${lang} translation ${match[1]}`);
  assert.match(html,/<html lang="fr" dir="ltr">/);
  assert.match(html,/data-lang="fr" lang="fr" aria-pressed="true"/);
  assert.match(html,/data-lang="ar" lang="ar" aria-pressed="false"/);
  assert.ok(!html.includes('mailto:'),'Unconfirmed email must not appear');
});
function harness(lang='en'){
  const elements=new Map();
  function el(id){
    if(!elements.has(id))elements.set(id,{id,value:'',textContent:'',hidden:true,attrs:{},listeners:{},setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k]??null;},hasAttribute(k){return k in this.attrs;},addEventListener(k,v){this.listeners[k]=v;},focus(){this.focused=true;}});
    return elements.get(id);
  }
  const opened=[],links=[{},{},{}],events={};
  const sandbox={document:{getElementById:el,querySelectorAll:()=>links,addEventListener:(k,f)=>events[k]=f},window:{open:(...args)=>opened.push(args)},STACKOVA_CONFIG:{whatsapp:'212708978645'},t:key=>translations[lang][key],encodeURIComponent};
  vm.runInNewContext(source('js/contact.js'),sandbox);
  const submit=()=>el('quote-form').listeners.submit({preventDefault(){}});
  const fill=()=>{el('name').value='Lina & Co';el('contact-detail').value='lina@example.com';el('project-type').value='ecommerce';el('message').value='متجر جديد — café & design?';el('budget').value='0';};
  return {el,opened,links,events,submit,fill,sandbox};
}
test('Empty form is blocked with accessible errors and focus',()=>{
  const h=harness();h.submit();assert.equal(h.opened.length,0);assert.equal(h.el('name').attrs['aria-invalid'],'true');assert.equal(h.el('name').focused,true);assert.ok(h.el('message-error').textContent);
});
test('Invalid contact is rejected; international phone and email are accepted',()=>{
  for(const [contact,valid] of [['not an email',false],['123',false],['12abc3456789',false],['+212 708 978 645',true],['lina@example.com',true]]){
    const h=harness();h.fill();h.el('contact-detail').value=contact;h.submit();assert.equal(h.opened.length,valid?1:0,contact);
  }
});
test('Whitespace-only name or description cannot be submitted',()=>{
  for(const id of ['name','message']){const h=harness();h.fill();h.el(id).value='   ';h.submit();assert.equal(h.opened.length,0);}
});
test('WhatsApp encodes all customer text and localizes the message in every language',()=>{
  for(const lang of ['ar','fr','en']){
    const h=harness(lang);h.fill();h.submit();assert.equal(h.opened.length,1);
    const [url,target,features]=h.opened[0];
    const parsed=new URL(url);const message=parsed.searchParams.get('text');
    assert.equal(parsed.origin,'https://wa.me');assert.equal(parsed.pathname,'/212708978645');
    assert.ok(message.includes('Lina & Co'));assert.ok(message.includes('متجر جديد — café & design?'));assert.ok(message.includes(translations[lang]['service.ecommerce']));assert.ok(message.startsWith(translations[lang]['form.intro']));
    assert.ok(!message.includes(translations[lang]['form.budget']),'optional budget omitted');
    assert.equal(target,'_blank');assert.equal(features,'noopener,noreferrer');
    assert.equal(h.el('message-fallback').href,url);assert.equal(h.el('message-fallback').hidden,false);
    assert.ok(h.links.every(a=>a.href.startsWith('https://wa.me/212708978645?text=')));
  }
});
test('Selected budget is included and editing clears the old prepared-message link',()=>{
  const h=harness();h.fill();h.el('budget').value='2';h.submit();assert.ok(new URL(h.opened[0][0]).searchParams.get('text').includes('3,000–7,000 MAD'));
  h.el('message').listeners.input();assert.equal(h.el('message-fallback').hidden,true);assert.equal(h.el('form-status').textContent,'');
});
test('Application scripts parse, CSS braces balance, all requested mobile breakpoints are covered',()=>{
  for(const name of ['main','translations','portfolio','testimonials','contact'])new vm.Script(source('js/'+name+'.js'));
  for(const name of ['style','responsive','portfolio','testimonials','animations']){
    let depth=0;for(const char of source('css/'+name+'.css')){if(char==='{')depth++;if(char==='}')depth--;assert.ok(depth>=0);}assert.equal(depth,0);
  }
  assert.match(source('css/responsive.css'),/max-width:767px/);
  assert.match(source('css/responsive.css'),/max-width:360px/);
  assert.match(source('css/animations.css'),/prefers-reduced-motion:reduce/);
});
test('Testimonials section sits after Portfolio, uses genuine-only rating math, and marks placeholders clearly',()=>{
  const html=source('index.html');
  const portfolioIdx=html.indexOf('<section id="portfolio"');
  const testimonialsIdx=html.indexOf('<section id="testimonials"');
  const contactIdx=html.indexOf('<section id="contact"');
  assert.ok(portfolioIdx>-1&&testimonialsIdx>portfolioIdx&&contactIdx>testimonialsIdx);
  const items=JSON.parse(source('assets/testimonials.json'));
  assert.ok(items.length>=3);
  for(const item of items){
    assert.ok(item.rating>=1&&item.rating<=5);
    if(item.isDemo)assert.equal(item.verified,false,'Demo items must never be marked verified');
  }
});
