import * as THREE from 'three';
import { daylight } from './weather.js';
import { makeLivingRoom } from './living-room.js';
import { woodMaterial, surfaceTexture } from './materials.js';
import { frustumRoof, beam, kawaraMaterial, shojiMaterial, norenMaterial } from './roofs.js';

// ── helpers ──────────────────────────────────────────────────────────────────
function box(w, h, d, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ── materials ────────────────────────────────────────────────────────────────
function houseMaterials() {
  // Wall plaster — warm off-white
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = wallCanvas.height = 256;
  const wCtx = wallCanvas.getContext('2d');
  wCtx.fillStyle = '#e4dccb';
  wCtx.fillRect(0, 0, 256, 256);
  // Subtle plaster texture
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    wCtx.fillStyle = `rgba(${190 + Math.random() * 40},${182 + Math.random() * 38},${165 + Math.random() * 35},${0.08 + Math.random() * 0.08})`;
    wCtx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  const wallMap = new THREE.CanvasTexture(wallCanvas);
  wallMap.colorSpace = THREE.SRGBColorSpace;
  const wall = new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.92, bumpMap:surfaceTexture('earth-height'),bumpScale:.018 });

  // Dark timber
  const timber = woodMaterial('#4d3628');

  // Kawara: blue-grey clay tiles, and a darker tile for ridges and ridge-end ornaments
  const roof = kawaraMaterial();
  const ridge = new THREE.MeshStandardMaterial({ color: '#363a42', roughness: 0.5, metalness: 0.1 });
  const deck = woodMaterial('#9c7b58');
  const noren = norenMaterial();

  // Stone foundation
  const stone = new THREE.MeshStandardMaterial({ color: '#8a8477', roughness: 0.95,bumpMap:surfaceTexture('stone-height'),bumpScale:.045 });

  // Shoji: paper and kumiko lattice, lit from inside after dusk
  const glass = shojiMaterial(3, 4);

  // Door wood
  const door = woodMaterial('#a8805c');

  // Iron for lanterns
  const iron = new THREE.MeshStandardMaterial({ color: '#36372f', metalness: 0.8, roughness: 0.38 });

  // Lantern glass glow
  const lanternGlass = new THREE.MeshStandardMaterial({
    color: '#f4d8a0', transparent: true, opacity: 0.18,
    roughness: 0.15, depthWrite: false,
    emissive: '#ffae48', emissiveIntensity: 0,
  });

  // Fence wood
  const fence = woodMaterial('#c3ac86');

  // Stone path
  const pathStone = new THREE.MeshStandardMaterial({ color: '#9b9585', roughness: 0.92 });

  return { wall, timber, roof, ridge, deck, noren, stone, glass, door, iron, lanternGlass, fence, pathStone };
}

// ── flower materials ─────────────────────────────────────────────────────────
function flowerMaterials() {
  const pink = new THREE.MeshStandardMaterial({ color: '#f2a0b5', roughness: 0.7, side: THREE.DoubleSide });
  const purple = new THREE.MeshStandardMaterial({ color: '#9b6fbd', roughness: 0.7, side: THREE.DoubleSide });
  const yellow = new THREE.MeshStandardMaterial({ color: '#f0d060', roughness: 0.7, side: THREE.DoubleSide });
  const stem = new THREE.MeshStandardMaterial({ color: '#4a7a3a', roughness: 0.9 });
  const leaf = new THREE.MeshStandardMaterial({ color: '#5a8a4a', roughness: 0.85, side: THREE.DoubleSide });
  return { pink, purple, yellow, stem, leaf };
}

