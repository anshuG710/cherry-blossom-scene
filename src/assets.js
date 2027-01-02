// Every scanned or baked file the scene needs. Kept apart from the modules that the Node checks import.
import * as THREE from 'three';
import skyGolden from './assets/real/sky-golden.webp';
import skyNoon from './assets/real/sky-noon.webp';
import skySunset from './assets/real/sky-sunset.webp';
import skyDusk from './assets/real/sky-dusk.webp';
import skyNight from './assets/real/sky-night.webp';
import skyRain from './assets/real/sky-rain.webp';
import skyMist from './assets/real/sky-mist.webp';
import glowGolden from './assets/real/sky-golden.bin';
import glowNoon from './assets/real/sky-noon.bin';
import glowSunset from './assets/real/sky-sunset.bin';
import glowDusk from './assets/real/sky-dusk.bin';
import glowNight from './assets/real/sky-night.bin';
import glowRain from './assets/real/sky-rain.bin';
import glowMist from './assets/real/sky-mist.bin';
import open from './assets/real/open.png';
import landHeight from './assets/real/land-height.webp';
import landNormal from './assets/real/land-normal.webp';
import landMask from './assets/real/land-mask.webp';
import blossom from './assets/real/blossom.webp';
import birds from './assets/real/birds.webp';
import cherryBin from './assets/real/cherry.bin';
import conifers from './assets/real/conifers-color.webp';
import conifersN from './assets/real/conifers-normal.webp';
import broadleaf from './assets/real/broadleaf-color.webp';
import broadleafN from './assets/real/broadleaf-normal.webp';
import rocksBin from './assets/real/rocks.bin';
import creaturesBin from './assets/real/creatures.bin';
import villageBin from './assets/real/village.bin';
import motionBin from './assets/real/motion.bin';
import propsBin from './assets/real/props.bin';
import nandiBin from './assets/real/nandi.bin';
import nandiS from './assets/real/nandi-surface.webp';
import smallNandiBin from './assets/real/lite/nandi.bin';
import smallNandiS from './assets/real/lite/nandi-surface.webp';
import lingaBin from './assets/real/linga.bin';
import lingaS from './assets/real/linga-surface.webp';
import smallLingaBin from './assets/real/lite/linga.bin';
import smallLingaS from './assets/real/lite/linga-surface.webp';
import { mornings } from './assets/real/year/index.js';
import objectsC from './assets/real/objects-color.webp';
import objectsS from './assets/real/objects-surface.webp';
import smallObjectsC from './assets/real/lite/objects-color.webp';
import smallObjectsS from './assets/real/lite/objects-surface.webp';
import rocks from './assets/real/rocks-color.webp';
import rocksN from './assets/real/rocks-normal.webp';
import bark from './assets/real/bark-color.webp';
import barkN from './assets/real/bark-normal.webp';
import meadow from './assets/real/meadow-color.webp';
import meadowN from './assets/real/meadow-normal.webp';
import turf from './assets/real/turf-color.webp';
import soil from './assets/real/soil-color.webp';
import soilN from './assets/real/soil-normal.webp';
import pebbles from './assets/real/pebbles-color.webp';
import pebblesN from './assets/real/pebbles-normal.webp';
import shingle from './assets/real/shingle-color.webp';
import shingleN from './assets/real/shingle-normal.webp';
import cliff from './assets/real/cliff-color.webp';
import cliffN from './assets/real/cliff-normal.webp';
import planks from './assets/real/planks-color.webp';
import planksN from './assets/real/planks-normal.webp';
import hinoki from './assets/real/hinoki-color.webp';
import hinokiN from './assets/real/hinoki-normal.webp';
import cladding from './assets/real/cladding-color.webp';
import claddingN from './assets/real/cladding-normal.webp';
import thatch from './assets/real/thatch-color.webp';
import thatchN from './assets/real/thatch-normal.webp';
import masonry from './assets/real/masonry-color.webp';
import masonryN from './assets/real/masonry-normal.webp';
import plaster from './assets/real/plaster-color.webp';
import plasterN from './assets/real/plaster-normal.webp';
import peel from './assets/real/peel-color.webp';
import peelN from './assets/real/peel-normal.webp';
// The phone set (scripts/realism/build-lite.py): a fifth of the download, a tenth of the graphics memory.
import smallSkyGolden from './assets/real/lite/sky-golden.webp';
import smallSkyNoon from './assets/real/lite/sky-noon.webp';
import smallSkySunset from './assets/real/lite/sky-sunset.webp';
import smallSkyDusk from './assets/real/lite/sky-dusk.webp';
import smallSkyNight from './assets/real/lite/sky-night.webp';
import smallSkyRain from './assets/real/lite/sky-rain.webp';
import smallSkyMist from './assets/real/lite/sky-mist.webp';
import smallLandNormal from './assets/real/lite/land-normal.webp';
import smallLandMask from './assets/real/lite/land-mask.webp';
import smallBlossom from './assets/real/lite/blossom.webp';
import smallSpray from './assets/real/lite/spray.webp';
import smallConifers from './assets/real/lite/conifers-color.webp';
import smallBroadleaf from './assets/real/lite/broadleaf-color.webp';
import smallRocks from './assets/real/lite/rocks-color.webp';
import smallRocksN from './assets/real/lite/rocks-normal.webp';
import smallBark from './assets/real/lite/bark-color.webp';
import smallBarkN from './assets/real/lite/bark-normal.webp';
import smallThatchN from './assets/real/lite/thatch-normal.webp';
import smallMeadowN from './assets/real/lite/meadow-normal.webp';
import smallSoilN from './assets/real/lite/soil-normal.webp';
import smallShingleN from './assets/real/lite/shingle-normal.webp';
import smallPlanksN from './assets/real/lite/planks-normal.webp';
import smallMasonryN from './assets/real/lite/masonry-normal.webp';
import smallCladdingN from './assets/real/lite/cladding-normal.webp';
import smallMeadow from './assets/real/lite/meadow-color.webp';
import smallTurf from './assets/real/lite/turf-color.webp';
import smallSoil from './assets/real/lite/soil-color.webp';
import smallPebbles from './assets/real/lite/pebbles-color.webp';
import smallShingle from './assets/real/lite/shingle-color.webp';
import smallCliff from './assets/real/lite/cliff-color.webp';
import smallPlanks from './assets/real/lite/planks-color.webp';
import smallHinoki from './assets/real/lite/hinoki-color.webp';
import smallCladding from './assets/real/lite/cladding-color.webp';
import smallThatch from './assets/real/lite/thatch-color.webp';
import smallMasonry from './assets/real/lite/masonry-color.webp';
import smallPlaster from './assets/real/lite/plaster-color.webp';
import smallPlasterN from './assets/real/lite/plaster-normal.webp';
import smallPeel from './assets/real/lite/peel-color.webp';
import smallPeelN from './assets/real/lite/peel-normal.webp';
import fabricKnit from './assets/real/fabric-knit.webp';
import fabricLinen from './assets/real/fabric-linen.webp';
import fabricDenim from './assets/real/fabric-denim.webp';
import headsBin from './assets/real/heads.bin';
import headSkin from './assets/real/heads.webp';
import hairStrands from './assets/real/hair.webp';
import { build } from './performance.js';

