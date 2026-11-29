import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from '../out/ui-test/node_modules/playwright/index.mjs';
const root=resolve('desktop/frontend/dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
async function setup(t){
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost').pathname;
   if(url==='/wails/runtime.js'){res.writeHead(200,{'Content-Type':'text/javascript'});res.end("export const Call={ByName:(name,...args)=>window.bridge(name.split('.').at(-1),...args)}");return}
   const file=resolve(root,'.'+(url==='/'?'/index.html':url));
   if(!file.startsWith(root+sep)){res.writeHead(403);res.end();return}
   const data=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'text/plain'});res.end(data);
  }catch{res.writeHead(404);res.end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true});
 t.after(async()=>{await browser.close();await new Promise(r=>server.close(r))});
 const page=await browser.newPage({viewport:{width:1100,height:800}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  window.prompt=()=>{throw Error('native prompt forbidden')};
  window.confirm=()=>{throw Error('native confirm forbidden')};
  const root='/work';
  const source=name=>({name,path:root+'/'+name,directory:root});
  const state={name:'A.c',names:['A.c'],calls:[],cases:[],revision:'missing',observing:false,failObserve:false,failCreate:false,run:null,holdRun:false,finishRun:null};
  window.fixture=state;
  const nav=()=>({root,source:source(state.name)});
  window.bridge=async(method,...args)=>{
   state.calls.push([method,...args]);
   switch(method){
   case 'OJCheckAdapter':case 'OJAccountStatus':return {available:state.ojAvailable??false,state:state.ojAvailable?(state.ojState??'signed_in'):'signed_out',canRemember:!!state.ojRemember,id:state.ojState==='signed_out'?'':'7'};
   case 'OJRestore':state.ojState='signed_in';return {available:true,state:'signed_in',id:'7',saved:true,canRemember:true};
   case 'PreviewKitSwitch':return {token:'kit-preview',plan:{version:'0.6.11',rows:[{path:'/work/A.c',version:'0.6.10',kind:'template'},{path:'/work/B.c',version:'0.6.10',kind:'modified'}]}};
   case 'ApplyKitSwitch':return {changed:args[1],failed:[]};
   case 'OJBinding':return state.name==='A.c'?(state.ojBinding??null):null;
   case 'OJCachedJudges':return state.ojJudges??{};
   case 'OJWorkspace':return {items:state.ojItems??(state.ojBinding?[{path:'/work/A.c',directory:'/work',group:'work',binding:state.ojBinding}]:[]),limited:false};
   case 'ReadLocalDocument':return state.document??null;
   case 'OJRecentContests':return state.recentContests??[];
   case 'OJPreviewImportAt':if(state.holdPreview)await new Promise((resolve,reject)=>{state.finishPreview=resolve;state.failPreview=()=>reject(Error('获取比赛失败'))});return {token:'import-preview',plan:{title:'期末复习赛',directory:'/work',rows:[{name:'A.c',title:'题目',action:'create',samples:1,warnings:[]}]}};
   case 'OJApplyImport':if(state.holdApply)await new Promise(resolve=>{state.finishApply=resolve});return {nav:nav(),completed:['A.c'],skipped:[],failed:[]};
   case 'OJPollReceipt':return {id:args[0],result:'AC',language:'C'};
   case 'OJRefreshJudges':return 1;
   case 'OJUnbind':state.ojBinding=null;state.ojJudges={};return;
   case 'OJSubmissionAvailable':return !!state.ojAvailable&&!!state.ojBinding;
   case 'KitStatus':return {version:'0.6.10',path:''};case 'KitCreationWarning':return '';
   case 'ObserverStatus':return {available:false};
   case 'Prepare':return {source:source(state.name),text:'int main(void){return 0;}',digest:'fixture-digest',verified:false};
   case 'OJPrepareSubmission':return {plan:{token:'fixture-token',target:{kind:'problemset',problemId:'42'},accountId:'7',languages:state.ojLanguages??['C']},title:'测试题',label:'A',nickname:'fixture'};
   case 'OJRefreshMaterials':return {updated:args[0],unchanged:[],skipped:[],failed:[],backups:[],missing:0};
   case 'OJReconcileSubmission':return {state:'unresolved'};
   case 'OJSendSubmission':if(state.failSend)throw Error('网络中断');return {id:'12',result:'AC',accountId:'7',language:'C'};
   case 'Version':return '0.1.0';
   case 'Config':return {c:'',cpp:'',editor:'',root,selected:'A.c'};
   case 'ConfigWarning':return '';
   case 'Initial':return nav();
   case 'List':return state.names.map(name=>({...source(name),directory:false}));
   case 'LoadCases':return {cases:state.cases,revision:state.revision};
   case 'Cached':return null;
   case 'IsCurrent':return true;
   case 'Progress':return {phase:'running',completed:1,total:2};
   case 'RunBatch':if(state.holdRun)return new Promise(r=>{state.finishRun=()=>r(state.run)});return state.run;
   case 'Cancel':state.finishRun?.();return;
   case 'Select':state.name=args[0].split('/').at(-1);return nav();
   case 'Orphans':return [];
   case 'CheckSelected':return true;
   case 'TakeDrop':return null;
   case 'Invalidate':case 'StoreConfig':return;
   case 'ChooseCreateDirectory':return '/other';
   case 'DetectEditors':return [{name:'VS Code',path:'/apps/code'}];
   case 'OpenManual':return {origin:'installed',fingerprint:'fixture-v1',reference:{version:'0.6.10',notes:'## 使用约定\n- 示例',sections:[{title:'输入与输出',entries:['read_number']}],categories:[{title:'数字读写',entries:[{id:'read_number',title:'读取数字',description:'读取一个整数。',example:'int a = read_int();',signatures:['int read_int(void);']}]}]}};
   case 'SearchManual':return [{id:'read_number',category:'数字读写'}];
   case 'CopyManualSignature':case 'CopyManualExample':return;
   case 'OpenEditor':return;
   case 'Create':
    if(state.failCreate)throw Error('文件已存在');
    state.name=args[1];state.names.push(state.name);state.cases=[];state.revision='missing';return nav();
   case 'Rename':
    state.names=state.names.map(n=>n===state.name?args[0]:n);state.name=args[0];return nav();
   case 'CopyPrepared':return;
   case 'CopyAboutDiagnostics':return;
   case 'SaveCases':if(state.failSave)throw Error('样例版本冲突');state.cases=structuredClone(args[0]);state.revision='saved';return {cases:state.cases,revision:state.revision};
   case 'Observe':if(state.failObserve)throw Error('Observer 尚未安装');state.observing=true;return;
   case 'ObservationState':return state.observing?'running':'closed';
   default:throw Error('unexpected RPC '+method);
   }
  };
 });
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.waitForFunction(()=>!document.querySelector('#new').disabled&&!document.querySelector('#rename').disabled);
 t.after(()=>assert.deepEqual(errors,[]));
 return page;
}
test('new file and rename use embedded dialogs, cancel and Unicode names',async t=>{
 const p=await setup(t);
 await p.locator('#new').click();await p.locator('#actionDialog').waitFor();
 await p.locator('#actionCancel').click();await p.locator('#actionDialog').waitFor({state:'hidden'});
 await p.waitForFunction(()=>!document.querySelector('#new').disabled);
 assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='Create').length),0);
 await p.locator('#new').click();await p.locator('#actionName').fill('测试 B.c');await p.locator('#actionName').press('Enter');
 await p.waitForFunction(()=>document.querySelector('#title').textContent==='测试 B.c'&&!document.querySelector('#rename').disabled);
 assert.deepEqual(await p.evaluate(()=>fixture.calls.find(c=>c[0]==='Create')),['Create','/work','测试 B.c']);
 await p.getByRole('button',{name:'当前文件操作'}).click();await p.locator('#rename').click();await p.locator('#actionName').fill('改名.c');await p.locator('#actionAccept').click();
 await p.waitForFunction(()=>document.querySelector('#title').textContent==='改名.c'&&!document.querySelector('#new').disabled);
 assert.deepEqual(await p.evaluate(()=>fixture.calls.find(c=>c[0]==='Rename')),['Rename','改名.c']);
 await p.evaluate(()=>fixture.failCreate=true);
 await p.locator('#new').click();await p.locator('#actionAccept').click();
 await p.waitForFunction(()=>document.querySelector('#messages').textContent.includes('文件已存在')&&!document.querySelector('#new').disabled);
 assert.equal(await p.locator('#title').textContent(),'改名.c');
});
test('observe saves current sample, starts without confirmation and surfaces error',async t=>{
 const p=await setup(t);
 await p.locator('#add').click();await p.locator('#input').fill('7 8');
 await p.locator('#observe').click();
 await p.waitForFunction(()=>document.querySelector('#observerState').textContent.includes('正在运行'));
 const calls=await p.evaluate(()=>fixture.calls.filter(c=>['SaveCases','Observe'].includes(c[0])));
 assert.deepEqual(calls,[['SaveCases',[{input:'7 8',expected:null}],'missing'],['Observe','','saved',0]]);
 await p.evaluate(()=>fixture.observing=false);
 await p.waitForFunction(()=>document.querySelector('#observerState').textContent.includes('已关闭'));
 await p.evaluate(()=>fixture.failObserve=true);
 await p.locator('#observe').click();
 await p.waitForFunction(()=>document.querySelector('#messages').textContent.includes('尚未安装')&&!document.querySelector('#observe').disabled);
 const message=p.locator('#messages .message[data-kind="error"]').first();
 assert.equal(await message.isVisible(),true);
 assert.equal(await message.getByText('详情',{exact:true}).isVisible(),true);
 await p.locator('#add').click();
 assert.equal(await message.isVisible(),true);
 await message.getByRole('button',{name:'关闭提示：Observer 启动或运行失败'}).click();
 assert.equal(await message.count(),0);
});
test('cancel dirty navigation and delete confirmation preserve samples',async t=>{
 const p=await setup(t);
 await p.locator('#add').click();await p.locator('#input').fill('unsaved');
 await p.getByRole('button',{name:'当前文件操作'}).click();await p.locator('#rename').click();await p.locator('#actionDialog').waitFor();
 await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('#rename').disabled);
 assert.equal(await p.locator('#input').inputValue(),'unsaved');
 assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='Rename').length),0);
 await p.locator('#caseMenu summary').click();await p.locator('#remove').click();await p.locator('#actionCancel').click();
 await p.waitForFunction(()=>!document.querySelector('#remove').disabled);
 assert.equal(await p.locator('#input').inputValue(),'unsaved');
 await p.locator('#caseMenu summary').click();await p.locator('#remove').click();await p.locator('#actionAccept').click();
 await p.locator('#empty').waitFor();
 await p.waitForFunction(()=>fixture.cases.length===0&&fixture.calls.some(c=>c[0]==='SaveCases'));
});

