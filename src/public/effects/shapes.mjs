import * as THREE from "three";

// Every builder returns { group, height, update(seconds) }. The shapes are
// drawn with glowing edges over a faint fill, to look like a hologram.
// `height` is the height of the shape in world units before it is scaled

const FILL_OPACITY = 0.14;
const EDGE_OPACITY = 0.95;

const makeMaterials = (color) => ({
  fill: new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: FILL_OPACITY,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
  edge: new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: EDGE_OPACITY,
  }),
  solid: new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  }),
  // bright parts, like the eyes of the hacker
  light: new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  }),
});

// A solid body made of a 2D outline pushed in depth, with its edges drawn
const extrude = (shape, depth, materials, angle = 25) => {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 14,
  });
  geometry.translate(0, 0, -depth / 2);

  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, materials.fill));
  group.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry, angle),
      materials.edge,
    ),
  );
  return group;
};

const tube = (points, radius, material) => {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y]) => new THREE.Vector3(x, y, 0)),
    false,
    "catmullrom",
    0,
  );
  return new THREE.Mesh(
    new THREE.TubeGeometry(curve, points.length * 2, radius, 6),
    material,
  );
};

const circlePath = (radius, x = 0, y = 0) => {
  const path = new THREE.Path();
  path.absarc(x, y, radius, 0, Math.PI * 2, true);
  return path;
};

// ---- shield with a lock (security) ----

const buildShield = (materials) => {
  const outline = new THREE.Shape();
  outline.moveTo(0, 1);
  outline.bezierCurveTo(0.35, 0.82, 0.7, 0.78, 0.82, 0.72);
  outline.lineTo(0.82, 0.1);
  outline.bezierCurveTo(0.82, -0.45, 0.42, -0.82, 0, -1);
  outline.bezierCurveTo(-0.42, -0.82, -0.82, -0.45, -0.82, 0.1);
  outline.lineTo(-0.82, 0.72);
  outline.bezierCurveTo(-0.7, 0.78, -0.35, 0.82, 0, 1);

  const group = new THREE.Group();
  group.add(extrude(outline, 0.22, materials));

  // the lock: a body and a shackle
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.38, 0.08),
    materials.solid,
  );
  body.position.set(0, -0.12, 0.14);
  const shackle = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.04, 6, 16, Math.PI),
    materials.solid,
  );
  shackle.position.set(0, 0.07, 0.14);
  group.add(body, shackle);

  return {
    group,
    height: 2,
    update(seconds) {
      group.rotation.y = Math.sin(seconds * 0.9) * 0.6;
    },
  };
};

// ---- </> (code) ----

const buildBrackets = (materials) => {
  const group = new THREE.Group();
  const radius = 0.045;
  group.add(
    tube(
      [
        [-0.55, 0.45],
        [-1.05, 0],
        [-0.55, -0.45],
      ],
      radius,
      materials.solid,
    ),
    tube(
      [
        [0.55, 0.45],
        [1.05, 0],
        [0.55, -0.45],
      ],
      radius,
      materials.solid,
    ),
    tube(
      [
        [0.22, 0.6],
        [-0.22, -0.6],
      ],
      radius,
      materials.solid,
    ),
  );

  return {
    group,
    height: 1.3,
    update(seconds) {
      group.rotation.y = Math.sin(seconds * 0.8) * 0.7;
      group.rotation.x = Math.sin(seconds * 0.5) * 0.15;
    },
  };
};

// ---- network of points (AI) ----

const buildNetwork = (materials) => {
  const group = new THREE.Group();
  const points = [];
  const total = 16;

  // points spread on a sphere (golden angle), a bit shaken so it looks organic
  for (let index = 0; index < total; index += 1) {
    const y = 1 - (index / (total - 1)) * 2;
    const ring = Math.sqrt(1 - y * y);
    const angle = index * 2.399963;
    const shake = 0.85 + Math.random() * 0.3;
    points.push(
      new THREE.Vector3(
        Math.cos(angle) * ring * shake,
        y * shake,
        Math.sin(angle) * ring * shake,
      ),
    );
  }

  const dotGeometry = new THREE.SphereGeometry(0.07, 8, 6);
  points.forEach((point) => {
    const dot = new THREE.Mesh(dotGeometry, materials.solid);
    dot.position.copy(point);
    group.add(dot);
  });

  const lines = [];
  points.forEach((a, indexA) => {
    points.forEach((b, indexB) => {
      if (indexB > indexA && a.distanceTo(b) < 0.95) {
        lines.push(a, b);
      }
    });
  });
  group.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(lines),
      materials.edge,
    ),
  );

  return {
    group,
    height: 2,
    update(seconds) {
      group.rotation.y = seconds * 0.5;
      group.rotation.x = Math.sin(seconds * 0.4) * 0.3;
    },
  };
};

// ---- globe (web) ----

const buildGlobe = (materials) => {
  const group = new THREE.Group();
  const geometry = new THREE.SphereGeometry(0.95, 12, 9);
  // few lines, so it does not become a solid ball
  materials.edge.opacity = 0.6;
  materials.fill.opacity = 0.08;
  group.add(
    new THREE.Mesh(geometry, materials.fill),
    new THREE.LineSegments(
      new THREE.WireframeGeometry(geometry),
      materials.edge,
    ),
  );

  return {
    group,
    height: 1.9,
    update(seconds) {
      group.rotation.y = seconds * 0.6;
      group.rotation.z = 0.4;
    },
  };
};

// ---- gear (tools) ----

