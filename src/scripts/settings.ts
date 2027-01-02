const photoButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-photo-value]')];
const caption = document.querySelector('#photo-caption');
const reflection = document.querySelector<HTMLElement>('.wallpaper-reflection');
const light = reflection?.querySelector<HTMLElement>('.reflection-light');
const highlights = light?.querySelector<HTMLElement>('.reflection-highlights');

if (reflection && light && highlights) {
  const cursorMotion = window.matchMedia('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)');
  let frame = 0;
  let lastFrame = 0;
  let cursorX = 0;
  let cursorY = 0;
  let lightX = 0;
  let lightY = 0;

  // Ease toward the cursor, then stop drawing frames once the light has caught up.
  const followCursor = (now: number) => {
    const pull = 1 - Math.exp(-Math.max(0, now - lastFrame) / 45);
    lastFrame = now;
    lightX += (cursorX - lightX) * pull;
    lightY += (cursorY - lightY) * pull;
    const settled = Math.hypot(cursorX - lightX, cursorY - lightY) < .5;
    light.style.transform = `translate3d(${lightX}px, ${lightY}px, 0)`;
    // Move the highlights the opposite way so they stay aligned with the wallpaper.
    highlights.style.transform = `translate3d(${-lightX}px, ${-lightY}px, 0)`;
    frame = settled ? 0 : window.requestAnimationFrame(followCursor);
  };

  const hideReflection = () => {
    window.cancelAnimationFrame(frame);
    frame = 0;
    reflection.removeAttribute('data-pointer-active');
  };

  window.addEventListener('pointermove', (event) => {
    if (!cursorMotion.matches || event.pointerType === 'touch') return;
    cursorX = event.clientX;
    cursorY = event.clientY;
    if (!reflection.hasAttribute('data-pointer-active')) {
      lightX = cursorX;
      lightY = cursorY;
      reflection.toggleAttribute('data-pointer-active', true);
    }
    if (frame) return;
    lastFrame = performance.now();
    frame = window.requestAnimationFrame(followCursor);
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', hideReflection);
  window.addEventListener('blur', hideReflection);
  cursorMotion.addEventListener('change', hideReflection);
}

for (const button of photoButtons) {
  button.disabled = false;
  button.addEventListener('click', () => {
    for (const candidate of photoButtons) candidate.setAttribute('aria-pressed', String(candidate === button));
    if (caption) caption.textContent = button.dataset.photoLabel ?? '';
  });
}

for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-show-portfolio]')) {
  link.addEventListener('click', () => {
    if (document.querySelector<HTMLElement>('#answer-view')?.hidden === false) {
      document.dispatchEvent(new Event('show-portfolio'));
    }
  });
}

const navigation = document.querySelector<HTMLElement>('.nav-glass');
const answerView = document.getElementById('answer-view');

if (navigation && answerView) {
  const links = [...navigation.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
  const stops = links.flatMap(link => {
    // Education is the first section in the Experience portion of the portfolio.
    const id = link.hash === '#experience' ? 'education' : link.hash.slice(1);
    const section = document.getElementById(id);
    return section ? [{ link, section }] : [];
  }).reverse();
  let updatePending = false;

  const updateCurrentLink = () => {
    if (updatePending) return;
    updatePending = true;
    requestAnimationFrame(() => {
      updatePending = false;
      const readingLine = navigation.getBoundingClientRect().bottom + 36;
      const current = stops.find(({ section }) =>
        section.getClientRects().length && section.getBoundingClientRect().top <= readingLine)?.link ?? links[0];
      for (const link of links) {
        if (answerView.hidden && link === current) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    });
  };

  document.addEventListener('scroll', updateCurrentLink, { capture: true, passive: true });
  window.addEventListener('hashchange', updateCurrentLink);
  window.addEventListener('resize', updateCurrentLink);
  new MutationObserver(updateCurrentLink).observe(answerView, { attributes: true, attributeFilter: ['hidden'] });
  updateCurrentLink();
}