test('long file tree has independent scrolling and a resizable sidebar',async t=>{
 const p=await setup(t);
 await p.evaluate(()=>fixture.names.push(...Array.from({length:130},(_,i)=>'long-file-'+i+'.c')));
 await p.locator('#folderMenu summary').click();await p.locator('#refreshTree').click();
 await p.waitForFunction(()=>document.querySelectorAll('.tree-item').length===131);
 const initial=await p.locator('#title').boundingBox();
 await p.locator('#file').evaluate(e=>e.scrollTop=600);
 const after=await p.locator('#title').boundingBox();
 assert.equal(initial.y,after.y);assert.ok(initial.y<100);
 const scroll=await p.evaluate(()=>({tree:document.querySelector('#file').scrollTop,body:document.scrollingElement.scrollTop,main:document.querySelector('#workspace').scrollTop}));
 assert.ok(scroll.tree>0);assert.equal(scroll.body,0);assert.equal(scroll.main,0);
 const grip=p.locator('#sidebarGrip');await grip.focus();await p.keyboard.press('ArrowRight');assert.equal(await grip.getAttribute('aria-valuenow'),'232');
});
test('batch results follow selected sample, compare once, and edits invalidate prior status',async t=>{
 const p=await setup(t);
 await p.locator('#add').click();await p.locator('#input').fill('input-one');await p.locator('#compare').check();await p.locator('#expected').fill('8');
 await p.locator('#add').click();await p.locator('#input').fill('input-two');await p.locator('#compare').check();await p.locator('#expected').fill('1 2\n4 5');
 await p.evaluate(()=>{
  const process=(stdout)=>({stdout,stderr:'',exitCode:0,elapsedMs:12,state:'ok'});
  fixture.run={runId:'r1',source:{name:'A.c',path:'/work/A.c',directory:'/work'},sourceDigest:'d',compiler:'gcc',state:'completed',compilation:process(''),diagnostics:[],stale:false,cases:[
   {index:0,input:'input-one',expected:'8',process:process('8\n'),state:'passed'},
   {index:1,input:'input-two',expected:'1 2\n4 5',process:process('1 2\n4 6\n'),state:'mismatch',difference:{line:2,column:3,expected:'5',actual:'6'}}
  ]};fixture.holdRun=true;
 });
 await p.locator('#all').click();await p.locator('#cancel').waitFor();assert.equal(await p.locator('#run').isVisible(),false);
 await p.waitForFunction(()=>!!fixture.finishRun);await p.evaluate(()=>fixture.finishRun());
 await p.waitForFunction(()=>document.querySelector('#resultTitle').textContent==='输出不一致'&&!document.querySelector('#all').disabled);
 assert.equal(await p.locator('#results .output-table tbody tr').count(),2);assert.equal(await p.locator('#expected').isVisible(),false);
 assert.equal(await p.locator('#results .bad-row').count(),1);
 assert.equal(await p.locator('#results .diffmark').count(),2);
 assert.equal(await p.locator('#diagnosticsSection').isVisible(),false);
 assert.match(await p.locator('#tabs').textContent(),/✓.*≠/);
 await p.locator('#rawToggle').click();assert.equal(await p.locator('#results .output-table').count(),0);
 assert.match(await p.locator('#results').textContent(),/4 6/);
 await p.getByRole('button',{name:'样例 1 · 通过'}).click();
 assert.equal(await p.locator('#input').inputValue(),'input-one');
 assert.equal(await p.locator('#resultTitle').textContent(),'通过');
 assert.equal(await p.locator('#results pre').count(),1);
 assert.doesNotMatch(await p.locator('#results').textContent(),/input-two|4 6/);
 await p.locator('#input').fill('changed');
 assert.equal(await p.locator('#stale').isVisible(),true);
 assert.equal(await p.locator('#results .snapshot').count(),1);
 await p.waitForFunction(()=>fixture.cases[0].input==='changed');assert.equal(await p.locator('#saved').textContent(),'');
});

