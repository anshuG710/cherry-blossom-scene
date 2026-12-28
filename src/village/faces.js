// Faces. The lips follow the beats of the line that is being said, the brows and the corners of the mouth follow how it is
// meant, and the eyes go where the talk is: to the listener most of the time, away for a moment while somebody thinks.
import { clamp, smooth } from './random.js';
import { beatsOf, lipsAt, laughing } from './speech.js';
import { singingMouth } from './bells.js';

// What a mood does to a face: corners of the mouth, brows up or down, inner ends of the brows up (+) or down (-), eyes wide.
const MOOD = { glad: [.75, .25, 0, 1], warm: [.6, .1, .15, .95], laugh: [1, .35, 0, .62], sad: [-.65, .1, .9, .82], worry: [-.4, .45, .8, 1.06], cross: [-.75, -.85, -1, .84], awe: [-.12, 1.15, .1, 1.2], sly: [.6, .35, -.4, .7], calm: [.14, 0, 0, 1], think: [-.05, .3, -.2, .9], ask: [.16, .75, .15, 1.04] }, REST = [0, 0, 0, 1], LIPS = { open: 0, round: 0, beat: 0 };
const SECOND = .5;                                                     // village minutes
export const newFace = luck => ({ seed: 1 + Math.floor(luck * 1e6), open: 0, round: 0, smile: 0, lift: 0, tilt: 0, wide: 1, gx: 0, gy: 0, tx: 0, ty: 0, away: false, look: luck, nodAt: -9, beat: 0, sound: false, feel: '', sec: 0, t: 0, yaw: 0, dip: 0, lean: 0, g: 0, hands: null, idle: 0, said: null, heard: null });
const roll = F => { F.seed = (F.seed * 48271) % 2147483647; return F.seed / 2147483647; };

