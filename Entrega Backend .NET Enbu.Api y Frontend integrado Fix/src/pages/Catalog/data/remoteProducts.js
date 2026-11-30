const productCategories = {
  'electronica y television': 'electronica',
  'hogar y cocina': 'hogar',
  'ropa, moda y calzado': 'ropa',
  'accesorios para vehiculos': 'accesorios-vehiculos',
  alimentacion: 'alimentacion',
  'audio y musica': 'audio',
  'juegos y consolas': 'juegos',
  'juguetes y ninos': 'juguetes',
  'libros e instrumentos': 'libros',
  'utiles y libreria': 'utiles',
  'computacion y tecnologia': 'computacion',
  vehiculos: 'accesorios-vehiculos',
};

const serviceCategories = {
  vehiculos: 'vehiculos-servicio',
  abogados: 'abogados',
  'servicios educativos': 'educativos',
  'clases particulares': 'clases',
  'computacion (web y diseno)': 'computacion-profesional',
  'contadores y auditores': 'contadores',
  'servicio de salud': 'salud',
  'computacion y tecnologia': 'computacion-tecnologia',
  'servicios domesticos': 'servicios-domesticos',
  'banqueteria y alimentacion': 'banqueteria',
  alimentacion: 'banqueteria',
};

const images = {
  computacion: '/catalog/notebook.jpg',
  audio: '/catalog/audifonos.jpg',
  juegos: '/catalog/consola.jpg',
  electronica: '/catalog/tv.jpg',
  celulares: '/catalog/celular.jpg',
  hogar: '/catalog/ollas.jpg',
  alimentacion: '/catalog/cafe.jpg',
  'accesorios-vehiculos': '/catalog/auto.jpg',
  libros: '/catalog/libro.jpg',
  ropa: '/catalog/zapatillas.jpg',
  juguetes: '/catalog/bloques.jpg',
  utiles: '/catalog/cuaderno.jpg',
  aseo: '/catalog/aseo.jpg',
  clases: '/catalog/clases.jpg',
  veterinarios: '/catalog/veterinaria.jpg',
  'computacion-tecnologia': '/catalog/reparacion.jpg',
};

export function titleCase(value) {
  return String(value || '')
    .toLocaleLowerCase('es')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toLocaleUpperCase('es') + word.slice(1))
    .join(' ');
}

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function categorySlug(nombre, tipo) {
  const key = normalize(nombre);
  const table = tipo === 'servicio' ? serviceCategories : productCategories;
  if (table[key]) return table[key];
  return tipo === 'servicio' ? 'otros-servicios' : 'otros-productos';
}

function specificationText(specs) {
  if (!specs || typeof specs !== 'object' || Array.isArray(specs)) return '';
  return Object.entries(specs)
    .map(([key, value]) => `${titleCase(String(key).replaceAll('_', ' '))}: ${value}`)
    .join('. ');
}

export function toStoreProduct(row) {
  const tipo = row.tipo === 'servicio' ? 'servicio' : 'producto';
  const price = Number(row.precio);
  const stock = Number(row.stock);
  const categoryId = categorySlug(row.categoria, tipo);
  const specs = specificationText(row.especificaciones);
  return {
    id: `${tipo}-${row.id}`,
    name: titleCase(row.nombre),
    price: Number.isFinite(price) ? price : 0,
    categoryId,
    image: images[categoryId] || (tipo === 'servicio' ? '/catalog/aseo.jpg' : '/catalog/notebook.jpg'),
    tipo,
    stock: Number.isFinite(stock) ? stock : undefined,
    restriccionEdad: Number(row.restriccionEdad) > 0,
    descripcion: specs || `Publicado En ${titleCase(row.categoria || 'Enbu')}.`,
  };
}

export function mergeCatalog(localProducts, rows) {
  if (!Array.isArray(rows) || !rows.length) return localProducts;
  const remoteList = rows.map(toStoreProduct).filter((product) => product.name);
  const byName = new Map(remoteList.map((product) => [normalize(product.name), product]));
  const updatedLocal = localProducts.map((product) => {
    const match = byName.get(normalize(product.name));
    if (!match) return product;
    return {
      ...product,
      price: match.price,
      ...(match.stock !== undefined ? { stock: match.stock } : {}),
    };
  });
  const localNames = new Set(localProducts.map((product) => normalize(product.name)));
  const extra = remoteList.filter((product) => !localNames.has(normalize(product.name)));
  return [...updatedLocal, ...extra];
}