test('explicit new location and editor detection do not depend on system default',async t=>{
 const p=await setup(t);
 await p.locator('#new').click();assert.equal(await p.locator('#actionDirectory').textContent(),'/work');
 await p.locator('#actionBrowse').click();await p.waitForFunction(()=>document.querySelector('#actionDirectory').textContent==='/other');
 await p.locator('#actionCancel').click();await p.waitForFunction(()=>!document.querySelector('#new').disabled);
 assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='Create').length),0);
 await p.locator('#openEditor').click();await p.waitForFunction(()=>document.querySelector('#openEditor').title.includes('VS Code'));
 assert.deepEqual(await p.evaluate(()=>fixture.calls.find(c=>c[0]==='OpenEditor')),['OpenEditor','/apps/code']);
});

test('manual preserves version-scoped reading state and copies a signature',async t=>{
 const p=await setup(t);
 await p.locator('#manualBtn').click();await p.waitForFunction(()=>!document.querySelector('#manualSearch').disabled);
 await p.locator('#manualNav [data-entry]').click();
 assert.equal(await p.locator('#manualDetail h2').textContent(),'读取数字');
 assert.ok(await p.locator('#manualDetail .syntax-keyword').count()>0);
 assert.equal(await p.locator('#manualDetail .ui-code-head .ui-copy').count(),2);await p.getByRole('button',{name:'复制函数接口'}).click();
 await p.waitForFunction(()=>fixture.calls.some(c=>c[0]==='CopyManualSignature'));
 assert.deepEqual(await p.evaluate(()=>fixture.calls.find(c=>c[0]==='CopyManualSignature')),['CopyManualSignature','read_number','','fixture-v1','int read_int(void);']);
 const side=await p.locator('.sidebar').boundingBox();assert.equal(await p.locator('#shell').isVisible(),true);assert.equal(await p.locator('#workspace').isVisible(),false);assert.equal(await p.locator('#manualSidebar').isVisible(),true);assert.equal(await p.locator('#workbenchSidebar').isVisible(),false);await p.locator('#workbenchBtn').click();assert.equal(await p.locator('#workspace').isVisible(),true);assert.equal(await p.locator('#manualSidebar').isVisible(),false);assert.deepEqual(await p.locator('.sidebar').boundingBox(),side);await p.locator('#manualBtn').click();
 await p.waitForFunction(()=>document.querySelector('#manualDetail h2')?.textContent==='读取数字'&&!document.querySelector('#manualSearch').disabled);
 assert.equal(await p.locator('#manualNav details').count(),0);
 await p.locator('#manualSearch').fill('读取');await p.waitForFunction(()=>document.querySelector('#manualNav [data-entry] small'));
 await p.locator('#manualSearch').press('ArrowDown');await p.locator('#manualSearch').press('Enter');
 assert.equal(await p.locator('#manualDetail h2').textContent(),'读取数字');
});