const skies = { golden: skyGolden, noon: skyNoon, sunset: skySunset, dusk: skyDusk, night: skyNight, rain: skyRain, mist: skyMist };
const glows = { golden: glowGolden, noon: glowNoon, sunset: glowSunset, dusk: glowDusk, night: glowNight, rain: glowRain, mist: glowMist };
const color = { blossom, birds, conifers, broadleaf, rocks, bark, meadow, turf, soil, pebbles, shingle, cliff, planks, hinoki, cladding, thatch, masonry, plaster, peel };
const normal = { conifers: conifersN, broadleaf: broadleafN, rocks: rocksN, bark: barkN, meadow: meadowN, soil: soilN, pebbles: pebblesN, shingle: shingleN, cliff: cliffN, planks: planksN, hinoki: hinokiN, cladding: claddingN, thatch: thatchN, masonry: masonryN, plaster: plasterN, peel: peelN };
const once = new Set(['blossom', 'birds', 'spray', 'conifers', 'broadleaf', 'rocks']);
const small = {
  skies: { golden: smallSkyGolden, noon: smallSkyNoon, sunset: smallSkySunset, dusk: smallSkyDusk, night: smallSkyNight, rain: smallSkyRain, mist: smallSkyMist },
  color: { blossom: smallBlossom, birds, spray: smallSpray, conifers: smallConifers, broadleaf: smallBroadleaf, rocks: smallRocks, bark: smallBark, meadow: smallMeadow, turf: smallTurf, soil: smallSoil, pebbles: smallPebbles, shingle: smallShingle, cliff: smallCliff, planks: smallPlanks, hinoki: smallHinoki, cladding: smallCladding, thatch: smallThatch, masonry: smallMasonry, plaster: smallPlaster, peel: smallPeel },
  normal: { rocks: smallRocksN, bark: smallBarkN, thatch: smallThatchN, meadow: smallMeadowN, soil: smallSoilN, shingle: smallShingleN, planks: smallPlanksN, masonry: smallMasonryN, cladding: smallCladdingN, plaster: smallPlasterN, peel: smallPeelN },
};

