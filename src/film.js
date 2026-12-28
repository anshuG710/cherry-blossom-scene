import * as THREE from 'three';

// The film stock: one tone curve and one colour grade for every quality level. With the full pipeline they run once,
// in the last pass; everywhere else three.js calls the same functions at the end of each material.
//
//   uGradeLow   tint added to the shadows (rgb) and extra contrast (a)
//   uGradeHigh  tint added to the highlights (rgb) and extra saturation (a)
//   uFrame      one pixel in uv (xy), vignette strength (z), how far colour fades in the dark (w)
//
// A material without these uniforms reads zeros, and zeros change nothing.
export const gradeUniforms = {
  uGradeLow: { value: new THREE.Vector4(0, 0, 0, 0) }, uGradeHigh: { value: new THREE.Vector4(0, 0, 0, 0) }, uFrame: { value: new THREE.Vector4(0, 0, 0, 0) },
};
const filmGLSL = `
uniform vec4 uGradeLow;uniform vec4 uGradeHigh;uniform vec4 uFrame;
vec3 CustomToneMapping(vec3 color){
 // AgX with a slightly punchier print.
 vec3 c=AgXToneMapping(color);float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,1.36),0.);
 // Contrast turns around middle grey, so a grade never brightens or darkens the whole picture.
 float gamma=1.24+uGradeLow.a;c=max(pow(c,vec3(gamma))*1.16*pow(.32,-uGradeLow.a)-.004,0.);
 // Split toning: one tint for the shadows, another for the lights.
 l=dot(c,vec3(.2126,.7152,.0722));float dark=1.-smoothstep(0.,.34,l);
 c*=1.+uGradeLow.rgb*dark+uGradeHigh.rgb*smoothstep(.16,.85,l);
 // Saturation spares what is colourful already; in the dark, colour thins out as the eye's does.
 float vivid=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));l=dot(c,vec3(.2126,.7152,.0722));
 c=max(mix(vec3(l),c,1.+uGradeHigh.a*(1.-.6*vivid)),0.);
 c=mix(vec3(l)*vec3(.86,.96,1.14),c,mix(1.,smoothstep(.0,.16,l)*.55+.45,uFrame.w));
 if(uFrame.z>0.){vec2 q=(gl_FragCoord.xy*uFrame.xy-.5)*vec2(.92,.86);c*=1.-uFrame.z*smoothstep(.12,.62,dot(q,q)*1.9);}
 return c;
}
// Half a step of noise before the picture is cut down to eight bits: clear skies and mist stay free of bands.
vec3 filmDither(){float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),m=fract(52.9829189*fract(dot(gl_FragCoord.yx+17.3,vec2(.06711056,.00583715))));return vec3((n+m-1.)/255.);}
`;
const chunks = THREE.ShaderChunk;
if (!chunks.tonemapping_pars_fragment.includes('uGradeLow')) {
  chunks.tonemapping_pars_fragment = chunks.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/, '') + filmGLSL;
  chunks.colorspace_fragment += '\n#if defined( TONE_MAPPING )\ngl_FragColor.rgb+=filmDither();\n#endif\n';
}
/** The tone curve on its own, for a pass that runs it by hand. */
export const filmCurve = () => chunks.tonemapping_pars_fragment.replace('uniform float toneMappingExposure;', '').replace(/#ifndef saturate[\s\S]*?#endif/, '#define saturate( a ) clamp( a, 0.0, 1.0 )');

// How each hour and each weather is printed: shadows and highlights as [red, green, blue], then contrast and saturation.
export const GRADES = {
  golden: { low: [-.10, .02, .16], high: [.075, .012, -.085], contrast: .09, saturation: .16 },     // teal shadows under honey light
  noon: { low: [-.06, .0, .12], high: [.02, .008, -.02], contrast: .12, saturation: .18 },          // crisp and clean
  sunset: { low: [-.02, -.05, .17], high: [.11, .0, -.07], contrast: .10, saturation: .14 },        // violet shadows, copper light
  dusk: { low: [-.12, -.02, .22], high: [.06, -.01, .05], contrast: .06, saturation: .10 },         // the blue hour
  night: { low: [-.14, .0, .24], high: [.07, .02, -.05], contrast: .10, saturation: .06 },          // moonlight, with lamps kept warm
  rain: { low: [-.08, .02, .09], high: [-.03, .0, .03], contrast: .07, saturation: -.04 },          // cool and quiet
  mist: { low: [-.04, .01, .09], high: [.045, .015, -.03], contrast: .08, saturation: .08 },        // mother-of-pearl: cool shade, warm light
};
/** Blend grades by weight, [name, share] each, into the shared uniforms. */
export function setGrade(shares) {
  const low = gradeUniforms.uGradeLow.value.set(0, 0, 0, 0), high = gradeUniforms.uGradeHigh.value.set(0, 0, 0, 0);
  for (const [name, share] of shares) {
    const g = GRADES[name]; if (!g || !share) continue;
    low.x += g.low[0] * share; low.y += g.low[1] * share; low.z += g.low[2] * share; low.w += g.contrast * share;
    high.x += g.high[0] * share; high.y += g.high[1] * share; high.z += g.high[2] * share; high.w += g.saturation * share;
  }
}