test('OJ cached state survives keyed tree refresh, explicit refresh is the only online read',async t=>{
 const p=await setup(t);
 await p.evaluate(()=>{fixture.ojAvailable=true;fixture.ojBinding={title:'测试题',label:'A',sourceUrl:'https://accoding.buaa.edu.cn/',target:{kind:'problemset'}};fixture.ojJudges={'/work/A.c':{status:{accepted:true,latest:{id:'12',result:'WA',language:'C'}},checked:'2026-11-27T00:00:00Z'}};fixture.names.push('B.c')});
 await p.locator('#settings').click();await p.waitForFunction(()=>document.querySelector('#adapterConfigStatus').textContent==='可用');await p.locator('#closeConfig').click();
 await p.locator('#folderMenu summary').click();await p.locator('#refreshTree').click();
 assert.equal(await p.locator('.tree-judge:not([hidden])').count(),0);
 await p.evaluate(()=>window.originalTreeButton=document.querySelector('.tree-item'));
 await p.evaluate(()=>fixture.names.push('C.c'));
 await p.waitForFunction(()=>document.querySelectorAll('.tree-item').length===3);
 assert.equal(await p.evaluate(()=>window.originalTreeButton===document.querySelector('.tree-item')),true);
 assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJRefreshJudges').length),0);
 await p.locator('.tree-item').filter({hasText:'B.c'}).click();await p.waitForFunction(()=>document.querySelector('#title').textContent==='B.c'&&!document.querySelector('#new').disabled);
 await p.locator('.tree-item').filter({hasText:'A.c'}).click();await p.waitForFunction(()=>!document.querySelector('#new').disabled);await p.locator('#ojMode').click();await p.waitForFunction(()=>!document.querySelector('#ojBinding').hidden);
 assert.match(await p.locator('#ojJudgeText').textContent(),/曾通过.*WA/);
 await p.locator('#ojDetailBtn').click();await p.locator('#ojRefreshCurrent').click();await p.waitForFunction(()=>fixture.calls.some(c=>c[0]==='OJRefreshJudges'));
 assert.deepEqual(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJRefreshJudges')), [['OJRefreshJudges',['/work/A.c']]]);
 await p.locator('#ojDetailClose').click();await p.waitForFunction(()=>!document.querySelector('#ojUnbind').disabled);
 await p.locator('#sourceMenu summary').click();await p.locator('#ojUnbind').click();await p.locator('#actionAccept').click();await p.waitForFunction(()=>document.querySelector('#ojBinding').hidden&&!document.querySelector('.tree-judge:not([hidden])'));
});

test('online submission auto-selects language but still requires explicit confirmation',async t=>{
 const p=await setup(t);
 await p.evaluate(()=>{fixture.ojAvailable=true;fixture.ojBinding={title:'测试题',label:'A',target:{kind:'problemset'}}});
 await p.locator('#settings').click();await p.waitForFunction(()=>document.querySelector('#adapterConfigStatus').textContent==='可用');await p.locator('#closeConfig').click();await p.locator('#ojMode').click();await p.locator('#ojSubmitBtn').click();await p.locator('#ojSubmitConfirm').waitFor();
 assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJSendSubmission').length),0);
 assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJPrepareSubmission').length),1);
 assert.equal(await p.locator('#ojSubmitLanguage').inputValue(),'C');assert.equal(await p.locator('#ojSubmitConfirm').isEnabled(),true);
 assert.equal(await p.locator('#ojLanguageChoice').isVisible(),false);assert.equal(await p.locator('#sourcePreview').isVisible(),false);assert.equal(await p.locator('#ojSubmitReconcile').isVisible(),false);await p.locator('#ojSubmitConfirm').click();
 await p.locator('#preview').waitFor({state:'hidden'});
 assert.deepEqual(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJSendSubmission')), [['OJSendSubmission','','fixture-digest','fixture-token','C']]);
});

test('unavailable Adapter hides all OJ entry points even for an existing binding',async t=>{
 const p=await setup(t);
 await p.evaluate(()=>{fixture.ojAvailable=true;fixture.ojBinding={title:'题',label:'A',target:{kind:'problemset'}};fixture.ojJudges={'/work/A.c':{status:{accepted:true},checked:'2026-11-27T00:00:00Z'}}});
 await p.locator('#settings').click();await p.waitForFunction(()=>document.querySelector('#adapterConfigStatus').textContent==='可用');
 await p.locator('#closeConfig').click();await p.locator('#ojMode').click();await p.waitForFunction(()=>!document.querySelector('#ojBinding').hidden&&!!document.querySelector('.oj-problem'));
 await p.evaluate(()=>fixture.ojAvailable=false);
 await p.locator('#settings').click();await p.waitForFunction(()=>document.querySelector('#adapterConfigStatus').textContent.includes('不可用'));
 await p.locator('#closeConfig').click();await p.waitForFunction(()=>['ojImport','ojRefreshTree','ojBinding','ojBindingError','ojJudgeInfo'].every(id=>document.getElementById(id).hidden)&&!document.querySelector('.tree-judge:not([hidden])'));
 await p.locator('#sourceMenu summary').click();await p.locator('#previewSource').click();await p.locator('#preview').waitFor();assert.equal(await p.locator('#ojSubmitArea').isVisible(),false);assert.equal(await p.locator('#copyConfirm').isEnabled(),true);await p.locator('#closePreview').click();
 await p.evaluate(()=>fixture.ojAvailable=true);
 await p.locator('#settings').click();await p.locator('#componentCheck').click();await p.waitForFunction(()=>document.querySelector('#adapterConfigStatus').textContent==='可用');
 await p.locator('#closeConfig').click();await p.locator('#ojMode').click();await p.waitForFunction(()=>!document.querySelector('#ojBinding').hidden);
 assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJUnbind'||c[0]==='OJRefreshJudges').length),0);
});

test('offline document renders Markdown and math, no external image or HTML execution',async t=>{
 const p=await setup(t);await p.evaluate(()=>fixture.document={name:'problem.md',content:'# 本地题面\n\n$x^2$\n\n![test](https://invalid.example/image.png)\n\n<script>throw Error("unsafe")</script>\n\n    1 2\n'});
 await p.locator('#new').click();await p.locator('#actionCancel').click(); // refresh via source selection
 await p.evaluate(()=>fixture.names.push('B.c'));await p.locator('.tree-item').filter({hasText:'B.c'}).click();await p.locator('#documentBtn').click();
 await p.locator('#documentDialog .katex').waitFor();assert.equal(await p.locator('#documentBody img,#documentBody script').count(),0);
 assert.match(await p.locator('#documentBody').textContent(),/此处有一张图片/);assert.equal(await p.locator('#ojMode').isVisible(),false)
});
test('detailed judge table uses actual line structure and concise signal guidance',async t=>{
 const p=await setup(t);await p.evaluate(()=>{fixture.ojAvailable=true;fixture.ojBinding={title:'测试题',label:'A',target:{kind:'contest',contestId:'42',problemId:'5'}};fixture.ojJudges={'/work/A.c':{status:{accepted:false,latest:{id:'12',result:'REG',language:'C',score:'0.5',detail:'12\nAccepted | 1 * (1 / 2) | 1 ms | 1852 KB\nRuntime Error (SIGSEGV) | 0 * (1 / 2) | 140 ms | 1752 KB\n'}},checked:'2026-11-27T00:00:00Z'}}});
 await p.locator('#settings').click();await p.waitForFunction(()=>document.querySelector('#adapterConfigStatus').textContent==='可用');await p.locator('#closeConfig').click();await p.locator('#ojMode').click();await p.locator('#ojDetailBtn').click();
 assert.match(await p.locator('#ojDetailBody').textContent(),/SIGSEGV.*非法内存访问/);assert.equal(await p.locator('#ojDetailBody tr').count(),3)
});

test('ordinary copy remains offline even when OJ is installed',async t=>{
 const p=await setup(t);await p.evaluate(()=>{fixture.ojAvailable=true;fixture.ojBinding={title:'题',label:'A',target:{kind:'problemset',problemId:'5'}}});
 await p.locator('#settings').click();await p.waitForFunction(()=>document.querySelector('#adapterConfigStatus').textContent==='可用');await p.locator('#closeConfig').click();
 await p.locator('#copy').click();await p.locator('#preview').waitFor();assert.equal(await p.locator('#previewTitle').textContent(),'提交代码预览');assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='CopyPrepared').length),0);await p.locator('#copyConfirm').click();await p.waitForFunction(()=>fixture.calls.some(c=>c[0]==='CopyPrepared'));assert.equal(await p.locator('#preview').isVisible(),false);
 assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJSubmissionAvailable').length),0)
});

