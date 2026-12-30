// The Shivling in the inner room: a polished lingam in its base of dark stone, with the brass snake round it, carved in
// scripts/realism/build-linga.py. Water drips on it all day, so it is wet down its sides, in the basin and along the channel.
import * as THREE from 'three';
import table from '../assets/real/linga.json' with { type: 'json' };
import { carving, polished, relieved, about } from './stone.js';
import { extend } from '../shared.js';
import { build } from '../performance.js';
import { sites, shrine } from './plan.js';

let buffer = null, relief = null, stone = null, brass = null;
export function useLinga(data) { buffer = data.linga; relief = data.lingaRelief; }
export const lingaShape = part => carving(table[build.lite ? 'far' : 'near'][part], buffer);
/** All in metres from the middle of the room's floor: where the drops land, */
export const CROWN = table.crown;
/** how far from the axis its side is at that height (the two formulas of build-linga.py), and the floor of the basin round it, */
export const girth = y => { const w = .150 - .005 * Math.min(1.2, Math.max(0, (.562 - y) / .28)) ** 2, s = Math.max(0, (y - .562) / (CROWN - .562)); return w * Math.sqrt(Math.max(0, 1 - s ** 2.4)); }, BASIN = .311;
/** how a string of marigolds lies round the lingam, */
export const MALA = Array.from({ length: 30 }, (_, i) => { const a = i / 30 * Math.PI * 2, r = .1695 + .004 * Math.sin(i * 5.1); return [Math.sin(a) * r, .432 - .042 * Math.cos(a) + .003 * Math.sin(i * 3.7), Math.cos(a) * r]; });
/** and where single flowers have been put down in the basin. */
export const OFFERED = Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, r = .292 + .062 * ((i * .618) % 1); return [Math.sin(a) * r, .330, Math.cos(a) * r]; });
/** The two oil lamps in the corners, and how well they burn. */
export const FLAMES = [-1, 1].map(s => [s * .82, .655, -.75]);
export const lingaLight = { uFlame: { value: 1 }, uPoured: { value: 1 } };

// In a dark room a polished stone shows two things: the bright door, upright and bent by its curve, and a spark for each lamp.
const turn = sites.mandir.angle, C = Math.cos(turn).toFixed(5), S = Math.sin(turn).toFixed(5), DOOR = shrine.door.toFixed(3), WALL = (shrine.room - .13).toFixed(3);
const roomLight = (dark, open) => `{vec3 n1=inverseTransformDirection(normal,viewMatrix),e1=inverseTransformDirection(geometryViewDir,viewMatrix);mat3 toRoom=mat3(${C},0.,${S},0.,1.,0.,-(${S}),0.,${C});vec3 N=toRoom*n1,E=toRoom*e1,R=reflect(-E,N);
  float far=(${WALL}-vHere.z)/max(R.z,.03);vec2 hit=vHere.xy+R.xy*far;float soft=.02+roughnessFactor*.34*far,door=smoothstep(-.02,.10,R.z)*smoothstep(${DOOR}+soft,${DOOR}-soft,abs(hit.x))*smoothstep(1.86+soft,1.86-soft,hit.y)*smoothstep(-soft,soft,hit.y+.05);
  float facing=max(0.,dot(N,normalize(vec3(0.,1.05,${WALL})-vHere)));reflectedLight.indirectDiffuse*=(.42+1.75*facing*facing)*${build.lite ? '.90' : '1.'};reflectedLight.indirectSpecular*=mix(${dark},${open},door);          // what light there is comes in at the door
  for(int i=0;i<2;i++){vec3 way=vec3(i==0?${FLAMES[0][0]}:${FLAMES[1][0]},${FLAMES[0][1]},${FLAMES[0][2]})-vHere;float d2=dot(way,way);vec3 l=way/sqrt(d2),h=normalize(l+E);float nl=max(0.,dot(N,l)),a2=pow(max(roughnessFactor,.16),4.),nh=max(0.,dot(N,h)),q=nh*nh*(a2-1.)+1.;
   vec3 flame=vec3(1.,.56,.24)*uFlame*nl/d2*smoothstep(.05,.6,cut.b);reflectedLight.directDiffuse+=flame*.20*diffuseColor.rgb*(1.-metalnessFactor);reflectedLight.directSpecular+=flame*.055*min(a2/(3.1416*q*q),40.)*(material.specularColor+(1.-material.specularColor)*pow(1.-max(0.,dot(l,h)),5.));}}`;