/** Is this person saying something at this very moment? Seconds into the line, or -1. */
export const inLine = (w, p) => p.say && w.t >= p.say.from && w.t < p.say.until ? (w.t - p.say.from) / SECOND : -1;
/** One moment of a face. `mate` is whom they are talking to (an actor, or the visitor), `see` and `drop` the way to that person's eyes. */
export function express(a, w, clock, dt, mate, see, drop) {
  const F = a.face, p = a.p, s = p.say, fast = dt > 0 && (w.t - F.t) / dt > 3; F.t = w.t; const sec = fast ? -1 : inLine(w, p), on = sec >= 0, line = on ? beatsOf(s.text) : null; F.sound = on; F.sec = sec; if (on) lipsAt(line, sec * (s.tongue ?? 1), LIPS); else LIPS.open = LIPS.round = LIPS.beat = 0;
  // A laugh comes at the end of the line, and it is catching.
  const o = mate?.p?.say, late = s && !fast ? (w.t - s.until) / SECOND : -1, other = o && !fast ? (w.t - o.until) / SECOND : -1; let ha = 0; if (s?.feel === 'laugh' && late >= 0 && late < 1.3) ha = laughing(late / 1.3); if (o?.feel === 'laugh' && other > .15 && other < 1.3 && p.mood > .5) ha = Math.max(ha, .7 * laughing((other - .15) / 1.15)); F.ha = ha;
  let open = Math.max(LIPS.open, ha * .85, F.feel === 'awe' && !on ? .22 : 0), round = LIPS.round; if (p.doing && ['singing', 'madal', 'jhyali'].includes(p.pose)) { open = Math.max(open, singingMouth(clock, p.pose === 'madal') * .9); round = .5; } if (p.wail) open = 1;
  const quick = 1 - Math.exp(-dt * 26), slow = 1 - Math.exp(-dt * 5.5); F.open += (open - F.open) * quick; F.round += (round - F.round) * quick; F.beat += (LIPS.beat - F.beat) * (1 - Math.exp(-dt * 14));
  // How it is meant, how it is taken, and how they feel when nobody is talking.
  const mine = on || late >= 0 && late < 1.8 ? MOOD[s.feel] : null, theirs = !mine && o && w.t >= o.from + .5 && other < 1.4 ? MOOD[o.feel] : null, k = mine ? 1 : theirs ? (o.feel === 'cross' ? .8 : .6) : 1, M = mine ?? theirs ?? REST, base = clamp((p.mood - .58) * .5, -.3, .22) - p.sick * .5; F.feel = mine ? s.feel : theirs ? o.feel : '';
  F.smile += (base + M[0] * k - F.smile) * slow; F.lift += (M[1] * k + F.beat * .35 - F.lift) * slow; F.tilt += (M[2] * k + p.sick * .5 - F.tilt) * slow; F.wide += (1 + (M[3] - 1) * k - F.wide) * slow;
  // Where the eyes go. A listener looks at whoever speaks; a speaker looks away to find the words and comes back to be understood.
  F.look -= dt; if (F.look < 0) { const talk = !!mate, think = on && s.feel === 'think'; F.away = !talk || roll(F) < (think ? .75 : on ? .34 : .13); F.look = F.away ? talk ? .35 + roll(F) * .8 : .7 + roll(F) * 2.6 : .9 + roll(F) * 2.4; if (F.away) { F.tx = (roll(F) * 2 - 1) * (talk ? .8 : .9); F.ty = think ? -.8 : (roll(F) * 2 - 1) * .5; } else { F.tx = (roll(F) - .5) * .16; F.ty = (roll(F) - .5) * .12; } }
  if (on && s !== F.said) { F.said = s; F.nodAt = -9; } if (theirs !== null && o !== F.heard && other > -.25) { F.heard = o; if (roll(F) < .7 && o.feel !== 'cross') F.nodAt = clock + roll(F) * .25; } else if (mate && !on && o && other < 0 && clock - F.nodAt > 2.4 && roll(F) < dt * .35) F.nodAt = clock;
  const u = (clock - F.nodAt) / .85, nod = u > 0 && u < 1 ? Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u) * .2 : 0;
  // The head turns most of the way, the eyes do the rest, and they arrive first.
  const near = mate && Math.abs(see) < 1.9 ? 1 : 0, yaw = near ? clamp(see, -1.15, 1.15) * .82 - (F.away ? F.tx * .16 : 0) : 0, go = 1 - Math.exp(-dt * 6.5); F.hold = (F.hold ?? 0) + (near - (F.hold ?? 0)) * (1 - Math.exp(-dt * 5)); F.yaw += (yaw - F.yaw) * go; const want = near ? clamp(drop, -.55, .55) * .75 : 0; F.dip += (want - F.dip) * go; const left = near ? clamp((see - F.yaw) / .55, -1, 1) : 0, down = near ? clamp((drop - F.dip) / .5, -.7, .7) : 0, eye = 1 - Math.exp(-dt * 22); F.gx += (clamp(left + F.tx * (F.away ? 1 : .5), -1, 1) - F.gx) * eye; F.gy += (clamp(down + F.ty, -1, 1) - F.gy) * eye;
  F.nod = nod + F.beat * .07 * (on ? 1 : 0) + (F.feel === 'sad' ? .13 : F.feel === 'think' && on ? -.10 : F.feel === 'awe' ? -.05 : 0) - ha * .16; F.lean += ((F.feel === 'ask' ? .13 : F.feel === 'worry' || F.feel === 'warm' ? .07 : F.feel === 'sly' ? -.10 : 0) * (a.luck > .5 ? 1 : -1) - F.lean) * slow; F.shake = on && (s.hands === 'no' || s.hands === 'shrug' && s.feel === 'cross') ? Math.sin(clock * 8.5) * .15 * smooth(0, .3, sec) : 0; return F;
}
/** Hand the face over to the graphics card: two texels behind the colours of the body. */
export function paint(data, at, F, lids) { data[at] = F.open; data[at + 1] = clamp(F.smile, -1, 1.1); data[at + 2] = F.gx; data[at + 3] = F.gy; data[at + 4] = F.round; data[at + 5] = F.lift; data[at + 6] = F.tilt; data[at + 7] = lids; }

