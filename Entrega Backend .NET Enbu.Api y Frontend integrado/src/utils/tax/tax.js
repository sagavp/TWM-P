const envRate = Number(import.meta.env.VITE_IVA);

// IVA de Chile (19 %). Se puede ajustar con VITE_IVA en .env.
export const IVA_RATE = Number.isFinite(envRate) && envRate > 0 && envRate < 1 ? envRate : 0.19;

// Los precios del catálogo incluyen IVA: se separa el neto y el impuesto.
export function taxParts(total, rate = IVA_RATE) {
  const gross = Math.max(0, Math.round(Number(total) || 0));
  const neto = Math.round(gross / (1 + rate));
  return { neto, iva: gross - neto, total: gross };
}

export function ivaLabel(rate = IVA_RATE) {
  return `IVA (${Math.round(rate * 100)}%)`;
}
