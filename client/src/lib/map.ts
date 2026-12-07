// Compatibilidad con datos antiguos: antes los lugares se marcaban en un
// dibujo del centro de Cochabamba y se guardaba la posición en % (`pin`).
// Ahora se guardan coordenadas reales (`geo`); esto convierte los pines viejos
// a coordenadas aproximadas para que sigan apareciendo en el mapa real.
const MAP_BOUNDS = {
  north: -17.387,
  south: -17.4,
  west: -66.165,
  east: -66.149,
};

/** Lat/lng aproximados de un pin antiguo (en % del dibujo). */
export function coordsFromPin(pin?: number[] | null) {
  if (!Array.isArray(pin) || pin.length < 2) return null;
  const [x, y] = pin.map(Number);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return {
    lat: MAP_BOUNDS.north - (y / 100) * (MAP_BOUNDS.north - MAP_BOUNDS.south),
    lng: MAP_BOUNDS.west + (x / 100) * (MAP_BOUNDS.east - MAP_BOUNDS.west),
  };
}
