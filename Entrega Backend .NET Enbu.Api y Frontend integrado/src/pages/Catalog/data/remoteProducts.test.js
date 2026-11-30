import { expect, test } from 'vitest';
import { categorySlug, mergeCatalog, titleCase, toStoreProduct } from './remoteProducts';

test('traduce el nombre de la categoría de la base al menú de la tienda', () => {
  expect(categorySlug('Hogar y Cocina', 'producto')).toBe('hogar');
  expect(categorySlug('Clases particulares', 'servicio')).toBe('clases');
  expect(categorySlug('Categoria 0042', 'producto')).toBe('otros-productos');
  expect(categorySlug('Categoria 0042', 'servicio')).toBe('otros-servicios');
});

test('arma la ficha de un producto de la base sin pisar los de prueba', () => {
  const row = toStoreProduct({
    id: 1,
    tipo: 'producto',
    nombre: 'Set de jardineria',
    precio: '431939.81',
    stock: 57,
    categoria: 'Otros - Jardín',
    especificaciones: { piezas: 5 },
  });

  expect(row).toMatchObject({
    id: 'producto-1',
    name: 'Set De Jardineria',
    price: 431939.81,
    categoryId: 'otros-productos',
    stock: 57,
    image: '/catalog/notebook.jpg',
  });
  expect(row.descripcion).toBe('Piezas: 5');
  expect(titleCase('café en grano')).toBe('Café En Grano');

  const merged = mergeCatalog(
    [{ id: 'notebook', name: 'Notebook 14 Pulgadas', price: 1, categoryId: 'computacion' }],
    [
      { id: 9, tipo: 'producto', nombre: 'Notebook 14 Pulgadas', precio: 10, categoria: 'Electrónica y Televisión' },
      { id: 2, tipo: 'producto', nombre: 'Coche de bebe', precio: 12995, stock: 4, categoria: 'Juguetes y Niños' },
    ],
  );

  expect(merged.map((item) => item.id)).toEqual(['notebook', 'producto-2']);
  expect(merged[1].categoryId).toBe('juguetes');
});
