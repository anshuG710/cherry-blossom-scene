// Every scanned or baked file the scene needs. Kept apart from the modules that the Node checks import.
import * as THREE from 'three';
import skyGolden from './assets/real/sky-golden.webp';
import skyNoon from './assets/real/sky-noon.webp';
import skySunset from './assets/real/sky-sunset.webp';
import skyDusk from './assets/real/sky-dusk.webp';
import skyNight from './assets/real/sky-night.webp';
import skyRain from './assets/real/sky-rain.webp';
import skyMist from './assets/real/sky-mist.webp';
import landHeight from './assets/real/land-height.webp';
import landNormal from './assets/real/land-normal.webp';
import landMask from './assets/real/land-mask.webp';
import blossom from './assets/real/blossom.webp';
import cherryBin from './assets/real/cherry.bin';
import conifers from './assets/real/conifers-color.webp';
import conifersN from './assets/real/conifers-normal.webp';
import broadleaf from './assets/real/broadleaf-color.webp';
import broadleafN from './assets/real/broadleaf-normal.webp';
import rocksBin from './assets/real/rocks.bin';
import creaturesBin from './assets/real/creatures.bin';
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
import snow from './assets/real/snow-color.webp';
import planks from './assets/real/planks-color.webp';
import planksN from './assets/real/planks-normal.webp';
import hinoki from './assets/real/hinoki-color.webp';
import hinokiN from './assets/real/hinoki-normal.webp';
import cladding from './assets/real/cladding-color.webp';
import claddingN from './assets/real/cladding-normal.webp';
import tiles from './assets/real/tiles-color.webp';
import tilesN from './assets/real/tiles-normal.webp';
import thatch from './assets/real/thatch-color.webp';
import thatchN from './assets/real/thatch-normal.webp';
import masonry from './assets/real/masonry-color.webp';
import masonryN from './assets/real/masonry-normal.webp';

const skies = { golden: skyGolden, noon: skyNoon, sunset: skySunset, dusk: skyDusk, night: skyNight, rain: skyRain, mist: skyMist };
const color = { blossom, conifers, broadleaf, rocks, bark, meadow, turf, soil, pebbles, shingle, cliff, snow, planks, hinoki, cladding, tiles, thatch, masonry };
const normal = { conifers: conifersN, broadleaf: broadleafN, rocks: rocksN, bark: barkN, meadow: meadowN, soil: soilN, pebbles: pebblesN, shingle: shingleN, cliff: cliffN, planks: planksN, hinoki: hinokiN, cladding: claddingN, tiles: tilesN, thatch: thatchN, masonry: masonryN };
const once = new Set(['blossom', 'conifers', 'broadleaf', 'rocks']);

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

/** Load what the first frame needs. `skyNames` picks the skies to wait for; the rest arrive through `sky()`. */
export async function loadAssets(skyNames, anisotropy, onProgress) {
  const out = { color: {}, normal: {}, sky: {}, data: {} }, jobs = [];
  let done = 0;
  const job = (bag, key, promise) => jobs.push(promise.then(value => { bag[key] = value; onProgress?.(++done / jobs.length); }));
  for (const [key, url] of Object.entries(color)) job(out.color, key, texture(url, { srgb: true, repeat: !once.has(key), anisotropy }));
  for (const [key, url] of Object.entries(normal)) job(out.normal, key, texture(url, { repeat: !once.has(key), anisotropy: Math.min(4, anisotropy) }));
  const pending = {};
  out.loadSky = key => pending[key] ||= texture(skies[key], { mips: false }).then(map => { map.wrapS = THREE.RepeatWrapping; return out.sky[key] = map; });
  for (const key of skyNames) job(out.sky, key, out.loadSky(key));
  job(out.data, 'landNormal', texture(landNormal, { anisotropy })); job(out.data, 'landMask', texture(landMask));
  job(out.data, 'landHeight', bitmaps.loadAsync(landHeight)); job(out.data, 'cherry', binary(cherryBin)); job(out.data, 'rocks', binary(rocksBin)); job(out.data, 'creatures', binary(creaturesBin));
  await Promise.all(jobs);
  return out;
}
