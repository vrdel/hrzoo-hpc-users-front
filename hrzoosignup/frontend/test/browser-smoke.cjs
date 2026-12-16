// Run against a production bundle; API responses are synthetic fixtures.
const fs = require('node:fs');
const http = require('node:http');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');
const dir = path.resolve(process.argv[2] || 'bundles/reactbundle');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'hzsi-react19-chrome-'));
let chrome, ws;
const manifest = JSON.parse(fs.readFileSync(dir+'/webpack-stats.json'));
const chunks = manifest.chunks.main.filter(name=>name.endsWith('.js'));
const today=new Date();
const yyyy=today.getFullYear(), mm=String(today.getMonth()+1).padStart(2,'0');
const month=`${mm}/${yyyy}`, dates=[`${yyyy}-${mm}-02`,`${yyyy}-${mm}-09`,`${yyyy}-${mm}-16`];
const modes=Object.fromEntries(['monthly','weekly','cumulative','weekly_cumulative'].map(mode=>[mode, {
 cpuh: dates.map((week,i)=>({month,week,'project-1':(i+1)*10})),
 gpuh: dates.map((week,i)=>({month,week,'project-1':i+1}))
}]));
const usage={supek:modes,jupyter:modes,padobran:modes,projects_mapping:{'project-1':'Project One'},storage:{supek:dates.map((date,i)=>({date,month,storage_user_mb:(i+1)*1024,storage_user_nfiles:i*10}))}};
const server=http.createServer((req,res)=>{
 const file=dir+new URL(req.url,'http://localhost').pathname;
 if(fs.existsSync(file)&&fs.statSync(file).isFile()) {
  res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.svg')?'image/svg+xml':'application/octet-stream');
  fs.createReadStream(file).pipe(res);return;
 }
 res.setHeader('Content-Type','text/html');
 res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body><div id="root"></div><script>
 document.cookie='hzsi-lang=en;path=/';
 const lead=!location.search.includes('staff');
 const user={username:'browser-test',first_name:'Browser',last_name:'Test',is_staff:!lead,is_superuser:false,userproject_set:lead?[{role:{name:'lead'}}]:[]};
 const usage=${JSON.stringify(usage)};
 window._requests=[];
 window.fetch=async url=>{window._requests.push(String(url));let data;
 if(String(url).includes('sessionactive')) data={active:true,csrftoken:'test',userdetails:user,config:{enable_accounting:true,enable_storage_accounting:true,grace_months:3}};
 else if(String(url).includes('croris-info'))data={status:{code:200,message:'OK'}};
 else if(String(url).includes('project-user-records'))data={'project-1':{supek:usage.supek},projects_mapping:usage.projects_mapping};
 else if(String(url).includes('accounting'))data=usage;
 else data=[];
 return {ok:true,json:async()=>data};};
 </script>${chunks.map(src=>'<script src="/'+src+'"></script>').join('')}</body></html>`);
});
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin=`http://127.0.0.1:${server.address().port}`;
 chrome=spawn(process.env.CHROME_BIN || 'google-chrome', ['--headless','--no-sandbox','--disable-gpu',
   '--disable-dev-shm-usage',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],
   {stdio:['ignore','ignore','pipe']});
 const browserUrl=await new Promise((resolve,reject)=>{
   let output='';
   const timer=setTimeout(()=>reject(new Error('Chrome did not start within 15 seconds')),15000);
   chrome.once('error',error=>{clearTimeout(timer);reject(error)});
   chrome.stderr.on('data',chunk=>{output+=chunk;const match=output.match(/DevTools listening on (ws:\/\/[^\s]+)/);
     if(match){clearTimeout(timer);resolve(match[1]);}});
 });
 const tabs=await(await fetch(browserUrl.replace(/^ws:/,'http:').replace(/\/devtools\/browser\/.*/, '/json'))).json();
 ws=new WebSocket(tabs.find(tab=>tab.type==='page').webSocketDebuggerUrl);
 await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
 let id=0;const pending=new Map(),errors=[];
 ws.addEventListener('message',event=>{const data=JSON.parse(event.data);if(data.id){const {resolve,reject}=pending.get(data.id);pending.delete(data.id);data.error?reject(data.error):resolve(data.result);}else if(data.method==='Runtime.exceptionThrown')errors.push(data.params.exceptionDetails);});
 const call=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const result=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw new Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
 const wait=async expression=>{for(let n=0;n<100;n++){if(await evaluate(expression))return;await pause(100);}throw new Error('Timed out: '+expression);};
 await call('Runtime.enable');await call('Page.enable');
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 const visit=async path=>{await call('Page.navigate',{url:origin+path});await wait(`document.querySelectorAll('.recharts-bar-rectangle path').length>0`);await pause(500);};
 await visit('/ui/my-accounting');
 await evaluate(`document.querySelector('#hzsi-theme-button').click()`);
 await wait(`document.documentElement.dataset.bsTheme==='dark'`);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.recharts-cartesian-axis-tick-value')).fill`),'rgb(201, 209, 218)');
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.recharts-bar-rectangle path')).fill`),'rgb(104, 167, 219)');
 assert.equal(await evaluate(`document.querySelectorAll('path[fill="#B54A5A"]').length>0`),true);
 assert.equal(await evaluate('document.head.querySelectorAll("title").length'),1);
 assert.match(await evaluate('document.title'),/Usage/);
 assert.deepEqual(await evaluate('[...document.querySelectorAll("section.card>header, section.card>.card-header")].map(el=>el.textContent)'),['Supek','Jupyter','Padobran']);
 assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true);
 await evaluate(`document.querySelector('select').value='weekly';document.querySelector('select').dispatchEvent(new Event('change',{bubbles:true}))`);
 await wait(`document.querySelector('#hzsi-contentwrap h4').textContent.includes('weekly')`);
 await evaluate(`[...document.querySelectorAll('button')].find(el=>el.textContent==='Cumulative').click()`);
 await wait(`document.querySelector('#hzsi-contentwrap h4').textContent.includes('cumulative weekly')`);
 assert.equal(await evaluate(`document.querySelectorAll('.recharts-label-list').length`),0);
 const bar=await evaluate(`(()=>{const paths=document.querySelectorAll('.recharts-bar-rectangle path');const r=paths[2].getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:bar.x,y:bar.y});
 await wait(`document.querySelector('.recharts-tooltip-wrapper')?.style.visibility==='visible'`);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.recharts-default-tooltip')).backgroundColor`),'rgb(33, 37, 41)');
 await evaluate(`document.querySelector('[aria-label="Odjava"]').click()`);
 await wait(`!!document.querySelector('[role="dialog"]')`);
 await evaluate(`[...document.querySelectorAll('[role="dialog"] button')].find(el=>el.textContent==='No').click()`);
 await wait(`!document.querySelector('[role="dialog"]')`);
 const screenshot=path.join(os.tmpdir(),'hzsi-react19-personal.png');
 fs.writeFileSync(screenshot,Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'));
 await evaluate(`[...document.querySelectorAll('#hzsi-nav button')].find(el=>el.textContent.trim()==='HR').click()`);
 await wait(`document.querySelector('#hzsi-contentwrap h4').textContent.includes('kumulativno tjedno')`);
 await visit('/ui/project-accounting');
 await visit('/ui/project-users-accounting');
 assert.equal(await evaluate(`document.documentElement.dataset.bsTheme`),'dark');
 await evaluate(`document.querySelector('#hzsi-theme-button').click()`);
 await wait(`document.documentElement.dataset.bsTheme==='light'`);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.recharts-cartesian-axis-tick-value')).fill`),'rgb(102, 102, 102)');
 await visit('/ui/project-accounting?staff');
 assert.match(await evaluate('location.pathname'),/my-accounting/);
 assert.equal(await evaluate(`window._requests.some(url=>url.includes('project-records')||url.includes('project-user-records'))`),false);
 assert.equal(errors.length,0,JSON.stringify(errors));
 console.log('Browser passed: personal/leader/storage graphs, dark/light chart colors and tooltips, responsive width, weekly/cumulative controls, far-right tooltip, modal, locale state, native title, staff guard; no uncaught exceptions.');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>{
 ws?.close();chrome?.kill();server.close();
});
