const photoButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-photo-value]')];
const caption = document.querySelector('#photo-caption');
const reflection = document.querySelector<HTMLElement>('.wallpaper-reflection');

if (reflection) {
  const cursorMotion = window.matchMedia('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)');
  let frame = 0;
  let cursorX = 0;
  let cursorY = 0;

  const hideReflection = () => {
    window.cancelAnimationFrame(frame);
    frame = 0;
    reflection.removeAttribute('data-pointer-active');
  };

  window.addEventListener('pointermove', (event) => {
    if (!cursorMotion.matches || event.pointerType === 'touch') return;
    cursorX = event.clientX;
    cursorY = event.clientY;
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      reflection.style.setProperty('--reflection-x', `${cursorX}px`);
      reflection.style.setProperty('--reflection-y', `${cursorY}px`);
      reflection.toggleAttribute('data-pointer-active', true);
    });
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
