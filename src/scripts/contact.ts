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

  const { left, top, width, height } = icon.getBoundingClientRect();
  const startX = left + width / 2;
  const startY = top + height / 2;
  const plane = icon.cloneNode(true) as SVGElement;
  plane.classList.add('email-flight');
  document.body.append(plane);
  const radius = Math.min(window.innerWidth * .12, window.innerHeight * .17, 84);
  const centerX = Math.min(window.innerWidth * .66, window.innerWidth - radius - 35);
  const centerY = Math.max(radius + 32, Math.min(startY - radius, window.innerHeight - radius - 35));
  const loopBottom = centerY + radius;
  const loopTop = centerY - radius;
  const approach = `C ${startX + radius * .65} ${startY - radius * .65} ${centerX - radius * .7} ${loopBottom} ${centerX} ${loopBottom}`;
  const loop = `A ${radius} ${radius} 0 0 0 ${centerX} ${loopTop} A ${radius} ${radius} 0 0 0 ${centerX} ${loopBottom}`;
  const exit = `C ${centerX + radius} ${loopBottom} ${window.innerWidth - 15} 65 ${window.innerWidth + 40} -35`;
  plane.style.offsetPath = `path("M ${startX} ${startY} ${approach} ${loop} ${exit}")`;
  plane.style.offsetRotate = 'auto 45deg';
  plane.style.offsetAnchor = 'center';
  try {
    await plane.animate([
      { offsetDistance: '0%', opacity: 1 },
      { offsetDistance: '82%', opacity: 1, offset: .82 },
      { offsetDistance: '100%', opacity: 0 },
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

  const copyButton = emailForm.querySelector<HTMLButtonElement>('[data-copy-email]');
  const copyAnnouncement = emailForm.querySelector<HTMLElement>('[data-copy-announcement]');

  if (copyButton && copyAnnouncement) {
    let resetCopyFeedback: number | undefined;
    copyButton.addEventListener('click', async () => {
      copyAnnouncement.textContent = '';
      try {
        await navigator.clipboard.writeText(recipient.textContent?.trim() ?? '');
        copyButton.setAttribute('data-copied', '');
        copyAnnouncement.textContent = 'Email address copied.';
        window.clearTimeout(resetCopyFeedback);
        resetCopyFeedback = window.setTimeout(() => {
          copyButton.removeAttribute('data-copied');
        }, 1800);
      } catch {
        emailStatus.textContent = 'Select the address to copy it.';
      }
    });
  }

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
