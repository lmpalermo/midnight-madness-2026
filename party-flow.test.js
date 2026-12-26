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
 await h.run("handle('menu')");assert.equal(h.run('getView().screen'),'games');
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
test('challenge board separates readable directions, current team, timer, and judge controls',async()=>{
 const h=browser('/party');h.run("p=PartyRules.create(['A','B','C','D']); room='ABCDEFGH'");
 await h.run("handle('launch-challenge')");await h.run("handle('start-game')");
 h.run("p.data.deck[0]=8;p.data.teamOrder=[0,1,2,3];renderHost()");
 const v=h.run('remoteView(getView())');assert.equal(v.activeTeam,'A');assert.equal(v.headline,'Alphabet Race');assert.equal(v.remaining,60);assert.equal(v.turnNumber,1);
 assert.match(h.app.innerHTML,/designated judge/);assert.match(h.app.innerHTML,/Start Team’s 60 Seconds/);
 const tv=browser('/screen');tv.ctx.v=v;tv.run('publicState=v;renderTV()');
 assert.match(tv.app.innerHTML,/challenge-name[^>]*>Alphabet Race<\/h2><p class="challenge-instructions">Name one food for each letter A through J in order/);
 assert.match(tv.app.innerHTML,/Turn 1 of 4/);assert.match(tv.app.innerHTML,/Ready to play/);assert.doesNotMatch(tv.app.innerHTML,/designated judge/);assert.doesNotMatch(tv.app.innerHTML,/Supplies:/);
 await h.run("handle('start')");await h.run("handle('end')");
 assert.match(h.app.innerHTML,/Completed \+3 Points/);assert.match(h.app.innerHTML,/Not Completed · 0 Points/);
 await h.run("handle('success')");assert.equal(h.run('p.data.scores[0]'),3);
 await h.run("handle('next')");assert.equal(h.run('getView().activeTeam'),'B');assert.equal(h.run('getView().remaining'),60);
});
