const test=require('node:test'),assert=require('node:assert/strict');
test('realistic prop corners stay outside the central group photo in landscape and portrait',async()=>{
 const {propLayout}=await import('./photo-booth/frames.js');
 for(const [w,h] of [[1920,1080],[1280,960],[1080,1920]]){
  const corners=propLayout(w,h,1672,941,'midnight');assert.equal(corners.length,4);
  for(const p of corners){assert.ok(p.dx+p.dw<=w*.18+1||p.dx>=w*.82-1);assert.ok(p.dy+p.dh<=h*.24+1||p.dy>=h*.76-1);}
  assert.equal(propLayout(w,h,1672,941,'lights').length,2);assert.equal(propLayout(w,h,1672,941,'toast').length,2);assert.equal(propLayout(w,h,1672,941,'clean').length,0);assert.equal(propLayout(w,h,1672,941,'none').length,0);
 }
});
test('photo QR round trip stays in the approved NYE folder and rejects other buckets and paths',async()=>{
 const {guestPhotoLink,parseGuestPhoto,bucket,folder}=await import('./photo-booth/photo-link.js');
 const id='c8dfbb68-0dcc-41ae-9123-07e123456abc',token='fae22cde-85a7-4db4-b1fb-57f123456abc',origin='https://midnight-madness-2026.web.app';
 const base='https://firebasestorage.googleapis.com/v0/b/'+bucket+'/o/';
 const download=base+encodeURIComponent(folder+id+'.jpg')+'?alt=media&token='+token;
 const link=guestPhotoLink(download,id,origin);assert.equal(new URL(link).origin,origin);assert.equal(new URL(link).pathname,'/photo-booth/photo.html');
 const parsed=parseGuestPhoto(new URL(link).hash);assert.equal(parsed.url,download);assert.match(parsed.name,/^midnight-mayhem-/);
 assert.throws(()=>guestPhotoLink(download.replace('nye-2026','2026'),id,origin));assert.throws(()=>guestPhotoLink(download.replace(bucket,'other-bucket'),id,origin));assert.equal(parseGuestPhoto('#bad/token'),null);assert.equal(parseGuestPhoto('#'+id+'/'+token+'/extra'),null);
});
