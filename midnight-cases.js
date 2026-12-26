/* Midnight Cases: adapted from Lisa's existing party case challenge.
   Values are virtual points, not money. Unopened values stay with the host. */
(function(root){
const values=[1,5,10,25,50,75,100,200,300,400,500,750,1000,2500,5000,10000,25000,50000,75000,100000,200000,300000,400000,500000,750000,1000000];
const schedule=[6,5,4,3,2,1,1,1,1];
const OPEN_REVEAL_MS=6000, SHORT_REVEAL_MS=1600, OFFER_DELAY_MS=4000;
const shuffle=(random=Math.random)=>{const a=[...values];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const create=(name,random=Math.random)=>({name:name.trim()||'Contestant',phase:'pick',chosen:0,secret:shuffle(random),opened:{},remaining:[...values],round:0,left:6,offer:0,offerAt:0,result:null,event:null,sequence:0});
const holdUntil=s=>s.event&&['opened','chosen','continue'].includes(s.event.type)?s.event.at+(s.event.type==='opened'?OPEN_REVEAL_MS:SHORT_REVEAL_MS):0;
function stamp(s,type,now,extra={}){return {...s,sequence:s.sequence+1,event:{type,at:now,...extra}};}
function choose(s,i,now=Date.now()){
 if(now<holdUntil(s)||!Number.isInteger(i)||i<1||i>values.length)return s;
 if(s.phase==='pick')return stamp({...s,chosen:i,phase:'open'},'chosen',now,{case:i});
 if(s.phase!=='open'||i===s.chosen||Object.hasOwn(s.opened,i))return s;
 const value=s.secret[i-1],remaining=s.remaining.filter(v=>v!==value);
 let n={...s,opened:{...s.opened,[i]:value},remaining,left:s.left-1};
 if(n.left===0){n.phase='offer';n.offerAt=now+OPEN_REVEAL_MS+OFFER_DELAY_MS;n.offer=Math.max(1,Math.round(remaining.reduce((a,b)=>a+b,0)/remaining.length*Math.min(.95,.35+n.round*.07)));}
 return stamp(n,'opened',now,{case:i,value});
}
function decide(s,choice,now=Date.now()){
 if(now<holdUntil(s))return s;
 if(s.phase==='offer'&&now>=s.offerAt){
   if(choice==='accept')return stamp({...s,phase:'done',result:s.offer,reservedValue:s.secret[s.chosen-1],decision:'accept'},'finish',now);
   if(choice==='continue'){const round=s.round+1;return stamp({...s,round,phase:s.remaining.length===2?'final':'open',left:Math.min(schedule[round]||1,s.remaining.length-2)},'continue',now);}
 }
 if(s.phase==='final'&&['keep','swap'].includes(choice)){
   const original=s.secret[s.chosen-1];return stamp({...s,phase:'done',result:choice==='keep'?original:s.remaining.find(v=>v!==original),reservedValue:original,decision:choice},'finish',now);
 }
 return s;
}
function display(s){const {secret,...safe}=s;return safe;}
const api={values,OPEN_REVEAL_MS,OFFER_DELAY_MS,create,choose,decide,holdUntil,display};if(typeof module!=='undefined')module.exports=api;else root.MidnightCases=api;
})(globalThis);
