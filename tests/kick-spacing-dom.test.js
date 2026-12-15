// Serialization gate for both DOM capture modes; packaged Studio workflows
// provide the application-level evidence separately.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const acorn = require('acorn');
const { chromium } = require('playwright');
const source = fs.readFileSync(path.resolve(__dirname, '../sources/kick.js'), 'utf8');
const declarations = acorn.parse(source, {ecmaVersion:'latest'}).body[0].expression.callee.body.body;
const names = ['getAllContentNodes','getKickRenderedContentNode','isKickIgnoredContentNode','escapeHtml'];
const code = declarations.filter(n => n.type==='FunctionDeclaration' && names.includes(n.id.name) ||
    n.type==='VariableDeclaration' && n.declarations.some(d=>/^KICK_MOD_ACTIONS/.test(d.id.name)))
    .map(n=>source.slice(n.start,n.end)).join('\n');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
  const page=await browser.newPage();await page.route('**/*',r=>r.abort());
  await page.setContent('<div id="message"></div>');
  await page.addScriptTag({content:'var settings={},EMOTELIST=null;'+code});
  let count=0;
  for(const textonly of [false,true])for(const separator of ['', ' ', '   ', '\u00a0', '\n']){
   const text=await page.evaluate(({textonly,separator})=>{
    settings.textonlymode=textonly;
    const root=document.querySelector('#message');root.replaceChildren();
    for(const part of ['One',separator,'Two']){
     if(part===separator)root.append(document.createTextNode(part));
     else {const span=document.createElement('span'),img=document.createElement('img');img.alt=part;span.append(img);root.append(span);}
    }
    const result=getAllContentNodes(root);
    if(textonly)return result;
    const parsed=new DOMParser().parseFromString(result,'text/html');
    for(const img of parsed.querySelectorAll('img'))img.replaceWith(parsed.createTextNode(img.alt));
    return parsed.body.textContent;
   },{textonly,separator});
   assert.equal(text,'One'+separator+'Two',JSON.stringify({textonly,separator}));count++;
  }
  console.log('PASS: '+count+' Kick spacing serialization cases');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
