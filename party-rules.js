(function(root){
const challenges=[
 ['Cup Tower','Stack 10 lightweight cups into a pyramid and return them to one stack.','10 cups'],
 ['Paper Plane Landing','Fold a paper plane and land it inside a marked target from a few feet away.','Paper, tape'],
 ['Balloon Balance','Keep a balloon in the air for 60 seconds using only one hand.','Balloon'],
 ['Sock Toss','Land all five pairs of rolled socks in a laundry basket from behind a marked line.','5 pairs of socks, basket'],
 ['Penny Stack','Build a standing tower of 15 coins using one hand.','15 coins, table'],
 ['Pom-Pom Transfer','Move ten pom-poms between bowls with a spoon, one at a time.','10 pom-poms, spoon, bowls'],
 ['Paper Cup Relay','Two teammates alternate carrying one cup at a time until all five cups are on the other table.','5 cups, two tables'],
 ['Word Sprint','Name 12 things you might find at a New Year’s Eve party without repeating.','No equipment'],
 ['Alphabet Race','Name one food for each letter A through J in order.','No equipment'],
 ['Memory Tray','Study 12 household items for the first 15 seconds. The judge covers them; name at least nine before time runs out.','12 small items, towel'],
 ['Snowball Scoop','Move ten loosely rolled paper balls into a bowl using a large spoon.','Paper balls, spoon, bowl'],
 ['One-Handed Sort','Sort 20 paper squares into four color piles using only one hand.','20 colored squares']
].map(([name,task,materials])=>({name,task,materials}));
function create(names){return {teams:names.map((name,i)=>({id:'t'+i,name,score:0})),game:'welcome',played:{},sessionId:Date.now().toString(36),data:null};}
const gameNames={welcome:'Party Lounge',trivia:'Name That Year',charades:'Countdown Charades',challenge:'60 Seconds to Midnight',cases:'Midnight Case Challenge',finale:'Midnight Finale'};
function award(p,points){return {...p,teams:p.teams.map((t,i)=>({...t,score:t.score+(points[i]||0)}))};}
function finish(p){if(p.played[p.game]||p.game==='cases'||!p.data)return p;
 const scores=p.data.teams?.map(t=>t.score)||p.data.scores||[];
 return {...award(p,scores),played:{...p.played,[p.game]:true}};
}
function shuffledDeck(){const a=[...challenges.keys()];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function fairTeamOrder(n,rounds){const order=[];for(let r=0;r<rounds;r++){const pass=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pass[i],pass[j]]=[pass[j],pass[i]];}if(n>1&&order.length&&pass[0]===order[order.length-1])[pass[0],pass[1]]=[pass[1],pass[0]];order.push(...pass);}return order;}
function challengeTeam(s,n){return s.teamOrder?.[s.turn]??s.turn%n;}
function challenge(names,rounds=1){return {phase:'ready',turn:0,rounds,scores:names.map(()=>0),deck:shuffledDeck(),teamOrder:fairTeamOrder(names.length,rounds),deadline:null,remaining:60,last:null};}
function left(s,now=Date.now()){return s.deadline?Math.max(0,Math.ceil((s.deadline-now)/1000)):s.remaining;}
function act(s,action,n,now=Date.now()){
 const i=challengeTeam(s,n);
 if(s.phase==='active'&&left(s,now)===0)s={...s,phase:'review',deadline:null,remaining:0};
 if(action==='start'&&['ready','paused'].includes(s.phase))return {...s,phase:'active',deadline:now+s.remaining*1000};
 if(action==='pause'&&s.phase==='active')return {...s,phase:'paused',remaining:left(s,now),deadline:null};
 if(action==='end'&&['active','paused'].includes(s.phase))return {...s,phase:'review',remaining:0,deadline:null};
 if(action==='success'&&s.phase==='review'&&s.last===null)return {...s,last:'success',scores:s.scores.map((v,j)=>v+(j===i?3:0))};
 if(action==='miss'&&s.phase==='review'&&s.last===null)return {...s,last:'miss'};
 if(action==='undo'&&s.phase==='review'&&s.last!==null)return {...s,last:null,scores:s.scores.map((v,j)=>v-(j===i&&s.last==='success'?3:0))};
 if(action==='next'&&s.phase==='review'&&s.last!==null)return s.turn+1===n*s.rounds?{...s,phase:'finished'}:{...s,turn:s.turn+1,phase:'ready',remaining:60,deadline:null,last:null};
 return s;
}
const api={challenges,create,gameNames,award,finish,challenge,challengeTeam,left,act};if(typeof module!=='undefined')module.exports=api;else root.PartyRules=api;
})(globalThis);
