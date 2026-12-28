import {frames,looks,drawFrame} from './frames.js';
import {folder,bucket,guestPhotoLink} from './photo-link.js';
const $=id=>document.getElementById(id);
const video=$('camera'),canvas=$('overlay'),props=new Image();props.src='ny-eve-props.png';
let frame='midnight',stream=null,busy=false,uploading=false,facing='user',deviceId='',blob=null,file=null,objectURL=null,photoId='',uploaded=false,auth=null,sdk=null,storage=null;
const message=t=>$('status').textContent=t;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function framePaint(){
 const w=video.videoWidth||1600,h=video.videoHeight||900;
 canvas.width=w;canvas.height=h;$('stage').style.setProperty('--ratio',w/h);
 drawFrame(canvas.getContext('2d'),w,h,frame,props);
}
props.onload=framePaint;props.onerror=()=>message('Decorative props could not load. The photo booth still works.');
function chooseFrame(id){frame=id;for(const b of $('frames').children)b.setAttribute('aria-pressed',String(b.dataset.frame===frame));framePaint();}
for(const [id,label] of frames){const b=document.createElement('button');b.textContent=label;b.dataset.frame=id;b.onclick=()=>chooseFrame(id);$('frames').append(b);}
chooseFrame(frame);
function applyLook(){video.style.filter=looks[$('look').value];video.style.transform=$('mirror').checked?'scaleX(-1)':'none';}
$('look').onchange=$('mirror').onchange=applyLook;applyLook();
function lock(on){busy=on;for(const b of $('frames').children)b.disabled=on;for(const id of ['start','switch','devices','look','mirror','settings'])$(id).disabled=on;$('snap').disabled=on||!stream?.active;}
function stopCamera(){stream?.getTracks().forEach(t=>t.stop());stream=null;}
async function startCamera(){
 if(busy)return;lock(true);
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error('Use HTTPS in a browser with camera access.');
  stopCamera();video.hidden=true;$('placeholder').hidden=false;
  const constraints={width:{ideal:1920},height:{ideal:1080},...(deviceId?{deviceId:{exact:deviceId}}:{facingMode:{ideal:facing}})};
  stream=await navigator.mediaDevices.getUserMedia({video:constraints,audio:false});video.srcObject=stream;
  await video.play();if(!video.videoWidth)throw Error('The camera did not return a picture.');
  video.hidden=false;$('placeholder').hidden=true;canvas.hidden=false;framePaint();
  const actual=stream.getVideoTracks()[0].getSettings().deviceId;
  const cameras=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');
  $('devices').replaceChildren(new Option('Automatic',''),...cameras.map((d,i)=>new Option(d.label||'Camera '+(i+1),d.deviceId)));$('devices').value=actual||'';
  message('Camera ready · fit everyone in the full preview.'); 
 }catch(e){stopCamera();video.hidden=true;$('placeholder').hidden=false;message(e.name==='NotAllowedError'?'Camera access was blocked. Allow camera access and try again.':e.message);}
 finally{lock(false);}
}
video.addEventListener('resize',()=>{if(video.videoWidth)framePaint();});
$('start').onclick=startCamera;
$('devices').onchange=()=>{deviceId=$('devices').value;startCamera();};
$('switch').onclick=()=>{if(busy)return;const options=[...$('devices').options].filter(o=>o.value);if(options.length>1){const n=options.findIndex(o=>o.value===$('devices').value);deviceId=options[(n+1)%options.length].value;}else{facing=facing==='user'?'environment':'user';deviceId='';$('mirror').checked=facing==='user';applyLook();}startCamera();};
function refreshAuth(){const user=auth?.currentUser;$('cloudStatus').textContent=user?'Signed in as '+(user.email||'booth operator')+' · NYE photo sharing ready':sdk?'Sign in to enable individual photo QR codes.':'Photo storage is unavailable; local capture still works.';$('logout').hidden=!user;$('signIn').disabled=!!user||!sdk;$('captureHint').textContent=user?'5-second countdown · Photo uploads for QR sharing':'5-second countdown · Local photo until booth sign-in';}
async function makeJpeg(c){for(const quality of [.94,.82,.65]){const b=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',quality));if(b&&b.size<10*1024*1024)return b;}throw Error('This photo is too large. Try a lower-resolution camera.');}
$('snap').onclick=async()=>{
 if(busy||!stream?.active)return;lock(true);
 try{
  $('counter').hidden=false;for(let n=5;n>0;n--){$('counter').textContent=n;await sleep(1000);}
  if(!video.videoWidth||!stream.active)throw Error('Camera stopped. Restart it and try again.');
  const c=document.createElement('canvas');c.width=video.videoWidth;c.height=video.videoHeight;
  const ctx=c.getContext('2d');ctx.save();ctx.filter=looks[$('look').value];if($('mirror').checked){ctx.translate(c.width,0);ctx.scale(-1,1);}ctx.drawImage(video,0,0,c.width,c.height);ctx.restore();
  // Draw the same full-resolution frame shown in the preview, after mirroring the camera alone.
  drawFrame(ctx,c.width,c.height,frame,props);blob=await makeJpeg(c);photoId=crypto.randomUUID();uploaded=false;file=new File([blob],'midnight-mayhem-'+photoId+'.jpg',{type:'image/jpeg'});objectURL=URL.createObjectURL(blob);$('photo').src=objectURL;$('photo').hidden=false;video.hidden=true;canvas.hidden=true;$('captureControls').hidden=true;$('result').hidden=false;$('qrArea').hidden=true;$('retry').hidden=true;$('uploadStatus').textContent='Photo ready.';message('Photo captured. Save it before the next group.');
  if(auth?.currentUser)await upload();else $('uploadStatus').textContent='Save this picture directly, or sign in under Booth setup and upload it to get a QR code.';
 }catch(e){message(e.message||'Capture failed. Try again.');}
 finally{$('counter').hidden=true;lock(false);}
};
async function upload(){
 if(!blob||uploading)return;uploading=true;$('retry').hidden=true;$('again').disabled=true;
 try{
  if(!auth?.currentUser||!storage)throw Error('Sign in under Booth setup to enable QR sharing.');
  $('uploadStatus').textContent='Uploading your photo…';const path=folder+photoId+'.jpg',ref=sdk.ref(storage,path);
  if(!uploaded){await sdk.uploadBytes(ref,blob,{contentType:'image/jpeg',contentDisposition:'inline; filename="'+file.name+'"'});uploaded=true;}
  const link=guestPhotoLink(await sdk.getDownloadURL(ref),photoId,location.origin);
  const qr=qrcode(0,'M');qr.addData(link);qr.make();$('qr').innerHTML=qr.createSvgTag({cellSize:4,margin:4,scalable:true});$('qr').firstElementChild.setAttribute('aria-label','Scan to save this photo');$('qr').firstElementChild.setAttribute('role','img');$('photoLink').href=link;$('qrArea').hidden=false;$('uploadStatus').textContent='Scan the QR code with your phone to save the photo.';message('Photo saved to the NYE folder. Ready for QR sharing.');
 }catch(e){$('uploadStatus').textContent='QR upload unavailable: '+(e.code||e.message)+'. You can still save the photo.';$('retry').hidden=false;}finally{uploading=false;$('again').disabled=false;}
}
$('retry').onclick=upload;
$('save').onclick=async()=>{if(!file)return;try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return;}}catch(e){if(e.name==='AbortError')return;}const a=document.createElement('a');a.href=objectURL;a.download=file.name;a.click();};
$('again').onclick=()=>{if(uploading)return;if(objectURL)URL.revokeObjectURL(objectURL);blob=file=objectURL=null;photoId='';$('photo').hidden=true;$('photo').removeAttribute('src');$('result').hidden=true;$('qr').replaceChildren();$('photoLink').removeAttribute('href');$('captureControls').hidden=false;video.hidden=!stream?.active;canvas.hidden=false;$('placeholder').hidden=!!stream?.active;chooseFrame('midnight');$('look').value='natural';applyLook();message('Ready for the next guests.');lock(false);};
$('settings').onclick=()=>$('setup').showModal();$('closeSetup').onclick=()=>$('setup').close();
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{message('Use the browser’s full-screen option.');}};
async function connect(){
 try{
  const config={apiKey:'AIzaSyBdKE0U59ploEifLhrCCuT-lXHqIwhxq3E',appId:'1:705808519969:web:3eaf1c9b980ae0b64fa460',authDomain:'palermo-christmas-games-2026.firebaseapp.com',projectId:'palermo-christmas-games-2026',storageBucket:bucket,messagingSenderId:'705808519969'};
  const [app,a,s]=await Promise.all([import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),import('https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js')]);
  const cloud=app.initializeApp(config,'nye-photo-booth');auth=a.getAuth(cloud);storage=s.getStorage(cloud);sdk={...a,...s};await a.setPersistence(auth,a.browserSessionPersistence);a.onAuthStateChanged(auth,refreshAuth);
 }catch(e){refreshAuth();}
}
$('login').onsubmit=async e=>{e.preventDefault();if(!sdk)return;$('signIn').disabled=true;try{await sdk.signInWithEmailAndPassword(auth,$('email').value,$('password').value);$('password').value='';$('setup').close();if(blob&&!uploaded)await upload();}catch(e){$('cloudStatus').textContent='Sign-in failed: '+(e.code||e.message);}finally{$('signIn').disabled=!!auth?.currentUser;}};
$('logout').onclick=async()=>{if(auth)await sdk.signOut(auth);};
window.addEventListener('pagehide',()=>{stopCamera();if(objectURL)URL.revokeObjectURL(objectURL);});
connect();
