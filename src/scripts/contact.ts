export {};

const emailForm = document.querySelector<HTMLFormElement>('#email-form');
const recipient = emailForm?.querySelector<HTMLAnchorElement>('[data-email-recipient]');
const emailStatus = emailForm?.querySelector<HTMLElement>('[data-email-status]');
const sendButton = emailForm?.querySelector<HTMLButtonElement>('.email-send');
const message = emailForm?.querySelector<HTMLTextAreaElement>('textarea[name="body"]');
const messageError = emailForm?.querySelector<HTMLElement>('#email-message-error');

async function launchPlane(button: HTMLButtonElement) {
  const icon = button.querySelector('svg');
  if (!icon || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const { left, top } = icon.getBoundingClientRect();
  const plane = icon.cloneNode(true) as SVGElement;
  plane.classList.add('email-flight');
  document.body.append(plane);
  const radius = Math.min(window.innerWidth * .12, window.innerHeight * .17, 84);
  const centerX = Math.min(window.innerWidth * .66, window.innerWidth - radius - 35);
  const centerY = Math.max(radius + 32, Math.min(top - radius, window.innerHeight - radius - 35));
  const loop: Keyframe[] = Array.from({ length: 25 }, (_, point) => {
    const progress = point / 24;
    const angle = Math.PI / 2 - progress * 2 * Math.PI;
    const x = centerX + Math.cos(angle) * radius;
    const y = centerY + Math.sin(angle) * radius;
    return {
      transform: `translate(${x}px, ${y}px) rotate(${45 - progress * 360}deg)`,
      offset: .25 + progress * .53,
      opacity: 1,
    };
  });
  try {
    await plane.animate([
      { transform: `translate(${left}px, ${top}px)`, opacity: 1 },
      ...loop,
      { transform: `translate(${window.innerWidth + 40}px, -35px) rotate(-360deg) scale(.8)`, opacity: 0 },
    ], { duration: 1050, easing: 'ease-in-out' }).finished;
  } finally {
    plane.remove();
  }
}

if (emailForm && recipient && emailStatus && sendButton && message && messageError) {
  message.addEventListener('input', () => {
    if (message.value.trim()) {
      messageError.hidden = true;
      messageError.textContent = '';
      message.removeAttribute('aria-invalid');
    }
  });

  emailForm.querySelector('[data-copy-email]')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(recipient.textContent?.trim() ?? '');
      emailStatus.textContent = 'Email address copied.';
    } catch {
      emailStatus.textContent = 'Select the address to copy it.';
    }
  });

  emailForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (sendButton.disabled) return;
    const fields = new FormData(emailForm);
    const body = message.value.trim();
    if (!body) {
      emailStatus.textContent = '';
      messageError.hidden = false;
      messageError.textContent = 'Enter a message before sending.';
      message.setAttribute('aria-invalid', 'true');
      message.focus();
      return;
    }
    const subject = encodeURIComponent(String(fields.get('subject') ?? '').trim());
    const draft = `${recipient.href}?subject=${subject}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`;
    sendButton.disabled = true;
    emailStatus.textContent = 'Opening your email app…';
    try {
      await launchPlane(sendButton);
    } finally {
      sendButton.disabled = false;
      window.location.href = draft;
    }
  });
}