const buildGear = (materials) => {
  const teeth = 10;
  const outer = 0.98;
  const inner = 0.74;
  const outline = new THREE.Shape();

  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const start = (tooth / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    const points = [
      [inner, start],
      [inner, start + step * 0.18],
      [outer, start + step * 0.3],
      [outer, start + step * 0.55],
      [inner, start + step * 0.67],
    ];
    points.forEach(([radius, angle], index) => {
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (tooth === 0 && index === 0) {
        outline.moveTo(x, y);
      } else {
        outline.lineTo(x, y);
      }
    });
  }
  outline.closePath();
  outline.holes.push(circlePath(0.3));

  const group = new THREE.Group();
  group.add(extrude(outline, 0.24, materials, 5));

  return {
    group,
    height: 2,
    update(seconds) {
      group.rotation.z = seconds * 0.5;
      group.rotation.y = Math.sin(seconds * 0.7) * 0.5;
    },
  };
};

// ---- chip (general tech) ----

const buildChip = (materials) => {
  const group = new THREE.Group();
  const body = new THREE.BoxGeometry(1.2, 1.2, 0.16);
  group.add(
    new THREE.Mesh(body, materials.fill),
    new THREE.LineSegments(new THREE.EdgesGeometry(body), materials.edge),
  );

  const core = new THREE.BoxGeometry(0.55, 0.55, 0.2);
  group.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(core), materials.edge),
  );

  const pin = new THREE.BoxGeometry(0.28, 0.07, 0.06);
  for (let index = 0; index < 4; index += 1) {
    const offset = -0.42 + index * 0.28;
    [-1, 1].forEach((side) => {
      const horizontal = new THREE.Mesh(pin, materials.solid);
      horizontal.position.set(side * 0.74, offset, 0);
      const vertical = new THREE.Mesh(pin, materials.solid);
      vertical.rotation.z = Math.PI / 2;
      vertical.position.set(offset, side * 0.74, 0);
      group.add(horizontal, vertical);
    });
  }

  return {
    group,
    height: 1.9,
    update(seconds) {
      group.rotation.y = Math.sin(seconds * 0.8) * 0.6;
      group.rotation.x = 0.35 + Math.sin(seconds * 0.6) * 0.2;
    },
  };
};

// ---- hooded hacker with a laptop (security) ----

const buildHacker = (materials) => {
  const outline = new THREE.Shape();
  // hood and shoulders, from the left shoulder, going around
  outline.moveTo(-0.85, 0);
  outline.lineTo(-0.82, 0.78);
  outline.bezierCurveTo(-0.78, 1.02, -0.42, 1.08, -0.34, 1.2);
  outline.bezierCurveTo(-0.34, 1.6, -0.18, 1.92, 0, 1.95);
  outline.bezierCurveTo(0.18, 1.92, 0.34, 1.6, 0.34, 1.2);
  outline.bezierCurveTo(0.42, 1.08, 0.78, 1.02, 0.82, 0.78);
  outline.lineTo(0.85, 0);
  outline.lineTo(-0.85, 0);
  // the dark opening of the hood
  const face = new THREE.Path();
  face.ellipse(0, 1.36, 0.19, 0.24, 0, Math.PI * 2, true, 0);
  outline.holes.push(face);

  const group = new THREE.Group();
  const body = extrude(outline, 0.34, materials, 30);
  group.add(body);

  // two eyes in the dark of the hood
  const eye = new THREE.PlaneGeometry(0.075, 0.035);
  const left = new THREE.Mesh(eye, materials.light);
  left.position.set(-0.075, 1.4, 0.0);
  const right = left.clone();
  right.position.x = 0.075;
  body.add(left, right);

  // laptop in front of the chest: the back of the screen and a glowing logo
  const laptop = new THREE.Group();
  const lid = new THREE.BoxGeometry(0.95, 0.6, 0.04);
  laptop.add(
    new THREE.Mesh(lid, materials.fill),
    new THREE.LineSegments(new THREE.EdgesGeometry(lid), materials.edge),
  );
  const logo = new THREE.Mesh(
    new THREE.CircleGeometry(0.07, 14),
    materials.light,
  );
  logo.position.set(0, 0, 0.03);
  laptop.add(logo);
  laptop.position.set(0, 0.55, 0.32);
  laptop.rotation.x = -0.12;
  group.add(laptop);

  // a small floating shield, as if he was breaking into it
  const shield = buildShield(materials);
  shield.group.scale.setScalar(0.32);
  shield.group.position.set(0.95, 1.65, 0.1);
  group.add(shield.group);

  return {
    group,
    height: 2,
    update(seconds) {
      // he types: the body moves a little, the logo blinks
      group.rotation.y = Math.sin(seconds * 0.7) * 0.35;
      body.position.y = Math.sin(seconds * 3.2) * 0.012;
      body.rotation.z = Math.sin(seconds * 1.3) * 0.015;
      logo.visible = Math.sin(seconds * 5) > -0.3;
      shield.update(seconds);
      shield.group.position.y = 1.65 + Math.sin(seconds * 1.6) * 0.08;
    },
  };
};

const BUILDERS = {
  hacker: buildHacker,
  network: buildNetwork,
  brackets: buildBrackets,
  globe: buildGlobe,
  gear: buildGear,
  chip: buildChip,
};

export const buildShape = (name, color) => {
  const materials = makeMaterials(new THREE.Color(color.r, color.g, color.b));
  const built = BUILDERS[name](materials);
  const all = Object.values(materials);

  all.forEach((material) => {
    material.userData.baseOpacity = material.opacity;
  });

  return {
    ...built,
    // 0 to 1 over the base opacity of each material
    setOpacity(value) {
      all.forEach((material) => {
        material.opacity = material.userData.baseOpacity * value;
      });
    },
    dispose() {
      built.group.traverse((object) => object.geometry?.dispose());
      all.forEach((material) => material.dispose());
    },
  };
};
