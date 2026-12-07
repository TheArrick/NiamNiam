import { coordsFromPin } from './map';

// Mapa real: OpenStreetMap (gratis, sin tarjeta). La búsqueda de direcciones
// usa Nominatim, el servicio de OpenStreetMap: solo se consulta cuando la
// persona mueve el mapa o escribe (con espera), como pide su política de uso.
export type LatLng = { lat: number; lng: number };

/** Plaza 14 de Septiembre, Cochabamba: punto inicial si no hay otro. */
export const CBBA_CENTER: LatLng = { lat: -17.3936, lng: -66.157 };

const NOMINATIM = 'https://nominatim.openstreetmap.org';
// Recuadro aproximado del área metropolitana de Cochabamba (oeste, norte, este, sur).
const CBBA_VIEWBOX = '-66.32,-17.30,-65.98,-17.50';

/** Coordenadas de un lugar: las reales (geo) o, para datos antiguos, desde el pin del dibujo. */
export function pointOf(place: any): LatLng | null {
  const geo = place?.geo;
  if (geo && Number.isFinite(geo.lat) && Number.isFinite(geo.lng)) return { lat: geo.lat, lng: geo.lng };
  return coordsFromPin(place?.pin);
}

export const samePoint = (a?: LatLng | null, b?: LatLng | null) =>
  Boolean(a && b) && Math.abs(a!.lat - b!.lat) < 1e-6 && Math.abs(a!.lng - b!.lng) < 1e-6;

/** Enlace para abrir el punto en la app de mapas del teléfono. */
export const mapsLink = (point: LatLng) =>
  `https://www.google.com/maps/search/?api=1&query=${point.lat.toFixed(6)},${point.lng.toFixed(6)}`;

function line(address: any, fallback = '') {
  const street = address?.road || address?.pedestrian || address?.footway || address?.path;
  if (street) return address.house_number ? `${street} ${address.house_number}` : street;
  return address?.amenity || address?.shop || address?.building || fallback;
}

function zoneOf(address: any) {
  return (
    address?.suburb ||
    address?.neighbourhood ||
    address?.quarter ||
    address?.city_district ||
    address?.city ||
    address?.town ||
    ''
  );
}

/** Nombre de la calle de un punto. null si no se pudo consultar. */
export async function reverseGeocode(point: LatLng, signal?: AbortSignal) {
  const url = `${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=es&lat=${point.lat}&lon=${point.lng}`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('geocode');
  const data = await response.json();
  if (data?.error) return { address: '', zone: '' };
  const first = String(data?.display_name || '').split(',')[0].trim();
  return { address: line(data.address, first), zone: zoneOf(data.address) };
}

export type Place = { id: string; label: string; detail: string; point: LatLng; zone: string };

/** Sugerencias para "Buscar calle o lugar", priorizando Cochabamba. */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    limit: '5',
    countrycodes: 'bo',
    'accept-language': 'es',
    viewbox: CBBA_VIEWBOX,
    q: query,
  });
  const response = await fetch(`${NOMINATIM}/search?${params}`, { signal });
  if (!response.ok) throw new Error('geocode');
  const data = await response.json();
  return (Array.isArray(data) ? data : []).map((item: any) => {
    const parts = String(item.display_name || '').split(',').map((part) => part.trim());
    const label = item.name || line(item.address, parts[0]);
    return {
      id: String(item.place_id),
      label,
      detail: parts.filter((part) => part !== label).slice(0, 3).join(', '),
      point: { lat: Number(item.lat), lng: Number(item.lon) },
      zone: zoneOf(item.address),
    };
  });
}
