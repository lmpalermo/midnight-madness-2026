import {parseGuestPhoto} from './photo-link.js?v=1';
const img=document.querySelector('#memory'), button=document.querySelector('#share');
const instructions=document.querySelector('#instructions'), status=document.querySelector('#status');
const photo=parseGuestPhoto(location.hash);
let shareFile=null;
if(!photo){
  document.querySelector('main > p').textContent='This photo link is incomplete.';
  status.textContent='Scan the QR code at the photo booth again.';
}else{
  img.onload=()=>{img.hidden=false;instructions.hidden=false;status.textContent='';};
  img.onerror=()=>{img.hidden=true;instructions.hidden=true;button.hidden=true;status.textContent='This photo could not be loaded. Ask the booth operator for a new QR code.';};
  img.src=photo.url;
  // Preload the image before pressing Share so native sharing has user activation.
  if(typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
    fetch(photo.url,{credentials:'omit',referrerPolicy:'no-referrer'})
      .then(r=>{if(!r.ok)throw new Error('Photo unavailable');return r.blob();})
      .then(blob=>{
        if(!blob.size||!blob.type.startsWith('image/'))throw new Error('Not an image');
        const file=new File([blob],photo.name,{type:'image/jpeg'});
        if(navigator.canShare({files:[file]})){shareFile=file;button.hidden=false;}
      }).catch(()=>{/* Long-pressing the displayed image still works without file sharing. */});
  }
  button.onclick=async()=>{
    if(!shareFile)return;
    try{await navigator.share({files:[shareFile]});}
    catch(error){if(error.name!=='AbortError')status.textContent='Press and hold the photo and choose Save Image instead.';}
  };
}