const bitmaps = new THREE.ImageBitmapLoader();
// Straight alpha and no colour management: several maps carry data rather than colour.
bitmaps.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
async function texture(url, { srgb = false, repeat = false, mips = true, anisotropy = 1 } = {}) {
  const map = new THREE.Texture(await bitmaps.loadAsync(url));
  map.flipY = false;
  if (srgb) map.colorSpace = THREE.SRGBColorSpace;
  if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  if (!mips) { map.generateMipmaps = false; map.minFilter = THREE.LinearFilter; }
  map.anisotropy = anisotropy; map.needsUpdate = true;
  return map;
}
const binary = async url => (await fetch(url)).arrayBuffer();

/** The village as it stands on one morning of its year: see src/village/opening.js. */
export const loadMorning = day => fetch(mornings[day]).then(r => { if (!r.ok) throw new Error(`morning ${day}: ${r.status}`); return r.json(); });

/** Load what the first frame needs. `skyNames` picks the skies to wait for; the rest arrive through `sky()`. `morning`: the
 *  day of the village's year to open on, if any. */
export async function loadAssets(skyNames, anisotropy, onProgress, morning = null) {
  const out = { color: {}, normal: {}, sky: {}, data: {} }, jobs = [], set = build.lite ? small : { skies, color, normal };
  let done = 0;
  const job = (bag, key, promise) => jobs.push(promise.then(value => { bag[key] = value; onProgress?.(++done / jobs.length); }));
  for (const [key, url] of Object.entries(set.color)) job(out.color, key, texture(url, { srgb: true, repeat: !once.has(key), anisotropy }));
  for (const [key, url] of Object.entries(set.normal)) job(out.normal, key, texture(url, { repeat: !once.has(key), anisotropy: Math.min(4, anisotropy) }));
  const pending = {};
  // A sky is a photograph of small differences over a soft glow of true light values (scripts/realism/build-skies.py).
  out.loadSky = key => pending[key] ||= Promise.all([texture(set.skies[key], { mips: false }), binary(glows[key])]).then(([map, data]) => {
    const glow = new THREE.DataTexture(new Uint32Array(data), 128, 35, THREE.RGBFormat, THREE.UnsignedInt5999Type); glow.magFilter = glow.minFilter = THREE.LinearFilter; glow.wrapS = map.wrapS = THREE.RepeatWrapping; glow.needsUpdate = true;
    return out.sky[key] = { map, glow };
  });
  for (const key of skyNames) job(out.sky, key, out.loadSky(key));
  job(out.data, 'landNormal', texture(build.lite ? smallLandNormal : landNormal, { anisotropy })); job(out.data, 'landMask', texture(build.lite ? smallLandMask : landMask));
  job(out.data, 'open', texture(open, { mips: false }));
  job(out.data, 'landHeight', bitmaps.loadAsync(landHeight)); job(out.data, 'cherry', binary(cherryBin)); job(out.data, 'rocks', binary(rocksBin)); job(out.data, 'creatures', binary(creaturesBin)); job(out.data, 'bodies', binary(villageBin)); job(out.data, 'motion', binary(motionBin)); job(out.data, 'props', binary(propsBin)); job(out.data, 'objects', texture(build.lite ? smallObjectsC : objectsC, { srgb: true, anisotropy: Math.min(4, anisotropy) })); job(out.data, 'objectSurface', texture(build.lite ? smallObjectsS : objectsS, { anisotropy: Math.min(4, anisotropy) })); job(out.data, 'nandi', binary(build.lite ? smallNandiBin : nandiBin)); job(out.data, 'nandiRelief', texture(build.lite ? smallNandiS : nandiS, { anisotropy: Math.min(4, anisotropy) })); job(out.data, 'linga', binary(build.lite ? smallLingaBin : lingaBin)); job(out.data, 'lingaRelief', texture(build.lite ? smallLingaS : lingaS, { anisotropy: Math.min(4, anisotropy) }));
  // Faces and hair for close up (village/heads.js). Phones keep the sculpted heads and never ask for these.
  if (!build.lite) { for (const [key, url] of Object.entries({ fabricKnit, fabricLinen, fabricDenim })) job(out.data, key, texture(url, { repeat: true, anisotropy: Math.min(4, anisotropy) })); job(out.data, 'heads', binary(headsBin)); job(out.data, 'headSkin', texture(headSkin, { srgb: true, anisotropy: Math.min(4, anisotropy) })); job(out.data, 'hairStrands', texture(hairStrands, { anisotropy: Math.min(4, anisotropy) })); }
  if (morning !== null) job(out.data, 'morning', loadMorning(morning).catch(() => null));                 // without it the village opens in April
  await Promise.all(jobs);
  return out;
}
