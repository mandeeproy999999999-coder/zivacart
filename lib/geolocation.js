const LOCATION_CACHE_KEY = 'zivacart_live_gps_v1';
const MAX_CACHE_AGE_MS = 10 * 60 * 1000; // 10 minutes fresh window while shopping

let cachedLocation = null; // { url, lat, lng, timestamp }
let activeWatchId = null;
let watchStarted = false;

function formatMapsUrl(lat, lng) {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

function saveCachedLocation(lat, lng) {
  const entry = {
    lat,
    lng,
    url: formatMapsUrl(lat, lng),
    timestamp: Date.now(),
  };
  cachedLocation = entry;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(LOCATION_CACHE_KEY, JSON.stringify(entry));
    } catch {
      // Ignore storage errors
    }
  }
  return entry;
}

export function getLastCheckedLocationUrl() {
  if (
    cachedLocation &&
    Date.now() - cachedLocation.timestamp <= MAX_CACHE_AGE_MS
  ) {
    return cachedLocation.url;
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = window.sessionStorage.getItem(LOCATION_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed?.url &&
          parsed?.timestamp &&
          Date.now() - Number(parsed.timestamp) <= MAX_CACHE_AGE_MS
        ) {
          cachedLocation = parsed;
          return parsed.url;
        }
      }
    } catch {
      // Ignore corrupt sessionStorage
    }
  }
  return null;
}

/**
 * Starts continuous background GPS tracking when the app opens so checkout
 * has an instant, already-verified location without making the customer wait.
 */
export function startBackgroundLocationWatch() {
  if (typeof window === 'undefined' || !('geolocation' in navigator)) {
    return () => {};
  }

  if (watchStarted) {
    return () => {};
  }

  const isLocalhost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  if (!window.isSecureContext && !isLocalhost) {
    return () => {};
  }

  watchStarted = true;

  // Immediate first fix (fast network/GPS)
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      if (pos?.coords) {
        saveCachedLocation(pos.coords.latitude, pos.coords.longitude);
      }
    },
    () => {
      // Silent on initial load; checkout will prompt explicitly if still missing
    },
    {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 30000,
    }
  );

  // Continuous watcher keeps location fresh while customer browses
  try {
    activeWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (pos?.coords) {
          saveCachedLocation(pos.coords.latitude, pos.coords.longitude);
        }
      },
      () => {
        // Silent in background
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 15000,
      }
    );
  } catch {
    // Ignore watchPosition errors on restricted browsers
  }

  return () => {
    if (activeWatchId !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(activeWatchId);
      activeWatchId = null;
      watchStarted = false;
    }
  };
}

function requestSinglePosition(options) {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

/**
 * Instant-first mandatory GPS getter for checkout:
 * 1. Uses the latest background-checked location immediately if fresh (0ms delay).
 * 2. Otherwise requests a fresh live GPS reading and blocks checkout if denied/off.
 */
export async function getMandatoryCustomerLocationUrl() {
  // Fast path: return already-checked live location immediately
  const prefetched = getLastCheckedLocationUrl();
  if (prefetched) {
    // Kick off a quiet background refresh for any subsequent order
    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (pos?.coords) {
            saveCachedLocation(pos.coords.latitude, pos.coords.longitude);
          }
        },
        () => {},
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    }
    return prefetched;
  }

  if (typeof window === 'undefined' || !('geolocation' in navigator)) {
    throw new Error(
      'Location services are not supported on this browser. Please open the store in Chrome or Safari and allow location access.'
    );
  }

  const isLocalhost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  if (!window.isSecureContext && !isLocalhost) {
    throw new Error(
      'Live location requires a secure HTTPS connection. Please open the live HTTPS store link.'
    );
  }

  try {
    const pos = await requestSinglePosition({
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 0,
    });
    const entry = saveCachedLocation(
      pos.coords.latitude,
      pos.coords.longitude
    );
    startBackgroundLocationWatch();
    return entry.url;
  } catch (err) {
    if (err?.code === 1) {
      throw new Error(
        'Location permission was denied. Please allow Location access in your browser/app settings and tap Place Order again.'
      );
    }

    try {
      const fallbackPos = await requestSinglePosition({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 0,
      });
      const entry = saveCachedLocation(
        fallbackPos.coords.latitude,
        fallbackPos.coords.longitude
      );
      startBackgroundLocationWatch();
      return entry.url;
    } catch (err2) {
      if (err2?.code === 1) {
        throw new Error(
          'Location permission is required to place an order. Please enable location in site settings and retry.'
        );
      }
      throw new Error(
        'Could not get your live GPS location. Please turn ON your phone Location/GPS and try again.'
      );
    }
  }
}
