// The source photograph overlay is split into its four corner clusters. Scaling
// those individually keeps the middle of every camera aspect ratio unobstructed.
export const frames=[['midnight','Midnight Mayhem'],['lights','Golden lights'],['toast','Midnight toast'],['clean','Gold signature'],['none','No frame']];
export const looks={natural:'none',warm:'sepia(0.12) saturate(1.12) brightness(1.05)',silver:'grayscale(1) contrast(1.05)'};
export function propLayout(w,h,iw,ih,choice){
 const top=choice==='midnight'||choice==='lights',bottom=choice==='midnight'||choice==='toast';
 const result=[];
 function corner(left,isTop,sw,sh,maxW,maxH){
  const sx=left?0:iw-sw,sy=isTop?0:ih-sh,k=Math.min(w*maxW/sw,h*maxH/sh);
  const dw=sw*k,dh=sh*k;
  result.push({sx,sy,sw,sh,dx:left?0:w-dw,dy:isTop?0:h-dh,dw,dh});
 }
 if(top){corner(true,true,iw*.25,ih*.4,.18,.23);corner(false,true,iw*.25,ih*.4,.18,.23);}
 if(bottom){corner(true,false,iw*.145,ih*.43,.14,.24);corner(false,false,iw*.205,ih*.36,.14,.24);}
 return result;
}
export function drawFrame(ctx,w,h,choice,img){
 if(choice==='none')return;
 if(img?.naturalWidth)for(const p of propLayout(w,h,img.naturalWidth,img.naturalHeight,choice))ctx.drawImage(img,p.sx,p.sy,p.sw,p.sh,p.dx,p.dy,p.dw,p.dh);
 const u=Math.min(w,h);ctx.save();ctx.strokeStyle='#d9bb78';ctx.lineWidth=Math.max(1,u*.003);
 const edge=u*.009;ctx.strokeRect(edge,edge,w-2*edge,h-2*edge);
 const size=Math.max(10,Math.min(u*.027,w*.023));ctx.font='600 '+size+'px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';
 const text='THE BRUSKI’S  ·  MIDNIGHT MAYHEM  ·  2027';
 const tw=ctx.measureText(text).width;const bh=size*1.8;
 ctx.fillStyle='rgba(12,12,14,.82)';ctx.fillRect((w-tw-size*2)/2,h-bh-edge,tw+size*2,bh);
 ctx.fillStyle='#f3e5c8';ctx.fillText(text,w/2,h-bh/2-edge);ctx.restore();
}
