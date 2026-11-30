import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ivaLabel, taxParts } from '../../../utils/tax/tax';
import { expirationIso, formatChileanDate } from '../quoteRules/quoteRules';

function formatMoney(value) {
  return `$ ${Number(value || 0).toLocaleString('es-CL')}`;
}

export function exportQuotePdf({ id, fecha, estado, lines = [], descuento = 0, solicitudDescuento = '', notas = '', save = true }) {
  const validLines = lines.filter((line) => line.productId && line.nombre);
  const subtotal = validLines.reduce((sum, line) => sum + (Number(line.total) || 0), 0);
  const discount = Number(descuento) || 0;
  const total = Math.max(0, subtotal - discount);
  const { neto, iva } = taxParts(total);
  const vencimiento = formatChileanDate(expirationIso(fecha));

  const doc = new jsPDF();

  doc.setFontSize(18);
  doc.text('ENBU Marketplace - Cotización', 14, 20);

  doc.setFontSize(11);
  doc.text(`N.º Cotización: ${id ?? 'Borrador'}`, 14, 30);
  doc.text(`Fecha: ${formatChileanDate(fecha)}`, 14, 36);
  doc.text(`Vencimiento: ${vencimiento}`, 14, 42);
  doc.text(`Estado: ${estado}`, 14, 48);

  const rows = validLines.map((line, index) => [
    index + 1,
    line.nombre,
    line.observacion || '—',
    Number(line.cantidad) || 0,
    formatMoney(line.unit),
    formatMoney(line.total),
  ]);

  autoTable(doc, {
    startY: 54,
    head: [['Ítem', 'Descripción', 'Observación', 'Cantidad', 'P. Unitario', 'Total']],
    body: rows,
  });

  const finalY = (doc.lastAutoTable?.finalY || 70) + 10;
  doc.text(`Subtotal: ${formatMoney(subtotal)}`, 14, finalY);
  doc.text(`Descuento: ${formatMoney(discount)}`, 14, finalY + 6);
  doc.text(`Neto (Sin IVA): ${formatMoney(neto)}`, 14, finalY + 12);
  doc.text(`${ivaLabel()}: ${formatMoney(iva)}`, 14, finalY + 18);
  doc.setFontSize(13);
  doc.text(`Total: ${formatMoney(total)}`, 14, finalY + 26);

  if (solicitudDescuento) {
    doc.setFontSize(10);
    doc.text(`Solicitud de descuento: ${solicitudDescuento}`, 14, finalY + 34);
  }
  if (notas) {
    doc.setFontSize(10);
    doc.text(`Notas: ${notas}`, 14, finalY + 40);
  }

  const filename = `cotizacion-${id ?? 'borrador'}.pdf`;
  if (save && typeof doc.save === 'function') doc.save(filename);
  return { filename, id: id ?? 'borrador', subtotal, discount, neto, iva, total, items: validLines.length };
}
