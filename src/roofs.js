import * as THREE from 'three';

// A roof built as a frustum: an eave rectangle (w × d) at y = 0 rising to a top rectangle (tw × td) at y = h.
// td = 0 gives a hipped roof with a ridge, tw = td = 0 a pyramid, and a top close to the walls a skirt roof.
// sag bows each slope inward (thatch settles; tiles sweep), curl lifts the corners of the eaves (Japanese
// tiled roofs). UVs run in metres: u along the eave, v up the slope, so tile and straw textures line up.
export function frustumRoof({ w, d, tw = 0, td = 0, h, sag = 0, curl = 0, thickness = .12, seg = 10 }) {
  const sides = [
    [[-w / 2, d / 2], [w / 2, d / 2], [-tw / 2, td / 2], [tw / 2, td / 2]],
    [[w / 2, d / 2], [w / 2, -d / 2], [tw / 2, td / 2], [tw / 2, -td / 2]],
    [[w / 2, -d / 2], [-w / 2, -d / 2], [tw / 2, -td / 2], [-tw / 2, -td / 2]],
    [[-w / 2, -d / 2], [-w / 2, d / 2], [-tw / 2, -td / 2], [-tw / 2, td / 2]],
  ];
  const point = (side, u, v) => {
    const [b0, b1, t0, t1] = side;
    const bx = b0[0] + (b1[0] - b0[0]) * u, bz = b0[1] + (b1[1] - b0[1]) * u;
    const tx = t0[0] + (t1[0] - t0[0]) * u, tz = t0[1] + (t1[1] - t0[1]) * u;
    const corner = Math.pow(Math.abs(2 * u - 1), 3) * (1 - v) * (1 - v);
    return [bx + (tx - bx) * v, h * v - sag * 4 * v * (1 - v) + curl * corner, bz + (tz - bz) * v];
  };
  const pos = [], uv = [], idx = [], fpos = [], fuv = [], fidx = [];
  for (const side of sides) {
    const base = pos.length / 3, eave = Math.hypot(side[1][0] - side[0][0], side[1][1] - side[0][1]);
    const run = Math.hypot((side[2][0] + side[3][0] - side[0][0] - side[1][0]) / 2, (side[2][1] + side[3][1] - side[0][1] - side[1][1]) / 2);
    const slope = Math.hypot(run, h);
    for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
      const u = i / seg, v = j / seg, p = point(side, u, v);
      pos.push(...p); uv.push((u - .5) * eave, v * slope);
      if (i < seg && j < seg) { const a = base + j * (seg + 1) + i; idx.push(a, a + 1, a + seg + 1, a + 1, a + seg + 2, a + seg + 1); }
    }
    // The eave's cut edge: a strip hanging below the bottom row.
    const fb = fpos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const p = point(side, i / seg, 0);
      fpos.push(...p, p[0], p[1] - thickness, p[2]); fuv.push(i / seg, 1, i / seg, 0);
      if (i < seg) { const a = fb + i * 2; fidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  const roof = new THREE.BufferGeometry();
  roof.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  roof.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  roof.setIndex(idx); roof.computeVertexNormals();
  const fascia = new THREE.BufferGeometry();
  fascia.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
  fascia.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2));
  fascia.setIndex(fidx); fascia.computeVertexNormals();
  return { roof, fascia, point: (s, u, v) => point(sides[s], u, v) };
}

// A box stretched between two points (hip ridges, rafters, bars).
export function beam(a, b, width, height, material) {
  const length = a.distanceTo(b);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), material);
  mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.lookAt(b);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function canvasTexture(width, height, draw, repeat = [1, 1], color = true) {
  if (typeof document === 'undefined') return new THREE.Texture(); // headless tests have no canvas
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(...repeat); texture.anisotropy = 8;
  return texture;
}

let seed = 5813;
const rand = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };

// Kawara: rows of rounded clay tiles in blue-grey, each course with a lip. 8 columns per 2.4 m.
export function kawaraMaterial() {
  const map = canvasTexture(256, 256, (ctx, W, H) => {
    for (let x = 0; x < W; x++) {
      const t = (x % 32) / 32, round = Math.cos((t - .5) * Math.PI);
      const v = 52 + round * 46;
      ctx.fillStyle = `rgb(${v * .92},${v * .97},${v * 1.08})`; ctx.fillRect(x, 0, 1, H);
    }
    for (let y = 0; y < H; y += 32) {
      ctx.fillStyle = 'rgba(10,12,18,.55)'; ctx.fillRect(0, y, W, 3);
      ctx.fillStyle = 'rgba(190,200,215,.18)'; ctx.fillRect(0, y + 3, W, 2);
      for (let x = 0; x < W; x += 32) {
        const k = rand() * .14 - .07;
        ctx.fillStyle = k > 0 ? `rgba(255,255,255,${k})` : `rgba(0,0,0,${-k})`; ctx.fillRect(x, y + 5, 32, 27);
      }
    }
  }, [1 / 2.4, 1 / 2.4]);
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: .06, roughness: .72, metalness: 0, color: '#c9d0dc', side: THREE.DoubleSide });
}

// Thatch: dense straw strokes running down the slope, darker and mossy toward the eaves.
export function thatchMaterial() {
  const map = canvasTexture(256, 256, (ctx, W, H) => {
    ctx.fillStyle = '#7d6644'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 5200; i++) {
      const x = rand() * W, y = rand() * H, len = 8 + rand() * 26, light = rand();
      ctx.strokeStyle = light > .7 ? 'rgba(214,186,128,.5)' : light > .35 ? 'rgba(150,120,78,.45)' : 'rgba(62,48,32,.45)';
      ctx.lineWidth = .7 + rand() * .9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - .5) * 3, y + len); ctx.stroke();
    }
    for (let i = 0; i < 26; i++) {
      const x = rand() * W, y = rand() * H, r = 6 + rand() * 16;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(78,96,48,.35)'); g.addColorStop(1, 'rgba(78,96,48,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }, [1 / 1.6, 1 / 1.6]);
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: .12, roughness: 1, side: THREE.DoubleSide });
}

// Shoji: a paper panel with a kumiko lattice. The same map lights the paper from inside after dusk.
export function shojiMaterial(columns = 3, rows = 4) {
  const map = canvasTexture(128, 160, (ctx, W, H) => {
    ctx.fillStyle = '#efe6cf'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 400; i++) { ctx.fillStyle = `rgba(150,130,100,${rand() * .05})`; ctx.fillRect(rand() * W, rand() * H, 2, 2); }
    ctx.fillStyle = '#3a2a1f';
    for (let c = 1; c < columns; c++) ctx.fillRect(c * W / columns - 2, 0, 4, H);
    for (let r = 1; r < rows; r++) ctx.fillRect(0, r * H / rows - 2, W, 4);
    ctx.fillRect(0, 0, W, 6); ctx.fillRect(0, H - 6, W, 6); ctx.fillRect(0, 0, 6, H); ctx.fillRect(W - 6, 0, 6, H);
  });
  return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffc26e', emissiveIntensity: 0, roughness: .9, side: THREE.DoubleSide });
}

// Noren: indigo doorway curtain panels with a pale crest.
export function norenMaterial() {
  const map = canvasTexture(64, 128, (ctx, W, H) => {
    ctx.fillStyle = '#26365c'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#e9e3d3'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(W / 2, H * .42, 15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W / 2 - 9, H * .42); ctx.lineTo(W / 2 + 9, H * .42); ctx.stroke();
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.DoubleSide });
}
