/**
 * Requests customer GPS coordinates once via browser geolocation API.
 * Resolves to a Google Maps URL if granted, or null if denied / unavailable / timed out.
 * Never rejects so checkout is never blocked.
 */
export function getCustomerLocationUrl() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !navigator?.geolocation) {
      resolve(null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position?.coords?.latitude;
        const lng = position?.coords?.longitude;
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          resolve(`https://www.google.com/maps?q=${lat},${lng}`);
        } else {
          resolve(null);
        }
      },
      () => {
        resolve(null);
      },
      {
        enableHighAccuracy: true,
        timeout: 7000,
        maximumAge: 60000,
      }
    );
  });
}