// ── small flower geometry ────────────────────────────────────────────────────
function smallFlowerGeo() {
  const positions = [], indices = [];
  // 5 petals, simple
  for (let p = 0; p < 5; p++) {
    const angle = p * Math.PI * 2 / 5;
    const base = positions.length / 3;
    const cx = 0, cy = 0.01, cz = 0;
    positions.push(cx, cy, cz);
    for (let i = 0; i <= 6; i++) {
      const a = angle - 0.55 + i / 6 * 1.1;
      const r = 0.045;
      positions.push(Math.cos(a) * r, cy + 0.005, Math.sin(a) * r);
      if (i < 6) indices.push(base, base + i + 1, base + i + 2);
    }
  }
  // Center
  const c = positions.length / 3;
  positions.push(0, 0.018, 0);
  for (let i = 0; i <= 8; i++) {
    const a = i / 8 * Math.PI * 2;
    positions.push(Math.cos(a) * 0.012, 0.015, Math.sin(a) * 0.012);
    if (i < 8) indices.push(c, c + i + 1, c + i + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ── lantern builder ──────────────────────────────────────────────────────────
function makeLantern(parent, mats, x, y, z, isPost = true) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  if (isPost) {
    // Post
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.05, 1.4, 6),
      mats.iron
    );
    post.position.y = 0.7;
    post.castShadow = true;
    group.add(post);
  }

  const lanternY = isPost ? 1.5 : 0;

  // Top cap
  const topCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.15, 4),
    mats.iron
  );
  topCap.position.y = lanternY + 0.32;
  topCap.rotation.y = Math.PI / 4;
  topCap.castShadow = true;
  group.add(topCap);

  // Bottom cap
  box(0.34, 0.06, 0.34, mats.iron, group, 0, lanternY - 0.03, 0);

  // Glass body
  const glassBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.42, 6),
    mats.lanternGlass
  );
  glassBody.position.y = lanternY + 0.18;
  group.add(glassBody);

  // Vertical bars
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.44, 4),
      mats.iron
    );
    bar.position.set(Math.cos(a) * 0.14, lanternY + 0.18, Math.sin(a) * 0.14);
    bar.castShadow = true;
    group.add(bar);
  }

  // Point light
  const light = new THREE.PointLight('#ffc078', 0, 12, 2);
  light.position.y = lanternY + 0.18;
  group.add(light);

  parent.add(group);
  return { group, light, glass: glassBody };
}

