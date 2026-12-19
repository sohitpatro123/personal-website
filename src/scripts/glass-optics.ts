const svgNamespace = 'http://www.w3.org/2000/svg';

function svg<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number>) {
  const node = document.createElementNS(svgNamespace, name);
  for (const [attribute, value] of Object.entries(attributes)) node.setAttribute(attribute, String(value));
  return node;
}

function makeDisplacementMap(width: number, height: number, radius: number, bezel: number, thickness: number) {
  const resolution = Math.min(1, 480 / width, 320 / height);
  const field = document.createElement('canvas');
  field.width = Math.ceil(width * resolution);
  field.height = Math.ceil(height * resolution);

  const fieldContext = field.getContext('2d');
  if (!fieldContext) return;

  const vectors = fieldContext.createImageData(field.width, field.height);
  const displacement = new Float32Array(128);
  const scale = thickness * 2.5;

  // The convex squircle profile has a flat center. Snell's law gives the ray's bend for each rim depth.
  for (let index = 0; index < displacement.length; index += 1) {
    const distance = index / (displacement.length - 1);
    const remainder = 1 - Math.max(.012, distance);
    const slope = remainder ** 3 / (1 - remainder ** 4) ** .75 * thickness / (bezel * 3.2);
    const incidence = Math.atan(slope);
    const bend = incidence - Math.asin(Math.sin(incidence) / 1.5);
    displacement[index] = Math.min(thickness * Math.tan(bend), scale / 2);
  }

  const halfWidth = width / 2;
  const halfHeight = height / 2;
  for (let y = 0; y < field.height; y += 1) {
    const offsetY = (y + .5) / resolution - halfHeight;
    const qy = Math.abs(offsetY) - (halfHeight - radius);
    for (let x = 0; x < field.width; x += 1) {
      const offsetX = (x + .5) / resolution - halfWidth;
      const qx = Math.abs(offsetX) - (halfWidth - radius);
      const cornerDistance = Math.hypot(Math.max(0, qx), Math.max(0, qy));
      const edge = radius - cornerDistance - Math.min(0, Math.max(qx, qy));
      const pixel = (y * field.width + x) * 4;
      vectors.data[pixel] = 128;
      vectors.data[pixel + 1] = 128;
      vectors.data[pixel + 2] = 128;
      vectors.data[pixel + 3] = 255;
      if (edge < -.75 || edge >= bezel) continue;

      const outwardX = Math.sign(offsetX) * (cornerDistance ? Math.max(0, qx) / cornerDistance : Number(qx > qy));
      const outwardY = Math.sign(offsetY) * (cornerDistance ? Math.max(0, qy) / cornerDistance : Number(qy >= qx));
      const depth = Math.max(0, edge) / bezel;
      const shift = displacement[Math.round(depth * (displacement.length - 1))] * Math.min(1, (edge + .75) * .65);
      vectors.data[pixel] = 127.5 - outwardX * shift / scale * 255;
      vectors.data[pixel + 1] = 127.5 - outwardY * shift / scale * 255;
    }
  }

  fieldContext.putImageData(vectors, 0, 0);
  return { image: field.toDataURL(), scale };
}

function installOptics() {
  const defs = document.getElementById('glass-definitions');
  // Other engines can parse backdrop syntax without applying an SVG filter to it.
  if (!defs || !/Chrom(?:e|ium)\//.test(navigator.userAgent) || !CSS.supports('backdrop-filter', 'url(#glass-test)')) return;

  const surfaces = document.querySelectorAll<HTMLElement>('.liquid-glass');
  const ids = new Map(Array.from(surfaces, (surface, index) => [surface, `glass-lens-${index}`]));
  const sizes = new WeakMap<HTMLElement, string>();
  const observer = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      if (!(target instanceof HTMLElement)) continue;
      const id = ids.get(target);
      const width = target.clientWidth;
      const height = target.clientHeight;
      if (!id || !width || !height) continue;

      const style = getComputedStyle(target);
      const radius = Math.min(parseFloat(style.borderTopLeftRadius), width / 2, height / 2);
      const size = `${width}/${height}/${radius}`;
      if (!radius || sizes.get(target) === size) continue;

      const thickness = Number(style.getPropertyValue('--glass-depth')) || 30;
      const bevelLimit = Number(style.getPropertyValue('--glass-bevel')) || 18;
      const bezel = Math.min(radius * .92, height * .29, bevelLimit);
      const map = makeDisplacementMap(width, height, radius, bezel, thickness);
      if (!map) continue;

      const filter = svg('filter', { id, x: '0%', y: '0%', width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB' });
      filter.append(
        svg('feImage', { href: map.image, width, height, preserveAspectRatio: 'none', result: 'vector-field' }),
        svg('feDisplacementMap', { in: 'SourceGraphic', in2: 'vector-field', scale: map.scale, xChannelSelector: 'R', yChannelSelector: 'G' }),
      );
      const previous = document.getElementById(id);
      if (previous) previous.replaceWith(filter);
      else defs.append(filter);
      target.style.setProperty('--glass-optic', `url("#${id}")`);
      target.dataset.glassOptic = '';
      sizes.set(target, size);
    }
  });

  // Build maps near the viewport, and reuse them when a surface comes back into view at the same size.
  const visibility = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) observer.observe(target);
      else observer.unobserve(target);
    }
  }, { rootMargin: '160px' });
  for (const surface of surfaces) visibility.observe(surface);
}

installOptics();
