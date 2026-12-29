// A bare room for looking at the birds from close by: vite, then /scripts/birds/studio.html (add ?lite for the phones' build). Not part of the build.
import * as THREE from 'three';
import plumage from '../../src/assets/real/birds.webp?url';
import { build } from '../../src/performance.js';
import { NAMES, kinds, still } from '../../src/birds/kinds.js';

build.lite = location.search.includes('lite');
const { aviary } = await import('../../src/birds/feathers.js');
const map = await new THREE.TextureLoader().loadAsync(plumage); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, .02, 200); scene.background = new THREE.Color('#9fb0ba'); document.body.append(renderer.domElement);
scene.add(new THREE.HemisphereLight('#eaf2ff', '#8a8068', 1.9)); const sun = new THREE.DirectionalLight('#fff1dc', 3.2); sun.position.set(3, 6, 4); scene.add(sun);
const flock = aviary(64, map); scene.add(flock.mesh);
window.studio = { THREE, NAMES, kinds, still, flock, scene, camera, renderer, triangles: flock.triangles,
  /** birds: [{ kind, x, y, z, yaw, ... }] with sizes in life; `fit` draws each as if it were one unit long. */
  draw(birds, { from, at, fov = 20 }, width = 1500, height = 900) { birds.forEach((b, i) => flock.put(i, { ...still(b.kind), ...b, kind: kinds[b.kind] })); flock.show(birds.length); renderer.setSize(width, height); camera.aspect = width / height; camera.fov = fov; camera.position.set(...from); camera.lookAt(...at); camera.updateProjectionMatrix(); renderer.render(scene, camera); } };
document.title = 'ready';