test('autosave failure preserves edits and blocks navigation; explicit retry succeeds',async t=>{const p=await setup(t);await p.evaluate(()=>{fixture.names.push('B.c');fixture.failSave=true});await p.locator('#add').click();await p.locator('#input').fill('keep me');await p.locator('#save').waitFor();await p.locator('.tree-item').filter({hasText:'B.c'}).click();await p.waitForFunction(()=>!document.querySelector('#new').disabled);assert.equal(await p.locator('#title').textContent(),'A.c');assert.equal(await p.locator('#input').inputValue(),'keep me');await p.evaluate(()=>fixture.failSave=false);await p.locator('#save').click();await p.waitForFunction(()=>fixture.cases[0]?.input==='keep me');await p.locator('.tree-item').filter({hasText:'B.c'}).click();await p.waitForFunction(()=>document.querySelector('#title').textContent==='B.c')});

test('saved account restores once on entering OJ, never from settings or ordinary file mode',async t=>{const p=await setup(t);await p.evaluate(()=>{fixture.ojAvailable=true;fixture.ojState='signed_out';fixture.ojRemember=true;fixture.ojBinding={title:'题目',label:'A',target:{kind:'contest',contestId:'42',problemId:'5'}}});await p.locator('#settings').click();await p.waitForFunction(()=>document.querySelector('#adapterConfigStatus').textContent==='可用');assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJRestore').length),0);await p.locator('#closeConfig').click();await p.locator('#ojMode').click();await p.waitForFunction(()=>document.querySelector('#ojAccountEntry').textContent.includes('已登录'));assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJRestore').length),1);await p.locator('#filesMode').click();await p.locator('#ojMode').click();assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJRestore').length),1)});
test('resource switch defaults to template files and applies only after confirmation',async t=>{const p=await setup(t);await p.locator('#folderMenu summary').click();await p.locator('#kitRoot').click();await p.locator('#kitRows input').first().waitFor();assert.equal(await p.locator('#kitRows input').nth(0).isChecked(),true);assert.equal(await p.locator('#kitRows input').nth(1).isChecked(),false);assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='ApplyKitSwitch').length),0);await p.locator('#kitApply').click();await p.waitForFunction(()=>fixture.calls.some(c=>c[0]==='ApplyKitSwitch'));assert.deepEqual(await p.evaluate(()=>fixture.calls.find(c=>c[0]==='ApplyKitSwitch')),['ApplyKitSwitch','kit-preview',['/work/A.c']])});