// ── In the shader ────────────────────────────────────────────────────────────
/** Moves brows, chin and cheeks before the body is bent. `L` is where the looks begin. */
export const FACE_SHAPE = L => `vec3 face=vec3(0.);if(position.y>1.69&&position.y<1.90&&position.z>.02){vec4 f6=texelFetch(uBones,ivec2(${L + 6},row),0),f7=texelFetch(uBones,ivec2(${L + 7},row),0);float side=abs(position.x),kind=paint.a*255.;
  if(kind>=180.&&position.z>.078&&position.y>1.8675&&position.y<1.8865&&side<.0585)face.y+=f7.y*.0062-f7.z*(side-.030)*.22+f7.z*.0012;
  float chin=smoothstep(1.7785,1.7660,position.y)*smoothstep(1.695,1.735,position.y)*smoothstep(.02,.07,position.z);face.y-=f6.x*.0105*chin;face.z-=f6.x*.0020*chin;
  float cheek=exp(-(pow((side-.036)/.016,2.)+pow((position.y-1.802)/.013,2.)))*smoothstep(.05,.08,position.z)*max(f6.y,0.);face.z+=cheek*.0032;face.y+=cheek*.0022;}`;
/** Lips, teeth and tongue, drawn on the skin. Replaces the closed line of a mouth. */
export const FACE_MOUTH = L => `if(isSkin>.5&&front>.5&&vRest.y<1.805){vec4 f6=texelFetch(uBones,ivec2(${L + 6},int(vSeat.y+.5)),0),f7=texelFetch(uBones,ivec2(${L + 7},int(vSeat.y+.5)),0);float o=f6.x,s=f6.y,wide=.0212*(1.+.16*max(s,0.))*(1.-.40*f7.x*smoothstep(.05,.4,o)),u=min(mouth.x/wide,1.),arc=sqrt(max(0.,1.-u*u)),curve=mouth.x*mouth.x*(5.+13.*s)-.0009*max(s,0.),top=curve+o*.0030*arc,low=curve-o*.0135*arc*arc,off=mouth.y>top?mouth.y-top:low-mouth.y;off=max(off,0.);
  float fuzz=.0007+fine*.25,lips=smoothstep(.0074+fuzz,.0050,off/max(arc,.16))*smoothstep(wide+.0016,wide-.0022,mouth.x);base*=mix(vec3(1.),vec3(.80,.50,.50),.78*lips);
  float shut=smoothstep(.0019+fuzz*.5,.0004,abs(mouth.y-curve))*smoothstep(wide+.003,wide-.004,mouth.x)*(1.-smoothstep(.05,.2,o));base*=1.-.55*shut;float dimple=smoothstep(.0045,.0010,length(mouth-vec2(wide+.0016,curve)))*smoothstep(.25,.9,abs(s));base*=1.-.30*dimple;
  float in1=smoothstep(-fuzz,fuzz,top-mouth.y)*smoothstep(-fuzz,fuzz,mouth.y-low)*smoothstep(wide,wide-.0012,mouth.x)*smoothstep(.04,.16,o);vec3 cave=mix(vec3(.050,.010,.009),vec3(.30,.075,.065),smoothstep(.0052,.0022,length((vec2(mouth.x,mouth.y-low-.0005))/vec2(1.9,1.)))*smoothstep(.3,.8,o));float teeth=smoothstep(.0040,.0032,top-mouth.y)*smoothstep(wide*.86,wide*.70,mouth.x)*smoothstep(.18,.42,o);cave=mix(cave,vec3(.62,.58,.51),teeth);base=mix(base,cave,in1);}`;
