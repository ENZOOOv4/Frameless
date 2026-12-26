import { LocationMeta } from '../types/photo';

export async function detectCurrentLocation(): Promise<LocationMeta> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Location services are unavailable on this device.');
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        resolve({
          label: `${Math.abs(lat)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng)}°${lng >= 0 ? 'E' : 'W'}`,
          city: 'Current Location',
          country: 'GPS',
          lat,
          lng,
          source: 'gps',
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission denied. You can add a place manually instead.'));
        } else {
          reject(new Error('Unable to determine GPS position right now.'));
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  });
}