test('recent contests are the default import surface; link entry is optional',async t=>{
 const p=await setup(t);await p.evaluate(()=>{fixture.ojAvailable=true;fixture.recentContests=[{id:'1359',title:'期末复习赛',start:'2026-11-27 08:00:00',status:'进行中'}]});
 await p.locator('#settings').click();await p.waitForFunction(()=>document.querySelector('#adapterConfigStatus').textContent==='可用');await p.locator('#closeConfig').click();await p.locator('#ojMode').click();await p.locator('#ojImport').click();
 await p.locator('.recent-contest').waitFor();assert.equal(await p.locator('#ojImportURL').isVisible(),false);assert.equal(await p.locator('#ojImportConfirm').isDisabled(),true);
 await p.locator('.recent-contest').click();assert.equal(await p.locator('#ojImportConfirm').isEnabled(),true);assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJPreviewImportAt').length),0);
 await p.locator('#ojImportConfirm').click();await p.locator('#ojImportPreview').waitFor();
 assert.deepEqual(await p.evaluate(()=>fixture.calls.find(c=>c[0]==='OJPreviewImportAt')),['OJPreviewImportAt','https://accoding.buaa.edu.cn/contest-ng/index.html#/1359','.c',false,'/work']);
 await p.locator('#ojImportPreview button[value=cancel]').click();
 await p.locator('#ojImport').click();await p.locator('#ojImportMode').click();assert.equal(await p.locator('#ojImportURL').isVisible(),true);await p.locator('#ojImportURL').fill('https://accoding.buaa.edu.cn/problemset/42');assert.equal(await p.locator('#ojImportConfirm').isEnabled(),true);await p.locator('#ojImportDialog button[value=cancel]').click();
});
test('51 contest problems show titles in a scrollable list and preserve recorded order',async t=>{
 const p=await setup(t);await p.setViewportSize({width:1040,height:720});await p.evaluate(()=>{fixture.ojAvailable=true;fixture.ojBinding={title:'很长的题目标题',label:'A',target:{kind:'contest',contestId:'1359',problemId:'1'}};fixture.ojItems=Array.from({length:51},(_,i)=>{const label=i<26?String.fromCharCode(65+i):'A'+String.fromCharCode(65+i-26);const path='/work/'+label+'.c';return {path,directory:'/work',group:'复习赛',binding:{title:'题目 '+label,label,contestOrder:51-i,contestTitle:'R-2026级C语言程序设计期末复习赛',target:{kind:'contest',contestId:'1359',problemId:String(i+1)}}}});fixture.ojJudges=Object.fromEntries(fixture.ojItems.map(x=>[x.path,{status:{accepted:false},checked:'2026-11-27T00:00:00Z'}]));fixture.cases=[{input:'1',expected:'2'}]});
 await p.locator('#settings').click();await p.waitForFunction(()=>document.querySelector('#adapterConfigStatus').textContent==='可用');await p.locator('#closeConfig').click();await p.locator('#ojMode').click();await p.waitForFunction(()=>document.querySelectorAll('.oj-problem').length===51&&!document.querySelector('#ojBinding').hidden);
 assert.equal(await p.locator('#ojTree').getByText('未提交',{exact:true}).count(),0);assert.equal(await p.locator('#path').isVisible(),false);
 const layout=await p.evaluate(()=>{const tree=document.querySelector('#ojTree'),first=tree.firstElementChild,last=tree.lastElementChild;return {height:tree.clientHeight,content:tree.scrollHeight,first:first.getBoundingClientRect().top,last:last.getBoundingClientRect().bottom,top:tree.getBoundingClientRect().top,bottom:tree.getBoundingClientRect().bottom}});
 assert.ok(layout.content>layout.height,JSON.stringify(layout));
 assert.equal(await p.locator('#ojTree').evaluate(e=>e.classList.contains('oj-matrix')),false);
 assert.match(await p.locator('.oj-problem').first().textContent(),/AY · 题目 AY/);
 assert.match(await p.locator('.oj-problem').last().textContent(),/A · 题目 A/);
});

