import {connect} from './party-connection.js?v=nye11';
const app=document.querySelector('#party'),mode=location.pathname.includes('screen')?'tv':location.pathname.includes('team')?'team':'host',params=new URLSearchParams(location.search),localKey='midnight-party-v2',codePattern=/^[A-Z2-9]{8}$/;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(label,action,kind='outline',extra='')=>'<button class="'+kind+'" data-act="'+action+'" '+extra+'>'+esc(label)+'</button>';
const fmt=x=>Number(x).toLocaleString('en-US');
const local=()=>{try{return JSON.parse(localStorage.getItem(localKey))}catch{return null}};
let disconnected=false,endPending=false;
let saved=local(),room=params.get('room')?.toUpperCase()||'',p=mode==='host'?saved?.p:null,net=null,user=null,publicState=null,answers={},members={},teamId=null,busy=false,status='',error='',lastToken='',unsubscribe=[];
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('');
const path=sub=>'rooms/'+room+(sub?'/'+sub:'');
const ref=sub=>net.ref(net.db,path(sub));
const url=(page)=>location.origin+'/'+page+'.html'+(!net&&mode==='host'?'?room='+encodeURIComponent(room):'');
const activeRef=()=>net.ref(net.db,'activeParty');
let connectionPromise;const getConnection=()=>connectionPromise||(connectionPromise=connect().catch(e=>{connectionPromise=null;throw e;}));
const now=()=>Date.now();
const gameList=[['trivia','Name That Year','Guess the year from memorable clues.'],['charades','Countdown Charades','Act it out before the clock runs out.'],['challenge','60 Seconds to Midnight','No equipment needed. One team at a time answers aloud in 60 seconds.'],['cases','Midnight Case Challenge','One contestant. Hidden values. Big decisions.']];
const isGame=g=>gameList.some(([id])=>id===g);
const screenFor=p=>p.screen|| (isGame(p.game)?'game':p.game==='finale'?'finale':'welcome');
const names=()=>p.teams.map(t=>t.name);
function store(){if(mode==='host'&&p)try{localStorage.setItem(localKey,JSON.stringify({room,p,online:!!net}));}catch{}}
function listen(sub,fn){unsubscribe.push(net.onValue(ref(sub),snap=>fn(snap.val()),e=>{error=e.message;render()}));}
function scores(teams){return '<div class="party-scores">'+(teams||[]).map(t=>'<div class="score"><span>'+esc(t.name)+'</span><strong>'+fmt(t.score)+'</strong></div>').join('')+'</div>';}
function getView(){
 const g=p.game,d=p.data,v={title:PartyRules.gameNames[g],headline:'',caption:'',phase:d?.phase||'welcome',game:g,teams:p.teams,overallTeams:p.teams,remaining:null,deadline:null,token:null,answerOpen:false,screen:screenFor(p),registration:!!p.registration,played:p.played||{},connectedTeams:Object.keys(members)};
 if(p.registration){v.phase='registration';return v;}
 if(g==='welcome'||g==='finale'){if(g==='finale'){const top=Math.max(...p.teams.map(t=>t.score));v.winners=p.teams.filter(t=>t.score===top).map(t=>t.name);}v.headline=g==='finale'?'The Bruski’s Midnight Mayhem':'Midnight Mayhem';v.caption=g==='finale'?'A toast to our teams and to 2027!':'Good Friends. Bad Decisions. Great Memories.';return v;}
 if(g==='trivia'){
  const q=Trivia.questions[d.deck[d.index]];v.teams=d.teams;v.headline=d.phase==='finished'?'Round complete':q.prompt;
  v.caption='Question '+(d.index+1)+' of '+d.deck.length+' • '+q.category;
  v.remaining=d.phase==='question'?(d.remaining??0):null;v.deadline=d.phase==='question'?d.deadline:null;
  if(d.phase==='answer')v.revealed=String(q.year);v.token=p.sessionId+'-year-'+d.index;v.answerOpen=d.phase==='question'&&!!d.deadline&&d.deadline>now();return v;
 }
 if(g==='charades'||g==='challenge'){
  const t=p.teams[g==='challenge'?PartyRules.challengeTeam(d,p.teams.length):d.turn%p.teams.length];v.teams=g==='charades'?d.teams:p.teams.map((t,i)=>({...t,score:d.scores[i]}));v.caption='Turn '+(d.turn+1)+' of '+(p.teams.length*d.rounds)+' • '+t.name;v.remaining=['active','paused'].includes(d.phase)?d.remaining:null;v.deadline=d.deadline;
  if(d.phase==='finished')v.headline='Round complete';
  else if(g==='charades')v.headline=d.phase==='ready'?'Choose your actor':d.phase==='review'?'That’s a wrap!':d.phase==='paused'?'Paused':'Guess what your actor is doing!';
  else {v.activeTeam=t.name;v.turnNumber=d.turn+1;v.totalTurns=p.teams.length*d.rounds;if(d.phase!=='ready'){const c=PartyRules.challenges[d.deck[d.turn%d.deck.length]];v.headline=c.name;v.instructions=c.task;}}
  if(d.phase==='review'&&g==='challenge'&&d.last)v.revealed=d.last==='success'?'+3 points':'Nice try!';
  return v;
 }
 if(g==='cases'){v.headline=d.phase==='pick'?'Choose your personal case':d.phase==='done'?'Final result':d.phase==='final'?'Keep your case or swap?':d.phase==='offer'?'The offer is coming…':'Open '+d.left+' more '+(d.left===1?'case':'cases');v.caption=d.name+' • Solo Challenge';v.cases=MidnightCases.display(d);v.teams=[];return v;}
 return v;
}
function clean(obj){return JSON.parse(JSON.stringify(obj));}
function remoteView(v){const out=clean(v);out.teamMap=Object.fromEntries(p.teams.map(t=>[t.id,t.name]));return out;}
async function publish(){store();const v=remoteView(getView());publicState=v;if(net){try{await net.set(ref('public'),v);status='Connected · TV following host';error='';}catch(e){error='TV sync failed: '+e.message;}}else{localStorage.setItem('midnight-view-'+room,JSON.stringify(v));status='Practice mode · same device only';}render();}
function display(v,host=false){
 if(!v)return '<div class="party-display"><h2>Waiting for the host…</h2><p>Leave this screen open.</p></div>';
 if(v.game==='welcome'||v.game==='finale')return '<section class="party-display party-welcome"><p class="eyebrow">THE BRUSKI’S • RINGING IN 2027</p><h1>Midnight<br><em>Mayhem</em></h1><p class="tagline">'+esc(v.caption)+'</p>'+(v.winners?'<h2>Cheers to '+esc(v.winners.join(' & '))+'!</h2>':'')+'<div class="party-clock" data-newyear></div>'+scores(v.teams)+'</section>';
 if(v.game==='cases')return caseDisplay(v,host);
 if(v.game==='challenge')return challengeDisplay(v,host);
 return '<section class="party-card party-display"><p class="eyebrow">'+esc(v.caption)+'</p><h2 class="question">'+esc(v.headline)+'</h2>'+(v.materials?'<p>Supplies: '+esc(v.materials)+'</p>':'')+(v.revealed?'<div class="party-clock">'+esc(v.revealed)+'</div>':'')+(v.remaining!=null?'<div class="party-clock" data-clock></div>':'')+'</section>'+scores(v.teams);
}
function challengeDisplay(v,host){
 if(v.phase==='finished')return '<section class="party-card party-display challenge-display"><p class="challenge-game-title">60 Seconds to Midnight</p><h2 class="challenge-name">Round complete!</h2><p class="challenge-instructions">Great work, teams!</p></section>'+scores(v.teams);
 const legacy=(v.caption||'').split(' • '),turn=v.turnNumber!=null?'Turn '+v.turnNumber+' of '+v.totalTurns:legacy[0],activeTeam=v.activeTeam||legacy[1]||'',instructions=v.instructions||legacy.slice(2).join(' • '),remaining=v.remaining;
 if(v.phase==='ready')return '<section class="party-card party-display challenge-display challenge-ready"><h1 class="challenge-ready-team">'+esc(activeTeam)+'</h1>'+(host?'<p class="judge-note">When the team is ready, reveal the challenge and start the timer together. The host or designated judge counts valid answers.</p>':'')+'</section>';
 const status=v.phase==='active'?'Time remaining':v.phase==='paused'?'Paused':v.revealed||'Waiting for the judge';
 return '<section class="party-card party-display challenge-display"><p class="challenge-game-title">60 Seconds to Midnight</p><h2 class="challenge-name">'+esc(v.headline)+'</h2><p class="challenge-instructions">'+esc(instructions)+'</p><div class="challenge-turn"><span>'+esc(turn)+'</span><strong>'+esc(activeTeam)+'</strong></div><div class="challenge-time"><p class="challenge-status">'+esc(status)+'</p>'+(remaining!=null?'<div class="party-clock" data-clock>'+esc(remaining)+'</div>':'')+'</div>'+(host?'<p class="judge-note">Teams are selected in random order, one turn each. Teammates can confer; one spokesperson gives answers aloud, one at a time. The host or a designated judge counts valid, non-repeated answers. Award 3 points if the target is reached within 60 seconds.</p>':'')+'</section>'+scores(v.teams);
}
function caseDisplay(v,host){
 const s=v.cases,isOpen=s.event?.type==='opened'&&now()<s.event.at+6000,hold=now()<MidnightCases.holdUntil(s),pending=s.phase==='offer'&&now()<s.offerAt;
 const cards=MidnightCases.values.map((_,i)=>{let n=i+1,opened=Object.hasOwn(s.opened||{},n),cls='case-card'+(opened?' opened':n===s.chosen?' chosen':'');return host?'<button class="'+cls+'" data-act="case-'+n+'" '+(opened||n===s.chosen||hold||!['pick','open'].includes(s.phase)?'disabled':'')+'>'+n+'</button>':'<div class="'+cls+'">'+n+'</div>';}).join('');
 const col=a=>'<div class="case-values">'+a.map(x=>'<span class="'+(s.remaining.includes(x)?'':'out')+'">'+fmt(x)+'</span>').join('')+'</div>';
 const center=s.phase==='done'?'<div><p class="eyebrow">FINAL POINTS</p><div class="party-clock">'+fmt(s.result)+'</div><p>Reserved case: '+fmt(s.reservedValue)+'</p></div>':s.phase==='offer'&&!pending?'<div><p class="eyebrow">TAKE THE OFFER OR KEEP PLAYING</p><div class="party-clock">'+fmt(s.offer)+'</div></div>':'';
 return '<section class="party-card party-display"><p class="eyebrow">'+esc(v.caption)+'</p><h2>'+esc(s.phase==='offer'&&!pending?'Your offer':v.headline)+'</h2>'+center+'<div class="case-layout">'+col(MidnightCases.values.slice(0,13))+'<div class="case-grid">'+cards+'</div>'+col(MidnightCases.values.slice(13))+'</div></section>'+(isOpen?'<div class="case-reveal"><div><p>CASE '+s.event.case+' OPENED</p><strong>'+fmt(s.event.value)+'</strong><p>Points removed from play</p></div></div>':'');
}
function header(){return '<div class="party-head"><h1>'+esc(mode==='host'?'Party Host':publicState?.title||'Midnight Mayhem')+'</h1>'+(mode==='host'?'<span class="party-status">'+esc(status)+'</span>':'')+'</div>';}
function setup(){
 app.innerHTML=header()+'<section class="party-card party-setup"><h2>Set up your teams</h2><p>Four or five teams of friends. Choose your names once for the whole evening.</p><form id="setup"><label>Team names · one per line (4–5)</label><textarea rows="5" id="names">Champagne Champions\nMidnight Misfits\nGolden Crew\nParty Legends\nCountdown Crew</textarea><div class="party-actions"><button class="button" type="submit">Sign in / create live party</button><button type="button" class="outline" data-act="practice">Practice on this device</button></div></form><p class="party-error">'+esc(error)+'</p><p class="subtle">Sign in with the authorized Google host account to create a live party. TV and team phones connect automatically. Practice mode works on this device only.</p></section>';
 document.querySelector('#setup').onsubmit=e=>{e.preventDefault();create(true);};
 app.querySelector('[data-act=practice]').onclick=()=>create(false);
}
async function create(online){
 if(busy)return;const n=document.querySelector('#names').value.split('\n').map(x=>x.trim()).filter(Boolean);if(n.length<4||n.length>5||n.some(x=>x.length>24)||new Set(n.map(x=>x.toLowerCase())).size!==n.length){error='Enter four or five different names (24 characters maximum).';setup();return;}
 busy=true;const submit=app.querySelector('button[type=submit]');submit.disabled=true;submit.textContent='Creating…';
 try{room=code();p=PartyRules.create(n);if(online){net=await getConnection();user=await net.loginHost(true);await net.get(net.ref(net.db,'hostAccess'));await net.set(ref(''),{owner:user.uid,public:remoteView(getView())});await net.set(activeRef(),room);}else net=null;store();await publish();if(net)hostListeners();}
 catch(e){p=null;net=null;error=/permission.denied|permission_denied/i.test(e.message)?'This Google account is not authorized to host. Sign in using the designated host account.':e.message;setup();}finally{busy=false;}
}
function hostListeners(){unsubscribe.forEach(x=>x());unsubscribe=[];listen('members',v=>{members=v||{};if(net)net.update(ref('public'),{connectedTeams:Object.keys(members)}).catch(e=>{error=e.message;render();});render();});listen('answers',v=>{answers=v||{};render();});}
function menu(){return '<div class="party-menu">'+gameList.map(([id,title,description])=>'<button class="game-select outline" data-act="launch-'+id+'" '+((p.played[id]||(isGame(p.game)&&p.game!==id))?'disabled':'')+'><strong>'+esc(title)+(p.played[id]?' ✓':'')+'</strong><span>'+esc(description)+'</span></button>').join('')+'</div>';}
function availableView(v){return '<section class="party-display available-games"><p class="eyebrow">THE BRUSKI’S MIDNIGHT MAYHEM</p><h1>Available <em>Games</em></h1><div class="available-grid">'+gameList.map(([id,title,description])=>'<article class="available-game '+(v?.played?.[id]?'completed':'')+'"><p class="eyebrow">'+(id==='cases'?'SOLO CHALLENGE':'TEAM GAME')+'</p><h2>'+esc(title)+'</h2><p>'+esc(description)+'</p>'+(v?.played?.[id]?'<span>Completed ✓</span>':'')+'</article>').join('')+'</div></section>';}
function teamRoster(v,host=false){const ready=new Set(v.connectedTeams||[]);return '<div class="team-roster">'+Object.entries(v.teamMap||{}).map(([id,name])=>'<div class="team-row"><strong>'+esc(name)+'</strong><span class="'+(ready.has(id)?'ready':'waiting')+'">'+(ready.has(id)?'✓ Connected':'Waiting')+'</span>'+(host&&ready.has(id)?btn('Release phone','release-'+id):'')+'</div>').join('')+'</div>';}
function registrationView(v){const solo=v.game==='cases';return '<div class="join-layout game-registration"><section class="party-display registration-title"><p class="eyebrow">'+(solo?'SOLO CHALLENGE':'TEAM GAME REGISTRATION')+'</p><h1>'+esc(v.title)+'</h1><p class="tagline">'+esc(gameList.find(([id])=>id===v.game)?.[2]||'')+'</p>'+(solo?'<p>One contestant will play at a time. Team phones are optional.</p>':teamRoster(v))+'<p class="registration-wait">Waiting for the host to start the game</p></section><aside class="join-qr"><h2>Join your team</h2><img src="/team-qr.svg" alt="Scan this QR code to join the selected game" width="300" height="300"><p>Scan with your phone camera</p><p>One phone per team</p><span>midnight-madness-2026.web.app/team</span></aside></div>';}
function controls(){
 const d=p.data,g=p.game;
 if(['welcome','finale'].includes(g))return menu();
 if(g==='trivia'){
  if(d.phase==='finished')return btn('Add scores & return to game menu','finish','button');
  if(d.phase==='answer')return '<div class="party-controls">'+d.teams.map(t=>btn(t.name+(d.awards.includes(t.id)?' ✓': ' +1'),'award-'+t.id,d.awards.includes(t.id)?'button':'outline')).join('')+btn('Next question','next','button')+'</div>';
  const sub=answers[getView().token]||{};return '<div class="party-controls">'+btn(d.deadline?'Pause timer':d.remaining===30?'Start 30-second timer':'Resume timer','timer','outline',d.remaining===0?'disabled':'')+btn('Reveal year','reveal','button')+'</div><div class="party-phone-list">'+p.teams.map(t=>'<div><span>'+esc(t.name)+'</span><span>'+esc(sub[t.id]?.value||'Waiting')+'</span></div>').join('')+'</div>';
 }
 if(g==='charades'||g==='challenge'){
  if(d.phase==='finished')return btn('Add scores & return to game menu','finish','button');
  if(d.phase==='ready')return btn(g==='challenge'?'Reveal Challenge & Start Timer':'Start 60 seconds','start','button');
  if(d.phase==='paused')return btn('Resume','start','button')+btn('Finish turn','end');
  if(d.phase==='active')return (g==='charades'?'<div class="party-secret">Actor only: '+esc(Charades.prompts[d.deck[d.cursor%d.deck.length]])+'</div>'+btn('Got it +1','correct','button')+btn('Skip','skip')+btn('Undo','undo'):'')+btn('Pause','pause')+btn('Finish turn','end');
  if(d.phase==='review')return (g==='challenge'?(d.last===null?btn('Completed +3 Points','success','button')+btn('Not Completed · 0 Points','miss'):btn('Undo result','undo')+btn('Next team','next','button')):btn('Next team','next','button'));
 }
 if(g==='cases'){
  if(d.phase==='done')return btn('Return to game menu','finish','button');
  if(d.phase==='offer'&&now()>=d.offerAt)return btn('Accept offer','accept','button')+btn('Keep playing','continue');
  if(d.phase==='final'&&now()>=MidnightCases.holdUntil(d))return btn('Keep personal case','keep','button')+btn('Swap case','swap');
 }
 return '';
}
function endGamePanel(v){
 if(!isGame(p.game))return '';
 const saveable=!!p.data&&p.game!=='cases';
 const continueLabel=p.data?'Continue Game':'Return to Registration';
 return '<div class="active-game-bar"><div><p class="eyebrow">SELECTED GAME</p><strong>'+esc(v.title)+'</strong></div>'+'<div class="active-game-actions">'+btn(continueLabel,'continue-game','button')+btn('End Game','end-game','end-game-button')+'</div></div>'+
 (endPending?'<section class="end-game-panel" role="region" aria-label="Confirm ending game"><h3>End '+esc(v.title)+'?</h3><p>The TV will show Available Games. All team registrations and previous game scores stay intact.</p>'+(saveable?'<p>Keep points already awarded in this game and mark it complete, or discard this game’s points so you can play it again.</p>':'')+'<div class="party-actions">'+(saveable?btn('End & Keep Points','end-keep','button')+btn('End & Discard Round','end-discard','end-game-button'):btn('Confirm End Game','end-discard','end-game-button'))+btn('Cancel','end-cancel','outline')+'</div></section>':'');
}
function pauseActiveTimer(){
 const d=p.data,g=p.game;
 if(!d?.deadline)return;
 if(g==='trivia'){p.data={...d,remaining:Math.max(0,Math.ceil((d.deadline-now())/1000)),deadline:null};}
 else if(g==='charades')p.data=d.deadline<=now()?Charades.expire(d):Charades.act(d,'pause');
 else if(g==='challenge')p.data=PartyRules.act(d,d.deadline<=now()?'expire':'pause',p.teams.length);
}
function continueCurrentGame(){
 if(!isGame(p.game))return;
 endPending=false;
 p=p.data?{...p,screen:'game',registration:false,rejoining:false}:{...p,screen:'game'};
}
function endCurrentGame(keep){
 if(!isGame(p.game))return;
 if(keep&&p.data&&p.game!=='cases')p=PartyRules.finish(p);
 p={...p,game:'welcome',data:null,registration:false,rejoining:false,screen:'games'};
 endPending=false;lastBoundary='';
}
function renderHost(){
 if(!p){setup();return;}
 const v=remoteView(getView());publicState=v;const screen=screenFor(p),game=isGame(p.game),label=screen==='welcome'?'Welcome Screen':screen==='games'?'Available Games':screen==='finale'?'Midnight Finale':screen==='booth'?'Photo Booth QR':v.title+(p.registration?' • Registration':'');
 const tvButton=(label,action,active)=>btn(label,action,active?'button':'outline');
 app.innerHTML=header()+'<section class="party-card control-center"><div class="party-head"><div><p class="eyebrow">TV IS SHOWING</p><h2>'+esc(label)+'</h2></div><a class="outline tv-open" target="mayhem-tv" href="'+esc(url('screen'))+'">Open TV display</a></div><div class="party-actions tv-controls">'+tvButton('Show Welcome Screen','screen-welcome',screen==='welcome')+tvButton('Show Available Games','screen-games',screen==='games') +tvButton('Show Photo Booth QR','screen-booth',screen==='booth')+tvButton('Show Midnight Finale','screen-finale',screen==='finale')+'<a class="outline" href="/photo-booth/" target="mayhem-photo-booth" rel="noopener">Open Photo Booth</a>'+'</div>'+endGamePanel(v)+'<p class="party-error">'+esc(error)+'</p>'+(!net?'<p class="party-status">'+(disconnected?'Live room disconnected — reload to reconnect.':'Practice only: separate devices will not sync.')+'</p>':'')+'</section>'+
 (screen!=='game'||!game?'<section class="party-card"><h2>Available Games</h2>'+(game?'<p>Return to the selected game using the button above, or end it to choose another.</p>':'')+menu()+'</section>':p.registration?'<section class="party-card"><p class="eyebrow">GAME REGISTRATION</p><h2>'+esc(v.title)+'</h2><p>'+(p.game==='cases'?'Choose one contestant and start when ready.':'Ask one captain from each team to scan the TV QR code.')+'</p>'+teamRoster(v,true)+'<div class="party-actions">'+btn(p.rejoining?'Return to Game':'Start Game','start-game','button')+'</div></section>':'<div class="party-head"><h2>'+esc(v.title)+'</h2></div>'+display(v,true)+'<div class="party-controls">'+controls()+'</div><div class="party-actions">'+btn('Show Game QR','join-display')+'</div>')+
 '<section class="party-card"><p class="eyebrow">OVERALL TEAM SCORES</p>'+scores(p.teams)+'<div class="party-actions">'+btn('Start a new party','new')+'</div></section>';
 app.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>handle(b.dataset.act));
 tick();
}
async function handle(a){
 if(busy)return;if(disconnected&&a!=='new'){error='The live connection is unavailable. Reload to reconnect, or start a new party.';render();return;}busy=true;
 try{
  const d=p.data,g=p.game;
  if(a==='end-game'||a==='menu'){if(isGame(g)){endPending=true;render();}return;}
  if(a==='end-cancel'){endPending=false;render();return;}
  if(a==='end-keep'||a==='end-discard'){if(!endPending||!isGame(g))return;endCurrentGame(a==='end-keep');await publish();return;}
  if(a==='continue-game'||a==='screen-game'){if(!isGame(g))return;continueCurrentGame();await publish();return;}
  if(a.startsWith('screen-')){pauseActiveTimer();endPending=false;p={...p,screen:a.slice(7)};await publish();return;}
  if(a==='join-display'){pauseActiveTimer();p={...p,registration:true,rejoining:true,screen:'game'};await publish();return;}
  if(a==='start-game'&&p.registration){if(p.rejoining){continueCurrentGame();await publish();return;}let data=null;
   if(g==='trivia')data=Trivia.newGame(names(),12,30);
   if(g==='charades')data=Charades.create(names(),1,60);
   if(g==='challenge')data=PartyRules.challenge(names(),1);
   if(g==='cases'){let n=prompt('Contestant name:');if(n===null)return;data=MidnightCases.create(n.slice(0,40));}
   p={...p,data,registration:false,screen:'game'};await publish();return;}
  if(a.startsWith('release-')&&net){const id=a.slice(8);if(confirm('Release '+p.teams.find(t=>t.id===id)?.name+' phone so another can join?'))await net.remove(ref('members/'+id));return;}
  if(a.startsWith('launch-')){
   const x=a.slice(7);if(p.played[x]||!isGame(x))return;if(isGame(g)&&g===x){continueCurrentGame();await publish();return;}
   if(isGame(g)){error='End the selected game before choosing another.';render();return;}
   p={...p,game:x,data:null,registration:true,rejoining:false,screen:'game',sessionId:Date.now().toString(36)};
  }else if(a==='new'){if(!confirm('Start a new party and clear this browser’s scores?'))return;if(net&&(await net.get(activeRef())).val()===room)await net.remove(activeRef());unsubscribe.forEach(x=>x());unsubscribe=[];localStorage.removeItem(localKey);p=null;net=null;disconnected=false;room='';publicState=null;members={};answers={};status='';error='';lastBoundary='';endPending=false;setup();return;}
  else if(a==='finish'){if(!d||(g!=='cases'&&d.phase!=='finished')||(g==='cases'&&d.phase!=='done'))return;endCurrentGame(true);}
  else if(g==='trivia'){
   if(a==='timer'){if(d.deadline){d.remaining=Math.max(0,Math.ceil((d.deadline-now())/1000));d.deadline=null;}else if(d.remaining>0)d.deadline=now()+d.remaining*1000;}
   if(a==='reveal'&&d.phase==='question'){const token=getView().token;if(net){await net.update(ref('public'),{answerOpen:false,deadline:0});answers[token]=(await net.get(ref('answers/'+token))).val()||{};}d.phase='answer';d.deadline=null;const q=Trivia.questions[d.deck[d.index]],sub=answers[token]||{};p.teams.forEach((t,i)=>{if(Number(sub[t.id]?.value)===q.year)p.data=Trivia.award(p.data,i)});}
   if(a.startsWith('award-'))p.data=Trivia.award(p.data,+a.slice(6));if(a==='next')p.data=Trivia.next(d);
  }else if(g==='charades')p.data=Charades.act(d,a);
  else if(g==='challenge')p.data=PartyRules.act(d,a,p.teams.length);
  else if(g==='cases')p.data=a.startsWith('case-')?MidnightCases.choose(d,+a.slice(5)):MidnightCases.decide(d,a);
  await publish();
 }catch(e){error=e.message;render();}finally{busy=false;}
}
function boothQRView(){return '<div class="join-layout game-registration"><section class="party-display registration-title"><p class="eyebrow">THE BRUSKI’S · RINGING IN 2027</p><h1>Midnight <em>Photo Booth</em></h1><p class="tagline">Gather your friends. Strike a pose.</p><p>Scan to take a photo on your phone, or visit the party photo booth station.</p></section><aside class="join-qr"><h2>Open the photo booth</h2><img src="/photo-booth-qr.svg" alt="Scan to open the New Year’s Eve photo booth" width="300" height="300"><p>No team registration needed.</p></aside></div>';}
function renderTV(){
 const v=publicState,screen=v?.screen||(v?.game==='welcome'||!v?'welcome':v.game==='finale'?'finale':'game');
 const welcome={game:screen==='finale'?'finale':'welcome',caption:screen==='finale'?'A toast to our teams and to 2027!':'Good Friends. Bad Decisions. Great Memories.',teams:v?.overallTeams||v?.teams||[]};
 if(screen==='finale'&&welcome.teams.length){const top=Math.max(...welcome.teams.map(t=>t.score));welcome.winners=welcome.teams.filter(t=>t.score===top).map(t=>t.name);}
 app.innerHTML=(screen==='booth'?boothQRView():screen==='games'?availableView(v):screen==='welcome'||screen==='finale'?display(welcome):v?.registration?registrationView(v):v?.game==='challenge'?display(v):header()+display(v))+(!v&&error?'<p class="party-error center">'+esc(error)+'</p>':'');tick();
}
function phoneRender(){
 const v=publicState;
 if(!v){app.innerHTML='<h1>Join the party</h1><p>'+esc(error||'Waiting for the host…')+'</p>';return;}
 const list=Object.entries(v.teamMap||{});
 if(!isGame(v.game)){app.innerHTML='<h1>'+esc(v.teamMap?.[teamId]||'Midnight Mayhem')+'</h1><p>Waiting for the host to select a game.</p>';return;}
 if(teamId&&!v.teamMap?.[teamId])teamId=null;
 if(!teamId){app.innerHTML='<p class="eyebrow">'+esc(v.title)+'</p><h1>Choose your team</h1><p>One phone per team.</p>'+list.map(([id,name])=>btn(name,'join-'+id,'button')).join('')+'<p class="party-error">'+esc(error)+'</p>';app.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>claim(b.dataset.act.slice(5)));return;}
 const name=v.teamMap[teamId];
 if(v.registration){app.innerHTML='<p class="eyebrow">'+esc(v.title)+'</p><h1>'+esc(name)+'</h1><p>✓ You’re connected!</p><p>Waiting for the host to start the game.</p>';return;}
 if(v.answerOpen&&v.deadline>now()){
  if(lastToken===v.token){app.innerHTML='<h1>'+esc(name)+'</h1><p>Answer submitted ✓</p><p>Watch the TV for the reveal.</p>';return;}
  const prior=app.querySelector('#answer')?.value||'';
  app.innerHTML='<h1>'+esc(name)+'</h1><p>'+esc(v.headline)+'</p><form id="answer-form"><label for="answer">Enter the year</label><input id="answer" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required placeholder="1985" value="'+esc(prior)+'"><button class="button">Submit team answer</button></form><p class="party-error">'+esc(error)+'</p><div class="party-clock" data-clock></div>';document.querySelector('#answer-form').onsubmit=submitAnswer;
 }else app.innerHTML='<h1>'+esc(name)+'</h1><p>'+esc(v.game==='trivia'?'Wait for the next question.':'Watch the TV for '+v.title+'.')+'</p><p class="party-error">'+esc(error)+'</p>';
 tick();
}
async function claim(id){
 const joinedRoom=room;try{const result=await net.runTransaction(ref('members/'+id),old=>!old||old===user.uid?user.uid:undefined);if(!result.committed)throw Error('That team already has a phone. Choose another team or ask the host.');if(room!==joinedRoom)return;teamId=id;localStorage.setItem('midnight-team-'+joinedRoom,id);error='';phoneRender();}catch(e){error=e.message;phoneRender();}
}
async function submitAnswer(e){
 e.preventDefault();if(busy)return;busy=true;const joinedRoom=room,v=publicState,value=document.querySelector('#answer').value.trim();if(!/^\d{4}$/.test(value)||!v.answerOpen||now()>v.deadline){busy=false;return;}
 try{await net.set(ref('answers/'+v.token+'/'+teamId),{value,uid:user.uid});if(room!==joinedRoom)return;lastToken=v.token;localStorage.setItem('midnight-answer-'+joinedRoom,lastToken);error='';}catch(e){error=e.message;try{if((await net.get(ref('members/'+teamId))).val()!==user.uid){teamId=null;localStorage.removeItem('midnight-team-'+room);error='Your team phone was released. Choose a team to join again.';}}catch{} }finally{busy=false;phoneRender();}
}
function render(){if(mode==='host')renderHost();else if(mode==='tv')renderTV();else phoneRender();}
function tick(){
 const v=publicState;const el=app.querySelector('[data-clock]');if(el&&v)el.textContent=v.deadline?Math.max(0,Math.ceil((v.deadline-now())/1000)):v.remaining??'';
 const ny=app.querySelector('[data-newyear]');if(ny){let t=Math.max(0,Math.floor((new Date(2027,0,1)-now())/1000));ny.textContent=t?Math.floor(t/86400)+'d '+[Math.floor(t/3600)%24,Math.floor(t/60)%60,t%60].map(x=>String(x).padStart(2,'0')).join(':'):'Happy New Year!';}
}
let lastBoundary='';
setInterval(()=>{
 tick();const v=publicState;if(!v)return;
 if(v.game==='cases'&&v.cases){const s=v.cases,k=s.sequence+':'+(now()>=MidnightCases.holdUntil(s))+':'+(now()>=s.offerAt);if(k!==lastBoundary){lastBoundary=k;render();}}
 if(mode==='host'&&p&&!p.registration&&!busy&&!disconnected&&p.data?.deadline&&now()>=p.data.deadline){const d=p.data;if(p.game==='trivia'){d.remaining=0;d.deadline=null;}else if(p.game==='charades')p.data=Charades.expire(d);else if(p.game==='challenge')p.data=PartyRules.act(d,'expire',p.teams.length);busy=true;publish().finally(()=>busy=false);}
},250);
let stopRoom=null,roomEpoch=0;
async function followRoom(next){
 const epoch=++roomEpoch;if(stopRoom){stopRoom();stopRoom=null;}room=codePattern.test(next||'')?next:'';publicState=null;teamId=null;lastToken='';error='';render();
 if(!room)return;
 const thisRoom=room;
 if(mode==='team'){
  const previous=localStorage.getItem('midnight-team-'+thisRoom);
  if(previous){try{const owner=(await net.get(net.ref(net.db,'rooms/'+thisRoom+'/members/'+previous))).val();if(epoch!==roomEpoch)return;if(owner===user.uid)teamId=previous;}catch{}}
  if(epoch!==roomEpoch)return;lastToken=localStorage.getItem('midnight-answer-'+thisRoom)||'';
 }
 stopRoom=net.onValue(net.ref(net.db,'rooms/'+thisRoom+'/public'),snap=>{if(epoch!==roomEpoch)return;publicState=snap.val();render();},e=>{if(epoch!==roomEpoch)return;error=e.message;render();});
}
async function init(){
 if(mode==='host'){
  getConnection().catch(()=>{});
  if(p&&saved?.room){room=saved.room;if(saved.online){try{net=await getConnection();user=await net.loginHost(false);await net.get(net.ref(net.db,'hostAccess'));const owner=(await net.get(ref('owner'))).val();if(owner!==user.uid)throw Error('This browser is not the party owner.');const active=(await net.get(activeRef())).val();if(active&&active!==room)throw Error('A different live party is active.');await net.set(activeRef(),room);await publish();hostListeners();}catch(e){net=null;disconnected=true;error='Live party unavailable: '+e.message;status='Disconnected — start a new party or reconnect';render();}}else{status='Practice mode · same device only';render();}}else setup();
  return;
 }
 if(mode==='tv'&&codePattern.test(room)){const getLocal=()=>{try{return JSON.parse(localStorage.getItem('midnight-view-'+room))}catch{return null}};const l=getLocal();if(l){publicState=l;render();window.addEventListener('storage',e=>{if(e.key==='midnight-view-'+room){publicState=getLocal();render()}});return;}}
 try{net=await getConnection();if(mode==='team')user=await net.login();
  net.onValue(activeRef(),snap=>{followRoom(snap.val());},e=>{error=e.message;render();});
 }catch(e){error=e.message;render();}
}
init();
