import { terraces, paddies, offBund, PADDY_BLOCK } from './village/plan.js';
// The shape of the walkable valley. Everything that stands on it, and the shaders in shared.js, agree on these curves.
export const riverX = z => 5 + 6*Math.sin(z*.031+.4)+2.2*Math.sin(z*.081);
export const riverWidth = z => 3.6 + 1.5*(Math.sin(z*.024+1)+1);
/** How far the river drifts sideways per metre downstream. */
export const riverSlope = z => .186*Math.cos(z*.031+.4)+.1782*Math.cos(z*.081);
const noise = (x,z) => Math.sin(x*.21+Math.sin(z*.13))*Math.cos(z*.19)+.45*Math.sin(x*.63+z*.37)+.18*Math.cos(x*1.4-z*.87);
/** The valley floor as the river left it. */
export function wildGround(x,z) {
  const bank=Math.abs(x-riverX(z))-riverWidth(z);
  return .22 + Math.min(1,Math.max(0,bank)*.35) * (1.25 + noise(x,z)*.52 + Math.max(0,-z-22)*.033);
}

// ── What people made of it ───────────────────────────────────────────────────
// Buildings, paddies and the plaza stand on cut-and-filled ground. The difference to the wild floor is kept as one map
// over the ground plan (x -64..64, z -76..52); shared.js hands the same numbers to the shaders, so a blade of grass, a
// villager's foot and a house wall all agree on where the ground is.
export const SHAPED = { size: 512, span: 128, x: -64, z: -76 };
const smoothly = t => { t = Math.min(1, Math.max(0, t)); return t*t*(3-2*t); };
let floor;
export const shaped = (() => {
  const {size: S, span, x: x0, z: z0} = SHAPED, map = new Float32Array(S*S), step = span/S;
  for (const t of terraces) {
    const c=Math.cos(t.angle), s=Math.sin(t.angle), hw=t.w/2, hd=t.d/2;
    // Read the ground as it is so far, a terrace may meet an earlier one.
    const at=(x,z)=>{const i=Math.floor((x-x0)/step),j=Math.floor((z-z0)/step);return wildGround(x,z)+(i<0||j<0||i>=S||j>=S?0:map[j*S+i]);};
    let level=t.level;
    if(level===undefined){let sum=0,n=0;for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const lx=a/2*hw,lz=b/2*hd;sum+=at(t.x+lx*c+lz*s,t.z-lx*s+lz*c);n++;}level=sum/n;}
    const reach=Math.hypot(hw,hd)+t.soft;
    for(let j=Math.max(1,Math.floor((t.z-reach-z0)/step));j<Math.min(S-1,(t.z+reach-z0)/step);j++)for(let i=Math.max(1,Math.floor((t.x-reach-x0)/step));i<Math.min(S-1,(t.x+reach-x0)/step);i++){
      const x=x0+(i+.5)*step,z=z0+(j+.5)*step,dx=x-t.x,dz=z-t.z,lx=Math.abs(dx*c-dz*s)-hw,lz=Math.abs(dx*s+dz*c)-hd;
      const off=Math.hypot(Math.max(0,lx),Math.max(0,lz));if(off>=t.soft)continue;
      const bank=Math.abs(x-riverX(z))-riverWidth(z),edge=smoothly(Math.min(i,j,S-1-i,S-1-j)/10);
      map[j*S+i]+=(level-wildGround(x,z)-map[j*S+i])*(1-smoothly(off/t.soft))*smoothly((bank-.4)/2.2)*edge*(1-(t.gentle??0));
    }
  }
  // Paddies are level basins behind rounded banks of earth. The coarse valley floor cannot follow those, so it keeps to
  // the ground without them, and land.js lays a finer sheet over this block.
  floor=map.slice();const [bx0,bx1,bz0,bz1]=PADDY_BLOCK;
  for(let j=Math.ceil((bz0-z0)/step);j<(bz1-z0)/step;j++)for(let i=Math.ceil((bx0-x0)/step);i<(bx1-x0)/step;i++){
    const x=x0+(i+.5)*step,z=z0+(j+.5)*step,wild=wildGround(x,z),off=paddies.map(p=>offBund(p,x,z)),home=off.findIndex(d=>d<0),base=home<0?wild+map[j*S+i]:paddies[home].level-.12;
    let h=base;paddies.forEach((p,n)=>{const d=off[n]+Math.sin(x*1.9+z*.7)*.04+Math.sin(z*2.3-x*.9)*.035,k=1-smoothly((Math.abs(d)-.14)/(d<0?.40:.66));if(k>0)h=Math.max(h,base+(p.level+.19+Math.sin(x*1.3+z*1.7)*.022+Math.sin(x*3.1-z*2.6)*.016-base)*k);});
    map[j*S+i]=h-wild;if(home>=0||h>base+.02)floor[j*S+i]=Math.min(floor[j*S+i],base-wild)-.2;
  }
  return map;
})();
/** The ground as the valley's coarse mesh draws it: without the paddy banks, and sunk out of sight beneath them. */
export const earth=(x,z)=>ground(x,z,floor);
export function ground(x,z,map=shaped) {
  const S=SHAPED.size,u=(x-SHAPED.x)/SHAPED.span*S-.5,v=(z-SHAPED.z)/SHAPED.span*S-.5,wild=wildGround(x,z);
  if(!(u>0&&v>0&&u<S-1&&v<S-1))return wild;
  const i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j,a=j*S+i;
  return wild+(map[a]*(1-s)+map[a+1]*s)*(1-t)+(map[a+S]*(1-s)+map[a+S+1]*s)*t;
}
