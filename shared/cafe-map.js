export const cafePinUrl = 'https://maps.app.goo.gl/HQar3XtqUX3u4Uy4A';
const cafePinCoordinates = '20.2426082,85.7235168';

export function getCafeMap(cafe) {
  const { mapsUrl, latitude, longitude } = cafe;
  const hasCoordinates = Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
  const address = [cafe.address, cafe.locality, cafe.region, cafe.postalCode].filter(Boolean).join(', ');
  const sellerUrl = typeof mapsUrl === 'string' && /^https:\/\//i.test(mapsUrl) ? mapsUrl : '';
  const directions = sellerUrl || (hasCoordinates
    ? `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
    : cafePinUrl);
  let query = address || cafe.name || '';
  if (directions === cafePinUrl) query = cafePinCoordinates;
  else if (hasCoordinates) query = `${latitude},${longitude}`;
  return { directions, embed: `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed` };
}
