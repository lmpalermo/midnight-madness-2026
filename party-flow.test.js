const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const PartyRules=require('./party-rules');
const Trivia=require('./trivia');
const Charades=require('./charades-rules');
const MidnightCases=require('./midnight-cases');
const code=fs.readFileSync(__dirname+'/party.js','utf8').replace(/^import[^\n]*\n/,'').replace(/\ninit\(\);\s*$/,'');
function browser(path){
 const app={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[]};
 const ctx=vm.createContext({PartyRules,Trivia,Charades,MidnightCases,URLSearchParams,location:{pathname:path,search:'',origin:'https://midnight-madness-2026.web.app'},document:{querySelector:()=>app},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},setInterval(){},confirm:()=>true,prompt:()=> 'Contestant',console});
 vm.runInContext(code,ctx);
 return {app,run:(js)=>vm.runInContext(js,ctx),ctx};
}
test('host switches welcome, available games, registration and gameplay',async()=>{
 const h=browser('/party');
 h.run("p=PartyRules.create(['A','B','C','D']); room='ABCDEFGH'; renderHost();");
 assert.match(h.app.innerHTML,/TV IS SHOWING[\s\S]*Welcome Screen/);
 await h.run("handle('screen-games')");
 assert.equal(h.run('getView().screen'),'games');
 await h.run("handle('launch-trivia')");
 assert.equal(h.run('getView().registration'),true);
 assert.equal(h.run('getView().headline'),'');
 assert.match(h.app.innerHTML,/Start Game/);
 const tv=browser('/screen');tv.ctx.v=h.run('remoteView(getView())');tv.run('publicState=v;renderTV()');
 assert.match(tv.app.innerHTML,/Name That Year/);assert.match(tv.app.innerHTML,/team-qr.svg/);
 const phone=browser('/team');phone.ctx.v=tv.ctx.v;phone.run('publicState=v;phoneRender()');
 assert.match(phone.app.innerHTML,/Choose your team/);assert.match(phone.app.innerHTML,/Name That Year/);
 phone.run("teamId='t0';phoneRender()");assert.match(phone.app.innerHTML,/Waiting for the host to start the game/);
 await h.run("handle('start-game')");
 assert.equal(h.run('getView().registration'),false);assert.notEqual(h.run('getView().headline'),'');
 const question=h.run('getView().headline');
 await h.run("handle('screen-welcome')");assert.equal(h.run('getView().screen'),'welcome');
 tv.ctx.v=h.run('remoteView(getView())');tv.run('publicState=v;renderTV()');assert.match(tv.app.innerHTML,/Midnight/);assert.doesNotMatch(tv.app.innerHTML,/team-qr.svg/);
 await h.run("handle('screen-games')");tv.ctx.v=h.run('remoteView(getView())');tv.run('publicState=v;renderTV()');assert.match(tv.app.innerHTML,/Available/);assert.match(tv.app.innerHTML,/Countdown Charades/);
 await h.run("handle('screen-game')");assert.equal(h.run('getView().headline'),question);
 await h.run("handle('join-display')");assert.equal(h.run('getView().registration'),true);
 await h.run("handle('start-game')");assert.equal(h.run('getView().headline'),question);
 await h.run("handle('end-game')");await h.run("handle('end-discard')");assert.equal(h.run('getView().screen'),'games');
});
test('each game opens its own QR registration before starting',async()=>{
 for(const id of ['charades','challenge','cases']){
  const h=browser('/party');h.run("p=PartyRules.create(['A','B','C','D']); room='ABCDEFGH'");
  await h.run("handle('launch-"+id+"')");assert.equal(h.run('getView().phase'),'registration');
  const tv=browser('/screen');tv.ctx.v=h.run('remoteView(getView())');tv.run('publicState=v;renderTV()');
  assert.match(tv.app.innerHTML,/team-qr.svg/);assert.ok(tv.app.innerHTML.includes(PartyRules.gameNames[id]));
  await h.run("handle('start-game')");assert.equal(h.run('getView().registration'),false);
 }
});
test('challenge stays secret until host reveals it and starts the timer in one action',async()=>{
 const h=browser('/party');h.run("p=PartyRules.create(['A','B','C','D']); room='ABCDEFGH'");
 await h.run("handle('launch-challenge')");await h.run("handle('start-game')");
 h.run("p.data.deck[0]=8;p.data.teamOrder=[0,1,2,3];renderHost()");
 let v=h.run('remoteView(getView())');assert.equal(v.activeTeam,'A');assert.equal(v.headline,'');assert.equal(v.instructions,undefined);assert.equal(v.remaining,null);assert.equal(v.deadline,null);assert.equal(v.turnNumber,1);
 assert.match(h.app.innerHTML,/designated judge/);assert.match(h.app.innerHTML,/Reveal Challenge &amp; Start Timer/);assert.doesNotMatch(h.app.innerHTML,/Alphabet Race/);
 const tv=browser('/screen');tv.ctx.v=v;tv.run('publicState=v;renderTV()');
 assert.match(tv.app.innerHTML,/challenge-ready-team[^>]*>A<\/h1>/);assert.doesNotMatch(tv.app.innerHTML,/Alphabet Race|challenge-instructions|data-clock|party-scores/);
 await h.run("handle('start')");
 v=h.run('remoteView(getView())');assert.equal(v.phase,'active');assert.equal(v.headline,'Alphabet Race');assert.equal(v.remaining,60);assert.ok(v.deadline>Date.now());
 tv.ctx.v=v;tv.run('publicState=v;renderTV()');
 assert.match(tv.app.innerHTML,/challenge-name[^>]*>Alphabet Race<\/h2><p class="challenge-instructions">Name one food for each letter A through J in order/);
 assert.match(tv.app.innerHTML,/Turn 1 of 4/);assert.match(tv.app.innerHTML,/data-clock/);assert.doesNotMatch(tv.app.innerHTML,/designated judge|Supplies:/);
 await h.run("handle('end')");
 assert.match(h.app.innerHTML,/Completed \+3 Points/);assert.match(h.app.innerHTML,/Not Completed · 0 Points/);
 await h.run("handle('success')");assert.equal(h.run('p.data.scores[0]'),3);
 await h.run("handle('next')");v=h.run('remoteView(getView())');assert.equal(v.activeTeam,'B');assert.equal(v.headline,'');assert.equal(v.instructions,undefined);assert.equal(v.remaining,null);assert.equal(v.deadline,null);
 tv.ctx.v=v;tv.run('publicState=v;renderTV()');assert.match(tv.app.innerHTML,/challenge-ready-team[^>]*>B<\/h1>/);assert.doesNotMatch(tv.app.innerHTML,/data-clock|challenge-instructions/);
});
test('host can end every registration without resetting the room or teams',async()=>{
 for(const id of ['trivia','charades','challenge','cases']){
  const h=browser('/party');h.run("p=PartyRules.create(['A','B','C','D']);room='ABCDEFGH';p.teams[0].score=9;members={t0:'uid'}");
  await h.run("handle('launch-"+id+"')");assert.match(h.app.innerHTML,/data-act="end-game"/);
  await h.run("handle('end-game')");assert.match(h.app.innerHTML,/Confirm End Game/);
  await h.run("handle('end-cancel')");assert.equal(h.run('getView().registration'),true);
  await h.run("handle('screen-welcome')");assert.match(h.app.innerHTML,/data-act="end-game"/);
  await h.run("handle('end-game')");await h.run("handle('end-discard')");
  const v=h.run('remoteView(getView())');assert.equal(v.game,'welcome');assert.equal(v.screen,'games');assert.equal(v.registration,false);assert.equal(v.answerOpen,false);assert.equal(v.teamMap.t0,'A');assert.equal(v.teams[0].score,9);assert.equal(h.run('room'),'ABCDEFGH');assert.equal(h.run('members.t0'),'uid');
  const tv=browser('/screen');tv.ctx.v=v;tv.run('publicState=v;renderTV()');assert.match(tv.app.innerHTML,/Available/);assert.doesNotMatch(tv.app.innerHTML,/team-qr.svg/);assert.doesNotMatch(tv.app.innerHTML,/End Game/);
  const phone=browser('/team');phone.ctx.v=v;phone.run("publicState=v;teamId='t0';phoneRender()");assert.match(phone.app.innerHTML,/Waiting for the host to select a game/);assert.match(phone.app.innerHTML,/<h1>A<\/h1>/);assert.doesNotMatch(phone.app.innerHTML,/End Game/);
 }
});
test('ending active games saves or discards only the current round, stops timers, and allows next game',async()=>{
 for(const keep of [true,false]){
  const h=browser('/party');h.run("p=PartyRules.create(['A','B','C','D']);room='ABCDEFGH';p.teams[0].score=7");
  await h.run("handle('launch-trivia')");await h.run("handle('start-game')");
  h.run("p.data.teams[0].score=2;p.data.deadline=Date.now()+30000;renderHost()");
  assert.equal(h.run('getView().answerOpen'),true);assert.match(h.app.innerHTML,/data-act="end-game"/);
  await h.run("handle('end-game')");assert.match(h.app.innerHTML,/End &amp; Keep Points/);assert.match(h.app.innerHTML,/End &amp; Discard Round/);
  await h.run("handle('"+(keep?'end-keep':'end-discard')+"')");
  assert.equal(h.run('getView().answerOpen'),false);assert.equal(h.run('getView().deadline'),null);assert.equal(h.run('p.data'),null);
  assert.equal(h.run('p.teams[0].score'),keep?9:7);assert.equal(h.run('!!p.played.trivia'),keep);
  await h.run("handle('end-keep')");assert.equal(h.run('p.teams[0].score'),keep?9:7);
  await h.run("handle('launch-challenge')");assert.equal(h.run('getView().game'),'challenge');assert.equal(h.run('getView().registration'),true);
 }
});
test('solo case challenge can end during play without affecting team totals',async()=>{
 const h=browser('/party');h.run("p=PartyRules.create(['A','B','C','D']);room='ABCDEFGH';p.teams[0].score=7");
 await h.run("handle('launch-cases')");await h.run("handle('start-game')");await h.run("handle('end-game')");assert.match(h.app.innerHTML,/Confirm End Game/);await h.run("handle('end-discard')");
 assert.equal(h.run('getView().screen'),'games');assert.equal(h.run('p.teams[0].score'),7);assert.equal(h.run('!!p.played.cases'),false);
});

