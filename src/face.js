// A face that moves, on the one head that villagers and visitors share: the jaw, the lips, the cheeks, the brows and the eyes.
// Whoever draws a body with it (village/crowd.js, creatures.js) says in the shader where the numbers come from: vLips is jaw,
// smile, round lips and brows; vGaze where the eyes look, how full the cheeks are and how far the eyes narrow.
const { max, min, sin, PI } = Math, sm = u => { u = min(1, max(0, u)); return u * u * (3 - 2 * u); };

/** The jaw hangs from below the ears, the corners of the mouth pull back and up, cheeks fill, brows lift. */
export const MOULD = `if(position.z>.0&&position.y>1.695&&position.y<1.90&&paint.a*255.<256.){
  float x=abs(position.x),side=sign(position.x),front=smoothstep(.0,.05,position.z),lower=(1.-smoothstep(1.7765,1.7835,position.y))*smoothstep(1.700,1.735,position.y)*front*(1.-smoothstep(.045,.075,x)*.6);
  formed.y-=vLips.x*.0165*lower;formed.z-=vLips.x*.0050*lower;
  float corner=exp(-(pow(x-.024,2.)/.00016+pow(position.y-1.781,2.)/.00016))*front;formed+=corner*vec3(side*(.0045*vLips.y-.0050*vLips.z),.0050*vLips.y,-.0025*vLips.y+.002*vLips.z);
  float lips=exp(-(x*x/.00040+pow(position.y-1.780,2.)/.00012))*front;formed.z+=lips*(.0065*vLips.z-.0030*vLips.y);
  float cheek=exp(-(pow(x-.043,2.)/.00030+pow(position.y-1.797,2.)/.00045))*front;formed+=cheek*vec3(side*.004*vGaze.z,.0042*vLips.y,.0038*vLips.y+.004*vGaze.z);
  float brow=exp(-(pow(x-.034,2.)/.00050+pow(position.y-1.876,2.)/.00012))*front;formed.y+=brow*(vLips.w*.0065+vSeated.y*((.030-x)*.16+.0010));}`;
/** Paint for the front of the head, laid over `base` where there is skin. `front` says that this is the face. */
export const MOUTH = `
        // The mouth: closed it is a line between the lips; open there is dark behind it, teeth above, a tongue below.
        if(isSkin>.5&&front>.5){float jaw=vLips.x,smile=vLips.y,round=vLips.z,wide=.0225*(1.-.42*round+.20*smile),bow=mouth.x*mouth.x*(9.+16.*smile),tall=.0006+jaw*.0088+round*.0018,sunk=-.0004-tall*.72;vec2 g=vec2(mouth.x/(wide*.94),(mouth.y-bow-sunk)/tall);float hole=dot(g,g),gap=smoothstep(.02,.10,jaw+round*.35);
          vec2 l=vec2(mouth.x/(wide+.0022),(mouth.y-bow*.85-sunk)/(tall+.0072-.0012*smile));base*=mix(vec3(1.),vec3(.80,.50,.50),.78*smoothstep(1.25,.75,dot(l,l)));float line=mouth.y-bow;base*=1.-.55*(1.-gap)*smoothstep(.0020,.0004,abs(line))*smoothstep(wide+.0025,wide-.004,mouth.x);
          float inside=gap*smoothstep(1.06,.92,hole);if(inside>.0){vec3 deep=mix(vec3(.045,.012,.012),vec3(.30,.075,.070),smoothstep(.1,-.8,g.y)*.8);float top=smoothstep(.0,.10,g.y-(.50-.45*smile))*step(mouth.x,wide*.80);deep=mix(deep,vec3(.68,.64,.56),top*smoothstep(.10,.28,jaw+smile*.3));base=mix(base,deep,inside);}
          base*=1.-.16*abs(smile)*smoothstep(.0035,.0,abs(length(vec2(mouth.x-.012,mouth.y-.010))-.0265))*step(.018,mouth.x)*step(-.004,mouth.y);}`;
/** `vMood.x` is how far the eyes are open, `vSkin` the colour of the lids. */
export const EYES = `
        // Open eyes are painted on the lids; a blink closes them for a moment.
        vec2 lid=vec2(abs(vRest.x)-.0338,vRest.y-1.8505);float open=vMood.x,near=front*step(1.832,vRest.y)*step(vRest.y,1.8685)*step(.066,vRest.z);
        if(near>.5&&open>.05){if(isHair>.5&&abs(vRest.x)<.056)base=vSkin*.86;float edge=.0084*open*(1.-pow(abs(lid.x)/.0168,2.2)),low=edge*(1.-.55*vGaze.w),inside=smoothstep(-.0006,.0006,lid.y>.0008?edge-(lid.y-.0008):low+(lid.y-.0008))*step(abs(lid.x),.0168);vec2 g=vec2(lid.x-sign(vRest.x)*vGaze.x*.0088,lid.y-.0012+vGaze.y*.0060);float iris=smoothstep(.0071,.0064,length(g)),pupil=smoothstep(.0034,.0028,length(g));vec3 eye=mix(vec3(.72,.70,.67),mix(vec3(.10,.050,.025),vec3(.012),pupil),iris);eye*=mix(.45,1.,smoothstep(.0,.0045,edge-(lid.y-.0008)));eye+=vec3(.7)*smoothstep(.0016,.0008,length(g-vec2(.0022*sign(vRest.x),.0026)));base=mix(base,eye,inside);wetEye=inside;float lashes=smoothstep(.0022,.0008,abs(lid.y-.0008-edge))*step(abs(lid.x),.0180);base=mix(base,vec3(.018,.013,.011),lashes*.85*(1.-inside*.3));}`;

/** Chewing, `since` seconds after the bite and for `long` seconds, with a swallow at the end; returns how far the head dips for that. `a` is any face: jaw, cheek, press, swallow and luck. */
export function chewing(a, since, long, pace = 8.4) { const c = max(0, min(1, since / .25)) * (1 - sm((since - long + .5) / .5)); a.jaw = max(a.jaw, c * (.13 + .17 * max(0, sin(since * pace + a.luck * 5)) ** 1.3)); a.cheek = max(a.cheek, c * .55); a.press = max(a.press, c * .5); if (since > long - .35 && since < long + .1) { a.swallow = 1; return sin((since - long + .35) / .45 * PI); } return 0; }
