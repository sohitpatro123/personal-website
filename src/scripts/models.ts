type Three = typeof import('./three-preview');
type Group = InstanceType<Three['Group']>;
type ModelKind = 'housing' | 'robot' | 'memo';
type Vector = [number, number, number];

type Preview = {
  row: HTMLElement;
  trigger: HTMLButtonElement;
  panel: HTMLElement;
  surface: HTMLElement;
  fallback: HTMLElement | null;
  kind: ModelKind;
  hovered: boolean;
  renderer?: ReturnType<typeof makeRenderer> | null;
};

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const canHover = matchMedia('(any-hover: hover)');
let active: Preview | undefined;
let pinned = false;
let animation = 0;
let generation = 0;
let resizeObserver: ResizeObserver | undefined;
let three: Promise<Three> | undefined;

function box(api: Three, group: Group, size: Vector, position: Vector, color: number) {
  const mesh = new api.Mesh(
    new api.BoxGeometry(...size),
    new api.MeshLambertMaterial({ color, flatShading: true }),
  );
  mesh.position.set(...position);
  group.add(mesh);
  return mesh;
}

function makeHousing(api: Three) {
  const housing = new api.Group();
  box(api, housing, [3.64, 0.13, 2.34], [0, -0.065, 0], 0x465d88);
  box(api, housing, [3.56, 0.02, 0.33], [0, 0.01, 0.83], 0x97a5bf);

  const placements = [
    { x: -0.7, z: -0.18, scale: 1, walls: 0xe7bc92, roof: 0xbd6750 },
    { x: 0.83, z: -0.31, scale: 0.82, walls: 0xe5c7ab, roof: 0x4b6293 },
  ];

  for (const { x, z, scale, walls, roof } of placements) {
    const home = new api.Group();
    box(api, home, [1.34, 0.56, 0.88], [0, 0.31, 0], walls);
    box(api, home, [0.19, 0.37, 0.025], [-0.02, 0.24, 0.45], 0x394866);
    for (const side of [-1, 1]) {
      box(api, home, [0.23, 0.2, 0.025], [side * 0.42, 0.35, 0.45], 0x364e60);
      box(api, home, [0.028, 0.2, 0.03], [side * 0.42, 0.35, 0.465], 0xf7ebcb);
    }
    box(api, home, [0.28, 0.08, 0.37], [-0.02, 0.04, 0.55], 0x77736d);

    const gable = new api.Shape();
    gable.moveTo(-0.73, 0.57);
    gable.lineTo(0.73, 0.57);
    gable.lineTo(0, 0.98);
    gable.closePath();
    const roofMesh = new api.Mesh(
      new api.ExtrudeGeometry(gable, { depth: 1.02, bevelEnabled: false }),
      new api.MeshLambertMaterial({ color: roof, flatShading: true }),
    );
    roofMesh.position.z = -0.51;
    home.add(roofMesh);

    home.position.set(x, 0.01, z);
    home.scale.setScalar(scale);
    housing.add(home);
  }

  box(api, housing, [0.11, 0.35, 0.11], [1.38, 0.18, 0.41], 0x795642);
  const crown = new api.Mesh(
    new api.IcosahedronGeometry(0.26),
    new api.MeshLambertMaterial({ color: 0xd89768, flatShading: true }),
  );
  crown.position.set(1.38, 0.46, 0.41);
  housing.add(crown);
  return housing;
}

