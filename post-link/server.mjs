// SPDX-License-Identifier: AGPL-3.0-only
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {bufferClient,makeInput} from './provider.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));
const dataDir=root+'.data';
const journal=dataDir+'/jobs.json';
const port=Number(process.env.PORT||8787);
const key=process.env.BUFFER_API_KEY;
const demo=['twitter','linkedin','instagram','youtube','threads','facebook'].map(service=>({id:'demo-'+service,name:'Demo '+service,service}));
await mkdir(dataDir,{recursive:true,mode:0o700});
let jobs={};
try{jobs=JSON.parse(await readFile(journal,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
for(const job of Object.values(jobs))if(job.state==='submitting')job.state='unknown';
let lock=Promise.resolve();
async function persist(){await writeFile(journal+'.tmp',JSON.stringify(jobs,null,2),{mode:0o600});await rename(journal+'.tmp',journal);}
const headers={'cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'self'; style-src 'self'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};
function send(res,status,value,type='application/json'){res.writeHead(status,{...headers,'content-type':type});res.end(type==='application/json'?JSON.stringify(value):value);}
async function body(req){let chunks=[],size=0;for await(const c of req){size+=c.length;if(size>64000)throw Error('Request too large');chunks.push(c);}return JSON.parse(Buffer.concat(chunks).toString());}
const server=createServer(async(req,res)=>{
 try{
  if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))return send(res,403,{error:'Local access only'});
  if(req.headers.origin && req.headers.origin!=='http://'+req.headers.host)return send(res,403,{error:'Cross-origin request rejected'});
  const path=new URL(req.url,'http://localhost').pathname;
  if(req.method==='GET'&&path==='/api/channels')return send(res,200,{demo:!key,channels:key?await bufferClient(key).channels():demo});
  if(req.method==='GET'&&path==='/api/jobs')return send(res,200,Object.values(jobs));
  if(req.method==='POST'&&path==='/api/schedule'){
   if(req.headers['content-type']?.split(';')[0]!=='application/json')return send(res,415,{error:'JSON required'});
   const p=await body(req);
   if(!/^[a-f0-9-]{36}$/i.test(p.id)||!Array.isArray(p.targets)||p.targets.length<1||p.targets.length>20)throw Error('Invalid request');
   if(p.targets.some(t=>typeof t.channelId!=='string'))throw Error('Invalid channel');
   if(p.demo!==!key)throw Error('Mode changed; reload channels');
   const run=async()=>{
    const channels=key?await bufferClient(key).channels():demo;
    const rows=[];
    for(const t of p.targets){
     const id=p.id+':'+t.channelId;
     if(Object.hasOwn(jobs,id)){rows.push(jobs[id]);continue;}
     const c=channels.find(x=>x.id===t.channelId);
     if(!c){rows.push({state:'rejected',channelId:t.channelId,error:'Channel not available'});continue;}
     let input;
     try{input=makeInput({...p,text:t.text},c);}catch(e){rows.push({state:'rejected',channelId:c.id,error:e.message});continue;}
     const job={id,channelId:c.id,service:c.service,name:c.name,text:input.text,dueAt:input.dueAt,state:key?'submitting':'demo',createdAt:new Date().toISOString()};
     jobs[id]=job;await persist();
     if(key){
      try{const result=await bufferClient(key).schedule(input);job.state='scheduled';job.providerId=result.id;job.providerStatus=result.status;job.dueAt=result.dueAt||job.dueAt;}
      catch(e){job.state=e.rejected?'rejected':'unknown';job.error=e.rejected?e.message:'Check Buffer before resubmitting: '+e.message;}
      await persist();
     }
     rows.push(job);
    }
    return rows;
   };
   const result=lock.then(run);lock=result.catch(()=>{});return send(res,200,await result);
  }
  const staticFiles={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8']};
  if(req.method==='GET'&&Object.hasOwn(staticFiles,path)){const [file,type]=staticFiles[path];return send(res,200,await readFile(root+'public/'+file),type);}
  send(res,404,{error:'Not found'});
 }catch(e){send(res,400,{error:e.message});}
});
server.listen(port,'127.0.0.1',()=>console.log('Post Link: http://127.0.0.1:'+port+' | '+(key?'Buffer live mode':'Demo — no publishing')));
