export const bucket='palermo-christmas-games-2026.firebasestorage.app';
export const folder='photo-booth/nye-2026/';
const idPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const tokenPattern=/^[a-z0-9_-]{20,120}$/i;
const base='https://firebasestorage.googleapis.com/v0/b/'+bucket+'/o/';
export function guestPhotoLink(downloadURL,id,origin){
 const url=new URL(downloadURL),expected=new URL(base+encodeURIComponent(folder+id+'.jpg'));
 const token=url.searchParams.get('token');
 if(!idPattern.test(id)||!tokenPattern.test(token||'')||url.origin!==expected.origin||decodeURIComponent(url.pathname)!==decodeURIComponent(expected.pathname))throw Error('Could not verify the photo sharing link.');
 const page=new URL('/photo-booth/photo.html',origin);page.hash=id+'/'+token;return page.href;
}
export function parseGuestPhoto(hash){
 const [id,token,...extra]=hash.replace(/^#/,'').split('/');
 if(extra.length||!idPattern.test(id||'')||!tokenPattern.test(token||''))return null;
 const url=new URL(base+encodeURIComponent(folder+id+'.jpg'));url.searchParams.set('alt','media');url.searchParams.set('token',token);
 return {url:url.href,name:'midnight-mayhem-'+id+'.jpg'};
}
