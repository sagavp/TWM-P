import { expect, test } from 'vitest';
import { exportQuotePdf } from './exportQuotePdf';

test('genera el PDF de una cotización con desglose de IVA', () => {
  const result = exportQuotePdf({
    id: 5,
    fecha: '2026-11-19',
    estado: 'Solicitada',
    lines: [
      { productId: 'celular', nombre: 'Celular 128 GB', observacion: 'Negro', cantidad: 1, unit: 119000, total: 119000 },
    ],
    descuento: 0,
    notas: 'Entrega inmediata',
    save: false,
  });

  expect(result).toEqual({
    filename: 'cotizacion-5.pdf',
    id: 5,
    subtotal: 119000,
    discount: 0,
    neto: 100000,
    iva: 19000,
    total: 119000,
    items: 1,
  });
});