test('import preview and apply show indeterminate progress, block dismissal, and recover after failure',async t=>{
 const p=await setup(t);
 await p.evaluate(()=>{fixture.ojAvailable=true;fixture.recentContests=[{id:'1359',title:'期末复习赛',start:'2026-11-27',status:'进行中'}];fixture.holdPreview=true;fixture.holdApply=true});
 await p.locator('#settings').click();await p.waitForFunction(()=>document.querySelector('#adapterConfigStatus').textContent==='可用');await p.locator('#closeConfig').click();await p.locator('#ojMode').click();
 async function startPreview(){await p.locator('#ojImport').click();await p.locator('.recent-contest').click();await p.locator('#ojImportConfirm').click();await p.locator('#ojImportProgress').waitFor()}
 await startPreview();
 assert.match(await p.locator('#ojImportProgressText').textContent(),/生成导入预览/);
 assert.equal(await p.locator('#ojImportProgress progress').getAttribute('value'),null);
 await p.keyboard.press('Escape');assert.equal(await p.locator('#ojImportProgress').isVisible(),true);
 await p.evaluate(()=>fixture.failPreview());
 await p.locator('#ojImportProgress').waitFor({state:'hidden'});
 await p.waitForFunction(()=>document.querySelector('#messages').textContent.includes('获取比赛失败')&&!document.querySelector('#ojImport').disabled);
 await startPreview();await p.evaluate(()=>fixture.finishPreview());await p.locator('#ojImportPreview').waitFor();
 assert.equal(await p.locator('#ojImportProgress').isVisible(),false);
 assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJApplyImport').length),0);
 await p.locator('#ojPreviewConfirm').click();await p.locator('#ojImportProgress').waitFor();
 assert.match(await p.locator('#ojImportProgressText').textContent(),/正在导入题目/);
 await p.evaluate(()=>fixture.finishApply());await p.locator('#ojImportProgress').waitFor({state:'hidden'});
 await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('导入完成 1 题')&&!document.querySelector('#ojImport').disabled);
 assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJApplyImport').length),1);
});

test('opening menu stays inside the viewport',async t=>{
 const p=await setup(t);
 await p.locator('#openMenu summary').click();
 const box=await p.locator('#openMenu .menuitems').boundingBox();
 assert.ok(box.x>=0&&box.x+box.width<=1100);
});
test('language selection is only shown when matching is ambiguous, and failed send cannot retry blindly',async t=>{
 const p=await setup(t);
 await p.evaluate(()=>{fixture.ojAvailable=true;fixture.ojBinding={title:'测试题',label:'A',target:{kind:'problemset'}};fixture.ojLanguages=['GNU C99','C11'];fixture.failSend=true});
 await p.locator('#settings').click();await p.waitForFunction(()=>document.querySelector('#adapterConfigStatus').textContent==='可用');await p.locator('#closeConfig').click();await p.locator('#ojMode').click();await p.locator('#ojSubmitBtn').click();await p.locator('#ojSubmitConfirm').waitFor();
 assert.equal(await p.locator('#ojSubmitConfirm').isEnabled(),false);assert.equal(await p.locator('#ojLanguageChoice').isVisible(),true);
 const lang=p.locator('[data-select-for="ojSubmitLanguage"]');await lang.click();await p.getByRole('option',{name:'GNU C99',exact:true}).click();assert.equal(await p.locator('#ojSubmitLanguage').inputValue(),'GNU C99');await p.locator('#ojSubmitConfirm').click();await p.locator('#ojSubmitReconcile').waitFor();assert.equal(await p.locator('#ojSubmitConfirm').isVisible(),false);
 await p.locator('#ojSubmitReconcile').click();await p.waitForFunction(()=>document.querySelector('#ojSubmitNotice').textContent.includes('请勿重复提交'));
 assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJSendSubmission').length),1)
});
test('submission language matches only advertised unambiguous options',async t=>{
 const p=await setup(t);
 const result=await p.evaluate(async()=>{
  const {selectSubmissionLanguage}=await import('/oj-submit.js');
  return [selectSubmissionLanguage(['GNU C99','C++17'],'C'),selectSubmissionLanguage(['C99','C11'],'C')];
 });
 assert.deepEqual(result,['GNU C99','']);
});

