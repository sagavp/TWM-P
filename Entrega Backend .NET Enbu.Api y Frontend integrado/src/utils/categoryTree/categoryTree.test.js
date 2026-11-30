import { expect, test } from 'vitest';
import {
  activeTree,
  collectIds,
  findNode,
  findParentId,
  flattenTree,
  insertNode,
  patchNode,
  removeNode,
  slugify,
} from './categoryTree';

const tree = [
  { id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1' }, { id: 'a2', label: 'A2', activa: false }] },
  { id: 'b', label: 'B' },
];

test('recorre, aplana y filtra el árbol', () => {
  expect(findNode(tree, 'a2').label).toBe('A2');
  expect(collectIds(findNode(tree, 'a'))).toEqual(['a', 'a1', 'a2']);
  expect(findParentId(tree, 'a1')).toBe('a');
  expect(findParentId(tree, 'b')).toBe(null);
  expect(flattenTree(tree).map((item) => item.path)).toEqual(['A', 'A › A1', 'A › A2', 'B']);
  expect(collectIds(activeTree(tree)[0])).toEqual(['a', 'a1']);
  expect(slugify('Útiles Y Librería')).toBe('utiles-y-libreria');
});

test('inserta, modifica y elimina nodos sin mutar el original', () => {
  const added = insertNode(tree, 'b', { id: 'b1', label: 'B1' });
  expect(findNode(added, 'b1')).toBeTruthy();
  expect(findNode(tree, 'b1')).toBeNull();
  expect(findNode(patchNode(added, 'b1', { label: 'Nuevo' }), 'b1').label).toBe('Nuevo');
  expect(findNode(removeNode(added, 'a1'), 'a1')).toBeNull();
});
