function requestPosition(options) {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

/**
 * Mandatory fresh live GPS capture (maximumAge: 0 every single time).
 * Rejects with a user-friendly Error if GPS is denied, unsupported, or unavailable
 * so checkout NEVER proceeds without a verified Google Maps location link.
 */
export async function getMandatoryCustomerLocationUrl() {
  if (typeof window === 'undefined' || !navigator?.geolocation) {
    throw new Error(
      'Location is not supported on this browser. Please open the store in Chrome or Safari and allow location access.'
    );
  }

  if (
    window.isSecureContext === false &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    throw new Error(
      'Live location requires a secure HTTPS connection. Please open the store using https://.'
    );
  }

  let position = null;

  try {
    // Always fetch a fresh live reading (maximumAge: 0), never a cached position
    position = await requestPosition({
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
  } catch (err) {
    // Code 1 = PERMISSION_DENIED -> stop immediately with clear guidance
    if (err?.code === 1) {
      throw new Error(
        'Location permission is required to place an order. Please allow Location access in your browser settings and tap Place Order again.'
      );
    }

    // Code 2 (POSITION_UNAVAILABLE) or Code 3 (TIMEOUT) -> retry once with network/standard accuracy
    try {
      position = await requestPosition({
        enableHighAccuracy: false,
        timeout: 12000,
        maximumAge: 0,
      });
    } catch (retryErr) {
      if (retryErr?.code === 1) {
        throw new Error(
          'Location permission is required to place an order. Please allow Location access in your browser settings and tap Place Order again.'
        );
      }
      throw new Error(
        'Could not detect your live GPS location. Please turn ON your phone Location/GPS and tap Place Order again.'
      );
    }
  }

  const lat = position?.coords?.latitude;
  const lng = position?.coords?.longitude;

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error(
      'Unable to read valid GPS coordinates. Please turn ON Location/GPS and try again.'
    );
  }

  return `https://www.google.com/maps?q=${lat},${lng}`;
}
