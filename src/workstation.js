import { canvasPixelRatio } from './display-budget.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * A small, hand-built desktop museum. All artwork, geometry and textures are
 * generated locally; no remote assets, DOM controls, or global event overrides.
 */
export async function mountWorkstation(host, { reducedMotion = false, onContextLost } = {}) {
  if (!host || typeof host.appendChild !== 'function') {
    throw new TypeError('mountWorkstation requires a positioned host element.');
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true, antialias: true, powerPreference: 'low-power',
      premultipliedAlpha: true,
    });
  } catch (error) {
    throw new Error('WebGL is unavailable; keep the photograph fallback visible.', { cause: error });
  }

  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  let environmentTarget;
  let resizeObserver;
  let intersectionObserver;
  let removeBindings = () => {};
  let disposed = false;
  let frame = 0;
  let lastTime = 0;
  let elapsed = 0;
  let isIntersecting = true;
  let isContextLost = false;
  let width = 0;
  let height = 0;
  let pointerId = null;
  let dragging = false;
  let directionChosen = false;
  let verticalGesture = false;
  let startX = 0;
  let startY = 0;
  let previousX = 0;
  let targetRotation = 0;
  let currentRotation = 0;
  let scrollProgress = 0;
  const pointer = new THREE.Vector2();
  const look = new THREE.Vector2();
  // The page resolves the visitor's explicit choice before checking system preferences.
  const motionIsReduced = () => Boolean(reducedMotion);
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y pinch-zoom;cursor:grab;';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('role', 'presentation');

  const ownGeometry = (geometry) => { geometries.add(geometry); return geometry; };
  const ownTexture = (texture) => { textures.add(texture); return texture; };
  const material = (options) => {
    const result = new THREE.MeshStandardMaterial(options);
    materials.add(result);
    return result;
  };
  const basicMaterial = (options) => {
    const result = new THREE.MeshBasicMaterial(options);
    materials.add(result);
    return result;
  };

  try {
    renderer.setClearColor(0x000000, 0);
    const touchDisplay = window.matchMedia('(pointer: coarse)');
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 70);
    const cameraTarget = new THREE.Vector3(0.48, 1.90, 0.6);
    const cameraDirection = new THREE.Vector3(7.3, 5.0, 11.5).normalize();
    const stage = new THREE.Group();
    scene.add(stage);

    // A neutral studio reflection rig, not a visible background.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    try {
      environmentTarget = pmrem.fromScene(room, 0.045);
      scene.environment = environmentTarget.texture;
      scene.environmentIntensity = 0.48;
    } finally {
      room.dispose();
      pmrem.dispose();
    }
    scene.add(new THREE.HemisphereLight(0xfff3de, 0x789997, 2.0));
    const keyLight = new THREE.DirectionalLight(0xffeed7, 4.8);
    keyLight.position.set(-4.5, 9, 7);
    keyLight.castShadow = true;
    const shadowSize = touchDisplay.matches || host.clientWidth <= 560 ? 1024 : 2048;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.normalBias = 0.025;
    keyLight.shadow.bias = -0.00012;
    keyLight.shadow.radius = 4;
    scene.add(keyLight);
    scene.add(keyLight.target);
    keyLight.target.position.set(0, 1.3, 0);
    const rim = new THREE.DirectionalLight(0xc6eee9, 2.5);
    rim.position.set(6, 5, -5);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffffff, 0.8);
    fill.position.set(5, 3, 8);
    scene.add(fill);

    const red = material({ color: 0xd93d27, roughness: 0.34, metalness: 0.04 });
    const redEdge = material({ color: 0xa92c20, roughness: 0.45 });
    const redLight = material({ color: 0xe64b31, roughness: 0.4 });
    const cream = material({ color: 0xe9ddbd, roughness: 0.48 });
    const keyCream = material({ color: 0xf4e9cf, roughness: 0.43 });
    const agedCream = material({ color: 0xc6bb9e, roughness: 0.58 });
    const charcoal = material({ color: 0x232826, roughness: 0.54 });
    const dark = material({ color: 0x111715, roughness: 0.69 });
    const rubber = material({ color: 0x333933, roughness: 0.85 });
    const metal = material({ color: 0xb7b7a6, roughness: 0.3, metalness: 0.85 });
    const turquoise = material({ color: 0x6fdcce, emissive: 0x34bfae, emissiveIntensity: 0.65, roughness: 0.22 });
    const amber = material({ color: 0xffb758, emissive: 0xff731f, emissiveIntensity: 0.65 });

    // A tiny, deterministic grain in the ABS catches light without looking dirty.
    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = grainCanvas.height = 128;
    const grainContext = grainCanvas.getContext('2d');
    if (!grainContext) throw new Error('Canvas textures are unavailable.');
    const grainImage = grainContext.createImageData(128, 128);
    let seed = 1984;
    for (let i = 0; i < grainImage.data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const value = 120 + (seed >>> 27);
      grainImage.data[i] = grainImage.data[i + 1] = grainImage.data[i + 2] = value;
      grainImage.data[i + 3] = 255;
    }
    grainContext.putImageData(grainImage, 0, 0);
    const grain = ownTexture(new THREE.CanvasTexture(grainCanvas));
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
    grain.repeat.set(6, 6);
    [red, redLight, cream, keyCream, agedCream].forEach((mat) => {
      mat.bumpMap = grain;
      mat.bumpScale = 0.012;
    });

    const boxCache = new Map();
    function box(w, h, d, radius, mat, parent, x = 0, y = 0, z = 0) {
      const r = Math.min(radius, Math.min(w, h, d) * 0.49);
      const cacheKey = [w, h, d, r].join(',');
      let geometry = boxCache.get(cacheKey);
      if (!geometry) {
        geometry = ownGeometry(new RoundedBoxGeometry(w, h, d, 3, r));
        boxCache.set(cacheKey, geometry);
      }
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    const cylinderCache = new Map();
    function cylinder(radius, length, mat, parent, x, y, z, direction = 'y', radiusTop = radius) {
      const cacheKey = [radius, length, radiusTop].join(',');
      let geometry = cylinderCache.get(cacheKey);
      if (!geometry) {
        geometry = ownGeometry(new THREE.CylinderGeometry(radiusTop, radius, length, 24));
        cylinderCache.set(cacheKey, geometry);
      }
      const mesh = new THREE.Mesh(geometry, mat);
      if (direction === 'z') mesh.rotation.x = Math.PI / 2;
      if (direction === 'x') mesh.rotation.z = Math.PI / 2;
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    function sphere(radius, mat, parent, x, y, z) {
      const mesh = new THREE.Mesh(ownGeometry(new THREE.SphereGeometry(radius, 20, 14)), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    function tube(points, radius, mat, parent, segments = 80) {
      const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
      const mesh = new THREE.Mesh(ownGeometry(new THREE.TubeGeometry(curve, segments, radius, 8, false)), mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    function screw(parent, x, y, z, face = 'z', size = 0.034) {
      cylinder(size, 0.019, metal, parent, x, y, z, face);
      const groove = box(size * 1.3, size * 0.19, 0.007, 0.002, dark, parent);
      if (face === 'x') {
        groove.rotation.y = Math.PI / 2;
        groove.position.set(x + 0.012, y, z);
      } else if (face === 'y') {
        groove.rotation.x = -Math.PI / 2;
        groove.position.set(x, y + 0.012, z);
      } else {
        groove.position.set(x, y, z + 0.012);
      }
      groove.rotation.z += 0.42;
    }
    function printTexture(w, h, paint) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const context = c.getContext('2d');
      if (!context) throw new Error('Canvas textures are unavailable.');
      paint(context, w, h);
      const texture = ownTexture(new THREE.CanvasTexture(c));
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
      return texture;
    }
    function decal(w, h, texture, parent, x, y, z) {
      const mat = basicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1 });
      const mesh = new THREE.Mesh(ownGeometry(new THREE.PlaneGeometry(w, h)), mat);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    }

    // Monitor: a deep, gently radiused vermilion shell with a visible service seam.
    const computer = new THREE.Group();
    computer.position.y = -0.65;
    stage.add(computer);
    box(3.72, 2.85, 2.50, 0.29, red, computer, -0.45, 3.08, -0.03);
    box(3.74, 2.84, 0.19, 0.085, redEdge, computer, -0.45, 3.08, 0.56);
    box(3.77, 2.89, 0.69, 0.25, redLight, computer, -0.45, 3.08, 0.93);
    box(3.36, 2.44, 0.17, 0.075, charcoal, computer, -0.45, 3.13, 1.29);
    box(3.12, 2.19, 0.105, 0.05, dark, computer, -0.45, 3.18, 1.39);
    box(2.99, 2.04, 0.058, 0.028, agedCream, computer, -0.45, 3.20, 1.45);
    box(2.94, 1.99, 0.046, 0.022, dark, computer, -0.45, 3.20, 1.485);

    const glyphs = {
      H: ['10001','10001','10001','11111','10001','10001','10001'],
      E: ['11111','10000','10000','11110','10000','10000','11111'],
      L: ['10000','10000','10000','10000','10000','10000','11111'],
      O: ['01110','10001','10001','10001','10001','10001','01110'],
      W: ['10001','10001','10001','10101','10101','10101','01010'],
      R: ['11110','10001','10001','11110','10100','10010','10001'],
      D: ['11110','10001','10001','10001','10001','10001','11110'],
      ',': ['00000','00000','00000','00000','00000','00100','01000'],
      '!': ['00100','00100','00100','00100','00100','00000','00100'],
      ' ': ['00000','00000','00000','00000','00000','00000','00000'],
    };
    const screenTexture = printTexture(1024, 768, (ctx, w, h) => {
      ctx.fillStyle = '#112a25'; ctx.fillRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, w * 0.67);
      glow.addColorStop(0, '#23473a'); glow.addColorStop(0.75, '#112b24'); glow.addColorStop(1, '#071410');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f0eac5'; ctx.shadowColor = '#b7efd0'; ctx.shadowBlur = 13;
      const pixel = 15;
      // A deliberately blocky, friendly face, rather than a font-dependent emoji.
      [[-6,-3],[-5,-3],[-6,-2],[-5,-2],[5,-3],[6,-3],[5,-2],[6,-2],
        [-8,2],[-8,3],[-7,4],[-6,5],[-5,6],[-4,6],[-3,7],[-2,7],[-1,7],[0,7],[1,7],[2,7],[3,7],
        [4,6],[5,6],[6,5],[7,4],[8,3],[8,2]].forEach(([x,y]) => {
        ctx.fillRect(w / 2 + x * pixel - pixel / 2, 230 + y * pixel, pixel - 1, pixel - 1);
      });
      const message = 'HELLO, WORLD!';
      const unit = 9;
      const messageWidth = (message.length * 6 - 1) * unit;
      const offset = (w - messageWidth) / 2;
      for (let i = 0; i < message.length; i++) {
        glyphs[message[i]].forEach((row, y) => [...row].forEach((bit, x) => {
          if (bit === '1') ctx.fillRect(offset + (i * 6 + x) * unit, 481 + y * unit, unit - 1, unit - 1);
        }));
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(0,8,4,0.24)';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
      ctx.fillStyle = 'rgba(182,228,186,0.025)';
      for (let x = 0; x < w; x += 3) ctx.fillRect(x, 0, 1, h);
      const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.58);
      vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,0.7)');
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, w, h);
    });
    // Rounded perimeter plus a shallow double curvature, like real CRT glass.
    const screenGeometry = ownGeometry(new THREE.BufferGeometry());
    const glassVertices = [], glassUVs = [], glassIndices = [];
    const columns = 48, rowsOfGlass = 32;
    const halfW = 2.87 / 2, halfH = 1.92 / 2, cornerRadius = 0.17;
    for (let row = 0; row <= rowsOfGlass; row++) {
      const y = (row / rowsOfGlass * 2 - 1) * halfH;
      const cornerY = Math.max(0, Math.abs(y) - (halfH - cornerRadius));
      const availableW = halfW - cornerRadius + Math.sqrt(Math.max(0, cornerRadius * cornerRadius - cornerY * cornerY));
      for (let col = 0; col <= columns; col++) {
        const x = (col / columns * 2 - 1) * availableW;
        const bow = 0.065 * (1 - (x / halfW) ** 2) * (1 - (y / halfH) ** 2);
        glassVertices.push(x, y, bow);
        glassUVs.push(x / (halfW * 2) + 0.5, y / (halfH * 2) + 0.5);
        if (col < columns && row < rowsOfGlass) {
          const a = row * (columns + 1) + col, b = a + 1, c = a + columns + 1, d = c + 1;
          glassIndices.push(a, b, c, b, d, c);
        }
      }
    }
    screenGeometry.setAttribute('position', new THREE.Float32BufferAttribute(glassVertices, 3));
    screenGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(glassUVs, 2));
    screenGeometry.setIndex(glassIndices);
    screenGeometry.computeVertexNormals();
    const screenMat = basicMaterial({ map: screenTexture, color: 0xffffff, toneMapped: false });
    const screen = new THREE.Mesh(screenGeometry, screenMat);
    screen.position.set(-0.45, 3.20, 1.511);
    computer.add(screen);
    // A restrained diagonal studio reflection on the CRT face.
    const reflection = printTexture(256, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, 'rgba(255,255,237,0.12)');
      g.addColorStop(0.31, 'rgba(235,255,247,0.04)');
      g.addColorStop(0.47, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });
    const glass = new THREE.Mesh(screenGeometry, basicMaterial({ map: reflection, transparent: true, depthWrite: false, toneMapped: false }));
    glass.position.copy(screen.position); glass.position.z += 0.002;
    computer.add(glass);

    // Lower bezel legends, power toggle, and a tiny live status lamp.
    const monitorLegend = printTexture(512, 80, (ctx) => {
      ctx.fillStyle = '#cbc7ae'; ctx.font = 'bold 29px monospace'; ctx.fillText('KAS / TERMINAL 01', 10, 46);
      ctx.font = '15px monospace'; ctx.fillText('PERSONAL COMPUTING SYSTEM', 11, 69);
    });
    decal(1.0, 0.15, monitorLegend, computer, -1.28, 2.055, 1.38);
    cylinder(0.057, 0.05, charcoal, computer, 0.79, 2.08, 1.405, 'z');
    cylinder(0.028, 0.02, turquoise, computer, 0.79, 2.08, 1.437, 'z');
    box(0.2, 0.085, 0.051, 0.018, agedCream, computer, 0.98, 2.08, 1.405);
    box(0.015, 0.04, 0.008, 0.003, dark, computer, 0.98, 2.08, 1.435);
    [[-1.98,2.08],[1.08,4.17]].forEach(([x,y]) => screw(computer, x, y, 1.385));

    // The right service panel is actually modelled, not painted onto the shell.
    const ventPanel = box(0.027, 1.1, 1.63, 0.012, redEdge, computer, 1.424, 3.27, -0.21);
    ventPanel.receiveShadow = true;
    for (let i = 0; i < 11; i++) {
      const z = -0.91 + i * 0.135;
      box(0.038, 0.79, 0.044, 0.017, dark, computer, 1.448, 3.34, z);
      box(0.025, 0.73, 0.015, 0.006, redLight, computer, 1.47, 3.32, z + 0.027);
    }
    [[2.58,-0.95],[3.91,-0.95],[2.58,0.48],[3.91,0.48]].forEach(([y,z]) => screw(computer, 1.447, y, z, 'x'));
    for (let i = 0; i < 9; i++) box(0.16, 0.025, 0.76, 0.012, redEdge, computer, -1.19 + i * 0.24, 4.508, -0.49);
    box(0.76, 0.15, 0.04, 0.02, charcoal, computer, -0.45, 3.08, -1.296);

    // Red disk pedestal, with a real slot, inset handle, eject switch, and feet.
    // Reparent only: the authored coordinates, meshes and materials stay intact.
    const monitor = new THREE.Group();
    monitor.add(...computer.children);
    computer.add(monitor);
    box(3.57, 0.66, 2.42, 0.15, red, computer, -0.45, 1.28, 0.04);
    box(3.43, 0.15, 2.32, 0.06, redEdge, computer, -0.45, 0.98, 0.04);
    box(2.45, 0.14, 1.35, 0.05, charcoal, computer, -0.45, 1.67, -0.04);
    box(3.13, 0.42, 0.055, 0.025, redLight, computer, -0.45, 1.30, 1.265);
    box(1.67, 0.095, 0.06, 0.025, charcoal, computer, -0.70, 1.36, 1.308);
    box(1.48, 0.019, 0.028, 0.009, dark, computer, -0.72, 1.365, 1.348);
    box(0.22, 0.07, 0.028, 0.012, agedCream, computer, 0.07, 1.268, 1.335);
    cylinder(0.024, 0.023, amber, computer, 0.36, 1.33, 1.342, 'z');
    box(0.40, 0.055, 0.013, 0.006, dark, computer, 0.85, 1.33, 1.307);
    for (let i = 0; i < 5; i++) box(0.04, 0.2, 0.026, 0.009, redEdge, computer, -1.82 + i * 0.096, 1.27, 1.31);
    [-1.86,0.95].forEach((x) => [-0.82,0.89].forEach((z) => box(0.31,0.17,0.33,0.055,rubber,computer,x,0.85,z)));
    screw(computer, -1.91, 1.13, 1.315);
    screw(computer, 1.01, 1.13, 1.315);

    const drive = new THREE.Group();
    drive.add(...computer.children.filter((child) => child !== monitor));
    computer.add(drive);
    const stickerTexture = printTexture(512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#eee2bf'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#c8baa0'; ctx.lineWidth = 8; ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = '#cf402b'; ctx.fillRect(24, 22, 68, 67);
      ctx.fillStyle = '#f7edd4'; ctx.font = 'bold 46px monospace'; ctx.fillText('K', 43, 73);
      ctx.fillStyle = '#333831'; ctx.font = 'bold 45px monospace'; ctx.fillText('KAS LABS', 111, 72);
      ctx.font = '20px monospace'; ctx.fillText('BUILT WITH CURIOSITY', 25, 121);
      ctx.font = '17px monospace'; ctx.fillText('MODEL 01   /   EST. 1984', 25, 159);
      ctx.fillText('SERIAL NO. 000048', 25, 189);
      for (let i = 0; i < 72; i++) {
        if ((i * 7) % 11 < 7) ctx.fillRect(25 + i * 4, 204, (i % 3) + 1, 26);
      }
      ctx.font = '14px monospace'; ctx.fillText('QC', 405, 224);
    });
    box(0.025, 0.44, 0.85, 0.012, cream, monitor, 1.448, 2.16, -0.18);
    const sticker = decal(0.81, 0.405, stickerTexture, monitor, 1.465, 2.16, -0.18);
    sticker.rotation.y = Math.PI / 2;
    sticker.rotation.z = -0.035;

    // A heavy cream keyboard with individual sculpted keycaps and printed tops.
    const keyboard = new THREE.Group();
    keyboard.position.set(-0.60, 0.51, 2.48);
    keyboard.rotation.x = 0.11;
    keyboard.rotation.y = -0.035;
    stage.add(keyboard);
    box(3.98, 0.29, 1.55, 0.13, cream, keyboard);
    box(3.85, 0.09, 1.43, 0.04, agedCream, keyboard, 0, -0.165, 0);
    box(3.68, 0.035, 1.27, 0.016, charcoal, keyboard, -0.01, 0.15, 0.015);
    [-1.60,1.60].forEach((x) => [-0.5,0.5].forEach((z) => box(0.21,0.1,0.19,0.035,rubber,keyboard,x,-0.23,z)));
    const labelTextures = new Map();
    function keyLabel(label) {
      if (labelTextures.has(label)) return labelTextures.get(label);
      const tex = printTexture(128, 128, (ctx) => {
        ctx.fillStyle = '#454c43';
        ctx.font = label.length > 2 ? 'bold 22px monospace' : 'bold 39px monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 64, 58);
      });
      labelTextures.set(label, tex);
      return tex;
    }
    function key(x, z, label, units = 1, mat = keyCream) {
      const w = 0.239 * units + 0.023 * (units - 1);
      box(w, 0.095, 0.221, 0.03, agedCream, keyboard, x, 0.205, z);
      box(w - 0.022, 0.125, 0.199, 0.035, mat, keyboard, x, 0.273, z);
      if (label) {
        const printed = decal(Math.min(w - 0.05, label.length > 2 ? 0.25 : 0.12), 0.115, keyLabel(label), keyboard, x, 0.338, z - 0.014);
        printed.rotation.x = -Math.PI / 2;
      }
    }
    const rows = [
      ['ESC','1','2','3','4','5','6','7','8','9','0','−','+','DEL'],
      ['TAB','Q','W','E','R','T','Y','U','I','O','P','[',']','↵'],
      ['CTL','A','S','D','F','G','H','J','K','L',';',"'",'RET'],
      ['⇧','Z','X','C','V','B','N','M',',','.','/','⇧'],
    ];
    rows.forEach((labels, row) => {
      const count = labels.length;
      labels.forEach((label, i) => {
        const x = (i - (count - 1) / 2) * 0.262;
        key(x, -0.48 + row * 0.255, label, 1, row === 0 && i === 0 ? redLight : keyCream);
      });
    });
    key(-1.45, 0.54, 'ALT', 1.5, agedCream);
    key(-1.00, 0.54, 'CMD', 1.5, agedCream);
    key(0, 0.54, '', 5.3, keyCream);
    key(1.02, 0.54, '←', 1, agedCream);
    key(1.32, 0.54, '↓', 1, agedCream);
    key(1.62, 0.54, '→', 1, agedCream);
    const keyboardBrand = printTexture(256, 64, (ctx) => {
      ctx.fillStyle = '#9b6b50'; ctx.font = 'bold 26px monospace'; ctx.fillText('KAS / 84', 4, 42);
    });
    const kbBrand = decal(0.42, 0.105, keyboardBrand, keyboard, -1.59, 0.162, -0.693);
    kbBrand.rotation.x = -Math.PI / 2;
    [1.32,1.47,1.62].forEach((x, i) => {
      cylinder(0.019, 0.012, i === 0 ? turquoise : charcoal, keyboard, x, 0.168, -0.688);
    });
    screw(keyboard, -1.84, 0.164, -0.65, 'y', 0.026);
    screw(keyboard, 1.84, 0.164, 0.65, 'y', 0.026);

    // The cable has actual coils, a curved return, and moulded strain reliefs.
    tube([[-2.39,0.56,2.24],[-2.73,0.38,2.1],[-2.92,0.27,1.72],[-2.98,0.29,1.45]], 0.043, charcoal, stage, 36);
    const coilPoints = [];
    const turns = 16;
    for (let i = 0; i <= 320; i++) {
      const t = i / 320;
      const a = t * Math.PI * 2 * turns;
      const envelope = Math.min(1, t * 18, (1 - t) * 18);
      coilPoints.push([-2.98 + Math.cos(a) * 0.135 * envelope, 0.30 + Math.sin(a) * 0.13 * envelope, 1.45 - t * 1.78]);
    }
    tube(coilPoints, 0.032, charcoal, stage, 500);
    tube([[-2.98,0.3,-0.33],[-2.9,0.3,-0.65],[-2.67,0.42,-0.88],[-2.32,0.94,-0.73]], 0.044, charcoal, stage, 45);
    cylinder(0.085, 0.24, rubber, stage, -2.31, 1.04, -0.73, 'x');
    for (let i = 0; i < 4; i++) cylinder(0.089, 0.017, charcoal, stage, -2.37 - i * 0.036, 1.04, -0.73, 'x');
    box(0.12,0.13,0.18,0.03,charcoal,stage,-2.38,0.55,2.24);

    // Companion: toy-like proportions, ball joints, little boots and luminous eyes.
    const robot = new THREE.Group();
    robot.position.set(2.66, 0.12, 0.85);
    robot.rotation.y = -0.19;
    stage.add(robot);
    box(0.93, 0.9, 0.61, 0.16, cream, robot, 0, 1.23, 0);
    box(0.67, 0.19, 0.58, 0.07, red, robot, 0, 0.82, 0);
    box(0.77, 0.15, 0.6, 0.065, redLight, robot, 0, 1.64, 0);
    cylinder(0.15, 0.20, metal, robot, 0, 1.77, 0);
    const head = new THREE.Group();
    head.position.set(0, 2.08, 0);
    head.rotation.z = -0.09;
    head.rotation.y = -0.08;
    robot.add(head);
    box(1.10, 0.74, 0.73, 0.17, redLight, head);
    box(0.99, 0.63, 0.15, 0.074, cream, head, 0, -0.01, 0.345);
    box(0.76, 0.38, 0.065, 0.031, charcoal, head, 0, 0.04, 0.438);
    const eyes = new THREE.Group();
    head.add(eyes);
    [-0.205,0.205].forEach((x) => {
      box(0.145,0.166,0.025,0.012,turquoise,eyes,x,0.065,0.481);
      box(0.04,0.037,0.008,0.003,keyCream,eyes,x-0.031,0.108,0.499);
    });
    box(0.17,0.026,0.02,0.009,redEdge,head,0,-0.219,0.432);
    [-0.38,0.38].forEach((x) => screw(head,x,-0.218,0.428,'z',0.022));
    cylinder(0.13,0.13,redEdge,head,-0.573,0,0,'x');
    cylinder(0.13,0.13,redEdge,head,0.573,0,0,'x');
    cylinder(0.087,0.025,metal,head,0.648,0,0,'x');
    [-0.33,0.33].forEach((x, i) => {
      cylinder(0.055,0.07,charcoal,head,x,0.405,-0.04);
      const antenna = cylinder(0.017,0.38,metal,head,x+(i ? 0.035 : -0.035),0.61,-0.04);
      antenna.rotation.z = i ? -0.18 : 0.18;
      sphere(0.065,i ? turquoise : red,head,x+(i ? 0.068 : -0.068),0.80,-0.04);
    });
    for (let i = 0; i < 4; i++) box(0.019,0.17,0.034,0.009,dark,head,0.553,-0.08,-0.16+i*0.09);

    box(0.56, 0.49, 0.032, 0.015, agedCream, robot, 0, 1.23, 0.322);
    box(0.47, 0.39, 0.025, 0.012, cream, robot, 0, 1.25, 0.347);
    const robotBadge = printTexture(256, 128, (ctx) => {
      ctx.fillStyle = '#ce462f'; ctx.font = 'bold 34px monospace'; ctx.textAlign = 'center'; ctx.fillText('K–01',128,50);
      ctx.fillStyle = '#706e59'; ctx.font = '16px monospace'; ctx.fillText('LITTLE HELPER',128,80);
    });
    decal(0.37,0.185,robotBadge,robot,0,1.30,0.364);
    cylinder(0.035,0.018,turquoise,robot,-0.115,1.1,0.365,'z');
    cylinder(0.035,0.018,amber,robot,0,1.1,0.365,'z');
    cylinder(0.035,0.018,red,robot,0.115,1.1,0.365,'z');
    [[-0.20,1.40],[0.20,1.05]].forEach(([x,y]) => screw(robot,x,y,0.37,'z',0.019));
    // Lower legs separated so the stance reads clearly from a three-quarter view.
    [-1,1].forEach((side) => {
      const x = side * 0.255;
      sphere(0.123,charcoal,robot,x,0.73,0);
      cylinder(0.10,0.23,metal,robot,x,0.57,0);
      sphere(0.12,redEdge,robot,x,0.42,0);
      box(0.23,0.27,0.25,0.063,cream,robot,x,0.28,0.025);
      box(0.39,0.21,0.48,0.077,red,robot,x,0.12,0.12);
      box(0.37,0.044,0.43,0.021,rubber,robot,x,0.018,0.12);
      box(0.19,0.035,0.022,0.01,agedCream,robot,x,0.16,0.365);
    });
    // Left arm rests at the hip; the right is bent into a welcoming wave.
    sphere(0.145,redEdge,robot,-0.54,1.48,0);
    const armLeft = box(0.22,0.38,0.24,0.064,cream,robot,-0.66,1.22,0);
    armLeft.rotation.z = -0.21;
    sphere(0.10,metal,robot,-0.705,1.02,0.02);
    const forearm = box(0.2,0.30,0.23,0.063,redLight,robot,-0.69,0.87,0.055);
    forearm.rotation.z = 0.16;
    sphere(0.105,charcoal,robot,-0.66,0.72,0.08);
    box(0.10,0.16,0.12,0.025,cream,robot,-0.73,0.67,0.09);
    box(0.10,0.16,0.12,0.025,cream,robot,-0.59,0.67,0.09);
    sphere(0.145,redEdge,robot,0.54,1.48,0);
    const upperRight = box(0.22,0.38,0.24,0.068,cream,robot,0.71,1.48,0);
    upperRight.rotation.z = 1.02;
    sphere(0.107,metal,robot,0.89,1.56,0.015);
    const wavingArm = new THREE.Group();
    wavingArm.position.set(0.89,1.56,0.015);
    wavingArm.rotation.z = -0.22;
    robot.add(wavingArm);
    box(0.20,0.34,0.23,0.06,redLight,wavingArm,0,0.20,0);
    sphere(0.103,charcoal,wavingArm,0,0.41,0);
    box(0.26,0.22,0.12,0.038,cream,wavingArm,0,0.53,0);
    [-0.087,0,0.087].forEach((x) => box(0.067,0.13,0.12,0.023,keyCream,wavingArm,x,0.68,0));
    const thumb = box(0.09,0.17,0.12,0.028,cream,wavingArm,-0.166,0.51,0);
    thumb.rotation.z = -0.52;
    cylinder(0.052,0.027,metal,robot,0.584,1.46,0,'x');

    // Invisible floor: the alpha canvas still contains a grounded, soft shadow.
    const shadowMat = new THREE.ShadowMaterial({ color: 0x1c251e, opacity: 0.18 });
    materials.add(shadowMat);
    const shadowFloor = new THREE.Mesh(ownGeometry(new THREE.PlaneGeometry(200,200)), shadowMat);
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.y = 0.105;
    shadowFloor.receiveShadow = true;
    scene.add(shadowFloor);
    // Additional feathered contact patches avoid the floating toy look.
    const contactTexture = printTexture(128,128,(ctx,w,h) => {
      const g = ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
      g.addColorStop(0,'rgba(22,29,25,0.30)');
      g.addColorStop(0.4,'rgba(22,29,25,0.15)');
      g.addColorStop(1,'rgba(22,29,25,0)');
      ctx.fillStyle=g; ctx.fillRect(0,0,w,h);
    });
    const contactMat = basicMaterial({ map: contactTexture, transparent: true, depthWrite: false, toneMapped: false });
    function contact(w,d,x,z,opacity=1) {
      const mat = contactMat.clone(); materials.add(mat); mat.opacity=opacity;
      const patch = new THREE.Mesh(ownGeometry(new THREE.PlaneGeometry(w,d)),mat);
      patch.rotation.x=-Math.PI/2; patch.position.set(x,0.108,z); stage.add(patch);
      return patch;
    }
    const driveContact = contact(4.0,2.65,-0.45,0.08,0.75);
    const keyboardContact = contact(4.2,1.8,-0.60,2.48,0.48);
    const robotContact = contact(1.45,1.1,2.66,1.03,0.85);

    // Fit the actual product, not the large transparent contact-shadow planes.
    // Cache mesh-local corners once; their world transforms follow every pose.
    const fitSamples = [];
    const contactPatches = new Set([driveContact, keyboardContact, robotContact]);
    stage.traverse((object) => {
      if (!object.isMesh || contactPatches.has(object)) return;
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
      const boxBounds = object.geometry.boundingBox;
      if (!boxBounds || boxBounds.isEmpty()) return;
      for (const x of [boxBounds.min.x, boxBounds.max.x]) {
        for (const y of [boxBounds.min.y, boxBounds.max.y]) {
          for (const z of [boxBounds.min.z, boxBounds.max.z]) {
            fitSamples.push({ object, local: new THREE.Vector3(x,y,z), world: new THREE.Vector3() });
          }
        }
      }
    });
    stage.updateMatrixWorld(true);
    const bounds = new THREE.Box3();
    fitSamples.forEach((sample) => bounds.expandByPoint(sample.world.copy(sample.local).applyMatrix4(sample.object.matrixWorld)));
    const centre = bounds.getCenter(new THREE.Vector3());
    // Pivot at the object centre rather than at the left edge of the computer.
    const pivot = new THREE.Group();
    pivot.position.set(centre.x,0,centre.z);
    scene.add(pivot);
    scene.remove(stage); pivot.add(stage);
    stage.position.set(-centre.x,0,-centre.z);
    const fitRight = new THREE.Vector3().crossVectors(camera.up,cameraDirection).normalize();
    const fitUp = new THREE.Vector3().crossVectors(cameraDirection,fitRight).normalize();
    const relative = new THREE.Vector3();
    const smoothRange = (start,end,value) => THREE.MathUtils.smoothstep(value,start,end);

    function fitCamera(closeIn) {
      if (!width || !height || !fitSamples.length) return;
      pivot.updateMatrixWorld(true);
      bounds.makeEmpty();
      fitSamples.forEach((sample) => {
        sample.world.copy(sample.local).applyMatrix4(sample.object.matrixWorld);
        bounds.expandByPoint(sample.world);
      });
      bounds.getCenter(cameraTarget);
      let minX=Infinity, maxX=-Infinity, minY=Infinity, maxY=-Infinity;
      for (const sample of fitSamples) {
        relative.copy(sample.world).sub(cameraTarget);
        const x=relative.dot(fitRight), y=relative.dot(fitUp);
        minX=Math.min(minX,x); maxX=Math.max(maxX,x);
        minY=Math.min(minY,y); maxY=Math.max(maxY,y);
      }
      // Centre the projected silhouette, not the old off-centre fixed aim.
      cameraTarget.addScaledVector(fitRight,(minX+maxX)/2).addScaledVector(fitUp,(minY+maxY)/2);
      const tanV=Math.tan(THREE.MathUtils.degToRad(camera.fov)/2);
      const tanH=tanV*camera.aspect;
      // 0.81 -> 0.90 of the viewport half-extents: a safe, tangible close-in.
      const occupancy=0.81+0.09*closeIn;
      let distance=1;
      for (const sample of fitSamples) {
        relative.copy(sample.world).sub(cameraTarget);
        const depth=relative.dot(cameraDirection);
        distance=Math.max(distance,depth+Math.abs(relative.dot(fitRight))/(tanH*occupancy),depth+Math.abs(relative.dot(fitUp))/(tanV*occupancy),depth+0.3);
      }
      if (!Number.isFinite(distance)) return;
      camera.position.copy(cameraTarget).addScaledVector(cameraDirection,distance);
      camera.near=Math.max(0.05,distance-bounds.getSize(relative).length()-1);
      camera.far=Math.max(70,distance+bounds.getSize(relative).length()+15);
      camera.lookAt(cameraTarget);
      camera.updateProjectionMatrix();
    }

    const canRender = () => !disposed && !isContextLost && isIntersecting && !document.hidden && width > 0 && height > 0;
    function fallback() {
      if (disposed || isContextLost) return;
      isContextLost=true; stop();
      if (onContextLost) Promise.resolve().then(() => { if (!disposed && isContextLost) onContextLost(); });
    }
    function render() {
      if (!canRender()) return;
      try { renderer.render(scene,camera); } catch { fallback(); }
    }
    function applyPose() {
      const p=motionIsReduced() ? 0 : scrollProgress;
      const swivel=smoothRange(0.05,0.4,p);
      const explode=smoothRange(0.44,1,p);
      const keyboardReveal=smoothRange(0.52,0.94,p);
      const robotReveal=smoothRange(0.58,1,p);
      const closeIn=swivel*(1-0.65*explode);
      pivot.rotation.y = currentRotation-0.34*swivel+0.13*explode;
      monitor.position.set(-0.16*explode,1.48*explode,-0.24*explode);
      drive.position.set(0.12*explode,0.32*explode,0.20*explode);
      keyboard.position.set(-0.60-0.20*keyboardReveal,0.51+0.70*keyboardReveal,2.48+0.60*keyboardReveal);
      keyboard.rotation.set(0.11+0.16*keyboardReveal,-0.035+0.10*keyboardReveal,-0.035*keyboardReveal);
      robot.position.set(2.66+0.28*robotReveal,0.12+0.24*robotReveal,0.85+0.45*robotReveal);
      robot.rotation.y=-0.19+0.30*robotReveal;
      head.rotation.y = -0.08+0.12*robotReveal + look.x * 0.09;
      head.rotation.x = -look.y * 0.045;
      head.rotation.z = -0.09+0.05*robotReveal;
      wavingArm.rotation.z = -0.22-0.12*robotReveal + (motionIsReduced() ? 0 : Math.sin(elapsed*1.6)*0.035);
      driveContact.material.opacity=0.75*(1-0.65*explode);
      keyboardContact.material.opacity=0.48*(1-0.80*keyboardReveal);
      robotContact.material.opacity=0.85*(1-0.55*robotReveal);
      // The front fill tracks the view, keeping legends and joints readable
      // during both the authored swivel and a full manual orbit.
      fitCamera(closeIn);
      fill.position.copy(camera.position);
      fill.target.position.copy(cameraTarget);
      fill.target.updateMatrixWorld();
      keyLight.target.position.copy(cameraTarget);
      rim.intensity=2.5+0.35*explode;
    }
    function stop() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0; lastTime = 0;
    }
    function tick(time) {
      frame = 0;
      if (!canRender()) { lastTime = 0; return; }
      // A high-refresh phone needs no 90/120 Hz render of the idle robot.
      // Keep the page timeline independent; the scene samples its latest pose.
      if (touchDisplay.matches && !motionIsReduced() && lastTime && time-lastTime < 30) {
        frame=requestAnimationFrame(tick); return;
      }
      const dt = lastTime ? Math.min((time-lastTime)/1000,0.05) : 1/60;
      lastTime = time;
      elapsed += dt;
      const reduced = motionIsReduced();
      if (reduced) {
        currentRotation = targetRotation;
        look.set(0,0);
      } else {
        const ease = 1-Math.exp(-dt*9);
        currentRotation += (targetRotation-currentRotation)*ease;
        look.lerp(pointer,ease);
      }
      applyPose();
      render();
      // Reduced motion has no idle loop: one explicit frame per interaction.
      if (!reduced && canRender()) frame = requestAnimationFrame(tick);
      else lastTime = 0;
    }
    function wake() {
      if (canRender() && !frame) frame = requestAnimationFrame(tick);
    }
    function resize() {
      if (disposed) return;
      width=host.clientWidth; height=host.clientHeight;
      if (!width || !height) { stop(); return; }
      const ratio = canvasPixelRatio(width, height, window.devicePixelRatio, touchDisplay.matches);
      renderer.setDrawingBufferSize(width, height, ratio);
      camera.aspect=width/height;
      applyPose();
      wake();
    }
    function setPointer(event) {
      if (motionIsReduced()) return;
      const rect=canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.set(THREE.MathUtils.clamp((event.clientX-rect.left)/rect.width*2-1,-1,1),THREE.MathUtils.clamp(1-(event.clientY-rect.top)/rect.height*2,-1,1));
    }
    function down(event) {
      if (event.isPrimary === false || (event.pointerType==='mouse' && event.button!==0)) return;
      pointerId=event.pointerId; startX=previousX=event.clientX; startY=event.clientY;
      directionChosen=false; dragging=false; verticalGesture=false;
      setPointer(event);
      // Touch capture is deliberately delayed until a horizontal gesture wins.
      if (event.pointerType==='mouse') {
        try { canvas.setPointerCapture(event.pointerId); } catch { /* detached canvas */ }
      }
      wake();
    }
    function move(event) {
      setPointer(event);
      if (pointerId!==event.pointerId) { wake(); return; }
      if (!directionChosen) {
        const dx=event.clientX-startX, dy=event.clientY-startY;
        if (Math.max(Math.abs(dx),Math.abs(dy))<6) { wake(); return; }
        directionChosen=true;
        verticalGesture=Math.abs(dy)>Math.abs(dx);
        if (!verticalGesture) {
          dragging=true; canvas.style.cursor='grabbing';
          try { canvas.setPointerCapture(event.pointerId); } catch { /* pointer cancelled */ }
        }
      }
      if (dragging && !verticalGesture) {
        targetRotation+=(event.clientX-previousX)*0.008;
        if (motionIsReduced()) { currentRotation=targetRotation; applyPose(); }
      }
      previousX=event.clientX;
      wake();
    }
    function up(event) {
      if (event.pointerId!==pointerId) return;
      pointerId=null; dragging=false; directionChosen=false; verticalGesture=false;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      canvas.style.cursor='grab'; wake();
    }
    function leave() { pointer.set(0,0); wake(); }
    function visibility() {
      if (!canRender()) stop(); else wake();
    }
    function motionChange() {
      stop();
      // Do not resume a stale exploded/manual pose when either preference flips.
      reset();
    }
    canvas.addEventListener('pointerdown',down,{passive:true});
    canvas.addEventListener('pointermove',move,{passive:true});
    canvas.addEventListener('pointerup',up,{passive:true});
    canvas.addEventListener('pointercancel',up,{passive:true});
    canvas.addEventListener('lostpointercapture',up,{passive:true});
    canvas.addEventListener('pointerleave',leave,{passive:true});
    document.addEventListener('visibilitychange',visibility);
    function contextLost(event) {
      event.preventDefault();
      // Mobile GPU eviction may be permanent; keep the illustration available.
      fallback();
    }
    function contextRestored() { isContextLost=false; resize(); }
    // A lost context is checked by the renderer as well; stop animation until
    // restoration rather than continuously attempting to draw a lost canvas.
    canvas.addEventListener('webglcontextlost',contextLost,false);
    canvas.addEventListener('webglcontextrestored',contextRestored,false);
    removeBindings = () => {
      window.removeEventListener('resize',resize);
      document.removeEventListener('visibilitychange',visibility);
      canvas.removeEventListener('pointerdown',down);
      canvas.removeEventListener('pointermove',move);
      canvas.removeEventListener('pointerup',up);
      canvas.removeEventListener('pointercancel',up);
      canvas.removeEventListener('lostpointercapture',up);
      canvas.removeEventListener('pointerleave',leave);
      canvas.removeEventListener('webglcontextlost',contextLost);
      canvas.removeEventListener('webglcontextrestored',contextRestored);
    };

    host.appendChild(canvas);
    if (typeof IntersectionObserver!=='undefined') {
      // Wait for the first observation instead of animating a hidden host.
      isIntersecting=false;
      intersectionObserver=new IntersectionObserver((entries) => {
        if (disposed) return;
        const entry=entries[entries.length-1];
        isIntersecting=entry.isIntersecting;
        visibility();
      },{threshold:0});
      intersectionObserver.observe(host);
    }
    if (typeof ResizeObserver!=='undefined') {
      resizeObserver=new ResizeObserver(resize); resizeObserver.observe(host);
    }
    window.addEventListener('resize',resize,{passive:true});
    resize();

    function reset() {
      if (disposed) return;
      scrollProgress=0; targetRotation=0; currentRotation=0;
      elapsed=0; pointer.set(0,0); look.set(0,0);
      applyPose();
      wake();
    }
    function setScrollPose(progress) {
      if (disposed) return;
      // Scroll is direct manipulation, not a time-based animation. Reduced
      // motion opts out of the story entirely while retaining explicit orbit.
      const clamped=typeof progress==='number' && !Number.isNaN(progress)
        ? THREE.MathUtils.clamp(progress,0,1) : 0;
      const next=motionIsReduced() ? 0 : clamped;
      if (next===scrollProgress) return;
      scrollProgress=next;
      applyPose();
      wake();
    }
    function setReducedMotion(value) {
      if (disposed || Boolean(value)===Boolean(reducedMotion)) return;
      reducedMotion=Boolean(value);
      motionChange();
    }
    function rotate(radians) {
      if (disposed || !Number.isFinite(radians)) return;
      targetRotation+=radians;
      if (motionIsReduced()) { currentRotation=targetRotation; applyPose(); }
      wake();
    }
    function dispose() {
      if (disposed) return;
      disposed=true; stop();
      intersectionObserver?.disconnect(); resizeObserver?.disconnect();
      removeBindings();
      if (pointerId!==null && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
      scene.environment=null;
      environmentTarget?.dispose();
      geometries.forEach((g)=>g.dispose());
      materials.forEach((m)=>m.dispose());
      textures.forEach((t)=>t.dispose());
      keyLight.shadow.dispose();
      renderer.renderLists.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      scene.clear();
    }
    return { reset,dispose,rotate,setScrollPose,setReducedMotion };
  } catch (error) {
    disposed=true;
    removeBindings();
    if (frame) cancelAnimationFrame(frame);
    resizeObserver?.disconnect(); intersectionObserver?.disconnect();
    environmentTarget?.dispose();
    geometries.forEach((g)=>g.dispose());
    materials.forEach((m)=>m.dispose());
    textures.forEach((t)=>t.dispose());
    renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    throw error;
  }
}
