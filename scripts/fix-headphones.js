// Closes the see-through notch between the headphone yoke and the cup, and the ragged inner edge of the band (front view).
// in: denim/rive_crop/denim_front_headphones.png  out: argv[2] (same size; used through render.js --skin)
const sharp=require('sharp');const out=process.argv[2];
(async()=>{const{data:d,info:{width:w,height:h}}=await sharp('character/layers/costume/denim/rive_crop/denim_front_headphones.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
const solid=new Uint8Array(w*h),want=new Uint8Array(w*h);
const inner=x=>x>150&&x<778;
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(d[i*4+3]<250)continue;const grey=inner(x)&&y>60&&y<236&&d[i*4]-d[i*4+2]<26&&Math.hypot((x-464)/300,(y-236)/190)<1.0;solid[i]=grey?0:1;if(grey)want[i]=1}
// notch polygons
const P=[[100,205],[171,215],[171,240],[170,262],[167,282],[164,300],[120,300]];
for(const pts of[P,P.map(([x,y])=>[928-x,y])])for(let y=200;y<=300;y++)for(let x=0;x<w;x++){let c=0;for(let a=0,b=pts.length-1;a<pts.length;b=a++){const[x1,y1]=pts[a],[x2,y2]=pts[b];if((y1>y)!==(y2>y)&&x<(x2-x1)*(y-y1)/(y2-y1)+x1)c=!c}if(c&&!solid[y*w+x])want[y*w+x]=1}
// small holes in the band edge
for(let y=60;y<236;y++)for(let x=150;x<778;x++){const i=y*w+x;if(solid[i]||want[i])continue;let up=0,dn=0;for(let t=1;t<14;t++){if(d[((y-t)*w+x)*4+3]>200)up=1;if(d[((y+t)*w+x)*4+3]>200)dn=1}if(up&&dn)want[i]=1}
let n=1;while(n){n=0;const s=solid.slice();for(let i=w;i<w*(h-1);i++){if(!want[i]||solid[i])continue;let c=0,r=[0,0,0];for(const j of[i-1,i+1,i-w,i+w,i-w-1,i-w+1,i+w-1,i+w+1])if(solid[j]){c++;for(let k=0;k<3;k++)r[k]+=d[j*4+k]}if(c){for(let k=0;k<3;k++)d[i*4+k]=r[k]/c+(Math.random()-.5)*5;d[i*4+3]=255;s[i]=1;n++}}solid.set(s)}
await sharp(d,{raw:{width:w,height:h,channels:4}}).png().toFile(out)})()
