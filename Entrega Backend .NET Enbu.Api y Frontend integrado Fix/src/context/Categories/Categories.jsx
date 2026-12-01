import { createContext, useContext, useMemo, useState } from 'react';
import { categoryTree as seedTree } from '../../pages/Catalog/data/categories';
import {
  collectIds,
  findNode,
  findParentId,
  insertNode,
  patchNode,
  publicCategoryTree,
  removeNode,
  slugify,
} from '../../utils/categoryTree/categoryTree';

export const CategoriesContext = createContext(null);

// Las dos raíces sostienen la separación entre productos y servicios.
export const ROOT_IDS = ['servicios', 'productos'];

function siblingsOf(tree, parentId) {
  return parentId ? findNode(tree, parentId)?.children || [] : tree;
}

function sameLabel(a, b) {
  return slugify(a) === slugify(b);
}

export function CategoriesProvider({ children, initialTree = seedTree }) {
  const [tree, setTree] = useState(initialTree);
  const visible = useMemo(() => publicCategoryTree(tree), [tree]);

  function addCategory({ label, descripcion = '', parentId = null, activa = true, dbId = null }) {
    const name = String(label || '').trim();
    if (parentId && !findNode(tree, parentId)) return { error: 'La categoría padre no existe' };
    if (siblingsOf(tree, parentId).some((item) => sameLabel(item.label, name))) {
      return { error: 'Ya existe una categoría con ese nombre en ese nivel' };
    }
    let id = slugify(name) || 'categoria';
    let suffix = 2;
    while (findNode(tree, id)) {
      id = `${slugify(name)}-${suffix}`;
      suffix += 1;
    }
    const node = { id, label: name, descripcion: descripcion.trim(), activa, ...(dbId ? { dbId } : {}) };
    setTree((current) => insertNode(current, parentId, node));
    return { node };
  }

  function updateCategory(id, { label, descripcion = '', parentId = null, activa = true, dbId }) {
    const node = findNode(tree, id);
    if (!node) return { error: 'No encontramos la categoría' };
    const name = String(label || '').trim();
    const currentParent = findParentId(tree, id) ?? null;
    const isRoot = ROOT_IDS.includes(id);
    if (isRoot && parentId) return { error: 'Las categorías principales no pueden moverse' };
    if (parentId && collectIds(node).includes(parentId)) {
      return { error: 'Una categoría no puede quedar dentro de sí misma' };
    }
    if (parentId && !findNode(tree, parentId)) return { error: 'La categoría padre no existe' };
    const siblings = siblingsOf(tree, parentId).filter((item) => item.id !== id);
    if (siblings.some((item) => sameLabel(item.label, name))) {
      return { error: 'Ya existe una categoría con ese nombre en ese nivel' };
    }
    const patch = {
      label: name,
      descripcion: descripcion.trim(),
      activa: isRoot ? true : activa,
      ...(dbId !== undefined ? { dbId } : {}),
    };
    setTree((current) => {
      if ((parentId ?? null) === currentParent) return patchNode(current, id, patch);
      const moved = { ...findNode(current, id), ...patch };
      return insertNode(removeNode(current, id), parentId, moved);
    });
    return { node: { ...node, ...patch } };
  }

  function removeCategory(id) {
    const node = findNode(tree, id);
    if (!node) return { error: 'No encontramos la categoría' };
    if (ROOT_IDS.includes(id)) return { error: 'Las categorías principales no se pueden eliminar' };
    if (node.children?.length) return { error: 'Primero elimina o mueve sus subcategorías' };
    setTree((current) => removeNode(current, id));
    return { node };
  }

  return (
    <CategoriesContext.Provider
      value={{ tree, visibleTree: visible, addCategory, updateCategory, removeCategory, setTree }}
    >
      {children}
    </CategoriesContext.Provider>
  );
}

export function useCategories() {
  const value = useContext(CategoriesContext);
  if (!value) throw new Error('useCategories requiere CategoriesProvider');
  return value;
}

// Árbol que ven los clientes (solo categorías activas y públicas). Sin proveedor usa el árbol base filtrado.
export function useCategoryTree() {
  const value = useContext(CategoriesContext);
  return value ? value.visibleTree : publicCategoryTree(seedTree);
}