function makeRobot(api: Three) {
  const robot = new api.Group();
  box(api, robot, [3.72, 0.13, 2.15], [0, -0.065, 0], 0x48446b);
  for (const line of [-0.78, 0.78]) {
    box(api, robot, [3.42, 0.012, 0.035], [0, 0.007, line], 0x807ca2);
  }

  for (let index = 0; index < 7; index += 1) {
    const segment = new api.Group();
    const head = index === 6;
    const angle = index * 0.79;
    const x = -1.36 + index * 0.43;
    const z = Math.sin(angle) * 0.37;
    segment.position.set(x, 0.26, z);
    segment.rotation.y = -Math.atan2(Math.cos(angle) * 0.28, 0.43);
    box(api, segment, [0.49, 0.35, head ? 0.54 : 0.43], [0, 0, 0], head ? 0xf3ba8c : 0xa59ae5);
    box(api, segment, [0.12, 0.37, 0.44], [-0.16, 0, 0], 0x695bc2);

    if (head) {
      for (const eye of [-0.14, 0.14]) {
        box(api, segment, [0.034, 0.11, 0.095], [0.256, 0.035, eye], 0x223b49);
      }
    }
    robot.add(segment);
  }
  return robot;
}

function makeMemo(api: Three) {
  const memo = new api.Group();
  box(api, memo, [2.6, 0.13, 1.7], [0, -0.065, 0], 0x384b71);
  const phone = new api.Group();
  phone.position.set(-0.37, 0.96, 0.08);
  phone.rotation.z = -0.13;
  box(api, phone, [0.95, 1.81, 0.17], [0, 0, 0], 0x263551);
  box(api, phone, [0.8, 1.6, 0.025], [0, 0, 0.093], 0xc3dced);
  box(api, phone, [0.18, 0.036, 0.027], [0, 0.685, 0.096], 0x263551);
  box(api, phone, [0.3, 0.038, 0.027], [0, -0.675, 0.096], 0x49647b);
  const wave = [0.14, 0.32, 0.47, 0.23, 0.34];
  wave.forEach((height, index) => {
    box(api, phone, [0.055, height, 0.035], [(index - 2) * 0.104, -0.07, 0.1], 0x4c5aa9);
  });
  memo.add(phone);

  const speech = new api.Group();
  speech.position.set(0.62, 1.34, 0.25);
  speech.rotation.z = 0.1;
  box(api, speech, [0.83, 0.45, 0.15], [0, 0, 0], 0xe8a385);
  box(api, speech, [0.12, 0.19, 0.145], [-0.22, -0.19, 0], 0xe8a385).rotation.z = -0.45;
  for (const dot of [-0.16, 0, 0.16]) {
    box(api, speech, [0.075, 0.075, 0.03], [dot, 0, 0.08], 0x664457);
  }
  memo.add(speech);
  return memo;
}

const makeModel = { housing: makeHousing, robot: makeRobot, memo: makeMemo };

function makeRenderer(api: Three, preview: Preview) {
  const hasCanvas = preview.surface instanceof HTMLCanvasElement;
  const canvas = hasCanvas ? preview.surface as HTMLCanvasElement : document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return;

  const renderer = new api.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  canvas.setAttribute('aria-hidden', 'true');
  if (!hasCanvas) {
    canvas.style.cssText = 'display: block; width: 100%; height: 100%';
    preview.surface.append(canvas);
  }

  const scene = new api.Scene();
  const model = makeModel[preview.kind](api);
  scene.add(model, new api.HemisphereLight(0xfff5ea, 0x7b829e, 2.05));
  const light = new api.DirectionalLight(0xfff4df, 2.0);
  light.position.set(4, 6, 4);
  scene.add(light);

  const camera = new api.OrthographicCamera(-3, 3, 1.6, -1.6, 0.1, 30);
  camera.position.set(3.5, 3.1, 6.9);
  camera.lookAt(0, 0.55, 0);
  let lastWidth = 0;
  let lastHeight = 0;

  return (angle: number, width: number, height: number) => {
    if (width !== lastWidth || height !== lastHeight) {
      const aspect = width / height;
      const halfHeight = Math.max(1.38, 2.12 / aspect);
      camera.left = -halfHeight * aspect;
      camera.right = halfHeight * aspect;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      lastWidth = width;
      lastHeight = height;
    }
    model.rotation.y = angle;
    renderer.render(scene, camera);
  };
}

function hidePreview() {
  generation += 1;
  cancelAnimationFrame(animation);
  resizeObserver?.disconnect();
  if (active) {
    active.trigger.setAttribute('aria-expanded', 'false');
    active.panel.hidden = true;
  }
  active = undefined;
  pinned = false;
}

