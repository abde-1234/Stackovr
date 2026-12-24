(() => {
  const form=document.getElementById('quote-form');
  const fields=['name','contact-detail','project-type','message'].map(id=>document.getElementById(id));
  const status=document.getElementById('form-status');
  const fallback=document.getElementById('message-fallback');
  const contactValid=value=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)||(/^[+\d\s().-]+$/.test(value)&&value.replace(/\D/g,'').length>=7&&value.replace(/\D/g,'').length<=15);
  function validate(field) {
    let key=field.value.trim()?'':'form.required';
    if(!key&&field.id==='contact-detail'&&!contactValid(field.value.trim()))key='form.invalidContact';
    field.setAttribute('aria-invalid',String(Boolean(key)));
    document.getElementById(field.id+'-error').textContent=key?t(key):'';
    return !key;
  }
  fields.forEach(field=>['input','change'].forEach(event=>field.addEventListener(event,()=>{if(field.hasAttribute('aria-invalid'))validate(field);status.textContent='';fallback.hidden=true;})));
  const track=(name,params)=>{if(window.STACKOVA_ANALYTICS&&typeof window.STACKOVA_ANALYTICS.track==='function')window.STACKOVA_ANALYTICS.track(name,params);};
  function refreshLinks(){
    document.querySelectorAll('.whatsapp-link').forEach(a=>a.href=`https://wa.me/${STACKOVA_CONFIG.whatsapp}?text=${encodeURIComponent(t('form.hello'))}`);
    fields.forEach(field=>{if(field.getAttribute('aria-invalid')==='true')validate(field);});
    status.textContent='';fallback.hidden=true;
  }
  document.querySelectorAll('.whatsapp-link').forEach(a=>a.addEventListener('click',()=>{
    const placement=a.classList.contains('floating-whatsapp')?'floating':(a.closest('.hero')?'hero':(a.closest('.cta-banner')?'cta':'footer'));
    track('whatsapp_click',{placement,lang:window.currentLanguage||'fr'});
  }));
  document.addEventListener('languagechange',refreshLinks);refreshLinks();
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const results=fields.map(validate);
    if(results.includes(false)){fields[results.indexOf(false)].focus();return;}
    const value=id=>document.getElementById(id).value.trim();
    const lines=[t('form.intro'),'',`${t('form.name')}: ${value('name')}`,`${t('form.contact')}: ${value('contact-detail')}`,`${t('form.type')}: ${t('service.'+value('project-type'))}`];
    if(value('budget')!=='0')lines.push(`${t('form.budget')}: ${t('form.budget'+value('budget'))}`);
    lines.push('',`${t('form.message')}:`,value('message'));
    const url=`https://wa.me/${STACKOVA_CONFIG.whatsapp}?text=${encodeURIComponent(lines.join('\n'))}`;
    fallback.href=url;fallback.hidden=false;
    track('contact_form_submit',{project_type:value('project-type'),budget_range:value('budget'),lang:window.currentLanguage||'fr'});
    window.open(url,'_blank','noopener,noreferrer');
    status.textContent=t('form.ready');
  });
})();
