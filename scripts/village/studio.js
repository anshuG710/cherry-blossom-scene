// A bare room for looking at how villagers move, from any side: vite, then /scripts/village/studio.html. Not part of the build.
import * as THREE from 'three';
import table from '../../src/assets/real/village.json';
import village from '../../src/assets/real/village.bin?url';
import creatures from '../../src/assets/real/creatures.bin?url';
import motion from '../../src/assets/real/motion.bin?url';
import { useBodies, troupe, joints, jointMatrix } from '../../src/village/troupe.js';
import { makeSolver } from '../../src/village/rig.js';
import * as skeleton from '../../src/village/skeleton.js';
import * as moves from '../../src/village/motion.js';
import * as poses from '../../src/village/poses.js';
import * as rites from '../../src/village/rites.js';
import { GESTURES } from '../../src/village/gestures.js';
import { newFace } from '../../src/village/faces.js';
import { makeProps } from '../../src/village/props.js';
import { useObjects } from '../../src/village/objects.js';
import { handy, makeStage } from '../../src/village/things.js';
import propsBin from '../../src/assets/real/props.bin?url';
import objectsC from '../../src/assets/real/objects-color.webp?url';
import objectsS from '../../src/assets/real/objects-surface.webp?url';

const [a, b, c] = await Promise.all([village, creatures, motion].map(u => fetch(u).then(r => r.arrayBuffer()))); useBodies(a, b); moves.useMotion(c);
const picture = (u, srgb) => new THREE.TextureLoader().loadAsync(u).then(t => { t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }); useObjects({ props: await fetch(propsBin).then(r => r.arrayBuffer()), objects: await picture(objectsC, true), objectSurface: await picture(objectsS) });
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, .1, 200); scene.background = new THREE.Color('#b9c3c8'); document.body.append(renderer.domElement);
scene.add(new THREE.HemisphereLight('#fff', '#8a7a66', 2.2)); const sun = new THREE.DirectionalLight('#fff', 2.4); sun.position.set(4, 8, 5); scene.add(sun); const grid = new THREE.GridHelper(40, 80, '#777', '#9aa3a6'); scene.add(grid);
const crew = troupe(skeleton.BONES, 64, 8), solve = makeSolver(joints('person')), material = new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide }); material.onBeforeCompile = s => { s.uniforms.uBones = crew.uBones; crew.vertex(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPaint;').replace('#include <color_fragment>', 'diffuseColor.rgb=pow(vPaint.rgb,vec3(2.2));'); };
for (const [name, as] of [['person', 'near'], ['person-mid', 'mid'], ['person-far', 'far'], ['skirt', 'skirt'], ['coat', 'coat'], ['apron', 'apron']]) crew.wear(name, material, { as, shadow: false }); scene.add(crew.group); const props = makeProps(scene, 64, false), stage = makeStage(props, crew); poses.useRig(solve);
let bars = []; const root = new THREE.Matrix4();
/** Somebody to try poses on. */
const someone = (more = {}) => handy({ p: { id: 'x', health: 1, build: 1, job: 'rice', ...more.p }, size: .87, luck: .3, age: 40, kid: false, stoop: 0, energy: 1, mood: .6, habit: 'stand', lefty: 0, headSize: 1, pace: 0, phase: 0, wheel: 0, t: 0, since: 0, greet: 9, food: .7, nod: 0, jaw: 0, round: 0, smile: 0, closed: 0, cheek: 0, press: 0, swallow: 0, speak: 0, yaw: 0, clock: 0, mien: newFace(.3), load: [1, 1], root: new THREE.Matrix4(), P: new Float32Array(skeleton.SIZE), ...more, k: 1 / (more.size ?? .87) });
window.studio = { THREE, poses, rites, GESTURES, props, someone,
  /** Draw actors: [{ do(P, a), x, z, yaw, y, wear, ...actor }]. */
  act(list, view, width, height) {
    crew.begin(); props.begin(); list.forEach((o, i) => { const a = someone(o); a.x = o.x ?? 0; a.z = o.z ?? 0; a.y = o.y ?? 0; a.yaw = o.yaw ?? 0; a.root.makeRotationY(a.yaw).scale(new THREE.Vector3().setScalar(a.size)).setPosition(a.x, a.y, a.z); o.do(a.P, a); const S = solve(crew, i, a.root, a.P, { headSize: a.headSize }); crew.show('near', i); for (const w of o.wear ?? []) crew.show(w, i); stage(a, S); }); crew.end(); props.end();
    renderer.setSize(width, height); camera.aspect = width / height; camera.fov = view.fov ?? 24; camera.position.set(...view.from); camera.lookAt(...view.at); camera.updateProjectionMatrix(); renderer.render(scene, camera);
  }, scene, camera, renderer, crew, solve, skeleton, moves, jointMatrix,
  /** figures: [{ P, x, z, yaw, size, wear, load }]; bars: [[x0,y0,z0,x1,y1,z1,r,color]]; view: { at:[x,y,z], from:[x,y,z], fov } */
  draw(figures, view, width = 1500, height = 700, sticks = []) {
    crew.begin(); figures.forEach((f, i) => { root.makeRotationY(f.yaw ?? 0).scale(new THREE.Vector3().setScalar(f.size ?? 1)).setPosition(f.x ?? 0, f.y ?? 0, f.z ?? 0); solve(crew, i, root, f.P, f); crew.show(f.as ?? 'near', i); for (const w of f.wear ?? []) crew.show(w, i); }); crew.end();
    for (const b of bars) scene.remove(b); bars = sticks.map(([x0, y0, z0, x1, y1, z1, r = .012, color = '#a0522d']) => { const p = new THREE.Vector3(x0, y0, z0), q = new THREE.Vector3(x1, y1, z1), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, p.distanceTo(q), 10), new THREE.MeshStandardMaterial({ color })); m.position.copy(p).add(q).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize()); scene.add(m); return m; });
    renderer.setSize(width, height); camera.aspect = width / height; camera.fov = view.fov ?? 24; camera.position.set(...view.from); camera.lookAt(...view.at); camera.updateProjectionMatrix(); renderer.render(scene, camera);
  } };
document.title = 'ready';
