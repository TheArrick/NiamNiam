export const MAP = `<svg viewBox="0 0 100 62" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="62" fill="#F3ECE2"/><rect x="62" y="6" width="22" height="16" rx="2" fill="#D8E9CF"/><text x="73" y="16" font-size="3" text-anchor="middle" fill="#4E6B45">Parque</text><g stroke="#FFFFFF" stroke-width="4"><path d="M0 20H100M0 44H100M24 0V62M52 0V62M80 0V62"/></g><g stroke="#F2D9A8" stroke-width="5"><path d="M0 32H100"/></g><text x="4" y="30.5" font-size="2.6" fill="#7A5B2A">Av. América</text><text x="4" y="18.6" font-size="2.2" fill="#8C7A6E">Calle Jordán</text><text x="4" y="42.6" font-size="2.2" fill="#8C7A6E">Calle Sucre</text><text x="82" y="9" font-size="2.4" fill="#8C7A6E" transform="rotate(90 82 9)">Calle Oruro</text><text x="26" y="9" font-size="2.4" fill="#8C7A6E" transform="rotate(90 26 9)">Calle Beni</text><text x="54" y="9" font-size="2.4" fill="#8C7A6E" transform="rotate(90 54 9)">Calle Potosí</text></svg>`;

const STREETS_H = [
  [20, 'Calle Jordán'],
  [32, 'Av. América'],
  [44, 'Calle Sucre'],
];
const STREETS_V = [
  [24, 'Calle Beni'],
  [52, 'Calle Potosí'],
  [80, 'Calle Oruro'],
];

// El mapa es una ilustración del centro de Cochabamba. Para "Usar mi ubicación
// actual" convertimos latitud/longitud a una posición del mapa (en %), dentro de
// este recuadro aproximado; si la persona está fuera, la ubicamos en el borde.
const MAP_BOUNDS = {
  north: -17.3870,
  south: -17.4000,
  west: -66.1650,
  east: -66.1490,
};

export function pinFromCoords(lat: number, lng: number) {
  const x = ((lng - MAP_BOUNDS.west) / (MAP_BOUNDS.east - MAP_BOUNDS.west)) * 100;
  const y = ((MAP_BOUNDS.north - lat) / (MAP_BOUNDS.north - MAP_BOUNDS.south)) * 100;
  const inside = x >= 0 && x <= 100 && y >= 0 && y <= 100;
  const pin = [x, y].map((value) => Math.round(Math.min(98, Math.max(2, value))));
  return { pin, inside };
}

export function addrFromPin(pin = [50, 46]) {
  const x = pin[0];
  const y = pin[1] * 0.62;
  const near = (list, value) =>
    list.reduce((a, street) =>
      Math.abs(street[0] - value) < Math.abs(a[0] - value) ? street : a
    );
  const horizontal = near(STREETS_H, y);
  const vertical = near(STREETS_V, x);
  const dh = Math.abs(horizontal[0] - y);
  const dv = Math.abs(vertical[0] - x);
  if (dh < 3 && dv < 3) return `${horizontal[1]} esq. ${vertical[1]}`;
  return dh <= dv
    ? `${horizontal[1]} ${Math.round(x * 12) + 100}`
    : `${vertical[1]} ${Math.round(y * 20) + 100}`;
}
