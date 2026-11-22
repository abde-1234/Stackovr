import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const root=path.resolve(import.meta.dirname,'..');
const require=createRequire(path.join(root,'tools/screenshots/package.json'));
const {chromium}=require('playwright');
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const projects=JSON.parse(await fs.readFile(path.join(root,'assets/projects.json'),'utf8'));
const errors=[];
const results=[];
try{
  for(const width of [390,768,1440]){
    const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});
    page.on('pageerror',error=>errors.push(String(error)));
    await page.goto('http://127.0.0.1:4173',{waitUntil:'networkidle'});
    for(const project of projects){
      const image=page.locator(`[data-project="${project.id}"] .project-image img`);
      await image.scrollIntoViewIfNeeded();
      await image.evaluate(img=>img.decode());
      const state=await image.evaluate(img=>({src:img.getAttribute('src'),width:img.naturalWidth,height:img.naturalHeight,alt:img.alt,fit:getComputedStyle(img).objectFit,position:getComputedStyle(img).objectPosition}));
      assert.equal(state.src,project.screenshot);assert.equal(state.width,project.imageWidth);assert.equal(state.height,project.imageHeight);assert.ok(state.alt);assert.equal(state.fit,'cover');assert.equal(state.position,'50% 0%');
    }
    assert.equal(await page.locator('#portfolio .is-placeholder').count(),0);
    assert.equal(await page.locator('#portfolio .screenshot-status').count(),0);
    const columns=await page.locator('.portfolio-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assert.equal(columns,width===1440?3:width===768?2:1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow');
    if(width===1440){
      await fs.mkdir(path.join(root,'tools/screenshots/qa'),{recursive:true});
      await page.locator('#portfolio').screenshot({path:path.join(root,'tools/screenshots/qa/portfolio-desktop.png')});
    }
    results.push({viewport:width,columns,loadedImages:projects.length});
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({passed:true,results,consoleErrors:errors},null,2));
}finally{await browser.close();}
