const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../sources/twitch.js'), 'utf8');
const start = source.indexOf('\tfunction getAllContentNodes(');
const end = source.indexOf('\n\t}', start) + 4;
const text = value => ({nodeType: 3, textContent: value});
const element = (children, name='SPAN') => ({nodeType:1, nodeName:name, dataset:{}, childNodes:children, classList:Object.assign([], {contains(){return false;}})});
function cheer(alt, amount, withWrapper=true) {
    const value=element([text(amount)],'STRONG');value.textContent=amount;
    const image=Object.assign(element([],'IMG'), {alt,src:'https://static-cdn.jtvnw.net/cheer.gif',closest:()=>withWrapper?{querySelector:()=>value}:null});
    return element([image,value]);
}
for(const textonlymode of [false,true]) {
    const context=vm.createContext({settings:{textonlymode},EMOTELIST:null,window:{location:{protocol:'https:',host:'www.twitch.tv'}},escapeHtml:s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;')});
    vm.runInContext(source.slice(start,end),context);
    const rich=context.getAllContentNodes(element([text('Hello '),cheer('Cheer 100','100'),text(' '),cheer('Custom 50','50'),text('!')]));
    const visible=rich.replace(/<img[^>]*alt="([^"]*)"[^>]*>/g,'$1');
    assert.equal(visible,'Hello Cheer100 Custom50!', `amount exactly once in ${textonlymode?'text':'HTML'}`);
    if(!textonlymode) assert.equal((rich.match(/<img /g)||[]).length,2,'HTML keeps both emote images');
    const mismatched=context.getAllContentNodes(cheer('Cheer 100','50'));
    assert.equal(mismatched.replace(/<img[^>]*alt="([^"]*)"[^>]*>/g,'$1'),'Cheer 10050','Do not trim unmatched alt text');
    const ordinary=context.getAllContentNodes(cheer('Emote 100','100',false));
    assert.equal(ordinary.replace(/<img[^>]*alt="([^"]*)"[^>]*>/g,'$1'),'Emote 100100','Ordinary images are unchanged');
}
console.log('PASS Twitch cheer amount extraction gates (plain text and HTML).');
