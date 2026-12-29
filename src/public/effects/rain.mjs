import * as THREE from "three";

// Only characters that every computer draws: bits, hex and code symbols
const GLYPHS = "01010101ABCDEF23456789<>/{}[]();=+-*#$%&@!?:.|~^";
const ATLAS_COLUMNS = 8;
const CELL_PX = 64;

const CAMERA_Z = 10;
const MIN_DEPTH_Z = -2;
const MAX_DEPTH_Z = -28;

// Draws every glyph in white in a grid, so the GPU picks one by its number
const makeAtlas = () => {
  const rows = Math.ceil(GLYPHS.length / ATLAS_COLUMNS);
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_COLUMNS * CELL_PX;
  canvas.height = rows * CELL_PX;

  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.font = `700 ${CELL_PX * 0.72}px "Courier New", monospace`;
  context.textAlign = "center";
  context.textBaseline = "middle";

  [...GLYPHS].forEach((glyph, index) => {
    const x = (index % ATLAS_COLUMNS) * CELL_PX + CELL_PX / 2;
    const y = Math.floor(index / ATLAS_COLUMNS) * CELL_PX + CELL_PX / 2;
    context.fillText(glyph, x, y);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  return { texture, rows };
};

const VERTEX_SHADER = /* glsl */ `
  attribute vec4 aColumn; // x from -1 to 1, depth z, speed, phase
  attribute vec2 aRow;    // row in the column, length of the column
  attribute float aSeed;

  uniform float uTime;
  uniform float uScroll;
  uniform float uAspect;
  uniform float uTan;
  uniform float uCameraZ;
  uniform vec2 uGrid;
  uniform float uGlyphCount;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vHead;

  float hash(float n) {
    return fract(sin(n * 127.1) * 43758.5453);
  }

  void main() {
    float dist = uCameraZ - aColumn.y;
    float halfH = uTan * dist;
    float halfW = halfH * uAspect;

    // glyphs are bigger far away, so they stay readable
    float size = 0.25 + 0.02 * dist;
    float spacing = size * 1.2;
    float rowIndex = aRow.x;
    float colLen = aRow.y;

    float total = 2.3 * halfH + colLen * spacing;
    // near layers follow the scroll more than far ones: that is the depth
    float follow = clamp(1.0 - (dist - 12.0) / 40.0, 0.35, 1.0);
    float travel = uTime * aColumn.z * 2.0 * halfH
      + aColumn.w * total
      - uScroll * follow * 0.6 * 2.0 * halfH;

    float headY = halfH * 1.15 - mod(travel, total);
    float y = headY + rowIndex * spacing;
    float x = aColumn.x * halfW * 1.05;

    // the head changes fast, the tail changes slowly
    float rate = rowIndex < 0.5 ? 14.0 : 1.2;
    float glyph = floor(
      hash(aSeed + rowIndex * 3.7 + floor(uTime * rate + aSeed * 31.0)) * uGlyphCount
    );
    float col = mod(glyph, uGrid.x);
    float row = floor(glyph / uGrid.x);
    vUv = (vec2(col, uGrid.y - 1.0 - row) + uv) / uGrid;

    float tail = rowIndex / colLen;
    float fog = mix(1.0, 0.3, clamp((dist - 12.0) / 28.0, 0.0, 1.0));
    vAlpha = pow(1.0 - tail, 1.6) * fog;
    vHead = rowIndex < 0.5 ? 1.0 : 0.0;

    vec3 world = vec3(x + position.x * size, y + position.y * size, aColumn.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uColor;
  uniform float uOpacity;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vHead;

  void main() {
    float shape = texture2D(uAtlas, vUv).a;
    vec3 color = mix(uColor, vec3(1.0), vHead * 0.7);
    gl_FragColor = vec4(color, shape * vAlpha * uOpacity);
  }
`;

// A rain of glyphs spread in depth. Everything is drawn by the GPU: the
// browser only sends the time and the scroll
export const createRain = ({ color, fov, columns = 38, opacity = 0.5 }) => {
  const { texture, rows: atlasRows } = makeAtlas();

  const columnData = [];
  const rowData = [];
  const seedData = [];

  for (let column = 0; column < columns; column += 1) {
    const x = ((column + Math.random()) / columns) * 2 - 1;
    // more columns far away than near, so the front stays clean
    const z =
      MIN_DEPTH_Z + (MAX_DEPTH_Z - MIN_DEPTH_Z) * Math.sqrt(Math.random());
    const speed = 0.05 + Math.random() * 0.1;
    const phase = Math.random();
    const length = 8 + Math.floor(Math.random() * 9);
    const seed = Math.random() * 100;

    for (let row = 0; row < length; row += 1) {
      columnData.push(x, z, speed, phase);
      rowData.push(row, length);
      seedData.push(seed);
    }
  }

  const quad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute("position", quad.getAttribute("position"));
  geometry.setAttribute("uv", quad.getAttribute("uv"));
  geometry.setAttribute(
    "aColumn",
    new THREE.InstancedBufferAttribute(new Float32Array(columnData), 4),
  );
  geometry.setAttribute(
    "aRow",
    new THREE.InstancedBufferAttribute(new Float32Array(rowData), 2),
  );
  geometry.setAttribute(
    "aSeed",
    new THREE.InstancedBufferAttribute(new Float32Array(seedData), 1),
  );
  geometry.instanceCount = seedData.length;

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uAspect: { value: 1 },
      uTan: { value: Math.tan((fov * Math.PI) / 360) },
      uCameraZ: { value: CAMERA_Z },
      uGrid: { value: new THREE.Vector2(ATLAS_COLUMNS, atlasRows) },
      uGlyphCount: { value: GLYPHS.length },
      uAtlas: { value: texture },
      uColor: { value: new THREE.Color(color.r, color.g, color.b) },
      uOpacity: { value: opacity },
    },
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;

  return {
    mesh,
    // `time` is the clock of the rain (it runs faster while scrolling)
    update({ time, scroll, aspect }) {
      material.uniforms.uTime.value = time;
      material.uniforms.uScroll.value = scroll;
      material.uniforms.uAspect.value = aspect;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
};
