// 3D hole view (three.js). Builds terrain + scenery from courses.js geometry and the hole's Hole3D data.
// World yards (x right, y up the hole) map to three.js as (x, height, -y).
const View3D = (() => {
  const T = () => window.THREE;
  let renderer, scene, camera, group, sky, ball, tracer, aimLine, groundAt, builtKey = '', camFrom = null, grassTex = null;
  let aimKey, targetRing, previousRound;
  let camMode = 'behind', shotCam = null, hitCam = null, wasAnimating = false, settle = null;
  let pathSegs = [], tufts = null, flag = null, flagBase = null, waters = [], lastArgs = null, camCur = null, lastT = 0, holeRef = null, tuftAt = '';
  const uTime = { value: 0 }, sunView = { value: null };
  const BALL_R = 0.0233, PEG = 0.025;     // 1.68-inch ball radius and tee peg height, in yards
  let askedAt = 0, drawnAt = 0, asked = false;
  let thin = 1, slowTime = 0, slowFrames = 0;     // share of blades drawn, lowered on devices that can't keep up
  let blades = null, bladesAt = '', grid = null, field = null;
  let birds = [], lieTex = null, skyLight = null, peg, blob, leafTex, barkTex, pmrem; const foliage = {};
  let leafAtlas = null, photoBark = null, assetsReady = false, ezTemplates = null, treeLOD = null, grassModel = null;
  const EZ_ASSETS = 'vendor/ez-tree/';   // MIT, from the ez-tree package
  // Graphics levels (Settings). ratio: sharpness cap; shadow: shadow map size, 0 = none; trees: yards of full 3D trees, pictures beyond; blades: share of grass blades; mirror: ponds reflect trees, not just sky
  const LEVELS = {
    high: { ratio: 2, shadow: 4096, trees: 140, blades: 1, mirror: true },
    medium: { ratio: 1.5, shadow: 2048, trees: 80, blades: 0.4, mirror: true },
    low: { ratio: 1, shadow: 0, trees: 35, blades: 0, mirror: false },
  };
  let Q = LEVELS.high, showAim = true;   // CC0 photo textures from textures/ (see CREDITS.txt)

  // Leaf cards light like one round crown instead of hundreds of separate flat cards (which go black on the shaded side).
  function roundCrown(s) {
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      objectNormal = normalize(mix(objectNormal, normalize(vec3(position.x, 0.7 * length(position.xz) + 0.01, position.z)), 0.85));`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), diffuseColor.rgb, 0.84);');
  }
  // Wind: bend a mesh's vertices sideways by height, phase-shifted by where each instance stands.
  function sway(material, amp, leaf = false) {
    material.onBeforeCompile = s => {
      s.uniforms.uTime = uTime;
      if (leaf === 'crown') { roundCrown(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vMapUv, -0.8);'); }
      if (leaf === 'turf') s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');   // both sides lit alike
      else if (leaf) {
        s.uniforms.sunView = sunView;
        s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>',
          'diffuseColor.a = min(1.0, diffuseColor.a * (1.0 + clamp((length(vViewPosition) - 22.0) / 45.0, 0.0, 2.5)));\n#include <alphatest_fragment>');
        s.fragmentShader = 'uniform vec3 sunView;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
          float back = pow(max(dot(-normalize(vViewPosition), sunView), 0.0), 5.0);
          ${leaf === 'crown' ? `
          vec3 card = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));                // each leaf catches the light its own way up close
          float facing = dot(card, sunView), closeUp = 1.0 - smoothstep(35.0, 90.0, length(vViewPosition));
          float gloss = pow(max(dot(card, normalize(sunView + normalize(vViewPosition))), 0.0), 24.0);
          outgoingLight *= mix(1.0, 0.68 + 0.62 * max(facing, 0.0), closeUp);
          outgoingLight += diffuseColor.rgb * (vec3(1.25, 1.3, 0.35) * max(-facing, 0.0) * 0.55 + vec3(0.9, 1.0, 1.05) * gloss * 0.7) * closeUp * clamp(dot(reflectedLight.directDiffuse, vec3(2.0)) , 0.0, 1.0);
          ` : ''}
          outgoingLight += diffuseColor.rgb * vec3(1.0, 1.08, 0.5) * back * 0.9;
          #include <opaque_fragment>`);
      }
      s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3]);
        #else
          vec3 ip = vec3(0.0);
        #endif
        float gust = sin(uTime * 1.6 + ip.x * 0.11 + ip.z * 0.07) + 0.45 * sin(uTime * 3.3 + ip.x * 0.31 - ip.z * 0.17);
        float bend = max(transformed.y + 0.5, 0.0);
        transformed.x += gust * ${amp.toFixed(4)} * bend;
        transformed.z += gust * ${(amp * 0.5).toFixed(4)} * bend;`);
    };
    material.customProgramCacheKey = () => 'sway' + amp + leaf;
    return material;
  }
  const MOOD = {
    morning: { zenith: 0x205fc4, horizon: 0xb8d6ee, sun: [-0.75, 0.55, 0.3], sunColor: 0xfff0d8, sunI: 3.1, hemiI: 1.0, clouds: 0.4 },
    noon: { zenith: 0x1a5ac4, horizon: 0xaad0ee, sun: [0.45, 0.8, 0.3], sunColor: 0xfffaf0, sunI: 3.0, hemiI: 1.0, clouds: 0.46 },
    evening: { zenith: 0x3f6db8, horizon: 0xf3cda2, sun: [0.85, 0.27, -0.35], sunColor: 0xffc489, sunI: 3.2, hemiI: 1.15, clouds: 0.48 },
  };
  const PALETTE = {
    parkland: { fairway: 0x7ba34a, cut: 0x5c8a3c, green: 0x84b85a, tee: 0x7ba34a, rough: 0x587a3a, trees: 0x43592c, ob: 0x3c5128, bunker: 0xe6d7a8, water: 0x2a5873 },
    // links: firm, tawny fescue and marram-covered dunes instead of forest floor
    links: { fairway: 0x77a04c, cut: 0x7e9a52, green: 0x80b254, tee: 0x77a04c, rough: 0x96a05c, trees: 0xbcaa76, ob: 0xae9e6c, bunker: 0xeadfb2, water: 0x2f6680 },
    // desert: watered turf cut into red ground; alpine: cooler, darker grass under grey peaks
    desert: { fairway: 0x74a94a, cut: 0x86a052, green: 0x80b652, tee: 0x74a94a, rough: 0xc08a58, trees: 0xb9764a, ob: 0xae6a42, bunker: 0xf2e2bd, water: 0x2f6f86 },
    alpine: { fairway: 0x76a24e, cut: 0x5a883f, green: 0x80b55a, tee: 0x76a24e, rough: 0x537642, trees: 0x2b5134, ob: 0x2a4a33, bunker: 0xe9e2cf, water: 0x2b6a86 },
    // tropical: beach running into the sea; autumn: turning leaves; winter: mown turf through snow
    tropical: { fairway: 0x7cb04d, cut: 0x649c42, green: 0x88c25c, tee: 0x7cb04d, rough: 0x5b963f, trees: 0x7fa04c, ob: 0xe3d0a0, bunker: 0xf6ebcb, water: 0x1f8fa3 },
    autumn: { fairway: 0x7aa64a, cut: 0x6f8f3e, green: 0x82b254, tee: 0x7aa64a, rough: 0x7d7a3a, trees: 0x8a5a2c, ob: 0x7c4f28, bunker: 0xe9d9ab, water: 0x2f5568 },
    winter: { fairway: 0x6f9f5c, cut: 0xa9bfae, green: 0x7cae5e, tee: 0x6f9f5c, rough: 0xc6d2da, trees: 0xd0dbe2, ob: 0xd0dbe2, bunker: 0xcdb98a, water: 0x7fa6b8 },
  };
  // Season colors multiplied over a tree's own leaves, one picked per tree.
  const LEAVES = {
    alpine: { birch: [[1.7, 1.35, 0.8], [1.5, 1.25, 0.8]] },
    parkland: { summer: [[1.05, 0.88, 0.8], [0.9, 0.8, 0.8], [1.2, 0.95, 0.75]] },
    autumn: { oak: [[2.6, 0.8, 0.45], [3, 1.2, 0.4], [2.1, 0.5, 0.4]], birch: [[2.4, 1.5, 0.35], [2.7, 1.2, 0.35]] },
    winter: { pine: [[2.3, 2.2, 3.2], [1.6, 1.6, 2.2]] },
  };
  const leafTint = (h, kind, rnd) => { const set = LEAVES[h.style]?.[kind]; return new (T().Color)(...(set ? set[rnd() * set.length | 0] : [1, 1, 1])); };
  const TREE = {   // crown color, trunk color, trunk share of height
    pine: [0x3a6c3c, 0x4e3a2a, 0.28], oak: [0x4a7d36, 0x56412f, 0.42], birch: [0x86b155, 0xd8d4c8, 0.38],
  };
  // Real turf photographs far greyer and cooler than "grass green": pull every green in the palettes toward that.
  function naturalGreens() {
    const c = new (T().Color)(), o = {};
    for (const p of Object.values(PALETTE)) for (const k of ['fairway', 'cut', 'green', 'tee', 'rough', 'trees', 'ob']) {
      c.set(p[k]).getHSL(o, T().SRGBColorSpace); if (o.h < 0.17 || o.h > 0.45) continue;
      p[k] = c.setHSL(o.h + (0.305 - o.h) * 0.45, o.s * 0.68, o.l * 0.9, T().SRGBColorSpace).getHex();
    }
  }
  let LIE_COLOR = PALETTE.parkland;
  const V = (x, y, z) => new (T().Vector3)(x, z, -y);
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };   // 0..1

  function canvasTex(w, h, draw, srgb = true) {
    const THREE = T(), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  // Leaf clusters: overlapping light and dark leaves so crowns read as foliage, not plastic.
  const leafTexture = () => canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = 'rgb(185,185,185)'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const v = 150 + Math.random() * 105 | 0, r = 2 + Math.random() * 4.5;
      c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath();
      c.ellipse(Math.random() * w, Math.random() * h, r, r * 0.55, Math.random() * Math.PI, 0, 7); c.fill();
    }
  });
  // Bark: vertical furrows plus short dark marks (which make white birch bark read as birch).
  const barkTexture = () => canvasTex(64, 256, (c, w, h) => {
    c.fillStyle = 'rgb(205,205,205)'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const v = 60 + Math.random() * 90 | 0; c.strokeStyle = `rgba(${v},${v},${v},0.55)`; c.lineWidth = 1 + Math.random() * 2.5;
      const x = Math.random() * w; c.beginPath(); c.moveTo(x, 0);
      for (let y = 0; y <= h; y += 16) c.lineTo(x + Math.sin(y * 0.05 + i) * 3, y); c.stroke();
    }
    for (let i = 0; i < 70; i++) { c.fillStyle = 'rgba(40,36,32,0.6)'; c.fillRect(Math.random() * w, Math.random() * h, 4 + Math.random() * 10, 1.5 + Math.random() * 2); }
  });
  // Golf ball dimples as a bump map (dark = dimple).
  const dimpleTexture = () => canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    for (let row = 0, y = 4; y < h; row++, y += 9) for (let x = (row % 2) * 5; x < w; x += 10) {
      const g = c.createRadialGradient(x, y, 0, x, y, 4.6); g.addColorStop(0, '#6a6a6a'); g.addColorStop(1, '#ffffff');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, 4.6, 0, 7); c.fill();
    }
  }, false);
  const blobTexture = () => canvasTex(64, 64, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, w);
  });

  // Fine speckle and blade streaks that make grass and sand read as a surface instead of flat paint.
  function makeGrassTexture() {
    const THREE = T(), n = 256, cv = document.createElement('canvas'); cv.width = cv.height = n;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const v = 214 + hash(i % n, (i / n) | 0) * 41 - (hash(i * 7 % n, i % 13) < 0.08 ? 30 : 0);
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    for (let i = 0; i < 5000; i++) {                       // short blade strokes
      const x = Math.random() * n, y = Math.random() * n, l = 2 + Math.random() * 5, a = -Math.PI / 2 + (Math.random() - 0.5) * 0.9;
      const v = Math.random() < 0.5 ? 255 : 150; ctx.strokeStyle = `rgba(${v},${v},${v},0.22)`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }

  // Combine several shapes into one geometry, with baked shading: darker low down and deep inside the crown.
  function merge(parts) {
    const THREE = T(), pos = [], nor = [], uv = [], col = [];
    for (const g of parts) {
      const ni = g.index ? g.toNonIndexed() : g;
      pos.push(...ni.attributes.position.array); nor.push(...ni.attributes.normal.array); uv.push(...ni.attributes.uv.array);
    }
    for (let i = 0; i < pos.length; i += 3) {
      const hgt = Math.min(1, Math.max(0, (pos[i + 1] + 0.45) / 0.9)), out = Math.min(1, Math.hypot(pos[i], pos[i + 2]) / 0.3);
      const v = (0.66 + 0.4 * hgt) * (0.8 + 0.22 * out); col.push(v, v, v);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return out;
  }
  // A foliage clump: a sphere with a noisy, uneven surface (normals stay round so it shades softly).
  function lump(r, x, y, z, sy = 1, amt = 0.2, detail = 2) {
    const g = new (T().IcosahedronGeometry)(r, detail), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const k = 1 + amt * Math.sin(vx * 41 + vy * 13) * Math.sin(vy * 31 - vz * 19) * Math.sin(vz * 27 + vx * 11);
      p.setXYZ(i, vx * k, vy * k * sy, vz * k);
    }
    return g.translate(x, y, z);
  }
  // Where the foliage masses sit in a crown (unit tree space): [x, y, z, radius, vertical stretch].
  function crownLayout(kind) {
    if (kind === 'birch') return Array.from({ length: 8 }, (_, i) => { const a = i * 2.3, rr = 0.05 + 0.05 * Math.sin(i); return [Math.cos(a) * rr, -0.32 + i * 0.09, Math.sin(a) * rr, 0.1 + 0.03 * Math.sin(i * 1.7), 1.35]; });
    const out = [[0, 0, 0, 0.22, 1]];                                   // oak: a broad dome of uneven masses
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, y = -0.17 + 0.32 * (i / 10), rr = 0.22 * Math.sqrt(Math.max(0.15, 1 - (y / 0.3) ** 2));
      out.push([Math.cos(a) * rr, y, Math.sin(a) * rr, 0.13 + 0.05 * Math.abs(Math.sin(i * 1.3)), 0.9]);
    }
    return out;
  }
  // Solid inner core: shrunk so the leaf cards around it form the visible, ragged outline.
  function crownGeometry(kind) {
    const THREE = T();
    if (kind === 'pine') {          // tiered cone core
      const tiers = [];
      for (let t = 0; t < 6; t++) {
        const f = t / 5, r = 0.3 * (1 - f * 0.8), hh = 0.22;
        tiers.push(new THREE.ConeGeometry(r, hh, 12, 1).translate(0, -0.45 + f * 0.7 + hh / 2, 0));
      }
      return merge(tiers);
    }
    return merge(crownLayout(kind).map(([x, y, z, r, sy]) => lump(r * 0.64, x, y, z, sy, 0.12)));
  }
  // Leaf / needle cards: many small alpha-cut quads on the crown's surface, so light shows through the edges.
  function cardsGeometry(kind) {
    const THREE = T(), pos = [], nor = [], uv = [], col = [], up = new THREE.Vector3(0, 1, 0);
    let sd = kind.length * 977 + 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const quad = (c, ax, ay, sx, sy, n) => {
      const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => c.clone().addScaledVector(ax, u * sx).addScaledVector(ay, v * sy));
      const shade = (0.62 + 0.45 * Math.min(1, Math.max(0, (c.y + 0.45) / 0.9))) * (0.85 + 0.25 * r());
      const tr = 0.92 + 0.16 * r(), tb = 0.8 + 0.25 * r();                                  // some leaves yellower, some bluer
      for (const [i, u, v] of [[0, 0, 0], [1, 1, 0], [2, 1, 1], [0, 0, 0], [2, 1, 1], [3, 0, 1]]) {
        pos.push(P[i].x, P[i].y, P[i].z); uv.push(u, v); nor.push(n.x, n.y, n.z); col.push(shade * tr, shade, shade * tb);
      }
    };
    if (kind === 'pine') {                // drooping branches radiating from the trunk, tier by tier
      for (let t = 0; t < 6; t++) {
        const f = t / 5, Rt = 0.38 * (1 - f * 0.78), y0 = -0.45 + f * 0.7 + 0.05, k = 17 - t;
        for (let i = 0; i < k * 2; i++) {
          const inner = i >= k, R = inner ? Rt * 0.62 : Rt, y = inner ? y0 + 0.05 : y0;
          const a = (i % k) / k * Math.PI * 2 + (inner ? Math.PI / k : 0) + r() * 0.5, droop = 0.35 + r() * 0.25;
          const out = new THREE.Vector3(Math.cos(a), -droop, Math.sin(a)).normalize();
          const side = new THREE.Vector3().crossVectors(out, up).normalize().applyAxisAngle(out, (r() - 0.5) * 0.6);
          const c = out.clone().multiplyScalar(R * 0.5).add(new THREE.Vector3(0, y, 0));
          quad(c, out, side, R * 0.52, R * 0.3, new THREE.Vector3(Math.cos(a), 0.6, Math.sin(a)).normalize());
        }
      }
      quad(new THREE.Vector3(0, 0.36, 0), up, new THREE.Vector3(1, 0, 0), 0.08, 0.05, new THREE.Vector3(0, 1, 0));   // leader
      quad(new THREE.Vector3(0, 0.36, 0), up, new THREE.Vector3(0, 0, 1), 0.08, 0.05, new THREE.Vector3(0, 1, 0));
    } else {
      const layout = crownLayout(kind), N = kind === 'birch' ? 200 : 240, size = kind === 'birch' ? 0.062 : 0.088;
      for (let i = 0; i < N; i++) {
        const [x, y, z, rad0, sy] = layout[Math.floor(r() * layout.length)], rad = rad0 * (0.78 + r() * 0.32);
        const dir = new THREE.Vector3(r() * 2 - 1, r() * 1.6 - 0.5, r() * 2 - 1).normalize();
        const c = new THREE.Vector3(x + dir.x * rad, y + dir.y * rad * sy, z + dir.z * rad);
        const ax = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(r() - 0.5, 1, r() - 0.5)).normalize();
        const ay = new THREE.Vector3().crossVectors(dir, ax).normalize();
        const sz = size * (0.75 + r() * 0.5);
        quad(c, ax, ay, sz, sz, dir);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  // Main limbs forking from the top of the trunk up into the crown (oak and birch), seen through the gaps.
  function limbsGeometry(kind) {
    const THREE = T(), up = new THREE.Vector3(0, 1, 0), parts = [];
    const ends = kind === 'birch' ? [[0.05, 0.25, 0.02], [-0.06, 0.1, -0.04], [0.02, 0.35, -0.05]]
      : [[0.22, 0.08, 0.1], [-0.2, 0.05, -0.12], [0.05, 0.18, -0.2], [-0.08, 0.2, 0.18], [0.0, 0.25, 0.0]];
    const base = new THREE.Vector3(0, -0.5, 0);
    for (const e of ends) {
      const end = new THREE.Vector3(...e), d = end.clone().sub(base), len = d.length();
      const g = new THREE.CylinderGeometry(0.008, 0.022, len, 6);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize()));
      parts.push(g.translate((base.x + end.x) / 2, (base.y + end.y) / 2, (base.z + end.z) / 2));
    }
    return merge(parts);
  }
  // Alpha-cut foliage sprites: needles along a twig for pines; pointed, veined leaves on little twigs for broadleaf trees.
  function foliageTexture(kind) {
    return canvasTex(256, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const tone = (lo, hi) => { const v = lo + Math.random() * (hi - lo); return `rgb(${v * (0.9 + Math.random() * 0.12) | 0},${v | 0},${v * (0.78 + Math.random() * 0.15) | 0})`; };
      if (kind === 'pine') {
        c.strokeStyle = 'rgb(105,92,80)'; c.lineWidth = 4; c.beginPath(); c.moveTo(4, h / 2); c.lineTo(w - 10, h / 2); c.stroke();
        for (let i = 0; i < 900; i++) {
          const x = 6 + Math.random() * (w - 20), side = Math.random() < 0.5 ? -1 : 1, len = (1 - x / w) * 70 + 18;
          c.strokeStyle = tone(130, 245); c.lineWidth = 1.6;
          c.beginPath(); c.moveTo(x, h / 2); c.lineTo(x + len * 0.45, h / 2 + side * len * (0.55 + Math.random() * 0.45)); c.stroke();
        }
        return;
      }
      if (leafAtlas) {                                   // real photographed leaves, stem-first along little twigs
        const S = 512, cell = leafAtlas.width / 3, Lp = kind === 'oak' ? 92 : 62;
        c.canvas.width = c.canvas.height = S; c.clearRect(0, 0, S, S);
        const photo = (x, y, a, sc) => {
          const i = Math.floor(Math.random() * 9), L = Lp * sc;
          c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2); c.globalAlpha = 1;
          c.drawImage(leafAtlas, (i % 3) * cell, Math.floor(i / 3) * cell, cell, cell, -L / 2, -L * 0.97, L, L);
          c.restore();
        };
        for (let t = 0; t < 8; t++) {
          const a = t / 8 * Math.PI * 2 + Math.random() * 0.5, len = 150 + Math.random() * 80;
          c.strokeStyle = 'rgb(88,74,60)'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(S / 2, S / 2); c.lineTo(S / 2 + Math.cos(a) * len, S / 2 + Math.sin(a) * len); c.stroke();
          for (let d = 24; d < len; d += Lp * 0.42) {
            const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, side = Math.round(d / (Lp * 0.42)) % 2 ? 1 : -1;
            photo(x, y, a + side * (0.6 + Math.random() * 0.6), 0.75 + Math.random() * 0.4);
          }
          photo(S / 2 + Math.cos(a) * len, S / 2 + Math.sin(a) * len, a + (Math.random() - 0.5) * 0.3, 0.95);
        }
        for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, d = Math.random() * 70; photo(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, Math.random() * 6.28, 0.8 + Math.random() * 0.3); }
        return;
      }
      const L = kind === 'oak' ? 26 : 16, W = kind === 'oak' ? 10 : 6.5;
      const leaf = (x, y, a, s) => {
        const dx = Math.cos(a), dy = Math.sin(a), px = -dy, py = dx, l = L * s, wd = W * s;
        c.fillStyle = tone(135, 245); c.beginPath(); c.moveTo(x, y);
        c.quadraticCurveTo(x + dx * l * 0.45 + px * wd, y + dy * l * 0.45 + py * wd, x + dx * l, y + dy * l);
        c.quadraticCurveTo(x + dx * l * 0.45 - px * wd, y + dy * l * 0.45 - py * wd, x, y); c.fill();
        c.strokeStyle = 'rgba(60,60,50,0.35)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx * l * 0.9, y + dy * l * 0.9); c.stroke();
      };
      for (let t = 0; t < 7; t++) {                         // twigs radiating from the middle, leaves alternating along them
        const a = t / 7 * Math.PI * 2 + Math.random() * 0.6, len = 60 + Math.random() * 45;
        c.strokeStyle = 'rgb(95,82,70)'; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2 + Math.cos(a) * len, h / 2 + Math.sin(a) * len); c.stroke();
        for (let d = 14; d < len; d += L * 0.55) {
          const x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d, side = (d / (L * 0.55)) % 2 < 1 ? 1 : -1;
          leaf(x, y, a + side * (0.7 + Math.random() * 0.5), 0.75 + Math.random() * 0.45);
        }
        leaf(w / 2 + Math.cos(a) * len, h / 2 + Math.sin(a) * len, a + (Math.random() - 0.5) * 0.4, 0.9);
      }
      for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, d = Math.random() * 40; leaf(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, Math.random() * 6.28, 0.8 + Math.random() * 0.4); }
    });
  }

  // A few ez-tree variants per kind, generated once; holes place instanced copies of them.
  // Darken leaves deep inside and under the crown, where little sky reaches: this is what gives a real tree its volume.
  function hollow(geo) {
    geo.computeBoundingBox(); const b = geo.boundingBox, c = b.getCenter(new (T().Vector3)()), s = b.getSize(new (T().Vector3)()).multiplyScalar(0.5), p = geo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = (p.getX(i) - c.x) / s.x, y = (p.getY(i) - c.y) / s.y, z = (p.getZ(i) - c.z) / s.z, out = Math.min(1, Math.hypot(x, y, z) / 0.95), k = (0.28 + 0.72 * out ** 1.6) * (0.78 + 0.22 * y);
      const leaf = i >> 2, vary = 0.88 + 0.24 * hash(leaf, 3); col[i * 3] = k * vary; col[i * 3 + 1] = k * vary; col[i * 3 + 2] = k * (vary + 0.06);
    }
    geo.setAttribute('color', new (T().BufferAttribute)(col, 3));
  }
  function makeEzTemplates({ Tree }) {
    const THREE = T(), out = {}, box = new THREE.Box3();
    const spec = { summer: ['Aspen Medium', 'Aspen Large'], tall: ['Pine Large', 'Pine Large'], oak: ['Oak Medium', 'Oak Large'], birch: ['Aspen Medium', 'Aspen Large'], pine: ['Pine Medium', 'Pine Large'] };
    for (const [kind, presets] of Object.entries(spec)) out[kind] = presets.flatMap((p, i) => [0, 1].map(j => {
      const t = new Tree(); t.loadPreset(p); t.options.seed = 101 + i * 37 + j * 911;
      const L = t.options.leaves;
      if (kind === 'tall') {                 // loblolly pine: a long bare trunk under a high, rounded crown
        const B = t.options.branch; B.levels = 2; B.start[1] = 0.56; B.start[2] = 0.3; B.children[0] = 26; B.children[1] = 6; B.angle[1] = 74; B.angle[2] = 46;
        B.length[1] = 17; B.length[2] = 8; B.radius[1] = 0.42; B.radius[2] = 0.5; B.gnarliness[0] = 0.03; B.gnarliness[1] = 0.12; B.gnarliness[2] = 0.1; B.sections[1] = 6; B.sections[2] = 4; B.segments[1] = 4; B.segments[2] = 3;
        t.options.type = 'deciduous'; L.count = 9; L.size = 4.2; L.start = 0.15; L.angle = 40;
      }
      if (kind === 'pine') { L.count = Math.round(L.count * 1.4); L.size *= 1.35; }
      if (kind === 'birch' || kind === 'summer') { L.count = Math.round(L.count * 2.4); L.size *= 0.95; }
      if (kind === 'summer') L.type = 'ash';             // the aspen photo is golden; summer courses get green leaves
      if (kind === 'oak') { L.count = Math.round(L.count * 1.3); L.size *= 0.98; }
      t.generate();
      box.setFromObject(t);
      const lmat = Array.isArray(t.leavesMesh.material) ? t.leavesMesh.material[0] : t.leavesMesh.material;
      if (lmat.map) lmat.map.anisotropy = 8;
      // ez-tree's own leaf shader ignores per-instance placement, so leaves get our material (same photo leaves, our wind + backlight)
      const leafMat = sway(new THREE.MeshLambertMaterial({ map: lmat.map, color: lmat.color, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true }), 0.004, 'crown');
      hollow(t.leavesMesh.geometry);
      const tpl = { tree: t, height: box.max.y - box.min.y, base: box.min.y, leafMat, lmat };
      tpl.bounds = box.clone();
      return tpl;
    }));
    return out;
  }

  // Render a tree once into a picture with transparency, used as a camera-facing card for distant forest.
  function makeImpostor(tpl, box) {
    const THREE = T(), W = 256, H = 512, rt = new THREE.WebGLRenderTarget(W, H);
    const sc = new THREE.Scene(), sun = new THREE.DirectionalLight(0xfff4e0, 2.4); sun.position.set(1, 2, 1.5);
    sc.add(new THREE.HemisphereLight(0xdfeeff, 0x4a6a3a, 2), sun);
    const leaves = new THREE.MeshLambertMaterial({ map: tpl.lmat.map, color: tpl.lmat.color, alphaTest: 0.35, side: THREE.DoubleSide, vertexColors: true }); leaves.onBeforeCompile = roundCrown;
    sc.add(new THREE.Mesh(tpl.tree.branchesMesh.geometry, tpl.tree.branchesMesh.material),
      new THREE.Mesh(tpl.tree.leavesMesh.geometry, leaves));
    const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
    let hh = sz.y / 2 * 1.02, hw = hh / 2;
    if (Math.max(sz.x, sz.z) / 2 > hw) { hw = Math.max(sz.x, sz.z) / 2; hh = hw * 2; }
    const cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, -1000, 1000); cam.position.set(c.x, c.y, c.z + 200); cam.lookAt(c);
    const prev = renderer.getRenderTarget(), pc = renderer.getClearColor(new THREE.Color()), pa = renderer.getClearAlpha();
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam);
    renderer.setRenderTarget(prev); renderer.setClearColor(pc, pa);
    return { tex: rt.texture, w: hw * 2, h: hh * 2, bottom: c.y - hh };
  }
  // Lowest camera height at (cx, cy) that still sees the target over the terrain in between (1 yd clearance).
  function clearView(cx, cy, y, target) {
    const tx = target.x, ty = -target.z, tz = target.y;
    for (let i = 1; i < 12; i++) {
      const t = i / 12, gx = cx + (tx - cx) * t, gy = cy + (ty - cy) * t, need = groundAt(gx, gy) + 1;
      y = Math.max(y, (need - t * tz) / (1 - t));
    }
    return y;
  }
  function updateTreeLOD() {
    if (!treeLOD) return;
    const cx = camera.position.x, cy = -camera.position.z;
    if (treeLOD.at && Math.hypot(cx - treeLOD.at[0], cy - treeLOD.at[1]) < 8) return;
    treeLOD.at = [cx, cy];
    const n = new Map();
    for (const it of treeLOD.items) {
      const m = treeLOD.meshes.get(it.tpl), c = n.get(it.tpl) || { f: 0, b: 0 }; n.set(it.tpl, c);
      if (Math.hypot(it.x - cx, it.y - cy) < Q.trees) { m.br.setMatrixAt(c.f, it.full); m.lv.setColorAt(c.f, it.tint); m.lv.setMatrixAt(c.f++, it.full); }
      else { m.bb.setColorAt(c.b, it.tint); m.bb.setMatrixAt(c.b++, it.card); }
    }
    for (const [tpl, m] of treeLOD.meshes) {
      const c = n.get(tpl) || { f: 0, b: 0 };
      m.br.count = m.lv.count = c.f; m.bb.count = c.b;
      for (const k of ['br', 'lv', 'bb']) { m[k].instanceMatrix.needsUpdate = true; if (m[k].instanceColor) m[k].instanceColor.needsUpdate = true; }
    }
  }
  function billboardMaterial(tex) {
    const m = new (T().MeshBasicMaterial)({ map: tex, alphaTest: 0.4, alphaToCoverage: true });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `
        vec4 mvCenter = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz);
        vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vec3 rightV = normalize(cross(upV, vec3(0.0, 0.0, 1.0)));
        vec4 mvPosition = mvCenter + vec4(rightV * transformed.x * sx + upV * transformed.y * sy, 0.0);
        gl_Position = projectionMatrix * mvPosition;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `
        #ifdef USE_COLOR                                  // season tint goes on the leaves, not on pale trunks
          float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
          diffuseColor.rgb *= mix(vec3(1.0), vColor, smoothstep(0.35, 0.65, (hi - lo) / max(hi, 0.001)));
        #endif`);
    };
    m.customProgramCacheKey = () => 'billboard';
    return m;
  }

  function makeRibbon(color, opacity, additive) {
    const THREE = T(), MAX = 800, g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 6), 3));
    for (let i = 0; i < MAX - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx); g.setDrawRange(0, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.frustumCulled = false; m.renderOrder = 5;
    return m;
  }
  // Lay a ribbon along the points, turned to face the camera; width(p, distance) in yards.
  function setRibbon(m, pts, width) {
    const a = m.geometry.attributes.position, n = Math.min(pts.length, 800), cam = camera.position;
    const t = new (T().Vector3)(), v = new (T().Vector3)(), side = new (T().Vector3)();
    for (let i = 0; i < n; i++) {
      const p = pts[i]; t.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize();
      v.subVectors(cam, p); const d = v.length(); v.normalize();
      side.crossVectors(t, v).normalize().multiplyScalar(width(d) / 2);
      a.setXYZ(2 * i, p.x + side.x, p.y + side.y, p.z + side.z); a.setXYZ(2 * i + 1, p.x - side.x, p.y - side.y, p.z - side.z);
    }
    a.needsUpdate = true; m.geometry.setDrawRange(0, n > 1 ? (n - 1) * 6 : 0);
  }

  function applyQuality() {
    const sun = scene.getObjectByName('sun'), size = Math.min(Q.shadow, renderer.capabilities.maxTextureSize);
    renderer.setPixelRatio(Math.min(Q.ratio, devicePixelRatio || 1));
    sun.castShadow = size > 0;
    if (size !== sun.shadow.mapSize.x) { sun.shadow.map?.dispose(); sun.shadow.map = null; if (size) sun.shadow.mapSize.set(size, size); }
    if (treeLOD) treeLOD.at = null;                 // sort trees into models and pictures again
    if (field) field.fieldAt.value.set(1e6, 1e6);   // plain turf until blades are planted
    bladesAt = null; thin = 1; slowTime = slowFrames = 0;
  }
  function setQuality(name) { Q = LEVELS[name] || LEVELS.high; if (renderer) applyQuality(); }

  function init(canvas, onReady) {
    const THREE = T();
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    // The graphics chip can drop the picture (sleep, too many tabs). The map shows meanwhile, then the hole is built again.
    canvas.addEventListener('webglcontextlost', () => onReady()); canvas.addEventListener('webglcontextrestored', () => { builtKey = null; onReady(); });
    sunView.value = new THREE.Vector3(0, 1, 0); naturalGreens();
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Like a phone photo: colors stay true, only the brightest parts roll off, shadows keep a little haze. (Film curves turn grass neon.)
    THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
      'vec3 CustomToneMapping( vec3 color ) { vec3 c = color * toneMappingExposure + 0.003; return mix( c, 1.0 - 0.3 * exp( ( 0.7 - c ) / 0.3 ), step( 0.7, c ) ); }');
    renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.22;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(50, 1, 0.3, 4000);
    const hemi = new THREE.HemisphereLight(0xdfeeff, 0x3a5a2f, 1); hemi.name = 'hemi'; scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.name = 'sun';
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.4; sun.shadow.intensity = 0.8;
    scene.add(sun, sun.target); applyQuality();
    // sky dome: horizon-to-zenith gradient, sun disc and glow, and slowly drifting clouds
    sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 48, 24), new THREE.ShaderMaterial({
      uniforms: {
        zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, ground: { value: new THREE.Color() },
        sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color() }, cover: { value: 0.5 }, uTime,
      },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform vec3 zenith, horizon, ground, sunDir, sunColor; uniform float cover, uTime; varying vec3 vDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
        void main() {
          vec3 d = normalize(vDir); float up = max(d.y, 0.0);
          vec3 col = mix(horizon, zenith, pow(up, 0.5));
          col = mix(col, ground, (1.0 - smoothstep(-0.06, 0.0, d.y)));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          col += sunColor * (pow(s, 6.0) * 0.16 + pow(s, 60.0) * 0.4) + sunColor * smoothstep(0.9993, 0.9997, s) * 5.0;
          if (d.y > 0.0) {                                  // clouds on a high flat layer, thinning toward the horizon
            vec2 uv = d.xz / (d.y + 0.12) * 0.55 + vec2(uTime * 0.006, uTime * 0.0025);
            float n = fbm(uv), puff = smoothstep(1.0 - cover, 1.25 - cover, n) * smoothstep(0.0, 0.12, d.y);
            float toSun = fbm(uv + normalize(sunDir.xz + 0.001) * 0.16);          // thinner toward the sun = lit side
            float lit = clamp(0.62 + (n - toSun) * 2.6 + 0.2 * up, 0.0, 1.0);
            float rim = pow(1.0 - abs(puff * 2.0 - 1.0), 2.0);
            vec3 cc = mix(vec3(0.50, 0.58, 0.70), vec3(1.55, 1.52, 1.46), lit);
            cc += sunColor * rim * (0.06 + 0.46 * pow(s, 8.0));
            cc = mix(cc * (0.85 + 0.35 * pow(s, 3.0)), sunColor, 0.18);
            col = mix(col, cc, puff * 0.92);
          }
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    }));
    sky.renderOrder = -1; scene.add(sky);
    // real-size ball (scaled up with distance so it stays visible), dimpled and clear-coated
    ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 40, 28),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.55, clearcoat: 1, clearcoatRoughness: 0.15, bumpMap: dimpleTexture(), bumpScale: 1.2 }));
    ball.castShadow = true;
    peg = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.003, PEG, 8), new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.6 }));
    blob = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.renderOrder = 1;
    scene.add(peg, blob);
    leafTex = leafTexture(); leafTex.repeat.set(3, 3); barkTex = barkTexture(); barkTex.repeat.set(1, 3);
    const img = src => new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = rej; im.src = src; });
    const photos = Promise.all([img('textures/leaves_color.jpg'), img('textures/leaves_opacity.jpg'), img('textures/bark_color.jpg')]).then(([col, op, bark]) => {
      // leaf photos + their cut-out mask → one image with transparency (edges eroded a little to drop the light fringe)
      const cv = document.createElement('canvas'); cv.width = col.width; cv.height = col.height;
      const c = cv.getContext('2d'); c.drawImage(op, 0, 0); const mask = c.getImageData(0, 0, cv.width, cv.height).data;
      c.drawImage(col, 0, 0); const px = c.getImageData(0, 0, cv.width, cv.height);
      for (let i = 0; i < mask.length; i += 4) px.data[i + 3] = Math.max(0, Math.min(255, (mask[i] - 70) * 1.6));
      c.putImageData(px, 0, 0); leafAtlas = cv;
      photoBark = new THREE.Texture(bark); photoBark.wrapS = photoBark.wrapT = THREE.RepeatWrapping; photoBark.repeat.set(1, 3);
      photoBark.colorSpace = THREE.SRGBColorSpace; photoBark.anisotropy = renderer.capabilities.getMaxAnisotropy(); photoBark.needsUpdate = true;
    }).catch(() => {});
    // realistic trees from ez-tree once it has loaded (wait up to 10 s, else keep the built-in trees)
    const ez = new Promise(res => { const t0 = performance.now(); const poll = () => window.EzTree ? res(window.EzTree) : performance.now() - t0 > 10000 ? res(null) : setTimeout(poll, 100); poll(); })
       .then(async m => {
        if(!m)return;
        const templates=makeEzTemplates(m), all=Object.values(templates).flat();
        // A distant tree is drawn only once. Wait for leaf images so the
        // captured silhouette includes the canopy even on a cold cache.
        const until=performance.now()+4000;
        while(all.some(t=>t.lmat.map && !t.lmat.map.image?.width) && performance.now()<until)
          await new Promise(done=>setTimeout(done,60));
        if(all.some(t=>t.lmat.map && !t.lmat.map.image?.width))return;
        for(const tpl of all)tpl.impostor=makeImpostor(tpl,tpl.bounds);
        ezTemplates=templates;
      }).catch(e => console.warn('ez-tree failed, using built-in trees', e));
    // photographed turf as the ground's fine detail, flattened to near-gray so fairway / rough / green keep their own colors
    const turf = img(EZ_ASSETS + 'grass.jpg').then(im => {
      const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
      const c = cv.getContext('2d'); c.drawImage(im, 0, 0); const px = c.getImageData(0, 0, cv.width, cv.height), d = px.data;
      let mr = 0, mg = 0, mb = 0; for (let i = 0; i < d.length; i += 4) { mr += d[i]; mg += d[i + 1]; mb += d[i + 2]; }
      const n = d.length / 4; mr /= n; mg /= n; mb /= n; const ml = (mr + mg + mb) / 3;
      for (let i = 0; i < d.length; i += 4) {
        const l = (d[i] + d[i + 1] + d[i + 2]) / 3 / ml;
        d[i] = Math.min(255, 245 * (0.75 * l + 0.25 * d[i] / mr)); d[i + 1] = Math.min(255, 245 * (0.75 * l + 0.25 * d[i + 1] / mg)); d[i + 2] = Math.min(255, 245 * (0.75 * l + 0.25 * d[i + 2] / mb));
      }
      c.putImageData(px, 0, 0);
      grassTex = new THREE.CanvasTexture(cv); grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.colorSpace = THREE.SRGBColorSpace;
      grassTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    }).catch(() => {});
    // a real grass-clump model (3 crossed cards with a photo of blades) for the rough
    const blades = new Promise(res => { const t0 = performance.now(); const poll = () => window.GLTFLoader ? res() : performance.now() - t0 > 10000 ? res() : setTimeout(poll, 100); poll(); })
      .then(() => new window.GLTFLoader().loadAsync(EZ_ASSETS + 'grass.glb')).then(g => {
        const m = g.scene.children[0], geo = m.geometry.clone();
        geo.computeBoundingBox(); const b = geo.boundingBox, hgt = b.max.y - b.min.y;
        geo.translate(0, -b.min.y, 0); geo.scale(1 / hgt, 1 / hgt, 1 / hgt);     // base at 0, height 1
        for (let i = 0, nm = geo.attributes.normal; i < nm.count; i++) nm.setXYZ(i, 0, 1, 0);      // lit like the ground it grows from
        // average blade color, so a clump can be tinted to match the turf around it
        const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); c.drawImage(m.material.map.image, 0, 0, 64, 64);
        const px = c.getImageData(0, 0, 64, 64).data, sum = [0, 0, 0, 0];
        for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) { const k = new (T().Color)().setRGB(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255, T().SRGBColorSpace); sum[0] += k.r; sum[1] += k.g; sum[2] += k.b; sum[3]++; }
        grassModel = { geo, map: m.material.map, mean: sum.slice(0, 3).map(v => Math.max(0.01, v / (sum[3] || 1))) };
      }).catch(() => {});
    Promise.all([photos, ez, turf, blades]).finally(() => { assetsReady = true; onReady?.(); });
    // broadcast-style tracer: soft red glow, solid red line, hot pale center — camera-facing ribbons that taper with distance
    tracer = [makeRibbon(0xff3a22, 0.1, true), makeRibbon(0xff2a18, 0.95, false), makeRibbon(0xffd8c8, 0.8, false)];
    aimLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 3, gapSize: 3, transparent: true, opacity: 0.8 }));
    targetRing = new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xffe498,transparent:true,opacity:.94,depthWrite:false}));
    scene.add(ball, ...tracer, aimLine,targetRing);
    grassTex = makeGrassTexture(); makeBirds();
    // continuous loop for wind, ripples and the camera glide; idles when the 3D view isn't on screen
    const tick = t => {
      requestAnimationFrame(tick);                      // first, so one bad frame cannot freeze the view
      uTime.value = t / 1000;
      if (ezTemplates) for (const list of Object.values(ezTemplates)) for (const tpl of list) tpl.tree.update(uTime.value);   // wind
      const resting = t - askedAt > 3000 && t - drawnAt < 30;                                  // nothing moving but the wind: half the frames, less heat and battery
      if (asked) asked = false;                         // the shot animation already drew this frame
      else if (lastArgs && !resting && !renderer.domElement.hidden && document.visibilityState === 'visible') { drawnAt = t; try { render(...lastArgs); } catch (e) { lastArgs = null; console.warn('3D frame failed', e); } }
    };
    requestAnimationFrame(tick);
  }

  // Grass tufts: a three-blade clump, scattered through the rough around where the camera is looking.
  function tuftGeometry() {
    const THREE = T(), pos = [], col = [];
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2 + Math.sin(k * 3.7) * 0.4, ox = Math.cos(a), oz = Math.sin(a), px = -oz, pz = ox;
      const lean = 0.18 + 0.22 * Math.abs(Math.sin(k * 2.3)), ht = 0.75 + 0.25 * Math.abs(Math.cos(k * 1.9)), w = 0.035;
      const b = [ox * 0.03, 0, oz * 0.03], m = [ox * (0.03 + lean * 0.35), ht * 0.55, oz * (0.03 + lean * 0.35)], t = [ox * (0.03 + lean), ht, oz * (0.03 + lean)];
      const bl = [b[0] - px * w, 0, b[2] - pz * w], br = [b[0] + px * w, 0, b[2] + pz * w];
      const ml = [m[0] - px * w * 0.6, m[1], m[2] - pz * w * 0.6], mr = [m[0] + px * w * 0.6, m[1], m[2] + pz * w * 0.6];
      for (const [v, c] of [[bl, 0.45], [br, 0.45], [mr, 0.8], [bl, 0.45], [mr, 0.8], [ml, 0.8], [ml, 0.8], [mr, 0.8], [t, 1.05]]) { pos.push(...v); col.push(c, c, c); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }
  // Real blades of grass around the player: one patch of blades repeated over the ground's own grid cells. The graphics chip places
  // each blade exactly on the ground, colors it from the painted map, and thins them out with distance into the plain turf.
  const FIELD = () => innerWidth < 800 ? { r: 15, per: 700 } : { r: 21, per: 1300 };      // reach in yards, blades per square yard
  const BLADE_HT = { green: 0.006, tee: 0.014, fairway: 0.017, cut: 0.04, rough: 0.085, trees: 0.075, ob: 0.075 };
  function makeBlades(cell) {
    const THREE = T(), F = FIELD(), n = Math.round(F.per * cell * cell), g = new THREE.InstancedBufferGeometry(), p = [], root = [], rnd = [], cap = 700;
    for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random()], b = [i / n, Math.random(), Math.random(), Math.random()]; for (const q of [[-1, 0, 0], [1, 0, 0], [0, 1, 0]]) { p.push(...q); root.push(...a); rnd.push(...b); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length), 3));
    g.setAttribute('root', new THREE.Float32BufferAttribute(root, 2)); g.setAttribute('rnd', new THREE.Float32BufferAttribute(rnd, 4));
    for (const [k, size] of [['iAt', 2], ['iZ', 4], ['iH', 4], ['iS', 4]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(cap * size), size));
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, field, { uTime });
      s.vertexShader = `uniform float uTime, reach, cell; uniform vec2 fieldAt; uniform vec3 ballAt; uniform vec4 lieArea; uniform sampler2D lieMap;
        attribute vec2 root, iAt; attribute vec4 rnd, iZ, iH, iS; varying vec3 vBlade; vec3 bladeAt;
        float cellMix(vec4 c) { return root.x + root.y <= 1.0 ? c.x + root.x * (c.y - c.x) + root.y * (c.z - c.x) : c.w + (1.0 - root.x) * (c.z - c.w) + (1.0 - root.y) * (c.y - c.w); }
      ` + s.vertexShader.replace('#include <beginnormal_vertex>', `
        vec2 at = iAt + root * cell; float away = distance(at, fieldAt), tip = position.y;
        vec3 turf = texture2D(lieMap, (at - lieArea.xy) / lieArea.zw).rgb;
        float keep = clamp((reach - away) / (reach - 7.0), 0.0, 1.0);                       // thinner with distance
        float ht = cellMix(iH) * (0.6 + 0.75 * rnd.y) * smoothstep(0.0, 0.2, keep - rnd.x) * step(dot(turf, vec3(0.33)), 0.5);   // none on sand or snow
        float ang = rnd.z * 6.2832; vec2 lean = vec2(cos(ang), sin(ang)) * ht * (0.25 + 0.7 * rnd.w);
        lean += vec2(1.0, 0.4) * ht * 0.16 * sin(uTime * 2.1 + at.x * 0.7 + at.y * 0.5);
        vec3 stand = vec3(at.x, cellMix(iZ), -at.y), side = normalize(cross(stand - cameraPosition, vec3(0.0, 1.0, 0.0)));
        float wide = ht > 0.0005 ? max(0.0028 + ht * 0.03, away * 0.00062) : 0.0;
        bladeAt = stand + side * position.x * wide + vec3(lean.x, ht, -lean.y) * tip;
        vec3 objectNormal = normalize(vec3(cos(ang) * 0.45, 1.0, sin(ang) * 0.45));
        float near = smoothstep(0.015, 0.085, distance(stand.xz, ballAt.xz) - ballAt.y);    // soft shade where the ball sits
        vBlade = turf * cellMix(iS) * mix(0.5, 1.34, tip) * (0.76 + 0.48 * rnd.y) * mix(0.5, 1.0, near);
        vBlade *= mix(vec3(1.0), rnd.w > 0.94 ? vec3(1.7, 1.35, 1.0) : vec3(0.94 + 0.16 * rnd.z, 1.0, 0.92), 1.0);        // a few dry blades`)
        .replace('#include <begin_vertex>', 'vec3 transformed = bladeAt;');
      s.fragmentShader = 'varying vec3 vBlade;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vBlade;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    };
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.userData.cap = cap; return mesh;
  }
  function plantBlades(Courses, h, from, look) {
    const cx = from.x, cy = -from.z, dir = Math.atan2(-(look.z - from.z), look.x - from.x), key = [cx.toFixed(1), cy.toFixed(1), dir.toFixed(1)].join();
    if (!blades || key === bladesAt) return; bladesAt = key;
    const { x0, y0, st, nx, ny, pos, col } = grid, reach = field.reach.value, half = Math.min(1.5, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.35), seen = new Map(), A = blades.geometry.attributes;
    field.fieldAt.value.set(cx, cy);
    const height = (i, j) => {
      const k = j * nx + i; if (seen.has(k)) return seen.get(k);
      const x = x0 + i * st, y = y0 + j * st, lie = Courses.lieAt(h, [x, y]), wild = lie === 'rough' || lie === 'trees' || lie === 'ob' || lie === 'cut';
      let ht = BLADE_HT[lie] || 0;
      if (wild && (h.style === 'winter' || h.style === 'desert' && lie !== 'cut' || h.style === 'tropical' && lie === 'ob')) ht = 0;
      else if (wild && h.style === 'links') ht *= 1.7;
      if (ht && pathSegs.some(([p, q]) => { const dx = q[0] - p[0], dy = q[1] - p[1], u = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] + dx * u - x, p[1] + dy * u - y) < 2.4; })) ht = 0;
      seen.set(k, ht); return ht;
    };
    let n = 0; const ci = Math.floor((cx - x0) / st), cj = Math.floor((cy - y0) / st), span = Math.ceil(reach / st);
    for (let j = Math.max(0, cj - span); j <= Math.min(ny - 2, cj + span); j++) for (let i = Math.max(0, ci - span); i <= Math.min(nx - 2, ci + span); i++) {
      const dx = x0 + (i + 0.5) * st - cx, dy = y0 + (j + 0.5) * st - cy, away = Math.hypot(dx, dy);
      let turn = Math.abs(Math.atan2(dy, dx) - dir); if (turn > Math.PI) turn = 2 * Math.PI - turn;
      if (away > reach + st || away > 4 && turn > half || n >= blades.userData.cap) continue;
      const c = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], hs = c.map(q => height(...q)); if (!Math.max(...hs)) continue;
      A.iAt.setXY(n, x0 + i * st, y0 + j * st); A.iH.setXYZW(n, ...hs);
      A.iZ.setXYZW(n, ...c.map(([a, b]) => pos[(b * nx + a) * 3 + 1])); A.iS.setXYZW(n++, ...c.map(([a, b]) => col[(b * nx + a) * 3 + 1]));
    }
    blades.geometry.instanceCount = n; for (const k of ['iAt', 'iZ', 'iH', 'iS']) A[k].needsUpdate = true;
  }

  function scatterTufts(Courses, h, around) {
    const key = Math.round(around[0] / 10) + ',' + Math.round(around[1] / 10);
    if (key === tuftAt || !tufts) return; tuftAt = key;
    if (grassModel && h.style !== 'links' && h.style !== 'desert') { tufts.count = 0; return; }      // clumps suit dunes and scrub; kept rough is an even carpet of blades
    const THREE = T(), dummy = new THREE.Object3D(), c = new THREE.Color();
    let s = Math.abs(Math.round(around[0] * 13 + around[1] * 7)) + 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const links = h.style === 'links' || h.style === 'desert', base = links ? 0xb2a86e : 0x3d7a33;
    let n = 0;
    for (let i = 0; i < tufts.instanceMatrix.count; i++) {
      const r = 85 * (grassModel ? (i % 3 ? 0.5 * Math.sqrt(rnd()) : Math.sqrt(rnd())) : Math.sqrt(rnd())), t = rnd() * Math.PI * 2,   // denser near the camera
        x = around[0] + Math.cos(t) * r, y = around[1] + Math.sin(t) * r;
      const lie = Courses.lieAt(h, [x, y]);
      if (!['rough', 'cut', 'trees', 'ob'].includes(lie) || h.style === 'winter' || h.style === 'desert' && rnd() > 0.16) continue;   // snow: none; dry ground: a few tufts
      if (pathSegs.some(([p, q]) => {                                     // keep the cart path clear
        const dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / L2));
        return Math.hypot(p[0] + dx * u - x, p[1] + dy * u - y) < 1.8;
      })) continue;
      const ht = (lie === 'cut' ? 0.12 : links ? 0.55 : 0.2) * (0.6 + rnd() * 0.8) * Math.min(1, (1 - r / 85) * 4), wide = grassModel ? 0.9 : 1.4;
      dummy.position.copy(V(x, y, groundAt(x, y) - 0.02)); dummy.rotation.set(0, rnd() * 6.3, 0); dummy.scale.set(ht * wide, ht, ht * wide);
      dummy.updateMatrix(); tufts.setMatrixAt(n, dummy.matrix);
      if (grassModel) { const [r0, g0, b0] = grassModel.mean, k = 0.7 + rnd() * 0.3; c.set(h.style === 'desert' ? 0x8f8c52 : LIE_COLOR[lie]); tufts.setColorAt(n++, c.setRGB(c.r / r0 * k * (0.95 + rnd() * 0.2), c.g / g0 * k, c.b / b0 * k)); }
      else tufts.setColorAt(n++, c.set(base).offsetHSL((rnd() - 0.5) * 0.04, (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.1));
    }
    tufts.count = n; tufts.instanceMatrix.needsUpdate = true; if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  }

  // Water that mirrors the trees and sky, with moving ripples and more reflection at low angles.
  function makeWater(outline, level) {
    const THREE = T();
    const target = new THREE.WebGLRenderTarget(512, 512);
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        tReflect: { value: null }, textureMatrix: { value: new THREE.Matrix4() }, uTime: { value: 0 },
        waterColor: { value: new THREE.Color(0x16405c) }, camPos: { value: new THREE.Vector3() },
      }]),
      vertexShader: `
        uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
        #include <fog_pars_vertex>
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; vUv = textureMatrix * wp;
          vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform sampler2D tReflect; uniform float uTime; uniform vec3 waterColor; uniform vec3 camPos;
        varying vec4 vUv; varying vec3 vWorld;
        #include <common>
        #include <fog_pars_fragment>
        void main() {
          vec2 rip = vec2(sin(vWorld.x * 0.35 + uTime * 1.3) + sin(vWorld.z * 0.52 - uTime * 0.9),
                          cos(vWorld.z * 0.33 + uTime * 1.1) + sin(vWorld.x * 0.61 + uTime * 0.7)) * 0.004
            + vec2(sin(dot(vWorld.xz, vec2(1.9, 1.1)) + uTime * 2.0), sin(dot(vWorld.xz, vec2(-1.3, 2.4)) - uTime * 1.6)) * 0.0025;
          vec4 uv = vUv; uv.xy += rip * uv.w;
          vec3 refl = texture2DProj(tReflect, uv).rgb;
          vec3 view = normalize(camPos - vWorld);
          float fres = 0.2 + 0.5 * pow(1.0 - max(view.y, 0.0), 4.0);
          vec2 p = vWorld.xz; float chop = sin(dot(p, vec2(1.7, 0.6)) + uTime * 2.1) + sin(dot(p, vec2(-0.9, 2.3)) - uTime * 1.7) + sin(dot(p, vec2(3.1, -1.9)) + uTime * 2.6) + sin(dot(p, vec2(4.7, 3.3)) - uTime * 3.1);
          float sparkle = pow(max(0.0, chop * 0.25), 12.0) * 0.22;
          gl_FragColor = vec4(mix(waterColor, refl * vec3(0.7, 0.82, 0.95), fres) + sparkle, 0.97);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      fog: true, transparent: true, side: THREE.DoubleSide,
    });
    mat.uniforms.tReflect.value = target.texture;
    mat.uniforms.uTime = uTime;
    const g = new THREE.BufferGeometry().setFromPoints(THREE.ShapeUtils.triangulateShape(outline.map(p => new THREE.Vector2(...p)), []).flat().map(i => V(outline[i][0], outline[i][1], level)));
    const mesh = new THREE.Mesh(g, mat);
    waters.push({ mesh, target, level, virtual: new THREE.PerspectiveCamera() });
    return mesh;
  }

  function renderReflections() {
    if (!waters.length) return;
    const THREE = T(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    const look = new THREE.Vector3(); camera.getWorldDirection(look).add(camera.position);
    const w = Math.max(256, renderer.domElement.width >> 1), ht = Math.max(256, renderer.domElement.height >> 1);
    waters.forEach(wa => wa.mesh.visible = false); if (blades) blades.visible = false;       // too fine to see in a reflection
    group.visible = Q.mirror;
    renderer.shadowMap.autoUpdate = false;
    const prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha();
    renderer.setClearColor(scene.fog.color, 1);                                   // nothing to mirror → hazy sky, not black
    for (const wa of waters) {
      if (camera.position.y < wa.level) continue;
      const v = wa.virtual;
      v.fov = camera.fov; v.aspect = camera.aspect; v.near = camera.near; v.far = camera.far; v.updateProjectionMatrix();
      v.position.set(camera.position.x, 2 * wa.level - camera.position.y, camera.position.z);
      v.up.set(0, -1, 0); v.lookAt(look.x, 2 * wa.level - look.y, look.z); v.updateMatrixWorld();
      wa.mesh.material.uniforms.textureMatrix.value.copy(bias).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
      wa.mesh.material.uniforms.camPos.value.copy(camera.position);
      if (wa.target.width !== w || wa.target.height !== ht) wa.target.setSize(w, ht);
      renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -wa.level)];
      sky.position.copy(v.position);
      renderer.setRenderTarget(wa.target); renderer.render(scene, v);
    }
    renderer.setRenderTarget(null); renderer.clippingPlanes = []; renderer.setClearColor(prevClear, prevAlpha);
    renderer.shadowMap.autoUpdate = true;
    waters.forEach(wa => wa.mesh.visible = true);
    if (blades) blades.visible = true;
    group.visible = true;
  }

  // Fallback scenery for holes nobody has dressed yet.
  function defaultData(h) {
    let s = h.len * 7 + h.par; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const trees = [];
    for (let a = -10; a < h.len + 35; a += h.style === 'links' ? 60 : 9) for (const side of [-1, 1]) trees.push([a + rnd() * 6, side * (50 + rnd() * 18), 9 + rnd() * 8, rnd() < 0.6 ? 'pine' : 'oak']);
    return { name: '', guide: '', time: 'noon', elevation: (a, o) => 1.5 * Math.sin(a / 60) + 0.002 * o * o, trees, rocks: [], path: [] };
  }

  // The range is dead flat, so 3D shows exactly what the numbers say, with trees down both sides and behind.
  function rangeData(h) {
    let s = 4711; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, trees = [];
    for (let a = -10; a < h.len + 40; a += 7) for (const side of [-1, 1]) trees.push([a + rnd() * 5, side * (66 + rnd() * 18), 11 + rnd() * 11, rnd() < 0.5 ? 'pine' : 'oak']);
    for (let o = -60; o <= 60; o += 7) trees.push([h.len + 20 + rnd() * 18, o, 12 + rnd() * 10, rnd() < 0.5 ? 'pine' : 'oak']);
    return { name: 'Driving range', guide: '', time: 'morning', elevation: () => 0, trees, rocks: [], path: [] };
  }

  function setMood(m, center, extent, far) {
    const THREE = T();
    const u = sky.material.uniforms;
    u.zenith.value.set(m.zenith); u.horizon.value.set(m.horizon); u.sunColor.value.set(m.sunColor); u.cover.value = m.clouds;
    u.ground.value.set(m.horizon).lerp(new THREE.Color(LIE_COLOR.trees), 0.5);
    u.sunDir.value.set(...m.sun).normalize();
    scene.fog = new THREE.Fog(m.horizon, 150, far);
    // image-based light from this sky (and a grassy ground) for the ball's gloss and the rocks
    if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene(), gnd = new THREE.Mesh(new THREE.CircleGeometry(2000, 16), new THREE.MeshBasicMaterial({ color: LIE_COLOR.rough }));
    gnd.rotation.x = -Math.PI / 2; gnd.position.y = -5;
    envScene.add(new THREE.Mesh(sky.geometry, sky.material), gnd);
    skyLight?.dispose(); skyLight = pmrem.fromScene(envScene, 0.02); scene.environment = skyLight.texture;
    gnd.geometry.dispose(); gnd.material.dispose();
    scene.getObjectByName('hemi').intensity = m.hemiI*1.38;
    const sun = scene.getObjectByName('sun'), dir = new THREE.Vector3(...m.sun).normalize();
    sun.color.set(m.sunColor); sun.intensity = m.sunI;
    sun.target.position.copy(center); sun.position.copy(center).addScaledVector(dir, 600);
    const cam = sun.shadow.camera; cam.left = cam.bottom = -extent; cam.right = cam.top = extent; cam.near = 1; cam.far = 1400;
    cam.updateProjectionMatrix();
  }

  // The hole painted from above with the same outlines the rules use, so edges stay crisp up close.
  function groundMap(Courses, h, d, x0, x1, y0, y1) {
    const THREE = T(), C = LIE_COLOR, css = c => '#' + new THREE.Color(c).getHexString(), shade = (c, k) => css(new THREE.Color(c).multiplyScalar(k));
    const k = Math.min(innerWidth < 800 ? 2.5 : 4, 4096 / Math.max(x1 - x0, y1 - y0)), cv = document.createElement('canvas');
    cv.width = Math.round((x1 - x0) * k); cv.height = Math.round((y1 - y0) * k);
    const g = cv.getContext('2d'); g.setTransform(cv.width / (x1 - x0), 0, 0, -cv.height / (y1 - y0), -x0 * cv.width / (x1 - x0), y1 * cv.height / (y1 - y0));   // draw in yards
    const trace = (pts, close = true) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); if (close) g.closePath(); };
    const fill = (pts, c) => { trace(pts); g.fillStyle = css(c); g.fill(); }, edge = (pts, c, w) => { trace(pts); g.strokeStyle = typeof c === 'string' ? c : css(c); g.lineWidth = w; g.stroke(); };
    const box = (a0, a1, o0, o1) => [[a0, o0], [a1, o0], [a1, o1], [a0, o1]].map(([a, o]) => Courses.fromLocal(h, a, o));
    g.lineJoin = 'round'; g.fillStyle = css(h.targets ? C.trees : C.ob); g.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (h.targets) {
      const rect = (x, y, w, t, c) => { g.fillStyle = css(c); g.fillRect(x, y, w, t); };
      rect(-62, y0, 124, y1 - y0, C.rough); rect(-h.fw - 2, -2, 2 * h.fw + 4, y1, C.cut); rect(-h.fw, 0, 2 * h.fw, y1, C.fairway); rect(-14, -5, 28, 10, C.tee);
      for (const t of h.targets) for (const [r, c] of [[t[2] + 2.5, C.cut], [t[2], C.green]]) { g.beginPath(); g.arc(...Courses.targetSpot(t), r, 0, 7); g.fillStyle = css(c); g.fill(); }
    } else {
      const line = []; for (let a = -25; a <= h.len + 40; a += 5) line.push(Courses.fromLocal(h, a, 0));
      const band = (from, to, half, soft) => { for (let i = 0; i <= 8; i++) { trace(line, false); g.lineWidth = 2 * (half + soft * (1 - i / 4)); g.strokeStyle = css(new THREE.Color(from).lerp(new THREE.Color(to), i / 8)); g.stroke(); } };
      band(C.ob, C.trees, Courses.OB, 4); band(C.trees, C.rough, Courses.ROUGH, 6);
      const litter = { parkland: '120,100,74', alpine: '98,90,68', autumn: '150,98,54' }[h.style || 'parkland'];                     // fallen needles and leaves under the trees
      if (litter) for (const [a, o, ht] of d.trees || []) {
        const [x, y] = Courses.fromLocal(h, a, o), rad = ht * 0.3, gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, `rgba(${litter},.8)`); gr.addColorStop(0.55, `rgba(${litter},.6)`); gr.addColorStop(1, `rgba(${litter},0)`); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      const shape = Courses.outlines(h), tee = box(-9, 8, -6, 6);
      if (shape.fairway.length) { edge(shape.fairway, C.cut, 5); fill(shape.fairway, C.fairway); }
      edge(tee, C.cut, 2.5); fill(tee, C.tee);
      edge(shape.green, C.cut, 5);
      for (const hz of h.water) { const w = Courses.waterOutline(h, hz); edge(w, new THREE.Color(0x6d6240).lerp(new THREE.Color(C.rough), 0.35), 2.6); fill(w, new THREE.Color(C.water).multiplyScalar(0.5)); }
      fill(shape.green, C.green); edge(shape.green, shade(C.green, 0.8), 0.5);
      for (const b of shape.bunkers) {
        edge(b, shade(C.cut, 0.62), 1.1); fill(b, C.bunker);
        g.save(); trace(b); g.clip(); edge(b, shade(C.bunker, 0.72), 1.3); g.restore();                 // the shaded inside of the lip
      }
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  }

  // What makes a hole look played on: a tee sign, bench, ball washer and cart, and the clubhouse behind 9 and 18.
  function furnish(Courses, h, d, home) {
    const THREE = T(), mats = {}, mat = c => mats[c] ||= new THREE.MeshLambertMaterial({ color: c });
    const put = (g, geo, c, x, y, z, turn = 0) => { const m = new THREE.Mesh(geo, typeof c === 'number' ? mat(c) : c); m.position.set(x, y, z); m.rotation.y = turn; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const B = (x, y, z) => new THREE.BoxGeometry(x, y, z), C = (a, b, ht, n = 14) => new THREE.CylinderGeometry(a, b, ht, n);
    const place = (x, y, turn) => { const g = new THREE.Group(); g.position.copy(V(x, y, groundAt(x, y))); g.rotation.y = turn; group.add(g); return g; };   // local: x right, y up, -z toward the green
    const wood = 0x6b4a2e, dark = 0x26382c;

    const sign = place(-4.6, 6.5, 0.28), board = canvasTex(512, 384, (c, w, ht) => {
      c.fillStyle = '#1c3a29'; c.fillRect(0, 0, w, ht); c.strokeStyle = '#d9c27a'; c.lineWidth = 10; c.strokeRect(12, 12, w - 24, ht - 24);
      c.textAlign = 'center'; c.fillStyle = '#f4efdc'; c.font = '700 170px "Barlow Condensed", system-ui'; c.fillText(h.num, w / 2, 176);
      c.font = '600 58px "Barlow Condensed", system-ui'; c.fillText(`PAR ${h.par}  ·  ${h.len} YDS`, w / 2, 258); c.fillStyle = '#d9c27a'; c.font = '600 46px "Barlow Condensed", system-ui'; c.fillText(d.name || '', w / 2, 326, w - 60);
    });
    put(sign, B(0.09, 1.3, 0.09), wood, -0.62, 0.65, 0); put(sign, B(0.09, 1.3, 0.09), wood, 0.62, 0.65, 0); put(sign, B(1.42, 1.02, 0.06), wood, 0, 1.02, 0);
    put(sign, new THREE.PlaneGeometry(1.32, 0.94), new THREE.MeshLambertMaterial({ map: board }), 0, 1.02, 0.035).material.addEventListener('dispose', () => board.dispose());

    const bench = place(7.1, 3.4, -1.15);
    for (const y of [0.46, 0.7, 0.86]) put(bench, B(1.7, 0.05, y < 0.5 ? 0.42 : 0.12), wood, 0, y, y < 0.5 ? 0 : -0.24); for (const x of [-0.7, 0.7]) { put(bench, B(0.06, 0.46, 0.4), dark, x, 0.23, 0); put(bench, B(0.06, 0.5, 0.06), dark, x, 0.68, -0.29); }
    const washer = place(5.9, 5.6, 0); put(washer, C(0.035, 0.035, 0.95), dark, 0, 0.47, 0); put(washer, C(0.13, 0.13, 0.32), 0xb3342a, 0, 1.03, 0); put(washer, C(0.02, 0.02, 0.18), 0xdddddd, 0, 1.27, 0);
    const bin = place(6.4, 5.7, 0); put(bin, C(0.2, 0.17, 0.62), dark, 0, 0.31, 0); put(bin, C(0.22, 0.22, 0.05), 0x18241c, 0, 0.64, 0);

    const cart = place(10.5, 18, -0.5), white = 0xf1efe6;
    put(cart, B(1.25, 0.34, 2.3), white, 0, 0.5, 0); put(cart, B(1.2, 0.3, 0.6), white, 0, 0.78, -0.85); put(cart, B(1.2, 0.16, 0.6), 0xc9b48a, 0, 0.78, 0.2); put(cart, B(1.2, 0.5, 0.12), 0xc9b48a, 0, 1.05, 0.52);
    put(cart, B(1.4, 0.07, 1.9), white, 0, 1.95, 0); for (const x of [-0.58, 0.58]) for (const z of [-0.72, 0.62]) put(cart, B(0.05, 1.2, 0.05), 0x333333, x, 1.35, z);
    for (const x of [-0.6, 0.6]) for (const z of [-0.78, 0.78]) put(cart, C(0.25, 0.25, 0.18), 0x1c1c1c, x, 0.25, z).rotation.z = Math.PI / 2;
    for (const [x, c] of [[-0.3, 0x7a1f22], [0.3, 0x22406e]]) { put(cart, C(0.15, 0.13, 0.95), c, x, 1.0, 1.0); for (let i = 0; i < 5; i++) put(cart, C(0.012, 0.012, 0.35, 5), 0xbfc4c8, x + 0.07 * Math.cos(i * 1.26), 1.6, 1.0 + 0.07 * Math.sin(i * 1.26)); }

    if (!home) return;
    const end = Courses.fromLocal(h, h.len + 44, 0), back = Courses.fromLocal(h, h.len, 0), face = Math.atan2(back[0] - end[0], -(back[1] - end[1]));   // the front looks at the green
    let low = Infinity, high = -Infinity; for (let i = 0; i < 24; i++) { const z = groundAt(end[0] + 17 * Math.cos(i), end[1] + 17 * Math.sin(i)); low = Math.min(low, z); high = Math.max(high, z); }
    const house = new THREE.Group(), z0 = Math.min(high, low + 6); house.position.copy(V(end[0], end[1], z0)); house.rotation.y = face; group.add(house);
    const wall = h.style === 'desert' ? 0xd8b48a : 0xeee6d3, roofC = h.style === 'desert' ? 0xa3512f : h.style === 'winter' ? 0xe9eff3 : h.style === 'tropical' ? 0x8f7a52 : 0x4b5358;
    const glass = new THREE.MeshLambertMaterial({ color: 0x33434c, emissive: 0xffc877, emissiveIntensity: d.time === 'evening' ? 0.95 : 0.12 });
    const gable = (w, ht, dep) => { const s = new THREE.Shape([[-dep / 2, 0], [dep / 2, 0], [0, ht]].map(p => new THREE.Vector2(...p))); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2); };
    put(house, B(33, high - low + 3, 13), 0x8b8478, 0, -(high - low + 3) / 2 + 0.25, 0);
    put(house, B(24, 4.4, 9), wall, 0, 2.4, 0); put(house, gable(25.5, 3.6, 11), roofC, 0, 4.6, 0);
    put(house, B(8, 6, 11), wall, -9, 3.2, 0.4); put(house, gable(12.5, 3.4, 9.5).rotateY(Math.PI / 2), roofC, -9, 6.2, 0.4); put(house, B(1.3, 3.4, 1.3), 0x8a5a44, 6, 8, -1);
    put(house, B(17, 0.25, 3.4), roofC, 4.2, 3.7, 6); for (let x = -3.6; x <= 12.5; x += 3.2) put(house, B(0.28, 3.6, 0.28), 0xffffff, x, 1.9, 7.4);
    for (let x = -2.4; x <= 11; x += 2.7) put(house, B(1.6, 2.1, 0.1), glass, x, 2.2, 4.52); for (const x of [-10.8, -7.2]) for (const y of [2.1, 4.7]) put(house, B(1.7, 1.5, 0.1), glass, x, y, 5.92);
  }

  // A few birds wheeling over the hole
  function makeBirds() {
    const THREE = T(), wing = s => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.25, 0, 0, 0.25, s * 1.1, 0, 0.1], 3)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x2a2f33, side: THREE.DoubleSide })); };
    birds = Array.from({ length: 7 }, (_, i) => { const b = new THREE.Group(); b.add(wing(-1), wing(1)); b.userData.k = i; scene.add(b); return b; });
  }
  function flyBirds(h) {
    const t = uTime.value, [cx, cy] = [h.pin[0] / 2, h.pin[1] * 0.55];
    for (const b of birds) {
      const k = b.userData.k, flock = k < 5 ? 0 : 1, a = t * (0.055 + flock * 0.03) + flock * 2.4 - (k % 5) * 0.035, r = 62 + flock * 26 + (k % 2) * 3;
      b.position.copy(V(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 34 + flock * 14 + 3 * Math.sin(t * 0.4 + k) + groundAt(cx, cy))); b.rotation.y = a;
      const flap = Math.sin(t * 9 + k * 1.7) * (Math.sin(t * 0.7 + k) > -0.2 ? 0.55 : 0.08); b.children[0].rotation.z = -flap; b.children[1].rotation.z = flap;
    }
  }

  function build(Courses, h, d) {
    const THREE = T();
    flag?.material.map?.dispose();
    if (group) { scene.remove(group); group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.userData.shared) { o.customDepthMaterial?.dispose(); return; } if (o.userData.sharedMat) { o.geometry?.dispose(); return; } if (o.userData.sharedGeo) { o.material?.dispose(); return; } o.geometry?.dispose(); if (o.material !== undefined && ![grassTex, leafTex, barkTex, photoBark, ...Object.values(foliage)].includes(o.material.map)) o.material.dispose?.(); o.customDepthMaterial?.dispose(); }); }
    group = new THREE.Group(); scene.add(group);
    waters.forEach(w => w.target.dispose()); waters = []; pathSegs = []; tuftAt = ''; camCur = null; treeLOD = null;
    LIE_COLOR = PALETTE[h.style] || PALETTE.parkland;
    ball.material.color.set(h.style === 'winter' ? 0xff8a3d : 0xffffff);   // orange ball in the snow

    const loc = (x, y) => Courses.toLocal(h, [x, y]);
    const base = (x, y) => { const l = loc(x, y); return d.elevation(l.along, l.off); };
    groundAt = Hole3D.ground(Courses, h, d);

    // terrain grid
    const xs = h.line.map(p => p[0]), ys = h.line.map(p => p[1]);
    const x0 = Math.min(...xs) - 90, x1 = Math.max(...xs) + 90, y0 = -40, y1 = Math.max(...ys) + 70, st = innerWidth<800 ? 2 : 1.5;
    const center = V((x0 + x1) / 2, (y0 + y1) / 2, 0);
    setMood(MOOD[d.time] || MOOD.noon, center, Math.max(x1 - x0, y1 - y0) / 2 + 20, ['alpine', 'winter', 'desert'].includes(h.style) ? 2700 : 1650);
    const nx = Math.ceil((x1 - x0) / st) + 1, ny = Math.ceil((y1 - y0) / st) + 1;
    const pos = new Float32Array(nx * ny * 3), col = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2), c = new THREE.Color();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + i * st, y = y0 + j * st, k = (j * nx + i) * 3, lie = Courses.lieAt(h, [x, y]);
      pos[k] = x; pos[k + 1] = groundAt(x, y); pos[k + 2] = -y;
      uv[(j * nx + i) * 2] = x / 3; uv[(j * nx + i) * 2 + 1] = y / 3;
      c.setRGB(1, 1, 1);                    // the vertex color only shades; the ground's own colors come from the painted map
      const patch = Math.sin(x / 23 + 1.7 * Math.sin(y / 31)) * Math.sin(y / 19 - x / 41);   // broad patchiness
      const n = hash(i, j) - 0.5;
      if (lie === 'fairway' || lie === 'tee') {
        const {along,off}=loc(x,y);
        // Two crossing mower passes follow the center line through doglegs.
        const pass=t=>Math.tanh(4*Math.sin(t*Math.PI/10));
        c.multiplyScalar(1 + .1*pass(along+.58*off) + .05*pass(along-.85*off) + n*.03 + patch*.03);
      } else if (lie === 'green') {
        c.multiplyScalar(1.02+.045*Math.sin((x+y)*.9));
      } else if (lie === 'rough' || lie === 'cut' || lie === 'trees' || lie === 'ob') c.setRGB(1 + patch * .11, 1 + patch * .06, 1 - patch * .05).multiplyScalar(1 + n * .16);
      col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    }
    const idx = [];
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i; idx.push(a, a + 1, a + nx, a + 1, a + nx + 1, a + nx);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const tm = new THREE.MeshLambertMaterial({ vertexColors: true, map: grassTex });
    lieTex?.dispose(); lieTex = groundMap(Courses, h, d, x0, x1, y0, y1);        // one large picture per hole: free the last one
    const ground = lieTex;
    // the blade field belongs to this hole's ground
    grid = { x0, y0, st, nx, ny, pos, col }; bladesAt = '';
    field = { reach: { value: FIELD().r }, cell: { value: st }, fieldAt: { value: new THREE.Vector2(1e6, 1e6) }, ballAt: { value: new THREE.Vector3(0, 0, 0) }, lieMap: { value: ground }, lieArea: { value: new THREE.Vector4(x0, y0, x1 - x0, y1 - y0) } };
    const here = field;
    blades = makeBlades(st); group.add(blades);
    tm.onBeforeCompile = sh => {                 // sample the grass at two scales so close-up detail doesn't tile
      sh.uniforms.fieldAt = here.fieldAt; sh.uniforms.reach = here.reach; sh.uniforms.lieTex = { value: ground }; sh.uniforms.area = { value: new THREE.Vector4(x0, y0, x1 - x0, y1 - y0) };
      sh.vertexShader = 'varying vec2 vWorld;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = vec2(position.x, -position.z);');
      sh.fragmentShader = 'uniform vec2 fieldAt; uniform float reach; uniform sampler2D lieTex; uniform vec4 area; varying vec2 vWorld;\n' + sh.fragmentShader;
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
        vec3 grain=clamp(1.+(mix(texture2D(map,vMapUv*7.3).rgb,texture2D(map,mat2(1.9,.8,-.8,1.9)*vMapUv).rgb,.4)-.82)*2.1,.35,1.7);   // mown turf is fine speckle
        vec3 broad=texture2D(map,mat2(.18,.14,-.14,.18)*vMapUv+.37).rgb;
        vec2 ragged=(broad.rg-.8)*1.1;                                   // grass grows over an edge unevenly
        vec3 turf=texture2D(lieTex,(vWorld+ragged-area.xy)/area.zw).rgb;
        turf*=mix(1.,mix(.74,1.,smoothstep(reach*.3,reach*.95,distance(vWorld,fieldAt))),smoothstep(0.,.03,turf.g-turf.r));   // shaded thatch between the blades
        diffuseColor.rgb *= turf;
        diffuseColor.rgb *= mix(vec3(.9),grain*mix(vec3(.85),broad,.5),.62)*1.08;
      #endif`);
    };
    const terrain = new THREE.Mesh(g, tm);
    terrain.name = 'terrain'; terrain.receiveShadow = true; group.add(terrain);

    // The countryside: one big terrain that meets the course's edge exactly and rolls up into hills, so there's no seam or cliff.
    {
      const links = h.style === 'links' || h.style === 'desert', desert = h.style === 'desert', alpine = h.style === 'alpine', winter = h.style === 'winter', isle = h.style === 'tropical', autumn = h.style === 'autumn', R = 1500, stp = 16, n = Math.ceil(2 * R / stp) + 1;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const outside = (x, y) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
      let sea = Infinity; for (let k = 1; k < pos.length; k += 3) sea = Math.min(sea, pos[k]); sea -= 2.5;   // just below the lowest ground
      const outerH = (x, y) => {
        const dd = outside(x, y), edge = groundAt(Math.min(Math.max(x, x0 + 1), x1 - 1), Math.min(Math.max(y, y0 + 1), y1 - 1));
        const t = Math.min(1, dd / 240), ramp = t * t * (3 - 2 * t);
        if (isle) {                                                                        // beach, then sea, with green islands far out
          const s = Math.min(1, dd / 45), a = Math.atan2(y - cy, x - cx), far = Math.max(0, 1 - Math.abs(dd - 800) / 230);
          return edge + (sea - edge) * s * s * (3 - 2 * s) - (dd ? 0 : 6) + 110 * far * far * Math.max(0, Math.sin(a * 5 + 1) * Math.sin(a * 3) - 0.25);
        }
        const roll = 12 * Math.sin(x / 170 + 0.7) * Math.sin(y / 210 - 1.1) + 6 * Math.sin(x / 63 + y / 91) + 3 * Math.sin(x / 29 - y / 37);
        const ang = Math.atan2(y - cy, x - cx), ridge = 0.55 + 0.45 * Math.sin(ang * 3 + 1) * Math.sin(ang * 5 - 2);
        const t2 = Math.min(1, Math.max(0, (dd - 420 - 130 * Math.sin(ang * 7)) / 60)), m2 = Math.min(1, Math.max(0, (Math.sin(ang * 6 + 0.8) + 0.15) / 0.5)), mesa = 0.25 + 0.75 * m2 * m2 * (3 - 2 * m2);
        const crag = (0.5 * (1 - Math.abs(Math.sin(x / 130 + Math.sin(y / 170)))) + 0.32 * (1 - Math.abs(Math.sin(y / 95 + 1.3 * Math.sin(x / 150)))) + 0.18 * (1 - Math.abs(Math.sin(x / 61 - y / 53)))) ** 1.4;   // sharp ridgelines
        const far = desert ? t2 * t2 * (3 - 2 * t2) * 95 * mesa                         // flat-topped mesas
          : Math.max(0, dd - 260) / 900 * (links ? 14 : alpine || winter ? (winter ? 130 : 200) + 240 * crag : 70) * ridge;
        const inset = Math.min(x - x0, x1 - x, y - y0, y1 - y);                          // >0 inside the course area
        const sink = inset > 0 ? 6 * Math.min(1, inset / 20) : 0;                          // stay well under bunkers and dips
        return edge - 0.4 - sink + ramp * (roll * (links ? 0.5 : 1) + (links ? 3 : 8)) + far;
      };
      const op = new Float32Array(n * n * 3), oc = new Float32Array(n * n * 3), oi = [], cc = new THREE.Color();
      const near = new THREE.Color(LIE_COLOR.trees), farC = new THREE.Color(desert ? 0x9c5637 : links ? 0x9c9a68 : winter ? 0xc3d0da : autumn ? 0x84512a : 0x2b4a2e), stone = new THREE.Color(0x868b90), snow = new THREE.Color(0xf1f5f8);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = cx - R + i * stp, y = cy - R + j * stp, k = (j * n + i) * 3, dd = outside(x, y);
        op[k] = x; op[k + 1] = outerH(x, y); op[k + 2] = -y;
        const pat = Math.sin(x / 47 + Math.sin(y / 61)) * Math.sin(y / 53 - x / 79);
        cc.copy(near).lerp(farC, Math.min(1, dd / 500)).offsetHSL(pat * 0.02, pat * 0.06, pat * 0.04 + (hash(i, j) - 0.5) * 0.04);
        if (isle) {
          const up = op[k + 1] - sea;
          if (up > 6) cc.set(0x3f7f45); else if (up > 0.5) cc.set(LIE_COLOR.ob); else cc.set(0x3fc0bd).lerp(new THREE.Color(0x14648f), Math.min(1, dd / 330));
        }
        if (alpine && dd > 330) cc.lerp(op[k + 1] > 150 + pat * 25 ? snow : stone, Math.min(1, (dd - 330) / 160));
        if (desert && dd > 330) cc.offsetHSL(0, 0, 0.05 * Math.sin(op[k + 1] / 4.5) + 0.03 * Math.sin(op[k + 1] / 1.7));     // rock layers
        if (links && !desert && pat > 0.45) cc.lerp(new THREE.Color(0x6f8f4a), 0.5);           // green swales between the dunes
        oc[k] = cc.r; oc[k + 1] = cc.g; oc[k + 2] = cc.b;
        if (i < n - 1 && j < n - 1) { const a = j * n + i; oi.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
      }
      const og = new THREE.BufferGeometry();
      og.setAttribute('position', new THREE.BufferAttribute(op, 3)); og.setAttribute('color', new THREE.BufferAttribute(oc, 3));
      og.setIndex(oi); og.computeVertexNormals();
      const outer = new THREE.Mesh(og, new THREE.MeshLambertMaterial({ vertexColors: true })); outer.receiveShadow = true; group.add(outer);

      // forest (or dune scrub) carrying on past the course boundary, simple shapes since it's all far away
      const N = desert || isle ? 0 : links ? 500 : 2600, fd = new THREE.Object3D(), fc = new THREE.Color();
      if (ezTemplates) {                       // camera-facing pictures of the real trees
        const pool = links || winter ? ezTemplates.pine : [...(alpine ? ezTemplates.pine : ezTemplates.tall), ...ezTemplates.oak, ...(alpine || autumn ? ezTemplates.birch : ezTemplates.summer)];
        const lists = new Map(pool.map(t => [t, []]));
        let fs = (h.seed || 3) * 7 + 1; const fr = () => (fs = (fs * 16807) % 2147483647) / 2147483647;
        for (let i = 0, n = 0; i < N * 3 && n < N; i++) {
          const x = cx + (fr() - 0.5) * 2 * (R * 0.55), y = cy + (fr() - 0.5) * 2 * (R * 0.55), dd = outside(x, y);
          if (dd < 6 || dd > 520 || (links ? fr() > 0.35 : fr() > 0.95 - dd / 900)) continue;
          const tpl = pool[Math.floor(fr() * pool.length)], im = tpl.impostor, ht = links ? 4 + fr() * 4 : 13 + fr() * 13, sc = ht / tpl.height;
          fd.position.set(x, outerH(x, y) + (im.bottom - tpl.base) * sc - 0.3, -y); fd.scale.set(im.w * sc * (0.9 + fr() * 0.2), im.h * sc, 1); fd.updateMatrix();
          lists.get(tpl).push([fd.matrix.clone(), leafTint(h, Object.keys(ezTemplates).find(k => ezTemplates[k].includes(tpl)), fr)]); n++;
        }
        const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
        for (const [tpl, mats] of lists) {
          if (!mats.length) continue;
          tpl.billboardMat ||= billboardMaterial(tpl.impostor.tex);
          const bb = new THREE.InstancedMesh(quad, tpl.billboardMat, mats.length);
          mats.forEach(([m, tint], i) => { bb.setMatrixAt(i, m); bb.setColorAt(i, tint); }); bb.frustumCulled = false; bb.userData.sharedMat = true; group.add(bb);
        }
      } else {
      const pines = new THREE.InstancedMesh(new THREE.ConeGeometry(0.33, 1, 7).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), N);
      const broad = new THREE.InstancedMesh(merge([lump(0.3, 0, 0.6, 0, 1, 0.25, 1), lump(0.22, 0.2, 0.7, 0.08, 1, 0.25, 1), lump(0.22, -0.18, 0.66, -0.1, 1, 0.25, 1), lump(0.2, 0.02, 0.86, -0.05, 1, 0.25, 1)]),
        new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, map: leafTex }), N);
      let np = 0, nb = 0, fs = (h.seed || 3) * 7 + 1; const fr = () => (fs = (fs * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < N * 3 && np + nb < N; i++) {
        const x = cx + (fr() - 0.5) * 2 * (R * 0.55), y = cy + (fr() - 0.5) * 2 * (R * 0.55), dd = outside(x, y);
        if (dd < 6 || dd > 520 || (links ? fr() > 0.35 : fr() > 0.95 - dd / 900)) continue;
        const ht = links ? 4 + fr() * 4 : 13 + fr() * 13, pine = links ? fr() < 0.7 : fr() < 0.55;
        fd.position.set(x, outerH(x, y) - 0.5, -y); fd.rotation.set(0, fr() * 6.3, 0); fd.scale.set(ht * (0.8 + fr() * 0.4), ht, ht * (0.8 + fr() * 0.4)); fd.updateMatrix();
        fc.set(pine ? 0x24502c : 0x3f7432).offsetHSL((fr() - 0.5) * 0.04, (fr() - 0.5) * 0.1, (fr() - 0.5) * 0.08);
        if (pine) { pines.setMatrixAt(np, fd.matrix); pines.setColorAt(np++, fc); } else { broad.setMatrixAt(nb, fd.matrix); broad.setColorAt(nb++, fc); }
      }
      pines.count = np; broad.count = nb; group.add(pines, broad);
      }
    }

    // water surfaces
    for (const [a, o, hl, hw] of h.water) {
      let lvl = Infinity;
      for (let u = -1; u <= 1; u += 0.25) for (let v = -1; v <= 1; v += 0.25) { const p = Courses.fromLocal(h, a + u * hl, o + v * hw); lvl = Math.min(lvl, base(p[0], p[1])); }
      group.add(makeWater(Courses.waterOutline(h, [a, o, hl, hw]), lvl - 0.5));
    }

    // trees (instanced, with per-tree color, size and rotation variation)
    const home = !h.targets && h.num % 9 === 0, stand = (d.trees || []).filter(t => !(home && t[0] > h.len + 12 && Math.abs(t[1]) < 27));
    const trees = stand.filter(t => !['cactus', 'palm'].includes(t[3])), palms = stand.filter(t => t[3] === 'palm'), cacti = stand.filter(t => t[3] === 'cactus'), dummy = new THREE.Object3D(), tc = new THREE.Color();
    let seed = h.seed || 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    if (cacti.length) {                          // saguaros: a ribbed column with two arms, one unit tall
      const tube = (r, len, x, y, tilt = 0) => new THREE.CapsuleGeometry(r, len, 4, 9).rotateZ(tilt).translate(x, y, 0);
      const parts = [tube(0.055, 0.86, 0, 0.45), tube(0.036, 0.13, 0.11, 0.4, Math.PI / 2), tube(0.036, 0.26, 0.19, 0.54), tube(0.032, 0.1, -0.1, 0.52, Math.PI / 2), tube(0.032, 0.17, -0.165, 0.62)];
      const geo = merge(parts); geo.deleteAttribute('color'); parts.forEach(p => p.dispose());
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), cacti.length);
      cacti.forEach(([a, o, ht], n) => {
        const [x, y] = Courses.fromLocal(h, a, o);
        dummy.position.copy(V(x, y, groundAt(x, y) - 0.1)); dummy.rotation.set(0, rnd() * 6.3, 0); dummy.scale.setScalar(ht * 0.62); dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix); mesh.setColorAt(n, tc.set(0x5d7f4b).offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.08));
      });
      mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    }
    if (palms.length) {                          // a leaning trunk and a crown of drooping, feathered fronds, one unit tall
      const lean = new THREE.CatmullRomCurve3([[0, 0], [0.03, 0.35], [0.09, 0.7], [0.17, 0.98]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
      const p = [], F = 13;
      for (let f = 0; f < F; f++) {
        const a = f * 2.4, len = 0.36 + 0.07 * Math.sin(f * 5), rise = 0.05 + 0.3 * f / F, dir = [Math.cos(a), Math.sin(a)];
        const at = t => [0.17 + dir[0] * len * t, 0.98 + rise * t - 0.42 * t * t, dir[1] * len * t];
        for (let k = 0; k < 13; k++) for (const s of [-1, 1]) {
          const t = 0.04 + k * 0.074, w = 0.12 * Math.sin(Math.PI * (0.15 + 0.8 * t)), tip = at(t + 0.12);
          p.push(...at(t), ...at(t + 0.07), tip[0] - dir[1] * w * s, tip[1] - 0.05, tip[2] + dir[0] * w * s);
        }
      }
      const crown = new THREE.BufferGeometry(); crown.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); crown.computeVertexNormals();
      const mk = (geo, extra) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xdcc8c4, ...extra }), palms.length); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
      const trunk = mk(new THREE.TubeGeometry(lean, 8, 0.016, 7), {}), top = mk(crown, { side: THREE.DoubleSide });
      palms.forEach(([a, o, ht], n) => {
        const [x, y] = Courses.fromLocal(h, a, o);
        dummy.position.copy(V(x, y, groundAt(x, y) - 0.15)); dummy.rotation.set(0, rnd() * 6.3, 0); dummy.scale.setScalar(ht * 0.72); dummy.updateMatrix();
        trunk.setMatrixAt(n, dummy.matrix); trunk.setColorAt(n, tc.set(0x9a7f5c).offsetHSL(0, 0, (rnd() - 0.5) * 0.1));
        top.setMatrixAt(n, dummy.matrix); top.setColorAt(n, tc.set(0x5f9a3c).offsetHSL((rnd() - 0.5) * 0.04, 0, (rnd() - 0.5) * 0.1));
      });
      dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    }
    if (ezTemplates) {
      // Every tree has a full 3D version and a billboard picture; updateTreeLOD() shows whichever suits its distance.
      treeLOD = { items: [], meshes: new Map(), at: null };
      const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
      trees.forEach(([a, o, ht, kind]) => {
        const vars = ezTemplates[kind === 'pine' && !['alpine', 'winter'].includes(h.style) && rnd() < 0.7 ? 'tall' : kind === 'birch' && !['alpine', 'autumn', 'winter'].includes(h.style) ? 'summer' : kind] || ezTemplates.oak, tpl = vars[Math.floor(rnd() * vars.length)], im = tpl.impostor;
        const [x, y] = Courses.fromLocal(h, a, o), z = groundAt(x, y), sc = ht / tpl.height * (0.9 + rnd() * 0.2);
        dummy.position.copy(V(x, y, z - tpl.base * sc - 0.15)); dummy.rotation.set(0, rnd() * Math.PI * 2, 0); dummy.scale.setScalar(sc); dummy.updateMatrix();
        const full = dummy.matrix.clone();
        dummy.position.copy(V(x, y, z + (im.bottom - tpl.base) * sc - 0.15)); dummy.rotation.set(0, 0, 0); dummy.scale.set(im.w * sc, im.h * sc, 1); dummy.updateMatrix();
        treeLOD.items.push({ tpl, x, y, tint: leafTint(h, kind, rnd), full, card: dummy.matrix.clone() });
        if (!treeLOD.meshes.has(tpl)) treeLOD.meshes.set(tpl, 0);
        treeLOD.meshes.set(tpl, treeLOD.meshes.get(tpl) + 1);
      });
      dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      for (const [tpl, cap] of treeLOD.meshes) {
        const bm = tpl.tree.branchesMesh, lm = tpl.tree.leavesMesh;
        const br = new THREE.InstancedMesh(bm.geometry, bm.material, cap), lv = new THREE.InstancedMesh(lm.geometry, tpl.leafMat, cap);
        lv.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tpl.lmat.map, alphaTest: 0.5 });
        for (const m of [br, lv]) { m.castShadow = m.receiveShadow = true; m.userData.shared = true; m.frustumCulled = false; group.add(m); }
        tpl.billboardMat ||= billboardMaterial(tpl.impostor.tex);
        const bb = new THREE.InstancedMesh(quad, tpl.billboardMat, cap); bb.userData.sharedMat = true; bb.frustumCulled = false; group.add(bb);
        treeLOD.meshes.set(tpl, { br, lv, bb });
      }
    } else {
      const trunkGeo = new THREE.CylinderGeometry(0.025, 0.06, 1, 10), nBirch = trees.filter(t => t[3] === 'birch').length;
      const trunksBrown = new THREE.InstancedMesh(trunkGeo, sway(new THREE.MeshLambertMaterial({ color: 0xffffff, map: photoBark || barkTex }), 0.002), Math.max(1, trees.length - nBirch));
      const trunksBirch = new THREE.InstancedMesh(trunkGeo, sway(new THREE.MeshLambertMaterial({ color: 0xffffff, map: barkTex }), 0.002), Math.max(1, nBirch));
      trunksBrown.count = trees.length - nBirch; trunksBirch.count = nBirch; let ib = 0, iw = 0;
      for (const m of [trunksBrown, trunksBirch]) { m.castShadow = true; group.add(m); }
      const crowns = {};
      for (const kind of Object.keys(TREE)) {
        const list = trees.filter(t => t[3] === kind), cnt = Math.max(1, list.length);
        const core = new THREE.InstancedMesh(crownGeometry(kind), sway(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, map: leafTex }), 0.007), cnt);
        foliage[kind] ||= foliageTexture(kind);
        const cardMat = sway(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, map: foliage[kind], alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide }), 0.007, true);
        const cards = new THREE.InstancedMesh(cardsGeometry(kind), cardMat, cnt);
        cards.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: foliage[kind], alphaTest: 0.4 });  // leafy, dappled shadows
        const limbs = kind === 'pine' ? null : new THREE.InstancedMesh(limbsGeometry(kind), new THREE.MeshLambertMaterial({ color: 0xffffff, map: kind === 'oak' && photoBark ? photoBark : barkTex }), cnt);
        for (const m of [core, cards, limbs]) if (m) { m.count = list.length; m.castShadow = true; group.add(m); }
        crowns[kind] = { core, cards, limbs, n: 0 };
      }
      trees.forEach(([a, o, ht, kind], n) => {
        const [crownCol, trunkCol, tf] = TREE[kind] || TREE.pine, [x, y] = Courses.fromLocal(h, a, o), z = groundAt(x, y);
        const w = ht * (0.85 + rnd() * 0.3), rot = rnd() * Math.PI * 2;
        dummy.rotation.set(0, rot, 0);
        dummy.position.copy(V(x, y, z + ht * tf / 2)); dummy.scale.set(ht, ht * tf, ht); dummy.updateMatrix();
        if (kind === 'birch') { trunksBirch.setMatrixAt(iw, dummy.matrix); trunksBirch.setColorAt(iw++, tc.set(trunkCol).offsetHSL(0, 0, (rnd() - 0.5) * 0.06)); }
        else { trunksBrown.setMatrixAt(ib, dummy.matrix); trunksBrown.setColorAt(ib++, photoBark ? (kind === 'pine' ? tc.setRGB(0.62, 0.48, 0.38) : tc.setRGB(0.55, 0.5, 0.44)).multiplyScalar(0.85 + rnd() * 0.3) : tc.set(trunkCol)); }
        const cr = crowns[kind] || crowns.pine;
        dummy.position.copy(V(x, y, z + ht * (tf + (1 - tf) / 2) - ht * 0.04));
        dummy.scale.set(w, ht * (kind === 'oak' ? 0.85 : 1) * (1 - tf) / 0.72, w); dummy.updateMatrix();
        tc.set(crownCol).offsetHSL((rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.14, (rnd() - 0.5) * 0.1).multiply(leafTint(h, kind, rnd));
        cr.core.setMatrixAt(cr.n, dummy.matrix); cr.core.setColorAt(cr.n, tc.clone().multiplyScalar(0.55));
        cr.cards.setMatrixAt(cr.n, dummy.matrix);
        cr.cards.setColorAt(cr.n, leafAtlas && kind !== 'pine' ? tc.clone().lerp(new THREE.Color(kind === 'birch' ? 0xfff6d8 : 0xffffff), 0.7) : tc);
        if (cr.limbs) { cr.limbs.setMatrixAt(cr.n, dummy.matrix); cr.limbs.setColorAt(cr.n, kind === 'oak' && photoBark ? tc.setRGB(0.5, 0.45, 0.4) : tc.set(trunkCol)); }
        cr.n++;
      });
    }
    tufts = grassModel
      ? new THREE.InstancedMesh(grassModel.geo, sway(new THREE.MeshLambertMaterial({ map: grassModel.map, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }), 0.16, 'turf'), 30000)
      : new THREE.InstancedMesh(tuftGeometry(), sway(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide }), 0.16), 14000);
    if (grassModel) tufts.userData.sharedGeo = true;
    tufts.count = 0; tufts.receiveShadow = true; tufts.frustumCulled = false; group.add(tufts);
    holeRef = { Courses, h };
    const rocks = d.rocks || [];
    const rockMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), Math.max(1, rocks.length));
    rockMesh.count = rocks.length; rockMesh.castShadow = rockMesh.receiveShadow = true; group.add(rockMesh);
    rocks.forEach(([a, o, s], n) => {
      const [x, y] = Courses.fromLocal(h, a, o);
      dummy.position.copy(V(x, y, groundAt(x, y) + s * 0.15)); dummy.scale.set(s, s * (0.5 + rnd() * 0.3), s * (0.9 + rnd() * 0.4));
      dummy.rotation.set(rnd() * 0.4, rnd() * 6.3, rnd() * 0.4); dummy.updateMatrix();
      rockMesh.setMatrixAt(n, dummy.matrix); rockMesh.setColorAt(n, tc.set(h.style === 'desert' ? 0xa8623f : 0x8a8a82).offsetHSL(0, 0, (rnd() - 0.5) * 0.12));
    });
    dummy.rotation.set(0, 0, 0);

    // cart path ribbon
    const path = d.path || [];
    if (path.length > 1) {
      const pts = [];
      for (let i = 0; i < path.length - 1; i++) {
        const [a0, o0] = path[i], [a1, o1] = path[i + 1], n = Math.max(1, Math.ceil(Math.hypot(a1 - a0, o1 - o0) / 3));
        for (let k = 0; k < n; k++) pts.push([a0 + (a1 - a0) * k / n, o0 + (o1 - o0) * k / n]);
      }
      pts.push(path[path.length - 1]);
      const verts = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const p = Courses.fromLocal(h, ...pts[i]), q = Courses.fromLocal(h, ...pts[i + 1]);
        pathSegs.push([p, q]);
        const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, nx2 = -dy / L * 1.2, ny2 = dx / L * 1.2;
        const A = V(p[0] + nx2, p[1] + ny2, groundAt(p[0], p[1]) + 0.08), B = V(p[0] - nx2, p[1] - ny2, groundAt(p[0], p[1]) + 0.08);
        const C = V(q[0] + nx2, q[1] + ny2, groundAt(q[0], q[1]) + 0.08), D = V(q[0] - nx2, q[1] - ny2, groundAt(q[0], q[1]) + 0.08);
        verts.push(A, B, C, B, D, C);
      }
      const pg = new THREE.BufferGeometry().setFromPoints(verts); pg.computeVertexNormals();
      const pm = new THREE.Mesh(pg, new THREE.MeshLambertMaterial({ color: 0xa89f88, side: THREE.DoubleSide })); pm.receiveShadow = true; group.add(pm);
    }

    // range: a flag and a yardage board at every target green
    if (h.targets) {
      flag = null;
      for (const t of h.targets) {
        const [x, y] = Courses.targetSpot(t), z = groundAt(x, y), big = 0.7 + t[0] / 130;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * big, 0.05 * big, 3.4 * big, 6), new THREE.MeshLambertMaterial({ color: 0xf2f2f2 }));
        pole.position.copy(V(x, y, z + 1.7 * big)); pole.castShadow = true;
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.7 * big, 1 * big), new THREE.MeshLambertMaterial({ color: 0xff4b3a, side: THREE.DoubleSide }));
        cloth.position.copy(V(x + 0.85 * big, y, z + 2.9 * big));
        const tex = canvasTex(256, 128, (ctx, w, hgt) => {
          ctx.fillStyle = '#0d1a14'; ctx.fillRect(0, 0, w, hgt); ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, w - 8, hgt - 8);
          ctx.fillStyle = '#ffd84a'; ctx.font = 'bold 96px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(t[0]), w / 2, hgt * 0.54);
        });
        const board = new THREE.Mesh(new THREE.PlaneGeometry(4.4 * big, 2.2 * big), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
        board.position.copy(V(x - (t[2] + 2.4 * big), y, z + 1.5 * big));
        group.add(pole, cloth, board);
      }
      return;
    }

    if (!h.targets) furnish(Courses, h, d, home);
    // flag + tee markers
    const pz = groundAt(...h.pin);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3, 6), new THREE.MeshLambertMaterial({ color: 0xf2f2f2 }));
    pole.position.copy(V(h.pin[0], h.pin[1], pz + 1.5)); pole.castShadow = true; group.add(pole);
    const cloth=canvasTex(384,224,(ctx,w,hgt)=>{
      ctx.fillStyle='#f9c632';ctx.fillRect(0,0,w,hgt);
      ctx.fillStyle='#16392e';ctx.fillRect(0,0,22,hgt);
      ctx.fillRect(w-18,0,9,hgt);
      ctx.font='bold 158px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(String(h.num),w*.51,hgt*.48);
    });
    const fg=new THREE.PlaneGeometry(1.4,.82,18,6);
    flag=new THREE.Mesh(fg,new THREE.MeshLambertMaterial({map:cloth,side:THREE.DoubleSide}));
    flag.position.copy(V(h.pin[0],h.pin[1],pz+2.58));
    flag.castShadow=true;group.add(flag);
    flagBase=fg.attributes.position.array.slice();
    const cup = new THREE.Mesh(new THREE.CircleGeometry(0.18, 20), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    cup.rotation.x = -Math.PI / 2; cup.position.copy(V(h.pin[0], h.pin[1], pz + 0.03)); group.add(cup);
    // white out-of-bounds stakes down both sides, and red/white/blue 100/150/200 yd markers on the center line
    const stakeGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.2, 5), stakeMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    for (let a = -20; a <= h.len + 40; a += 25) for (const side of [-1, 1]) {
      const [x, y] = Courses.fromLocal(h, a, side * Courses.OB), stake = new THREE.Mesh(stakeGeo, stakeMat);
      stake.position.copy(V(x, y, groundAt(x, y) + 0.6)); stake.castShadow = true; group.add(stake);
    }
    const pinAlong = Courses.toLocal(h, h.pin).along;
    for (const [yd, color] of [[100, 0xd33a2c], [150, 0xffffff], [200, 0x2a5bd7]]) {
      if (pinAlong - yd < 30) continue;
      const [x, y] = Courses.fromLocal(h, pinAlong - yd, 0);
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 16), new THREE.MeshLambertMaterial({ color }));
      plate.position.copy(V(x, y, groundAt(x, y) + 0.05)); group.add(plate);
    }
    for (const sx of [-3, 3]) {
      const tm = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshStandardMaterial({ color: 0x2255ff, roughness: 0.4 }));
      tm.position.copy(V(sx * 0.8, 1.2, groundAt(sx * 0.8, 1.2) + 0.08)); tm.castShadow = true; group.add(tm);
    }
  }

  const setLine = (line, pts) => { line.geometry.dispose(); line.geometry = new (T().BufferGeometry)().setFromPoints(pts); line.computeLineDistances?.(); };

  // round: courses.js state, aim: degrees, carry: yards for the aim line, prog: 0..1 shot animation.
  function render(Courses, round, aim, carry, prog = 1) {
    if (!renderer || !window.THREE) return false;
    lastArgs = [Courses, round, aim, carry, prog];
    if (!assetsReady) return false;                 // textures still loading (a fraction of a second); the loop retries
    if(previousRound!==round){
      previousRound=round;camFrom=camCur=settle=hitCam=shotCam=null;wasAnimating=false;aimKey=null;
    }
    const h = round.h, key = round.course + '#' + h.num;
    if (key !== builtKey) { build(Courses, h, Hole3D.get(round.course, h.num) || (h.targets ? rangeData(h) : defaultData(h))); builtKey = key; camFrom = null; }
    const cv = renderer.domElement, w = cv.clientWidth, ht = cv.clientHeight;
    if (!w || !ht) return false;
    const ratio = renderer.getPixelRatio();
    if (cv.width !== Math.floor(w * ratio) || cv.height !== Math.floor(ht * ratio)) {
      renderer.setSize(w, ht, false);
      camera.aspect = w / ht;
      camera.updateProjectionMatrix();
    }

    const last = round.shots[round.shots.length - 1], animating = prog < 1 && last;
    let bp = round.ball, air = null, trace = [];
    if (last) {
      const z0 = groundAt(...last.from), n = animating ? Math.max(2, Math.round(last.pts.length * prog)) : last.pts.length;
      if (last.landAt == null) {               // where the ball first touches down (landAt 0 = putt or roller, no tracer); the tracer keeps going through the bounces and roll
        let apex = 0; for (let i = 1; i < last.pts.length; i++) if (last.pts[i][2] > last.pts[apex][2]) apex = i;
        last.landAt = last.pts.length - 1;
        for (let i = apex; i < last.pts.length; i++) if (last.pts[i][2] <= groundAt(last.pts[i][0], last.pts[i][1]) - z0 + 0.3) { last.landAt = i; break; }
        if (last.pts[apex][2] < 2) last.landAt = 0;   // putts and rollers: no tracer
      }
      const pts = last.pts.slice(0, n).map(([x, y, z]) => V(x, y, Math.max(z0 + (z || 0), groundAt(x, y))));
      trace = last.landAt === 0 ? pts.slice(0, 1) : pts;
      if (animating) { bp = last.pts[n - 1]; air = pts[n - 1].y; }
    }
    // real-size ball: a little larger up close so it reads on screen, shrinking into the distance like on TV
    const gz = groundAt(bp[0], bp[1]), teed = !animating && round.lie === 'tee' && !round.done;
    const sc = Math.min(6, Math.max(3, camera.position.distanceTo(V(bp[0], bp[1], gz)) / 40)), R = BALL_R * sc, lift = teed ? PEG * sc * 0.8 : 0;
    ball.scale.setScalar(sc);
    ball.position.copy(V(bp[0], bp[1], Math.max(air ?? gz, gz) + R + lift));
    ball.visible = !!animating || !(round.done && Courses.dist(round.ball, h.pin) < 1);
    peg.visible = teed; peg.scale.setScalar(sc); peg.position.copy(V(bp[0], bp[1], gz + lift / 2));
    const above = ball.position.y - R - gz;
    blob.visible = ball.visible && above < 3; blob.position.copy(V(bp[0], bp[1], gz + 0.015));
    blob.scale.setScalar(R * 2.2 * (1 + above * 0.4)); blob.material.opacity = Math.max(0, 1 - above / 3);

    const r = aim * Math.PI / 180, dir = [Math.sin(r), Math.cos(r)];
    if (!animating && !round.done && round.lie !== 'green') {
      const id=[round.ball[0],round.ball[1],aim,carry].join('/');
      if(aimKey!==id){
        aimKey=id;
        const line=[],ring=[];
        const x=round.ball[0]+dir[0]*carry,y=round.ball[1]+dir[1]*carry;
        for(let i=0;i<=64;i++){
          const a=round.ball[0]+dir[0]*carry*i/64,b=round.ball[1]+dir[1]*carry*i/64;
          line.push(V(a,b,groundAt(a,b)+.24));
          const theta=i*Math.PI/32,rx=x+Math.cos(theta)*4,ry=y+Math.sin(theta)*4;
          ring.push(V(rx,ry,groundAt(rx,ry)+.15));
        }
        setLine(aimLine,line);setLine(targetRing,ring);
      }
      aimLine.visible=showAim;targetRing.visible=true;
    } else aimLine.visible=targetRing.visible=false;

    // camera: behind the ball looking down the aim line; holds still and tracks the ball during a shot
    if ((!animating || !camFrom) && !(round.done && camFrom)) {      // once holed, keep the last view instead of staring down the flagstick
      const from = animating ? last.from : round.ball;
      const look = round.lie === 'green' || round.done ? h.pin : [from[0] + dir[0] * Math.min(carry, 180), from[1] + dir[1] * Math.min(carry, 180)];
      const d0 = [look[0] - from[0], look[1] - from[1]], L = Math.hypot(...d0) || 1, back = round.lie === 'green' ? 6 : 7.5;
      const cx = from[0] - d0[0] / L * back, cy = from[1] - d0[1] / L * back;
      camFrom = { pos: V(cx, cy, Math.max(groundAt(cx, cy), groundAt(...from)) + (round.lie === 'green' ? 1.9 : 2.6)), look: V(look[0], look[1], groundAt(...look) + (round.lie === 'green' ? 0 : 1.5)) };
    }
    // Shot camera, two steady styles (no flying around):
    //  'behind'  — stays where the ball was struck and turns to follow it all the way;
    //  'landing' — same until the peak, then one cut to a fixed spot beside the landing area to watch it come in and bounce.
    const THREE = T(), now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000 || 0); lastT = now;
    let want = { pos: camFrom.pos.clone(), look: camFrom.look.clone() }, cut = false;
    if (animating) {
      const n = last.pts.length, k = Math.max(1, Math.round(n * prog)) - 1;
      let apex = 0; for (let i = 1; i < n; i++) if (last.pts[i][2] > last.pts[apex][2]) apex = i;
      if (!hitCam || hitCam.shot !== last) {          // behind the spot it was hit from, facing where it went — fixed for the whole shot
        const f = last.from, e = last.pts[n - 1], dx = e[0] - f[0], dy = e[1] - f[1], dl = Math.hypot(dx, dy) || 1;
        const cx = f[0] - dx / dl * 7.5, cy = f[1] - dy / dl * 7.5;
        hitCam = { shot: last, pos: V(cx, cy, Math.max(groundAt(cx, cy), groundAt(...f)) + 2.6) }; cut = true;
      }
      want = { pos: hitCam.pos.clone(), look: ball.position.clone() };
      if (camMode === 'behind' && last.pts[apex][2] > 4 && k > apex) {
        const f = last.from, e = last.pts[n - 1], dx = e[0] - f[0], dy = e[1] - f[1], dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
        const prog2 = q => (q[0] - f[0]) * ux + (q[1] - f[1]) * uy;                      // progress down the shot line
        const along = prog2(last.pts[k]), atPeak = prog2(last.pts[apex]);
        // from the peak the camera glides down the line a bit faster than the ball, closing the gap smoothly (never closer than 25 yd)
        const back = Math.max(7.5, Math.min(along - 12, 7.5 + (along - atPeak) * 2.0)), cx = f[0] + ux * back, cy = f[1] + uy * back;
        want = { pos: V(cx, cy, clearView(cx, cy, Math.max(groundAt(cx, cy) + 4, hitCam.pos.y), ball.position)), look: ball.position.clone() };
      }
      if (camMode === 'landing' && last.pts[apex][2] > 4 && k > apex) {
        if (!shotCam || shotCam.shot !== last) {
          const z0 = groundAt(...last.from);
          let land = n - 1; for (let i = apex; i < n; i++) if (last.pts[i][2] <= groundAt(last.pts[i][0], last.pts[i][1]) - z0 + 0.3) { land = i; break; }
          const L = last.pts[land], dx = L[0] - last.from[0], dy = L[1] - last.from[1], dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
          const side = dl > 40 ? 24 : 12, cx = L[0] + uy * side + ux * 4, cy = L[1] - ux * side + uy * 4;
          shotCam = { shot: last, pos: V(cx, cy, Math.max(groundAt(cx, cy), groundAt(L[0], L[1])) + 3) };
          cut = true;
        }
        want = { pos: shotCam.pos.clone(), look: ball.position.clone() };
      }
    }
    if (wasAnimating && !animating) settle = { t: now, pos: camCur ? camCur.pos.clone() : want.pos.clone(), look: ball.position.clone() };
    const settling = !animating && settle && now - settle.t < 4500;
    if (settling && now - settle.t < 1100) want = { pos: settle.pos, look: ball.position.clone() };      // hold on the ball where it stopped
    if (!camCur || cut) camCur = { pos: want.pos.clone(), look: want.look.clone() };                   // cuts only when a shot starts or the landing cam takes over
    else {
      const rate = settling ? 1.1 : 6;                                                                 // the pan to the next shot is slow
      camCur.pos.lerp(want.pos, 1 - Math.exp(-dt * rate));
      camCur.look.lerp(want.look, 1 - Math.exp(-dt * (animating ? 10 : settling ? 1.4 : 6)));
    }
    wasAnimating = animating;
    camera.position.copy(camCur.pos); camera.lookAt(camCur.look); camera.updateMatrixWorld();
    sunView.value.copy(sky.material.uniforms.sunDir.value).transformDirection(camera.matrixWorldInverse);
    const core = d => Math.max(0.05, d * 0.003);      // ~2–3 px wide at any distance, wider close up
    setRibbon(tracer[0], trace, d => core(d) * 2); setRibbon(tracer[1], trace, core); setRibbon(tracer[2], trace, d => core(d) * 0.35);

    // grass where the camera is looking, a waving flag, then reflections and the frame
    field.ballAt.value.set(ball.position.x, ball.visible ? ball.scale.x * BALL_R * 0.6 : -1, ball.position.z);
    if (animating && wasAnimating && dt < 0.1) { slowTime += dt; if (++slowFrames === 45) { if (slowTime / 45 > 1 / 40 && thin > 0.2) thin /= 2; slowTime = slowFrames = 0; } }
    blades.geometry.setDrawRange(0, 3 * Math.floor(blades.geometry.attributes.position.count / 3 * thin * Q.blades));
    if (!animating && Q.blades) plantBlades(Courses, h, camFrom.pos, camFrom.look);
    if (!animating) scatterTufts(Courses, h, (() => { const p = camFrom.pos, dx = camFrom.look.x - p.x, dz = camFrom.look.z - p.z, L = Math.hypot(dx, dz) || 1, f = Math.min(34, L); return [p.x + dx / L * f, -(p.z + dz / L * f)]; })());
    if (flag) {
      const a = flag.geometry.attributes.position, t = uTime.value;
      for(let i=0;i<a.count;i++){
        const u=flagBase[i*3]/1.4+.5,v=flagBase[i*3+1];
        const wave=Math.sin(u*8-t*4+v*.85),flutter=Math.sin(u*14-t*6.4);
        a.setXYZ(i,1.35*u-.05*u*wave,v-.09*u*u+.038*flutter*u,u*(.17*wave+.04*flutter));
      }
      a.needsUpdate=true;flag.geometry.computeVertexNormals();
    }
    updateTreeLOD(); flyBirds(h);
    renderReflections();
    sky.position.copy(camera.position);
    renderer.render(scene, camera);
    return true;
  }

  // Screen point → world [x, y] on the terrain, for tap-to-aim.
  function pick(clientX, clientY) {
    if (!renderer || !group) return null;
    const THREE = T(), r = renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1), camera);
    const hit = ray.intersectObject(group.getObjectByName('terrain'))[0];
    return hit ? [hit.point.x, -hit.point.z] : null;
  }

  const setCamMode = m => { camMode = m; shotCam = null; };
  return { init, render: (...args) => { askedAt = performance.now(); return asked = render(...args); }, pick, setCamMode, setQuality, setAimLine: on => { showAim = on; }, get ready() { return assetsReady && !renderer.getContext().isContextLost(); } };
})();
