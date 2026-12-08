import * as THREE from 'three';
import { ground, riverX, riverWidth } from './landscape.js';
import { daylight, sampleWind } from './weather.js';
import { secondTree, hutPlaces } from './places.js';

// Winged creatures share one shader: each wing vertex carries aWing (signed fraction of the half-span, 0 on
// the body) and each instance an aPose (flap angle, fold). Wings hinge at the body and bend more toward the
// tip; folding sweeps them back along the body for perching.
function wingedMaterial(options) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8, ...options });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aWing;\nattribute vec2 aPose;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float wingReach=abs(transformed.x)*step(.001,abs(aWing));
        float wingAngle=aPose.x*(.7+.6*abs(aWing));
        transformed.x=mix(transformed.x,sign(transformed.x)*wingReach*cos(wingAngle)*(1.-.7*aPose.y),step(.001,abs(aWing)));
        transformed.y+=wingReach*sin(wingAngle);
        transformed.z-=aPose.y*wingReach*.55;`);
  };
  material.customProgramCacheKey = () => 'winged';
  return material;
}

// Builds a flat, double-sided creature from triangles: [points, colour, wing flag] per triangle.
function creature(triangles, halfSpan) {
  const position = [], color = [], wing = [], c = new THREE.Color();
  for (const [points, hex, isWing] of triangles) {
    c.set(hex);
    for (const [x, y, z] of points) {
      position.push(x, y, z); color.push(c.r, c.g, c.b);
      wing.push(isWing ? Math.sign(x) * Math.max(.02, Math.abs(x) / halfSpan) : 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  g.computeVertexNormals();
  return g;
}

function body(length, width, height, top, belly) {
  const s = new THREE.SphereGeometry(1, 7, 5).toNonIndexed();
  s.scale(width, height, length);
  const p = s.attributes.position, tris = [];
  for (let i = 0; i < p.count; i += 3) {
    const pts = [0, 1, 2].map(k => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]);
    tris.push([pts, (pts[0][1] + pts[1][1] + pts[2][1]) > 0 ? top : belly, false]);
  }
  return tris;
}

function mirrored(points, hex, isWing = true) {
  return [[points, hex, isWing], [points.map(([x, y, z]) => [-x, y, z]).reverse(), hex, isWing]];
}

// Barn swallow: swept, pointed wings and a forked tail. Forward is +z.
function swallowGeometry() {
  const back = '#1d2a4a', light = '#e9e2d6', wingTop = '#24304f';
  const sf = [.03, 0, .05], sb = [.03, 0, -.03], mf = [.16, .006, .045], mb = [.15, .004, -.045], tip = [.31, 0, -.07];
  return creature([
    ...body(.15, .038, .034, back, light),
    [[[0, .02, .15], [0, -.005, .17], [.012, 0, .15]], '#7a2b1f', false],
    ...mirrored([sf, mf, mb], wingTop), ...mirrored([sf, mb, sb], wingTop), ...mirrored([mf, tip, mb], back),
    ...mirrored([[0, 0, -.09], [.055, 0, -.27], [.016, 0, -.12]], back, false),
  ], .31);
}

// Black kite: broad, fingered wings and a shallow-forked tail, built about 1.6 m across.
function kiteGeometry() {
  const brown = '#4a3a2e', pale = '#8c7660', dark = '#2a211b';
  const sf = [.07, 0, .14], sb = [.07, 0, -.12], mf = [.42, .01, .14], mb = [.42, .01, -.2], tf = [.8, 0, .02], tb = [.74, 0, -.17];
  return creature([
    ...body(.34, .085, .075, brown, pale),
    ...mirrored([sf, mf, mb], brown), ...mirrored([sf, mb, sb], brown),
    ...mirrored([mf, tf, tb], dark), ...mirrored([mf, tb, mb], dark),
    ...mirrored([[0, 0, -.22], [.12, 0, -.58], [.03, 0, -.55]], brown, false), [[[0, 0, -.22], [.03, 0, -.55], [-.03, 0, -.55]], brown, false],
  ], .8);
}

// Butterfly: two pairs of rounded wings around a slim body.
function butterflyGeometry() {
  const tris = [];
  const lobe = (cx, cz, r, hex) => {
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2, b = (i + 1) / 7 * Math.PI * 2;
      const pts = [[.004, 0, 0], [cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r * .8], [cx + Math.cos(b) * r, 0, cz + Math.sin(b) * r * .8]];
      tris.push(...mirrored(pts.map(([x, y, z]) => [Math.max(.004, x), y, z]), hex));
    }
  };
  lobe(.05, .02, .045, '#ffffff'); lobe(.04, -.035, .032, '#f2f2f2');
  tris.push(...body(.04, .006, .006, '#2b2420', '#2b2420'));
  return creature(tris, .095);
}

function poseAttribute(geometry, count) {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
  a.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute('aPose', a); return a;
}

export function makeBirds(scene, mobile, flowerPatches = []) {
  let seed = 9127;
  const rand = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  const range = (a, b) => a + (b - a) * rand();
  const dummy = new THREE.Object3D(), wind = {};

  // ── Swallows: a flock that roams the valley, dives to skim the river and roosts in the cherry at night ──
  const swallowCount = mobile ? 12 : 22;
  const swallowGeo = swallowGeometry(), swallowPose = poseAttribute(swallowGeo, swallowCount);
  const swallowMesh = new THREE.InstancedMesh(swallowGeo, wingedMaterial(), swallowCount);
  swallowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); swallowMesh.frustumCulled = false; swallowMesh.castShadow = true;
  scene.add(swallowMesh);
  const crown = new THREE.Vector3(-2, ground(-2, -3) + 9.6, -3);
  const obstacles = [
    { c: crown, r: 7.5 }, { c: new THREE.Vector3(secondTree.x, ground(secondTree.x, secondTree.z) + 9, secondTree.z), r: 6 },
    { c: new THREE.Vector3(-18, ground(-18, -18) + 5, -18), r: 7.5 }, { c: new THREE.Vector3(-36, ground(-36, -60) + 9, -60), r: 5 },
    ...hutPlaces.map(h => ({ c: new THREE.Vector3(h.x, ground(h.x, h.z) + 2.5, h.z), r: 5 })),
  ];
  const swallows = Array.from({ length: swallowCount }, (_, i) => {
    const a = range(0, 6.28), r = range(2.5, 4.5);
    return {
      p: new THREE.Vector3(Math.cos(a) * 10 - 4, range(9, 14), Math.sin(a) * 10 - 12),
      v: new THREE.Vector3(range(-1, 1), 0, range(-1, 1)).setLength(7),
      a: new THREE.Vector3(), phase: range(0, 6.28), flap: 1, burst: range(0, 2), roll: 0,
      offset: new THREE.Vector3(Math.cos(a) * r, range(-1.5, 1.5), Math.sin(a) * r), spin: range(.2, .5) * (i % 2 ? 1 : -1),
      perch: new THREE.Vector3(-2 + Math.cos(i * 2.39) * range(2, 5.5), crown.y + range(1.8, 3.4), -3 + Math.sin(i * 2.39) * range(2, 5.5)),
      perchYaw: range(0, 6.28), perched: 0,
    };
  });
  const goal = new THREE.Vector3(), steer = new THREE.Vector3(), tmp = new THREE.Vector3(), center = new THREE.Vector3(), heading = new THREE.Vector3();

  // The flock's leader point: a wide loop over the meadows, then a low run up the river every 40 seconds.
  function flockGoal(t, out) {
    const cycle = t % 40;
    if (cycle > 28) {
      const z = 34 - (cycle - 28) * 6;
      return out.set(riverX(z), .95 + Math.sin(cycle * 2.1) * .2, z);
    }
    const z = -12 + Math.sin(t * .07) * 30, x = riverX(z) + Math.cos(t * .11) * 22;
    return out.set(x, 11 + Math.sin(t * .13) * 3.5 + Math.max(0, 4 - cycle) * 1.5, z);
  }

  // ── Kites: two raptors circling high on slowly drifting thermals ──
  const kiteCount = 2, kiteGeo = kiteGeometry(), kitePose = poseAttribute(kiteGeo, kiteCount);
  const kiteMesh = new THREE.InstancedMesh(kiteGeo, wingedMaterial(), kiteCount);
  kiteMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); kiteMesh.frustumCulled = false; kiteMesh.castShadow = true;
  scene.add(kiteMesh);
  const kites = Array.from({ length: kiteCount }, (_, i) => ({ angle: i * 2.6, radius: 16 + i * 6, height: 26 + i * 7, flapUntil: 0, nextFlap: 4 + i * 5, dir: i ? -1 : 1 }));

  // ── Butterflies over the wildflowers by day ──
  const butterflyCount = mobile ? 10 : 22, flyGeo = butterflyGeometry(), flyPose = poseAttribute(flyGeo, butterflyCount);
  const flyMesh = new THREE.InstancedMesh(flyGeo, wingedMaterial({ roughness: .6 }), butterflyCount);
  flyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); flyMesh.frustumCulled = false;
  const flyColors = ['#f7f3e8', '#f6d64a', '#f29a3a', '#a9c8f0', '#f4b6cf'], flyColor = new THREE.Color();
  scene.add(flyMesh);
  const spots = flowerPatches.length ? flowerPatches : [{ x: -10, z: 10, radius: 3 }];
  const pickSpot = (b) => {
    const s = spots[Math.floor(rand() * spots.length)], a = range(0, 6.28), r = Math.sqrt(rand()) * s.radius;
    b.target.set(s.x + Math.cos(a) * r, 0, s.z + Math.sin(a) * r);
    b.target.y = ground(b.target.x, b.target.z) + .75;
  };
  const butterflies = Array.from({ length: butterflyCount }, (_, i) => {
    const b = { p: new THREE.Vector3(), target: new THREE.Vector3(), rest: 0, yaw: range(0, 6.28), phase: range(0, 6.28), wobble: range(0, 6.28), speed: range(.9, 1.5) };
    pickSpot(b); b.p.copy(b.target).add(new THREE.Vector3(range(-2, 2), range(.2, 1), range(-2, 2)));
    flyMesh.setColorAt(i, flyColor.set(flyColors[i % flyColors.length]));
    return b;
  });
  flyMesh.instanceColor.needsUpdate = true;

  function updateSwallows(dt, t, night, windStrength) {
    const roost = night > .45;
    flockGoal(t, goal);
    center.set(0, 0, 0); heading.set(0, 0, 0);
    for (const b of swallows) { center.add(b.p); heading.add(b.v); }
    center.divideScalar(swallowCount); heading.divideScalar(swallowCount);
    swallows.forEach((b, i) => {
      if (roost && b.p.distanceTo(b.perch) < .35) {
        b.perched = Math.min(1, b.perched + dt * 2); b.v.multiplyScalar(.8); b.p.lerp(b.perch, .2);
        dummy.position.copy(b.p); dummy.rotation.set(-.25, b.perchYaw, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
        swallowMesh.setMatrixAt(i, dummy.matrix); swallowPose.setXY(i, -.15, b.perched); return;
      }
      b.perched = Math.max(0, b.perched - dt * 3);
      steer.set(0, 0, 0);
      if (roost) {
        steer.copy(b.perch).sub(b.p);
        const d = steer.length(); steer.setLength(Math.min(9, d * 2.2)).sub(b.v).multiplyScalar(2.5);
      } else {
        b.offset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, b.spin * dt);
        tmp.copy(goal).add(b.offset).sub(b.p).setLength(10).sub(b.v).multiplyScalar(.9); steer.add(tmp);
        tmp.copy(center).sub(b.p).multiplyScalar(.35); steer.add(tmp);
        tmp.copy(heading).sub(b.v).multiplyScalar(.6); steer.add(tmp);
        for (const o of swallows) {
          if (o === b) continue;
          tmp.copy(b.p).sub(o.p); const d = tmp.length();
          if (d < 1.4 && d > 1e-4) steer.addScaledVector(tmp, (1.4 - d) / d * 9);
        }
        for (const o of obstacles) {
          tmp.copy(b.p).sub(o.c); const d = tmp.length();
          if (d < o.r + 2) steer.addScaledVector(tmp, (o.r + 2 - d) / d * 6);
        }
        const water = Math.abs(b.p.x - riverX(b.p.z)) < riverWidth(b.p.z) - .4;
        const floor = water ? .6 : ground(b.p.x, b.p.z) + 2.4;
        if (b.p.y < floor) steer.y += (floor - b.p.y) * 18;
        if (b.p.y > 26) steer.y -= (b.p.y - 26) * 3;
        sampleWind(t, b.p.x, b.p.z, windStrength, wind); steer.x += wind.x * .8; steer.z += wind.z * .8;
      }
      if (steer.length() > 22) steer.setLength(22);
      b.a.lerp(steer, Math.min(1, dt * 6));
      b.v.addScaledVector(b.a, dt);
      const speed = b.v.length(), min = roost ? 0 : 5.5, max = roost ? 9 : 11.5;
      if (speed < min && speed > 1e-4) b.v.setLength(min); else if (speed > max) b.v.setLength(max);
      b.p.addScaledVector(b.v, dt);
      const yaw = Math.atan2(b.v.x, b.v.z), horizontal = Math.hypot(b.v.x, b.v.z);
      const pitch = -Math.atan2(b.v.y, horizontal);
      const right = -b.a.x * Math.cos(yaw) + b.a.z * Math.sin(yaw);
      b.roll += (THREE.MathUtils.clamp(right * .09, -1.15, 1.15) - b.roll) * Math.min(1, dt * 5);
      // Flap in bursts while climbing, slowing or turning hard; glide with raised, swept wings otherwise.
      b.burst -= dt;
      const wantsFlap = b.v.y > .6 || speed < 7.5 || Math.abs(b.roll) > .7 || b.burst > 0 || roost;
      if (b.burst < -range(1.2, 3)) b.burst = range(.5, 1.2);
      b.flap += ((wantsFlap ? 1 : 0) - b.flap) * Math.min(1, dt * 6);
      b.phase += dt * (16 + b.flap * 40) * (.8 + .2 * Math.sin(i));
      swallowPose.setXY(i, b.flap * Math.sin(b.phase) * .95 + (1 - b.flap) * .14, b.perched);
      dummy.position.copy(b.p); dummy.rotation.set(pitch, yaw, b.roll, 'YXZ'); dummy.scale.setScalar(1.45); dummy.updateMatrix();
      swallowMesh.setMatrixAt(i, dummy.matrix);
    });
    swallowMesh.instanceMatrix.needsUpdate = true; swallowPose.needsUpdate = true;
  }

  function updateKites(dt, t, night) {
    const away = THREE.MathUtils.smoothstep(night, .3, .6);
    kites.forEach((k, i) => {
      const speed = 6.5 + Math.sin(t * .1 + i) * .8;
      k.angle += k.dir * speed / k.radius * dt;
      const cz = -52 + Math.sin(t * .013 + i * 3) * 14, cx = riverX(cz) + Math.cos(t * .011 + i) * 26 - 6;
      const x = cx + Math.cos(k.angle) * k.radius, z = cz + Math.sin(k.angle) * k.radius;
      const y = k.height + Math.sin(k.angle * .5 + t * .05) * 2.5 + away * 60;
      const yaw = Math.atan2(-Math.sin(k.angle) * k.dir, Math.cos(k.angle) * k.dir);
      if (t > k.nextFlap) { k.flapUntil = t + range(.9, 1.6); k.nextFlap = t + range(7, 14); }
      const flapping = t < k.flapUntil;
      kitePose.setXY(i, flapping ? Math.sin(t * 9 + i) * .55 : .1 + Math.sin(t * .7 + i) * .03, 0);
      dummy.position.set(x, y, z); dummy.rotation.set(flapping ? -.06 : .03, yaw, k.dir * .3, 'YXZ');
      dummy.scale.setScalar(away > .98 ? 0 : 1.15); dummy.updateMatrix(); kiteMesh.setMatrixAt(i, dummy.matrix);
    });
    kiteMesh.instanceMatrix.needsUpdate = true; kitePose.needsUpdate = true;
  }

  function updateButterflies(dt, t, night, windStrength) {
    const visible = night < .25;
    flyMesh.visible = visible;
    if (!visible) return;
    butterflies.forEach((b, i) => {
      if (b.rest > 0) {
        b.rest -= dt;
        if (b.rest <= 0) pickSpot(b);
        flyPose.setXY(i, .2 + Math.max(0, Math.sin(t * 1.4 + i)) * .9, 0);
      } else {
        tmp.copy(b.target).sub(b.p); const d = tmp.length();
        if (d < .25) { b.rest = range(2, 6); b.p.y = b.target.y - .07; }
        else {
          sampleWind(t, b.p.x, b.p.z, windStrength, wind);
          b.wobble += dt * 3.1;
          tmp.setLength(Math.min(d, b.speed * dt * (1 + .5 * Math.sin(b.wobble * 1.7))));
          b.p.add(tmp); b.p.x += (Math.sin(b.wobble) * .6 + wind.x * .35) * dt; b.p.z += (Math.cos(b.wobble * 1.3) * .6 + wind.z * .35) * dt;
          b.p.y += Math.sin(b.wobble * 2.3) * .5 * dt;
          const turn = Math.atan2(tmp.x, tmp.z) - b.yaw;
          b.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 4);
        }
        b.phase += dt * 26;
        flyPose.setXY(i, .15 + (Math.sin(b.phase) * .5 + .5) * 1.25, 0);
      }
      dummy.position.copy(b.p); dummy.rotation.set(0, b.yaw, 0); dummy.scale.setScalar(1.6); dummy.updateMatrix();
      flyMesh.setMatrixAt(i, dummy.matrix);
    });
    flyMesh.instanceMatrix.needsUpdate = true; flyPose.needsUpdate = true;
  }

  return {
    swallows, kites, butterflies,
    update(dt, t, settings) {
      const { night } = daylight(settings.day);
      dt = Math.min(dt, .05);
      updateSwallows(dt, t, night, settings.wind);
      updateKites(dt, t, night);
      updateButterflies(dt, t, night, settings.wind);
    },
  };
}
