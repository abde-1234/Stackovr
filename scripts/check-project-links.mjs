import fs from 'node:fs';
const projects=JSON.parse(fs.readFileSync(new URL('../assets/projects.json',import.meta.url),'utf8'));
const results=await Promise.allSettled(projects.map(async project=>{
  const response=await fetch(project.url,{redirect:'follow',signal:AbortSignal.timeout(20000)});
  const html=await response.text();
  return {name:project.name,url:project.url,status:response.status,finalUrl:response.url,title:html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]??null};
}));
results.forEach((result,index)=>console.log(JSON.stringify(result.status==='fulfilled'?result.value:{name:projects[index].name,error:String(result.reason)})));
if(results.some(result=>result.status==='rejected'||result.value.status>=400))process.exitCode=1;
