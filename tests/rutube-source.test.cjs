const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync(process.env.RUTUBE_SOURCE || path.join(__dirname, '../sources/rutube.js'), 'utf8');

function text(value) { return { nodeType: 3, childNodes: [], textContent: value }; }
function el(cls, ...children) {
  const node = {
    cls, nodeType: 1, childNodes: [], parentElement: null,
    get textContent() { return this.childNodes.map(child => child.textContent).join(''); },
    get nextElementSibling() {
      const siblings = this.parentElement?.childNodes || [];
      return siblings.slice(siblings.indexOf(this) + 1).find(child => child.nodeType === 1) || null;
    },
    append(child) { this.childNodes.push(child); child.parentElement = this; },
    querySelectorAll(s) {
      const found = [];
      const visit = e => {
        for (const child of e.childNodes) if (child.nodeType === 1) {
          if (child.matches(s)) found.push(child);
          visit(child);
        }
      };
      visit(this);
      return found;
    },
    querySelector(s) { return this.querySelectorAll(s)[0] || null; },
    matches(s) {
      return s.split(',').some(selector => {
        const m = /^\.([\w-]+)$/.exec(selector.trim());
        return Boolean(m && this.cls === m[1]);
      });
    },
    closest(s) { return this.matches(s) ? this : this.parentElement?.closest(s) || null; },
    contains(child) { return child === this || this.childNodes.some(n => n.nodeType === 1 && n.contains(child)); }
  };
  children.forEach(child => node.append(child));
  return node;
}
const rowClass='bull-message-module__message';
const newAuthor='bull-author-with-role-module__name';
const textClass='bull-message-module__text';
const innerText='bull-message-module__textMsg';
const name='Мария';
const body='Привет <3 & всем';
const escaped='Привет &lt;3 &amp; всем';
function row(authorClass, contentClass, value=body) {
  return el(rowClass,
    el('bull-message-module__header', el('bull-message-module__author',
      el('role-badge', text('Moderator')), el(authorClass, text(name)))),
    el(contentClass, text(value)));
}
function setup(textonlymode) {
  const messages = [], target = el('bull-chat-module__messages');
  let connect, mutate;
  vm.runInNewContext(source, {
    console: {log(){}},
    location: {pathname:'/live/chat/0123456789abcdef0123456789abcdef/'},
    document: {querySelector(s){ assert.equal(s,'.bull-chat-module__messages'); return target; }},
    setInterval(fn){connect=fn;},
    window: {MutationObserver: class {constructor(fn){mutate=fn;} observe(node){assert.equal(node,target);} }},
    chrome: {runtime:{id:'extension', onMessage:{addListener(){}},sendMessage(id, req, cb) {
      if(req.getSettings) cb({settings:{textonlymode}});
      if(req.message) messages.push(req.message);
    }}}
  });
  connect();
  function add(n){target.append(n);mutate([{target,addedNodes:[n]}]);}
  return {messages, add, mutate};
}
for (const plain of [false,true]) {
  test('reported author and message classes, textonly='+plain, () => {
    const h=setup(plain);
    h.add(row(newAuthor,textClass));
    h.add(row(newAuthor,innerText));
    assert.equal(h.messages.length,2);
    for(const message of h.messages){
      assert.equal(message.chatname,name);
      assert.equal(message.chatmessage,plain ? body : escaped);
      assert.equal(message.textonly,plain);
    }
  });
}
test('legacy author classes continue to match', () => {
  const h=setup(false);
  h.add(row('bull-message-module__authorName',innerText));
  h.add(row('bull-author-module__name',innerText));
  assert.equal(h.messages.length,2);assert(h.messages.every(m=>m.chatname===name));
});
test('a partially mounted row is captured once when its body arrives', () => {
  const h=setup(false), n=row(newAuthor,textClass,'');
  h.add(n);assert.equal(h.messages.length,0);
  const content=n.querySelector('.'+textClass), child=text(body); content.append(child);
  h.mutate([{target:content,addedNodes:[child]},{target:content,addedNodes:[]}]);
  h.mutate([{target:content,addedNodes:[]}]);
  assert.equal(h.messages.length,1);
});
test('React metadata still supplies plain text and stable IDs after row replacement', () => {
  const h=setup(true);
  for(let i=0;i<2;i++){
    const n=row(newAuthor,textClass,'');
    n.__reactFiber$fixture={memoizedProps:{message:{id:'42',user:{id:7,name},text:body}}};
    h.add(n);
  }
  assert.equal(h.messages.length,1);
  assert.equal(h.messages[0].chatmessage,body);
  assert.match(h.messages[0].id,/:42$/);
});
