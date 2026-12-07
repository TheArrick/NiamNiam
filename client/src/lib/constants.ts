export const RUBROS = [
  'Repostería',
  'Panadería',
  'Cafetería',
  'Heladería',
  'Comida rápida',
  'Restaurante',
  'Otro',
];

export const RUBRO_PL: Record<string, string> = {
  Repostería: 'Reposterías',
  Panadería: 'Panaderías',
  Cafetería: 'Cafeterías',
  Heladería: 'Heladerías',
  'Comida rápida': 'Comida rápida',
  Restaurante: 'Restaurantes',
  Otro: 'Otros',
};

export const CATEGORIAS = [
  'Tortas',
  'Postres',
  'Galletas y alfajores',
  'Panes',
  'Bebidas',
  'Jugos y licuados',
  'Helados',
  'Salados',
  'Sándwiches',
  'Pizzas',
  'Hamburguesas',
  'Platos',
];

export const ALERGENOS = [
  'Gluten',
  'Lactosa',
  'Huevo',
  'Maní',
  'Frutos secos',
  'Soya',
  'Pescado',
  'Mariscos',
  'Sésamo',
  'Mostaza',
  'Apio',
  'Sulfitos',
];

export const MOTIVOS = [
  'Ya no tengo stock de ese producto',
  'No puedo atender ese día',
  'Fuera del horario de atención',
  'Otro motivo',
];

export const ZONAS = [
  'Centro',
  'Queru Queru',
  'Cala Cala',
  'Sarco',
  'Tupuraya',
  'Vinto',
  'Sacaba',
  'Otra',
];

export const ANAMES = ['Casa', 'Trabajo'];

export const HOURS: string[] = (() => {
  const list: string[] = [];
  for (let minutes = 6 * 60; minutes <= 23 * 60; minutes += 30) {
    const h = String(Math.floor(minutes / 60)).padStart(2, '0');
    const m = String(minutes % 60).padStart(2, '0');
    list.push(`${h}:${m}`);
  }
  return list;
})();

export const DEFAULT_WEEK = {
  0: null,
  1: ['09:00', '19:00'],
  2: ['09:00', '19:00'],
  3: ['09:00', '19:00'],
  4: ['09:00', '19:00'],
  5: ['09:00', '19:00'],
  6: ['09:00', '19:00'],
} as Record<string, [string, string] | null>;

export const DEMO = {
  client: { email: 'mayra@correo.com', password: 'namnam123', label: 'Mayra' },
  seller: {
    email: 'vendedor@namnam.com',
    password: 'namnam123',
    label: 'Dulce Hogar',
  },
};
