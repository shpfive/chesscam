// What a shared case says about the device and how the app has been running
// on it (see tuning.js): enough to spot resource limits, e.g. a page that
// iOS reloaded after closing it for using too much memory, a large camera
// stream or a small device. Nothing personal.

const loadedAt = Date.now();
const hidden = { count: 0, lastAt: 0 };

// Page loads in this tab. sessionStorage lasts as long as the tab, through
// reloads, including the ones iOS does after closing a tab's page.
let loadsInTab = null;
try {
  const key = 'knightvision.pageLoads';
  loadsInTab = Number(sessionStorage.getItem(key) || 0) + 1;
  sessionStorage.setItem(key, String(loadsInTab));
} catch {
  // (No storage: leave it unknown.)
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  hidden.count++;
  hidden.lastAt = Date.now();
});

const secondsSince = (t) => Math.round((Date.now() - t) / 1000);

/** How this page was opened: 'navigate', 'reload' or 'back_forward'. */
function loadedBy() {
  try {
    return performance.getEntriesByType('navigation')[0]?.type || null;
  } catch {
    return null;
  }
}

/** stream: the camera's MediaStream, if it's running. */
export function deviceInfo(stream = null) {
  let camera = null;
  try {
    const s = stream?.getVideoTracks()[0]?.getSettings?.();
    if (s) camera = { width: s.width ?? null, height: s.height ?? null, frameRate: s.frameRate ? Math.round(s.frameRate) : null };
  } catch {
    // (A stopped or odd track: leave it out.)
  }
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  return {
    page: {
      openSeconds: secondsSince(loadedAt),
      loadedBy: loadedBy(),
      loadsInTab,
      timesHidden: hidden.count, // app switched away, screen locked...
      lastHiddenSecondsAgo: hidden.lastAt ? secondsSince(hidden.lastAt) : null,
    },
    display: {
      app: standalone ? 'home screen' : 'browser',
      window: [window.innerWidth, window.innerHeight],
      screen: [window.screen?.width ?? null, window.screen?.height ?? null],
      pixelRatio: window.devicePixelRatio || null,
      touchPoints: navigator.maxTouchPoints ?? null,
    },
    cores: navigator.hardwareConcurrency ?? null,
    memoryGB: navigator.deviceMemory ?? null, // (Chrome only)
    heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null, // (Chrome only)
    camera,
  };
}