test('contest material refresh is explicit and only affects selected group',async t=>{
 const p=await setup(t);
 await p.evaluate(()=>{fixture.ojAvailable=true;fixture.ojBinding={title:'测试题',label:'A',target:{kind:'contest',contestId:'42',problemId:'5'}}});
 await p.locator('#settings').click();await p.waitForFunction(()=>document.querySelector('#adapterConfigStatus').textContent==='可用');await p.locator('#closeConfig').click();await p.locator('#ojMode').click();await p.locator('#contestMenu summary').click();await p.locator('#ojRefreshMaterials').click();await p.locator('#actionCancel').click();
 assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJRefreshMaterials').length),0);
 await p.waitForFunction(()=>!document.querySelector('#ojRefreshMaterials').disabled);
 await p.locator('#contestMenu summary').click();await p.locator('#ojRefreshMaterials').click();await p.locator('#actionAccept').click();
 await p.waitForFunction(()=>fixture.calls.some(c=>c[0]==='OJRefreshMaterials'));
 assert.deepEqual(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='OJRefreshMaterials')),[['OJRefreshMaterials',['/work/A.c']]]);
});


test('shared design snapshot renders unique inline icons and stable shell',async t=>{
 const p=await setup(t);
 assert.deepEqual(await p.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.filter((v,i)=>ids.indexOf(v)!==i)}),[]);
 assert.ok(await p.evaluate(()=>[...document.querySelectorAll('svg.ui-icon use')].every(u=>document.getElementById(u.getAttribute('href').slice(1)))));
 const start=await p.locator('.sidebar').boundingBox();
 await p.locator('#manualBtn').click();await p.waitForFunction(()=>!document.querySelector('#manualSearch').disabled);
 assert.deepEqual(await p.locator('.sidebar').boundingBox(),start);
 await p.locator('#workbenchBtn').click();assert.deepEqual(await p.locator('.sidebar').boundingBox(),start);
 await p.emulateMedia({colorScheme:'dark'});
 assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'dark');
 await p.setViewportSize({width:680,height:600});
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.locator('#openMenu summary').click();
 const menu=await p.locator('#openMenu .menuitems').boundingBox();
 assert.ok(menu.x>=0&&menu.x+menu.width<=680&&menu.y>=0&&menu.y+menu.height<=600);
});

test('sidebar occupies full content height and page controls stay in right pane',async t=>{
 const p=await setup(t);const sidebar=await p.locator('.sidebar').boundingBox(),bar=await p.locator('.appbar').boundingBox(),pane=await p.locator('.main-pane').boundingBox();
 assert.equal(sidebar.y,bar.y);assert.ok(bar.x>=sidebar.x+sidebar.width);assert.equal(bar.x,pane.x);
 await p.locator('#manualBtn').click();await p.waitForFunction(()=>!document.querySelector('#manualSearch').disabled);
 assert.equal(await p.locator('.workspace-picker').isVisible(),false);assert.deepEqual(await p.locator('.sidebar').boundingBox(),sidebar);
 await p.locator('#workbenchBtn').click();assert.equal(await p.locator('.workspace-picker').isVisible(),true);
});

test('manual uses a flat list and tag filter with no category navigation',async t=>{const p=await setup(t);await p.locator('#manualBtn').click();await p.waitForFunction(()=>!document.querySelector('#manualSearch').disabled);assert.equal(await p.locator('#manualNav details').count(),0);const before=await p.locator('#manualNav').boundingBox();await p.locator('#manualFilter').click();await p.locator('#manualTags button').first().click();assert.equal(await p.locator('#manualTags button[aria-pressed=true]').count(),1);assert.deepEqual(await p.locator('#manualNav').boundingBox(),before);await p.locator('#manualClearTags').click();assert.equal(await p.locator('#manualTags button[aria-pressed=true]').count(),0);await p.locator('#manualDoneTags').click();assert.equal(await p.locator('#manualTagPopup').isVisible(),false);});

test('about panel shows runtime identity and copies diagnostics only on request',async t=>{const p=await setup(t);await p.locator('#settings').click();await p.locator('#aboutOpen').click();await p.locator('#aboutDialog').waitFor();assert.equal(await p.locator('#appVersion').textContent(),'0.1.0');assert.equal(await p.evaluate(()=>fixture.calls.filter(c=>c[0]==='CopyAboutDiagnostics').length),0);await p.locator('#aboutCopy').click();await p.waitForFunction(()=>fixture.calls.some(c=>c[0]==='CopyAboutDiagnostics'));await p.locator('#aboutClose').click();assert.equal(await p.locator('#config').isVisible(),true);await p.locator('#closeConfig').click()});
