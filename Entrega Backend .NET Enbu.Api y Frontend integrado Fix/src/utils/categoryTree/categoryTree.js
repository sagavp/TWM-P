// Utilidades para trabajar con el árbol jerárquico de categorías.

export function findNode(nodes, id) {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = node.children ? findNode(node.children, id) : null;
    if (found) return found;
  }
  return null;
}

export function collectIds(node) {
  if (!node) return [];
  return [node.id, ...(node.children || []).flatMap(collectIds)];
}

export function findParentId(nodes, id, parentId = null) {
  for (const node of nodes) {
    if (node.id === id) return parentId;
    const found = node.children ? findParentId(node.children, id, node.id) : undefined;
    if (found !== undefined) return found;
  }
  return undefined;
}

// Lista plana con profundidad y ruta: útil para tablas y selectores.
export function flattenTree(nodes, depth = 0, path = [], parentId = null) {
  return nodes.flatMap((node) => {
    const nextPath = [...path, node.label];
    return [
      { ...node, depth, path: nextPath.join(' › '), parentId, childCount: node.children?.length || 0 },
      ...flattenTree(node.children || [], depth + 1, nextPath, node.id),
    ];
  });
}

export const HIDDEN_PUBLIC_CATEGORY_REGEX = /^Categoria \d+$/;

export function isHiddenPublicCategory(node) {
  return HIDDEN_PUBLIC_CATEGORY_REGEX.test(String(node?.label ?? node?.nombre ?? '').trim());
}

// Quita las categorías inactivas (y sus hijas) para mostrarlas a los clientes.
export function activeTree(nodes) {
  return nodes
    .filter((node) => node.activa !== false)
    .map((node) => (node.children ? { ...node, children: activeTree(node.children) } : node));
}

// Quita categorías inactivas y categorías autogeneradas (Categoria ####) para las vistas públicas.
export function publicCategoryTree(nodes) {
  return (nodes || [])
    .filter((node) => node.activa !== false && !isHiddenPublicCategory(node))
    .map((node) => (node.children ? { ...node, children: publicCategoryTree(node.children) } : node));
}

export function slugify(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function insertNode(nodes, parentId, node) {
  if (!parentId) return [...nodes, node];
  return nodes.map((item) => {
    if (item.id === parentId) return { ...item, children: [...(item.children || []), node] };
    if (item.children) return { ...item, children: insertNode(item.children, parentId, node) };
    return item;
  });
}

export function removeNode(nodes, id) {
  return nodes
    .filter((item) => item.id !== id)
    .map((item) => (item.children ? { ...item, children: removeNode(item.children, id) } : item));
}

export function patchNode(nodes, id, patch) {
  return nodes.map((item) => {
    if (item.id === id) return { ...item, ...patch };
    if (item.children) return { ...item, children: patchNode(item.children, id, patch) };
    return item;
  });
}
