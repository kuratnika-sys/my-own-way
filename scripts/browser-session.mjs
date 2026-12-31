import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function startBrowser(url='http://127.0.0.1:4318/',width=1440,height=1000){
 const child=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=9348',`--user-data-dir=${path.join(root,'.browser-check')}`,'--no-first-run','--no-default-browser-check','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-features=ChromeWhatsNewUI','about:blank'],{windowsHide:true,stdio:'ignore'});
 for(let i=0;i<60;i++){try{await fetch('http://127.0.0.1:9348/json/version');break;}catch{await sleep(200);}}
 const page=await fetch('http://127.0.0.1:9348/json/new?about:blank',{method:'PUT'}).then(r=>r.json());
 const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 let id=0;const pending=new Map(),errors=[],warnings=[];
 ws.onmessage=event=>{const m=JSON.parse(event.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);else if(m.method==='Runtime.consoleAPICalled'&&['error','warning'].includes(m.params.type))warnings.push(m.params.args.map(x=>x.value||x.description||'').join(' '));};
 function send(method,params={}){return new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});}
 async function run(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
 async function wait(expression,timeout=15000){const start=Date.now();while(Date.now()-start<timeout){try{if(await run(`Boolean(${expression})`))return;}catch{}await sleep(150);}throw Error('Timed out: '+expression);}
 async function shot(name){await fs.mkdir(path.join(root,'screenshots'),{recursive:true});const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await fs.writeFile(path.join(root,'screenshots',name),Buffer.from(r.data,'base64'));}
 async function click(selector){await run(`document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({block:'center'})`);const p=await run(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing element');const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);await send('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});await sleep(100);}
 async function fill(selector,value){await run(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing input');const proto=e instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`);await sleep(80);}
 async function clickText(text,scope='body'){const found=await run(`(()=>{document.querySelectorAll('[data-browser-click]').forEach(e=>e.removeAttribute('data-browser-click'));const root=document.querySelector(${JSON.stringify(scope)});const b=[...(root?.querySelectorAll('button')||[])].find(e=>e.getClientRects().length&&e.textContent.replace(/[↗↓+]/g,'').replace(/\\s+/g,' ').trim()===${JSON.stringify(text)});if(!b)return false;b.setAttribute('data-browser-click','true');return true;})()`);if(!found)throw Error('Button not found: '+text+' in '+scope);await click('[data-browser-click]');}
 await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<700});await send('Page.navigate',{url});
 return{send,run,wait,shot,click,clickText,fill,errors,warnings,close(){ws.close();child.kill();}};
}
