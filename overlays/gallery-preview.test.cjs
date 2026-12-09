const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const test = require('node:test');
const path = require('node:path');
const source = readFileSync(process.env.GALLERY_SOURCE || path.join(__dirname,'gallery.js'), 'utf8');
const start = source.indexOf('var previewObserver ='), end = source.indexOf('function size(box, frame, card)');
assert(start > 0 && end > start);
function fixture(count=4, observed=true) {
  let time=0, id=0, observe, changeVisibility;
  const timers=new Map(), frames=[];
  const document={
    hidden:false,
    createElement(tagName) {
      const element={tagName, setAttribute(){}, remove(){this.parentNode?.removeChild(this);}};
      if(tagName==='iframe') frames.push(element);
      return element;
    },
    addEventListener(type, callback) { assert.equal(type,'visibilitychange'); changeVisibility=callback; },
  };
  class Observer { constructor(fn) { observe=fn; } }
  const boxes=Array.from({length:count},()=>({
    isConnected:true, _card:{}, _live:true, firstChild:null,
    querySelector(){return null;},
    appendChild(child){ assert.equal(this.firstChild,null); this.firstChild=child; child.parentNode=this; },
    removeChild(child){ assert.equal(this.firstChild,child); this.firstChild=null; child.parentNode=null; },
  }));
  const queue = observed ? [] : boxes.map(box=>({box,card:box._card}));
  const f = new Function('window','IntersectionObserver','document','queue','query','size','setTimeout','clearTimeout',
    'var MAX_LOADING=2,loading=0,activeClip; function stopMotion(){};'+source.slice(start,end)+';return {pump, loading:()=>loading};');
  const api=f({IntersectionObserver:observed && Observer},Observer,document,queue,()=>'',()=>{},(cb,delay)=>{
    timers.set(++id, {due:time+delay,cb});return id;
  },handle=>timers.delete(handle));
  function advance(target){
    for (;;) {
      const next=[...timers].sort((a,b)=>a[1].due-b[1].due)[0];
      if(!next || next[1].due>target) break;
      timers.delete(next[0]);time=next[1].due;next[1].cb();
    }
    time=target;
  }
  function enter(all, isIntersecting=true){observe(all.map(target=>({target,isIntersecting})));}
  function attached(){return frames.filter(f=>f.parentNode).length;}
  return {...api,frames,boxes,advance,enter,attached,hide(hidden){document.hidden=hidden;changeVisibility();}};
}
test('stalled frames are detached before the next queue batch and fallback prevents immediate retry',()=>{
  const h=fixture();
  h.enter(h.boxes);h.enter(h.boxes);
  assert.equal(h.attached(),2);
  const staleLoad=h.frames[0].onload;
  h.advance(4000);
  assert.equal(h.attached(),2); assert.equal(h.loading(),2);
  assert.equal(h.boxes[0].firstChild.textContent,'Preview unavailable');
  staleLoad(); h.advance(8000);
  assert.equal(h.attached(),0); assert.equal(h.loading(),0);
  h.enter(h.boxes); assert.equal(h.frames.length,4);
  h.enter([h.boxes[0]],false); h.enter([h.boxes[0]]);
  assert.equal(h.attached(),1); assert.equal(h.loading(),1);
});
test('a load at 3999 ms is retained and settles for 250 ms',()=>{
  const h=fixture(3);h.enter(h.boxes);h.advance(3999);
  const a=h.frames[0];a.onload();h.advance(4000);
  // The other slot timed out, so the third slot starts independently.
  assert.equal(a.parentNode,h.boxes[0]);assert.equal(h.loading(),2);
  h.advance(4248);assert.equal(h.loading(),2);
  h.advance(4249);assert.equal(h.loading(),1);
  h.frames[2].onload(); h.advance(4499);
  assert.equal(h.attached(),2);assert.equal(h.loading(),0);
});
test('stale old frame callbacks cannot affect a replacement after viewport reentry',()=>{
  const h=fixture(1);h.enter(h.boxes);const old=h.frames[0].onload;
  h.enter(h.boxes,false);h.enter(h.boxes);
  assert.equal(h.frames.length,2);old();h.advance(250);
  assert.equal(h.loading(),1);assert.equal(h.attached(),1);
  h.frames[1].onload();h.advance(500);
  assert.equal(h.loading(),0);assert.equal(h.attached(),1);
});
test('switching variants clears the old timer before it can touch the new preview',()=>{
  const h=fixture(1);h.enter(h.boxes);h.advance(100);const b=h.boxes[0], old=h.frames[0].onload;
  b._finish(); b.removeChild(b.firstChild);
  b._card={}; h.enter(h.boxes);
  old(); h.advance(4000);
  assert.equal(b.firstChild,h.frames[1]);assert.equal(h.loading(),1);
  h.advance(4100);assert.equal(h.attached(),0);assert.equal(h.loading(),0);
});
test('hidden tabs do not schedule a new preview after timeouts',()=>{
  const h=fixture(); h.enter(h.boxes); h.hide(true);h.advance(4000);
  assert.equal(h.attached(),0);assert.equal(h.frames.length,2);
  h.hide(false);assert.equal(h.attached(),2);assert.equal(h.frames.length,4);
});
test('without IntersectionObserver fallback remains in place and the queue drains',()=>{
  const h=fixture(4,false);h.pump();h.advance(8000);
  assert.equal(h.attached(),0);assert.equal(h.loading(),0);assert.equal(h.frames.length,4);
  assert(h.boxes.every(b=>b.firstChild?.className==='preview-unavailable'));
});
