for (const carousel of document.querySelectorAll<HTMLElement>('[data-carousel]')) {
  const track = carousel.querySelector<HTMLElement>('.carousel-track');
  const actions = carousel.querySelector<HTMLElement>('[data-carousel-actions]');
  const previous = actions?.querySelector<HTMLButtonElement>('[data-carousel-step="-1"]');
  const next = actions?.querySelector<HTMLButtonElement>('[data-carousel-step="1"]');
  if (!track || !actions || !previous || !next) continue;

  const cards = [...track.querySelectorAll<HTMLElement>(':scope > li')];
  if (!cards.length) continue;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let selected = 0;

  function centerOf(card: HTMLElement) {
    return card.offsetLeft + (card.offsetWidth - track!.clientWidth) / 2;
  }

  function update() {
    const offset = track!.scrollLeft;
    current = cards.reduce((index, card, candidate) =>
      Math.abs(centerOf(card) - offset) < Math.abs(centerOf(cards[index]) - offset) ? candidate : index, 0);
    cards.forEach((card, index) => card.toggleAttribute('data-current', index === current));
    previous!.setAttribute('aria-disabled', String(current === 0));
    next!.setAttribute('aria-disabled', String(current === cards.length - 1));
  }

  function goTo(index: number, smooth: boolean) {
    selected = Math.max(0, Math.min(cards.length - 1, index));
    track!.scrollTo({ left: centerOf(cards[selected]), behavior: smooth && !reduceMotion.matches ? 'smooth' : 'instant' });
  }

  actions.hidden = cards.length < 2;
  previous.addEventListener('click', () => goTo(selected - 1, true));
  next.addEventListener('click', () => goTo(selected + 1, true));
  track.addEventListener('scroll', update, { passive: true });
  track.addEventListener('scrollend', () => { selected = current; });
  track.addEventListener('keydown', event => {
    if (event.target !== track || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    goTo(selected + (event.key === 'ArrowRight' ? 1 : -1), true);
  });
  const resize = new ResizeObserver(() => {
    if (!track.clientWidth) return;
    goTo(selected, false);
    update();
  });
  resize.observe(track);

  function revealLinkedCard() {
    const index = cards.findIndex(card => '#' + card.id === location.hash);
    if (index >= 0) goTo(index, false);
  }
  update();
  revealLinkedCard();
  window.addEventListener('hashchange', revealLinkedCard);
}
