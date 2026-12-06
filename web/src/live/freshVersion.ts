/**
 * Keeps an open copy of the app on the newest version. A phone that saved prop-pool.com to its Home Screen keeps
 * running whatever version it opened with until the app is fully closed, so a fix can be live for hours before
 * anyone sees it. Each time the app comes back on screen (and every few minutes while it stays open), it asks for
 * the site's page; if the page now loads a different script, the app reloads itself. Reloading only on the way
 * back to the screen (or while idle on it) never interrupts someone mid-tap for long: the board, card and picks are
 * all saved on the server.
 */

/** The built entry script a page loads ("/assets/index-AbC123.js"), or null if it has none. */
export function builtEntry(html: string): string | null {
  const m = html.match(/<script[^>]*\bsrc="([^"]*\/assets\/index-[^"]+\.js)"/);
  return m ? m[1] : null;
}

const CHECK_EVERY_MS = 5 * 60_000;

export function watchForNewVersion(): void {
  if (typeof document === 'undefined') return;
  const running = builtEntry(document.documentElement.outerHTML);
  if (!running) return; // Not a built page (the dev server): nothing to compare.
  let checking = false;
  const check = async () => {
    if (checking || document.visibilityState !== 'visible' || !navigator.onLine) return;
    checking = true;
    try {
      const html = await fetch('/', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : ''));
      const latest = builtEntry(html);
      if (latest && latest !== running) window.location.reload();
    } catch {
      // Offline or the site is briefly unreachable: try again next time.
    } finally {
      checking = false;
    }
  };
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
  window.setInterval(check, CHECK_EVERY_MS);
}
