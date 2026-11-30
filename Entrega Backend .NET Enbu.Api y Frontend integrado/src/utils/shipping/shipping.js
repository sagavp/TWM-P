export const zones = [
  { region: 'Metropolitana', comunas: ['Santiago', 'Providencia', 'Maipú', 'Ñuñoa'], base: 3990 },
  { region: 'Valparaíso', comunas: ['Valparaíso', 'Viña Del Mar'], base: 5990 },
  { region: 'Ñuble', comunas: ['Chillán', 'San Carlos'], base: 6990 },
  { region: 'Biobío', comunas: ['Concepción', 'Talcahuano'], base: 7990 },
];

const weightKg = {
  notebook: 1.4,
  audifonos: 0.25,
  consola: 2,
  tv: 8,
  celular: 0.2,
  ollas: 3,
  cafe: 1,
  cubrevolante: 0.4,
  novela: 0.3,
  zapatillas: 0.8,
  bloques: 0.6,
  cuaderno: 0.2,
};

export function productWeightKg(productId) {
  return weightKg[productId] ?? 0.5;
}

export function shippingCost(region, weight) {
  const zone = zones.find((item) => item.region === region);
  const base = zone ? zone.base : 8990;
  return base + Math.max(0, Math.ceil(Number(weight) || 0)) * 500;
}

export function comunasOf(region) {
  return zones.find((item) => item.region === region)?.comunas ?? [];
}
