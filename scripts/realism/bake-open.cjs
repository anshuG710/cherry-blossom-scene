// How much of the sky each spot in the valley sees: looks down on the finished scene from a hundred directions spread
// over the sky, using the sun's own shadow map, and counts how often the spot is in the open.
//   npm run dev -- --port 5199 &   then   node scripts/realism/bake-open.cjs 5199      (needs Playwright: npm i --no-save playwright)
// Writes src/assets/real/open.png: r at the ground, g four metres up, b height of whatever covers the spot (16 m = 1).
// Covers x -64..64, z -76..52, like the ground plan. Run it again after moving a building or a tree.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [, , port = 5199, count = 96] = process.argv, out = path.join(__dirname, '../../src/assets/real/open.png');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 64, height: 64 } }), page = await context.newPage(); page.on('pageerror', e => console.log('page:', e.message));
  await context.route('**/*', route => { const u = new URL(route.request().url()); return ['localhost', '127.0.0.1'].includes(u.hostname) || ['data:', 'blob:'].includes(u.protocol) ? route.continue() : route.abort(); });
  await page.goto(`http://127.0.0.1:${port}/?quality=eco&capture=1&step=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__scene && document.querySelector('#loading').classList.contains('done'), null, { timeout: 90000 });
  const url = await page.evaluate(async count => {
    const { THREE, renderer, scene, camera, sun, listener } = window.__scene, S = 256; listener.root.visible = false; const { crowd, beasts, life } = window.__scene.village; for (const living of [crowd, beasts, life]) living.root.visible = false;   // who and what moves throws no lasting shade
    for (const o of scene.children) if (/falling petals|resting petals/.test(o.name)) o.visible = false;
    sun.target.position.set(0, 2, -12); sun.target.updateMatrixWorld(); Object.assign(sun.shadow.camera, { left: -92, right: 92, top: 92, bottom: -92, near: 1, far: 320 }); sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(3072, 3072); sun.shadow.map?.dispose(); sun.shadow.map = null;
    const { valleyGLSL } = await import('/src/shared.js');
    const target = new THREE.WebGLRenderTarget(S, S, { type: THREE.FloatType, depthBuffer: false }), tiny = new THREE.WebGLRenderTarget(4, 4);
    renderer.getContext().getExtension('EXT_float_blend');
    const make = main => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { map: { value: null }, at: { value: new THREE.Matrix4() } }, vertexShader: 'varying vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `#include <packing>\nvarying vec2 q;uniform sampler2D map;uniform mat4 at;${valleyGLSL}
        float seen(vec3 p){vec3 c=(at*vec4(p,1.)).xyz;return step(c.z-.0009,unpackRGBAToDepth(texture2D(map,c.xy)));}
        void main(){vec2 p=q*128.-vec2(64.,76.);${main}}` });
    const look = make('gl_FragColor=vec4(seen(vec3(p.x,max(groundAt(p),.19)+.2,p.y)),seen(vec3(p.x,4.,p.y)),0.,1.);');
    const above = make('vec3 c=(at*vec4(p.x,0.,p.y,1.)).xyz;float z=unpackRGBAToDepth(texture2D(map,c.xy));gl_FragColor=vec4(0.,0.,z>.999?0.:clamp((c.z-z)*319./16.,0.,1.),0.);');
    const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), look), stage = new THREE.Scene(), flat = new THREE.Camera(); quad.frustumCulled = false; stage.add(quad);
    renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.autoClear = false;
    const from = (dir, material) => {
      sun.position.copy(dir).multiplyScalar(160).add(sun.target.position); sun.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(tiny); renderer.render(scene, camera);
      quad.material = material; material.uniforms.map.value = sun.shadow.map.texture; material.uniforms.at.value.copy(sun.shadow.matrix); renderer.setRenderTarget(target); renderer.render(stage, flat);
    };
    for (let i = 0; i < count; i++) { const r = Math.sqrt((i + .5) / count), a = i * 2.39996323; from(new THREE.Vector3(Math.cos(a) * r, Math.max(.08, Math.sqrt(1 - r * r)), Math.sin(a) * r).normalize(), look); }
    from(new THREE.Vector3(.0005, 1, .0005).normalize(), above);
    const data = new Float32Array(S * S * 4); renderer.readRenderTargetPixels(target, 0, 0, S, S, data);
    const canvas = Object.assign(document.createElement('canvas'), { width: S, height: S }), context = canvas.getContext('2d'), image = context.createImageData(S, S);
    const soft = (x, y, c) => { let sum = 0, w = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= S || Y >= S) continue; const k = (2 - Math.abs(i)) * (2 - Math.abs(j)); sum += data[(Y * S + X) * 4 + c] * k; w += k; } return sum / w; };
    const tallest = (x, y) => { let high = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) high = Math.max(high, data[(Math.min(S - 1, Math.max(0, y + j)) * S + Math.min(S - 1, Math.max(0, x + i))) * 4 + 2]); return high; };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = ((S - 1 - y) * S + x) * 4; for (let c = 0; c < 2; c++) image.data[o + c] = Math.round(soft(x, y, c) / count * 51) * 5; image.data[o + 2] = Math.round(tallest(x, y) * 51) * 5; image.data[o + 3] = 255; }
    context.putImageData(image, 0, 0); return canvas.toDataURL('image/png');
  }, +count);
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); console.log('open.png', (fs.statSync(out).size / 1024).toFixed(0), 'KB'); await browser.close();
})().catch(e => { console.error('FAILED', e.message.slice(0, 800)); process.exit(1); });
