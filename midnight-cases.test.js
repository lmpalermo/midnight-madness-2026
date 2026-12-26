const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('./midnight-cases.js');
test('six-second reveal blocks subsequent case selection and hides secret on TV',()=>{
 let s=C.create('Guest',()=>.5);s=C.choose(s,1,0);s=C.choose(s,2,1600);
 assert.equal(C.holdUntil(s),7600);
 assert.equal(C.choose(s,3,7599),s);
 assert.notEqual(C.choose(s,3,7600),s);
 assert.equal(C.display(s).secret,undefined);
});
test('offer waits for full reveal and four-second pause; accepting ends game',()=>{
 let s=C.choose(C.create('Guest'),1,0);
 for(let i=2;i<=7;i++)s=C.choose(s,i,1600+(i-2)*6000);
 assert.equal(s.phase,'offer');assert.equal(s.offerAt,s.event.at+10000);
 assert.equal(C.decide(s,'accept',s.offerAt-1),s);
 const end=C.decide(s,'accept',s.offerAt);assert.equal(end.result,s.offer);assert.equal(end.phase,'done');
});
test('full play leaves exactly two cases, no double opens and final swap works',()=>{
 let s=C.choose(C.create('Guest'),1,0),now=1600;
 while(s.phase!=='final'){
  if(s.phase==='open'){const i=C.values.map((_,j)=>j+1).find(i=>i!==s.chosen&&!Object.hasOwn(s.opened,i));s=C.choose(s,i,now);now=C.holdUntil(s);}
  else if(s.phase==='offer'){now=s.offerAt;s=C.decide(s,'continue',now);now=C.holdUntil(s);}else assert.fail(s.phase);
 }
 assert.equal(s.remaining.length,2);const end=C.decide(s,'swap',now);assert.equal(end.phase,'done');assert.notEqual(end.result,end.reservedValue);
});
