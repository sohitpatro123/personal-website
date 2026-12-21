if (location.protocol === 'https:' && navigator.doNotTrack !== '1' && typeof crypto.randomUUID === 'function') {
  const visitId = crypto.randomUUID();
  const headers: Record<string, string> = { 'X-Portfolio-Visit': visitId };
  if (new URLSearchParams(location.search).get('analytics_review') === 'codex') {
    headers['X-Portfolio-Review'] = 'codex';
  }
  const send = (extra: Record<string, string> = {}) =>
    fetch('/api/visit', { method: 'POST', keepalive: true, headers: { ...headers, ...extra } })
      .then(response => response.ok).catch(() => false);

  const registered = send();
  let resumedAt = document.hidden ? null : performance.now();
  let elapsed = 0;
  let lastSaved = -1;

  const report = async () => {
    const active = elapsed + (resumedAt === null ? 0 : performance.now() - resumedAt);
    const seconds = Math.min(86400, Math.floor(active / 1000));
    if (seconds <= lastSaved || !(await registered)) return;
    if (await send({ 'X-Portfolio-Active-Seconds': String(seconds) })) lastSaved = Math.max(lastSaved, seconds);
  };

  const pause = () => {
    if (resumedAt !== null) elapsed += performance.now() - resumedAt;
    resumedAt = null;
    void report();
  };
  const resume = () => {
    if (resumedAt === null && !document.hidden) resumedAt = performance.now();
  };
  document.addEventListener('visibilitychange', () => document.hidden ? pause() : resume());
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', resume);
  window.setInterval(() => {
    if (resumedAt !== null) void report();
  }, 15000);
}