async function drawPreview(preview: Preview, opening: number) {
  try {
    three ??= import('./three-preview');
    const api = await three;
    if (opening !== generation) return;

    if (preview.renderer === undefined) preview.renderer = makeRenderer(api, preview) ?? null;
    const render = preview.renderer;
    if (!render) return;

    let width = 0;
    let height = 0;
    let progress = 0;
    const draw = () => {
      if (width <= 0 || height <= 0) return;
      render(-1.1 * (1 - progress) ** 3, width, height);
      if (preview.fallback) preview.fallback.hidden = true;
      preview.panel.dataset.webgl = 'ready';
    };
    const measure = () => {
      if (opening !== generation) return;
      const bounds = preview.surface.getBoundingClientRect();
      width = Math.round(bounds.width);
      height = Math.round(bounds.height);
      draw();
    };

    progress = motion.matches ? 1 : 0;
    measure();
    resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(preview.surface);
    if (progress === 1) return;

    const start = performance.now();
    const spin = (now: number) => {
      progress = motion.matches ? 1 : Math.min((now - start) / 300, 1);
      draw();
      if (progress < 1) animation = requestAnimationFrame(spin);
    };
    animation = requestAnimationFrame(spin);
  } catch {
    if (opening !== generation) return;
    if (preview.fallback) preview.fallback.hidden = false;
    delete preview.panel.dataset.webgl;
  }
}

function showPreview(preview: Preview, keepOpen = false) {
  if (active === preview) {
    pinned ||= keepOpen;
    return;
  }
  hidePreview();
  active = preview;
  pinned = keepOpen;
  preview.panel.hidden = false;
  preview.trigger.setAttribute('aria-expanded', 'true');
  void drawPreview(preview, generation);
}

function setupModels() {
  for (const row of document.querySelectorAll<HTMLElement>('.has-model')) {
    const trigger = row.querySelector<HTMLButtonElement>('.model-trigger');
    if (!trigger) continue;
    const id = trigger.getAttribute('aria-controls');
    const panel = id ? document.getElementById(id) : null;
    const surface = panel?.querySelector<HTMLElement>('[data-model-canvas]');
    const kind = trigger.dataset.model;
    if (!panel || !surface || (kind !== 'housing' && kind !== 'robot' && kind !== 'memo')) continue;
    const preview: Preview = {
      row, trigger, panel, surface, kind, hovered: false,
      fallback: panel.querySelector<HTMLElement>('.model-fallback'),
    };

    row.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse' && canHover.matches) preview.hovered = true;
    });
    trigger.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse' && canHover.matches) {
        // Keep a keyboard or touch selection usable while a mouse moves past it.
        if (!pinned || active === preview) showPreview(preview);
      }
    });
    row.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'mouse') return;
      preview.hovered = false;
      const keyboardInRow = row.contains(document.activeElement) && document.activeElement?.matches(':focus-visible');
      if (active === preview && !pinned && !keyboardInRow) hidePreview();
    });
    trigger.addEventListener('focus', () => {
      if (trigger.matches(':focus-visible')) showPreview(preview);
    });
    row.addEventListener('focusout', (event) => {
      if (event.relatedTarget instanceof Node && row.contains(event.relatedTarget)) return;
      if (active === preview && !pinned && !preview.hovered) hidePreview();
    });
    trigger.addEventListener('click', () => {
      if (active === preview && pinned) hidePreview();
      else showPreview(preview, true);
    });
  }

  document.addEventListener('keydown', (event) => {
    if (!active || event.defaultPrevented || event.key !== 'Escape') return;
    if (active.row.contains(document.activeElement)) {
      event.preventDefault();
      active.trigger.focus();
    }
    hidePreview();
  });
  document.addEventListener('pointerdown', (event) => {
    if (active && event.target instanceof Node && !active.row.contains(event.target)) hidePreview();
  });
}

setupModels();