test('Continue Game restores every game without new registration or lost progress',async()=>{
 for(const id of ['trivia','charades','challenge','cases']){
  const h=browser('/party');h.run("p=PartyRules.create(['A','B','C','D']);room='ABCDEFGH';p.teams[0].score=7;members={t0:'uid'}");
  await h.run("handle('launch-"+id+"')");await h.run("handle('start-game')");
  const snapshot=h.run('JSON.stringify(p.data)'),session=h.run('p.sessionId');
  for(const screen of ['welcome','games','finale']){
   await h.run("handle('screen-"+screen+"')");
   assert.match(h.app.innerHTML,/data-act="continue-game"[^>]*>Continue Game<\/button><button[^>]*data-act="end-game"/);
   await h.run("handle('continue-game')");
   const v=h.run('remoteView(getView())');
   assert.equal(v.screen,'game');assert.equal(v.game,id);assert.equal(v.registration,false);
   assert.equal(h.run('JSON.stringify(p.data)'),snapshot);assert.equal(h.run('p.sessionId'),session);
   assert.equal(h.run('room'),'ABCDEFGH');assert.equal(h.run('members.t0'),'uid');assert.equal(h.run('p.teams[0].score'),7);
   const tv=browser('/screen');tv.ctx.v=v;tv.run('publicState=v;renderTV()');assert.doesNotMatch(tv.app.innerHTML,/team-qr.svg/);
  }
  await h.run("handle('join-display')");await h.run("handle('screen-games')");await h.run("handle('continue-game')");
  assert.equal(h.run('p.registration'),false);assert.equal(h.run('p.rejoining'),false);assert.equal(h.run('JSON.stringify(p.data)'),snapshot);
 }
});
test('return before first game start does not bypass initial registration',async()=>{
 const h=browser('/party');h.run("p=PartyRules.create(['A','B','C','D']);room='ABCDEFGH'");
 await h.run("handle('launch-challenge')");await h.run("handle('screen-welcome')");
 assert.match(h.app.innerHTML,/Return to Registration/);
 await h.run("handle('continue-game')");
 assert.equal(h.run('p.registration'),true);assert.equal(h.run('p.data'),null);assert.equal(h.run('getView().screen'),'game');
});
test('leaving a timed game pauses its clock, continuing keeps the round and manual resume',async()=>{
 for(const id of ['trivia','charades','challenge']){
  const h=browser('/party');h.run("p=PartyRules.create(['A','B','C','D']);room='ABCDEFGH'");
  await h.run("handle('launch-"+id+"')");await h.run("handle('start-game')");
  const start=id==='trivia'?'timer':'start';
  await h.run("handle('"+start+"')");h.run('p.data.deadline=Date.now()+18000');
  await h.run("handle('screen-welcome')");
  assert.equal(h.run('p.data.deadline'),null);assert.equal(h.run('p.data.remaining'),18);
  const snapshot=h.run('JSON.stringify(p.data)');
  await h.run("handle('continue-game')");
  assert.equal(h.run('JSON.stringify(p.data)'),snapshot);assert.match(h.app.innerHTML,/Resume/);
  await h.run("handle('"+start+"')");assert.ok(h.run('p.data.deadline')>Date.now());
 }
});
test('host shows booth launch QR and returns to the unchanged game',async()=>{
 const h=browser('/party');h.run("p=PartyRules.create(['A','B','C','D']);room='ABCDEFGH';members={t0:'uid'}");
 await h.run("handle('launch-challenge')");await h.run("handle('start-game')");
 const snapshot=h.run('JSON.stringify(p.data)'),session=h.run('p.sessionId');
 assert.match(h.app.innerHTML,/Show Photo Booth QR/);assert.match(h.app.innerHTML,/href="\/photo-booth\/"/);
 await h.run("handle('screen-booth')");assert.equal(h.run('getView().screen'),'booth');
 const tv=browser('/screen');tv.ctx.v=h.run('remoteView(getView())');tv.run('publicState=v;renderTV()');assert.match(tv.app.innerHTML,/photo-booth-qr.svg/);assert.doesNotMatch(tv.app.innerHTML,/team-qr.svg/);
 await h.run("handle('continue-game')");assert.equal(h.run('getView().screen'),'game');assert.equal(h.run('JSON.stringify(p.data)'),snapshot);assert.equal(h.run('p.sessionId'),session);assert.equal(h.run('members.t0'),'uid');
});