const lit = (material, dark, open) => extend(material, `room ${dark} ${open}`, lingaLight, shader => { if (!shader.fragmentShader.includes('uniform float uFlame;')) shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFlame;'); shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', `${roomLight(dark, open)}\n#include <aomap_fragment>`); });

/** Hands have rubbed the crown and the near side of the lip, water the way it takes; three lines of ash and a red mark are drawn on the front. */
export const lingaStone = () => stone ??= lit(polished('linga', relief, {
  uniforms: lingaLight,
  start: 'float r0=length(vHere.xz),a0=atan(vHere.x,vHere.z),pillar=step(r0,.1535)*step(.319,vHere.y);',
  touch: `.26*smoothstep(.276,.262,vHere.y)+.75*${about([0, .80, .02], [.13, .13, .13])}+.55*${about([0, .62, .15], [.13, .10, .07])}+smoothstep(.268,.292,vHere.y)*(.9*exp(-pow((r0-.400)/.022,2.))*smoothstep(-.12,.22,vHere.z)*step(r0,.45)+smoothstep(-.24,-.42,vHere.x)*exp(-pow(vHere.z/.075,2.))+.45*exp(-pow((r0-.30)/.09,2.)))`,
  paint: `even=pillar;hollow*=1.-pillar;
        float run=vnoise(vec2(a0*2.6+3.,vHere.y*1.1))*.62+vnoise(vec2(a0*8.+vnoise(vec2(a0*4.,vHere.y*7.))*.8,vHere.y*.7))*.38,down=smoothstep(.31,.78,vHere.y);
        float basin=(1.-pillar)*smoothstep(.3215,.3165,vHere.y)*step(.289,vHere.y)*step(r0,.75),puddle=basin*smoothstep(.36,.56,vnoise(vHere.xz*8.+2.)*.7+vnoise(vHere.xz*21.)*.3+.30*exp(-pow(vHere.z/.09,2.))*smoothstep(.05,-.25,vHere.x));
        film=uPoured*max(pillar*smoothstep(.62-.40*down*down,.72-.34*down*down,run),puddle);
        float shore=4.*film*(1.-film)*(1.-pillar);body=mix(body,vec3(.120,.113,.098)*(.7+.6*speck),.20*shore);body*=1.-.30*film;
        float across=a0*.150,high=vHere.y-.547-.16*across*across+.0016*sin(across*61.),strip=high/.0245,row=floor(strip+.5),wide=.0062+.0012*sin(across*47.+row*2.)-.022*max(0.,abs(across)-.066);
        float ash=step(abs(row),1.5)*pillar*step(0.,vHere.z)*smoothstep(.0016,-.0010,abs(strip-row)*.0245-wide+(vnoise(vec2(across*260.,vHere.y*900.))-.5)*.0034)*(.62+.50*vnoise(vec2(across*90.+row*7.,vHere.y*1500.)));
        ash*=1.-.45*film*smoothstep(.018,.060,abs(across));body=mix(body,vec3(.50,.48,.44),clamp(ash,0.,.93));
        float mark=pillar*step(0.,vHere.z)*smoothstep(.0015,-.0015,length(vec2(across,(vHere.y-.548)*.80))-.0125+(vnoise(flat1*170.)-.5)*.0036);body=mix(body,vec3(.36,.009,.004)*(.75+.5*speck),mark);
        powder=max(clamp(ash,0.,1.),mark);film*=1.-powder;`,
}), '.16', '1.9');
/** Old brass: bright where it is handled, brown in the scales. */
export const lingaBrass = () => { if (brass) return brass;
  const m = relieved(new THREE.MeshStandardMaterial({ roughness: 1, metalness: .92 }), 'naga', relief); m.userData.afar = new THREE.Color(.42, .27, .09);
  extend(m, 'naga', {}, shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', 'float old=1.-smoothstep(.30,.86,cut.b);diffuseColor.rgb=mix(vec3(.60,.37,.125),vec3(.115,.066,.028),old*.85);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.27,.62,old);'); });
  return brass = lit(m, '.42', '1.5');
};