// ── main export ──────────────────────────────────────────────────────────────
export function makeHouse(scene, ground) {
  const mats = houseMaterials();
  const flMats = flowerMaterials();
  const houseGroup = new THREE.Group();

  // House position — behind the tree, to the left
  const hx = -18, hz = -18;
  const hy = ground(hx, hz);
  houseGroup.position.set(hx, hy, hz);
  houseGroup.rotation.y = 0.3; // slight angle toward camera

  // ── Foundation ──
  box(8.5, 0.6, 6.5, mats.stone, houseGroup, 0, 0.3, 0);

  // ── First floor walls ──
  const floorH = 3.2;
  // Front wall (z+)
  box(8, floorH, 0.2, mats.wall, houseGroup, 0, 0.6 + floorH / 2, 3.05);
  // Back wall
  box(8, floorH, 0.2, mats.wall, houseGroup, 0, 0.6 + floorH / 2, -3.05);
  // Left wall
  box(0.2, floorH, 6, mats.wall, houseGroup, -3.9, 0.6 + floorH / 2, 0);
  // Right wall
  box(0.2, floorH, 6, mats.wall, houseGroup, 3.9, 0.6 + floorH / 2, 0);

  // ── Second floor walls ──
  const floor2Y = 0.6 + floorH;
  // Floor plate
  box(8.2, 0.18, 6.3, mats.timber, houseGroup, 0, floor2Y, 0);
  // Front wall
  box(8, floorH - 0.4, 0.2, mats.wall, houseGroup, 0, floor2Y + (floorH - 0.4) / 2, 3.05);
  // Back wall
  box(8, floorH - 0.4, 0.2, mats.wall, houseGroup, 0, floor2Y + (floorH - 0.4) / 2, -3.05);
  // Left wall
  box(0.2, floorH - 0.4, 6, mats.wall, houseGroup, -3.9, floor2Y + (floorH - 0.4) / 2, 0);
  // Right wall
  box(0.2, floorH - 0.4, 6, mats.wall, houseGroup, 3.9, floor2Y + (floorH - 0.4) / 2, 0);

  // ── Timber frame — horizontal beams ──
  const beamH = 0.12;
  // First floor horizontal beams
  for (const face of [3.15, -3.15]) {
    box(8.3, beamH, 0.14, mats.timber, houseGroup, 0, 0.6, face);
    box(8.3, beamH, 0.14, mats.timber, houseGroup, 0, 0.6 + floorH * 0.5, face);
    box(8.3, beamH, 0.14, mats.timber, houseGroup, 0, 0.6 + floorH, face);
  }
  // Vertical timber posts
  for (const x of [-3.95, -1.3, 1.3, 3.95]) {
    for (const face of [3.15, -3.15]) {
      box(0.14, floorH + 0.1, 0.14, mats.timber, houseGroup, x, 0.6 + floorH / 2, face);
      box(0.14, floorH - 0.3, 0.14, mats.timber, houseGroup, x, floor2Y + (floorH - 0.4) / 2, face);
    }
  }
  // Side wall vertical posts
  for (const z of [-1.5, 0, 1.5]) {
    for (const side of [-3.95, 3.95]) {
      box(0.14, floorH + 0.1, 0.14, mats.timber, houseGroup, side, 0.6 + floorH / 2, z);
      box(0.14, floorH - 0.3, 0.14, mats.timber, houseGroup, side, floor2Y + (floorH - 0.4) / 2, z);
    }
  }
  // Side wall horizontal beams
  for (const side of [-3.95, 3.95]) {
    box(0.14, beamH, 6.3, mats.timber, houseGroup, side, 0.6, 0);
    box(0.14, beamH, 6.3, mats.timber, houseGroup, side, 0.6 + floorH * 0.5, 0);
    box(0.14, beamH, 6.3, mats.timber, houseGroup, side, 0.6 + floorH, 0);
  }

  // ── Windows ──
  const windowGlassPanes = [];
  function addWindow(wx, wy, wz, rotY = 0) {
    // Frame
    const frame = new THREE.Group();
    frame.position.set(wx, wy, wz);
    frame.rotation.y = rotY;
    // Outer frame
    box(1.1, 1.4, 0.08, mats.timber, frame, 0, 0, 0);
    // Glass pane
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 1.2),
      mats.glass
    );
    pane.position.z = 0.05;
    frame.add(pane);
    windowGlassPanes.push(pane);
    houseGroup.add(frame);
  }
  // Front windows — first floor
  addWindow(-2.2, 0.6 + floorH * 0.55, 3.2);
  addWindow(2.2, 0.6 + floorH * 0.55, 3.2);
  // Front windows — second floor
  addWindow(-2.2, floor2Y + (floorH - 0.4) * 0.5, 3.2);
  addWindow(2.2, floor2Y + (floorH - 0.4) * 0.5, 3.2);
  // Side windows
  addWindow(-3.98, 0.6 + floorH * 0.55, 1.2, -Math.PI / 2);
  addWindow(-3.98, floor2Y + (floorH - 0.4) * 0.5, 1.2, -Math.PI / 2);
  addWindow(3.98, 0.6 + floorH * 0.55, 1.2, Math.PI / 2);
  addWindow(3.98, floor2Y + (floorH - 0.4) * 0.5, 1.2, Math.PI / 2);

  // ── Front door ──
  box(1.2, 2.2, 0.15, mats.door, houseGroup, 0, 0.6 + 1.1, 3.18);
  // Door frame
  box(1.5, 0.12, 0.2, mats.timber, houseGroup, 0, 0.6 + 2.28, 3.2);
  box(0.12, 2.3, 0.18, mats.timber, houseGroup, -0.68, 0.6 + 1.15, 3.2);
  box(0.12, 2.3, 0.18, mats.timber, houseGroup, 0.68, 0.6 + 1.15, 3.2);

  // ── Roof: tiled hip roof with swept slopes and upturned corners ──
  const roofY = floor2Y + floorH - 0.4, roofH = 2.7;
  const main = frustumRoof({ w: 10.4, d: 8.4, tw: 4.4, td: 0, h: roofH, sag: 0.3, curl: 0.45, thickness: 0.16, seg: 12 });
  const roofMesh = new THREE.Mesh(main.roof, mats.roof);
  roofMesh.position.y = roofY; roofMesh.castShadow = roofMesh.receiveShadow = true; houseGroup.add(roofMesh);
  const fasciaMesh = new THREE.Mesh(main.fascia, mats.timber);
  fasciaMesh.position.y = roofY; fasciaMesh.castShadow = true; houseGroup.add(fasciaMesh);
  box(9.8, 0.06, 7.8, mats.timber, houseGroup, 0, roofY - 0.05, 0); // soffit under the eaves
  // Ridge cap with onigawara end tiles, and tiled hip ridges that follow the swept slopes.
  box(4.7, 0.3, 0.36, mats.ridge, houseGroup, 0, roofY + roofH + 0.12, 0);
  for (const sx of [-1, 1]) { const oni = box(0.34, 0.66, 0.5, mats.ridge, houseGroup, sx * 2.4, roofY + roofH + 0.3, 0); oni.rotation.z = -sx * 0.14; }
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < 6; k++) {
      const a = new THREE.Vector3(...main.point(side, 1, k / 6)), b = new THREE.Vector3(...main.point(side, 1, (k + 1) / 6));
      a.y += roofY + 0.09; b.y += roofY + 0.09;
      houseGroup.add(beam(a, b, 0.2, 0.18, mats.ridge));
    }
  }
  // Rafter tails under the front and back eaves.
  const rafterCount = 19, rafters = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.11, 1.15), mats.timber, rafterCount * 2), place = new THREE.Object3D();
  for (let i = 0; i < rafterCount; i++) for (const sz of [-1, 1]) {
    place.position.set(-4.5 + i * 0.5, roofY - 0.12, sz * 3.65); place.updateMatrix();
    rafters.setMatrixAt(i * 2 + (sz > 0 ? 1 : 0), place.matrix);
  }
  rafters.castShadow = true; houseGroup.add(rafters);

  // ── Skirt roof (hisashi) between the floors ──
  const pent = frustumRoof({ w: 10.3, d: 8.3, tw: 8.3, td: 6.4, h: 0.55, sag: 0.04, curl: 0.14, thickness: 0.1, seg: 8 });
  const pentMesh = new THREE.Mesh(pent.roof, mats.roof);
  pentMesh.position.y = floor2Y - 0.24; pentMesh.castShadow = pentMesh.receiveShadow = true; houseGroup.add(pentMesh);
  const pentEdge = new THREE.Mesh(pent.fascia, mats.timber); pentEdge.position.y = floor2Y - 0.24; houseGroup.add(pentEdge);
  box(8.3, 0.04, 6.4, mats.timber, houseGroup, 0, floor2Y + 0.29, 0);

  // ── Engawa veranda, stepping stone and noren ──
  box(8.8, 0.12, 1.1, mats.deck, houseGroup, 0, 0.66, 3.72);
  for (const x of [-4.25, -2.1, 0, 2.1, 4.25]) box(0.12, 0.6, 0.12, mats.timber, houseGroup, x, 0.3, 4.2);
  box(1.1, 0.24, 0.62, mats.stone, houseGroup, 0, 0.36, 4.72);
  box(1.4, 0.04, 0.04, mats.timber, houseGroup, 0, 0.6 + 2.24, 3.33);
  for (const x of [-0.42, 0, 0.42]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.66), mats.noren);
    panel.position.set(x, 0.6 + 1.9, 3.34); panel.castShadow = true; houseGroup.add(panel);
  }

  scene.add(houseGroup);

  // ── Lanterns ──────────────────────────────────────────────────────────────
  const lanterns = [];

  // Convert local house positions to world positions for lantern placement
  function worldPos(lx, ly, lz) {
    const v = new THREE.Vector3(lx, ly, lz);
    houseGroup.localToWorld(v);
    return v;
  }

  // We need to update the matrix first
  houseGroup.updateMatrixWorld(true);

  // Front door lanterns (wall-mounted, on each side of door)
  const doorLanternY = 0.6 + 2.0;
  const wp1 = worldPos(-1.3, doorLanternY, 3.35);
  lanterns.push(makeLantern(scene, mats, wp1.x, wp1.y, wp1.z, false));
  const wp2 = worldPos(1.3, doorLanternY, 3.35);
  lanterns.push(makeLantern(scene, mats, wp2.x, wp2.y, wp2.z, false));

  // Garden path lanterns (post lanterns)
  const pathStart = worldPos(0, 0, 5.5);
  lanterns.push(makeLantern(scene, mats, pathStart.x - 1.2, ground(pathStart.x - 1.2, pathStart.z), pathStart.z, true));
  lanterns.push(makeLantern(scene, mats, pathStart.x + 1.2, ground(pathStart.x + 1.2, pathStart.z), pathStart.z, true));

  // Corner lanterns
  const corner1 = worldPos(-4.5, 0, 3.5);
  lanterns.push(makeLantern(scene, mats, corner1.x, ground(corner1.x, corner1.z), corner1.z, true));
  const corner2 = worldPos(4.5, 0, 3.5);
  lanterns.push(makeLantern(scene, mats, corner2.x, ground(corner2.x, corner2.z), corner2.z, true));

  // ── Flower Garden ─────────────────────────────────────────────────────────
  const flowerGeo = smallFlowerGeo();
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // Garden area — in front of the house
  const gardenCenter = worldPos(0, 0, 5.8);
  const gcx = gardenCenter.x, gcz = gardenCenter.z;

  // Pink flowers
  const pinkFlowers = new THREE.InstancedMesh(flowerGeo, flMats.pink, 120);
  for (let i = 0; i < 120; i++) {
    const fx = gcx + (Math.random() - 0.5) * 7;
    const fz = gcz + (Math.random() - 0.3) * 3.5;
    const fy = ground(fx, fz);
    dummy.position.set(fx, fy + 0.02, fz);
    dummy.rotation.set(0, Math.random() * 6.28, 0);
    dummy.scale.setScalar(0.7 + Math.random() * 0.8);
    dummy.updateMatrix();
    pinkFlowers.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.95 + Math.random() * 0.04, 0.3 + Math.random() * 0.3, 0.75 + Math.random() * 0.15);
    pinkFlowers.setColorAt(i, color);
  }
  pinkFlowers.instanceColor.needsUpdate = true;
  scene.add(pinkFlowers);

  // Purple flowers (lavender-like — taller, using cylinders)
  const lavGeo = new THREE.ConeGeometry(0.03, 0.18, 5);
  const purpleFlowers = new THREE.InstancedMesh(lavGeo, flMats.purple, 80);
  for (let i = 0; i < 80; i++) {
    const fx = gcx + (Math.random() - 0.5) * 6;
    const fz = gcz + (Math.random() - 0.3) * 3;
    const fy = ground(fx, fz);
    dummy.position.set(fx, fy + 0.12, fz);
    dummy.rotation.set(0, Math.random() * 6.28, (Math.random() - 0.5) * 0.3);
    dummy.scale.setScalar(0.8 + Math.random() * 0.6);
    dummy.updateMatrix();
    purpleFlowers.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.76 + Math.random() * 0.06, 0.35 + Math.random() * 0.25, 0.5 + Math.random() * 0.2);
    purpleFlowers.setColorAt(i, color);
  }
  purpleFlowers.instanceColor.needsUpdate = true;
  scene.add(purpleFlowers);

  // Yellow wildflowers
  const yellowFlowers = new THREE.InstancedMesh(flowerGeo, flMats.yellow, 60);
  for (let i = 0; i < 60; i++) {
    const fx = gcx + (Math.random() - 0.5) * 6.5;
    const fz = gcz + (Math.random() - 0.3) * 3;
    const fy = ground(fx, fz);
    dummy.position.set(fx, fy + 0.02, fz);
    dummy.rotation.set(0, Math.random() * 6.28, 0);
    dummy.scale.setScalar(0.5 + Math.random() * 0.5);
    dummy.updateMatrix();
    yellowFlowers.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.13 + Math.random() * 0.04, 0.6 + Math.random() * 0.3, 0.55 + Math.random() * 0.2);
    yellowFlowers.setColorAt(i, color);
  }
  yellowFlowers.instanceColor.needsUpdate = true;
  scene.add(yellowFlowers);

  // Leaf clumps at flower bases
  const leafGeo = new THREE.SphereGeometry(1, 4, 3);
  leafGeo.scale(0.06, 0.04, 0.08);
  const leaves = new THREE.InstancedMesh(leafGeo, flMats.leaf, 200);
  for (let i = 0; i < 200; i++) {
    const fx = gcx + (Math.random() - 0.5) * 7.5;
    const fz = gcz + (Math.random() - 0.3) * 4;
    const fy = ground(fx, fz);
    dummy.position.set(fx, fy + 0.01, fz);
    dummy.rotation.set(Math.random() * 0.5, Math.random() * 6.28, Math.random() * 0.5);
    dummy.scale.setScalar(0.6 + Math.random() * 1.0);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.28 + Math.random() * 0.06, 0.3 + Math.random() * 0.25, 0.28 + Math.random() * 0.15);
    leaves.setColorAt(i, color);
  }
  leaves.instanceColor.needsUpdate = true;
  scene.add(leaves);

  // ── Stone stepping path ──
  const pathDir = new THREE.Vector3(
    gcx - hx, 0, gcz - hz
  ).normalize();
  for (let i = 0; i < 7; i++) {
    const px = gcx + pathDir.x * (i * 1.1 - 2) + (Math.random() - 0.5) * 0.3;
    const pz = gcz + pathDir.z * (i * 1.1 - 2) + (Math.random() - 0.5) * 0.3;
    const py = ground(px, pz);
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3 + Math.random() * 0.15, 0.35 + Math.random() * 0.15, 0.06, 7),
      mats.pathStone
    );
    stone.position.set(px, py + 0.03, pz);
    stone.rotation.y = Math.random() * 6.28;
    stone.receiveShadow = true;
    scene.add(stone);
  }

  // ── Low fence around garden ──
  const fencePoints = [
    [gcx - 4, gcz - 1.5],
    [gcx - 4, gcz + 2.5],
    [gcx + 4, gcz + 2.5],
    [gcx + 4, gcz - 1.5],
  ];
  for (let i = 0; i < fencePoints.length; i++) {
    const [x1, z1] = fencePoints[i];
    const [x2, z2] = fencePoints[(i + 1) % fencePoints.length];
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.sqrt(dx * dx + dz * dz);
    const segments = Math.floor(len / 1.2);
    for (let j = 0; j <= segments; j++) {
      const t = j / segments;
      const fx = x1 + dx * t, fz = z1 + dz * t;
      const fy = ground(fx, fz);
      // Post
      const postMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.035, 0.5, 5),
        mats.fence
      );
      postMesh.position.set(fx, fy + 0.25, fz);
      postMesh.castShadow = true;
      scene.add(postMesh);
    }
    // Horizontal rails
    const midX = (x1 + x2) / 2, midZ = (z1 + z2) / 2;
    const midY = ground(midX, midZ);
    const angle = Math.atan2(dx, dz);
    for (const rh of [0.18, 0.38]) {
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, len, 4),
        mats.fence
      );
      rail.position.set(midX, midY + rh, midZ);
      rail.rotation.z = Math.PI / 2;
      rail.rotation.y = -angle;
      // Rotate to be horizontal along the fence direction
      rail.rotation.set(0, 0, 0);
      rail.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      rail.rotateZ(Math.PI / 2);
      rail.castShadow = true;
      scene.add(rail);
    }
  }

  const living=makeLivingRoom(houseGroup);
  let exteriorState=null;
  // Hide the exterior only during the fixed interior shot on narrow screens,
  // where framing the entire TV can place the camera behind the front wall.
  const shell=houseGroup.children.filter(child=>child!==living.seat.parent);
  // ── Update function — drives lanterns by day/night ──
  return {
    living,
    setInterior(on){
      if(on&&!exteriorState){
        exteriorState=scene.children.filter(child=>child!==houseGroup&&!child.isLight&&!child.isCamera).map(child=>[child,child.visible]);
        for(const [child] of exteriorState)child.visible=false;
        scene.background=new THREE.Color('#c7b99d');
      }else if(!on&&exteriorState){for(const [child,visible] of exteriorState)child.visible=visible;exteriorState=null;scene.background=null;}
      for(const part of shell)part.visible=!on;living.setActive(on);
    },
    update(settings, time) {
      const { night } = daylight(settings.day);
      const dusk = THREE.MathUtils.smoothstep(settings.day, 0.56, 0.88);

      for (let i = 0; i < lanterns.length; i++) {
        const l = lanterns[i];
        l.light.visible=dusk>.01;
        // Warm glow that comes on at dusk, with subtle flicker
        const flicker = 1 + Math.sin(time * 3.1 + i * 1.7) * 0.03 + Math.sin(time * 7.3 + i * 2.9) * 0.015;
        l.light.intensity = dusk * 3.5 * flicker;
        l.glass.material.emissiveIntensity = dusk * 2.5;
        l.glass.material.opacity = 0.18 + dusk * 0.35;
      }

      // Window glow at night
      const windowGlow = dusk * 1.8;
      mats.glass.emissiveIntensity = windowGlow;
    }
  };
}
