const services = new Set(['aseo', 'clases', 'veterinarios', 'computacion-tecnologia']);

const extra = {
  notebook: {
    vendedor: 'Taller Andino',
    descripcion: 'Notebook de 14 pulgadas para estudio y trabajo, con 8 GB de memoria y almacenamiento SSD.',
    variantes: [
      { color: 'Gris', stock: 5, price: 549990 },
      { color: 'Negro', stock: 3, price: 569990 },
    ],
    relacionados: ['celular', 'audifonos'],
  },
  audifonos: {
    vendedor: 'Casa Del Sonido',
    descripcion: 'Audífonos inalámbricos con estuche de carga y micrófono para llamadas.',
    stock: 14,
    relacionados: ['celular', 'consola'],
  },
  consola: {
    vendedor: 'Casa Del Sonido',
    descripcion: 'Consola de juegos con un control y juegos digitales de muestra.',
    stock: 4,
    relacionados: ['audifonos', 'tv'],
  },
  tv: {
    vendedor: 'Taller Andino',
    descripcion: 'Smart TV de 50 pulgadas con sistema de aplicaciones y dos entradas HDMI.',
    stock: 3,
    relacionados: ['consola', 'notebook'],
  },
  celular: {
    vendedor: 'Taller Andino',
    descripcion: 'Celular con 128 GB de almacenamiento y cámara principal de 48 MP.',
    variantes: [
      { color: 'Negro', stock: 6, price: 279990 },
      { color: 'Azul', stock: 2, price: 289990 },
    ],
    relacionados: ['audifonos', 'notebook'],
  },
  ollas: {
    vendedor: 'Hogar Limpio',
    descripcion: 'Juego de ollas de acero con tapas de vidrio, apto para cocina diaria.',
    stock: 9,
    relacionados: ['cafe', 'cuaderno'],
  },
  cafe: {
    vendedor: 'Granos Del Sur',
    descripcion: 'Café en grano de 1 kg, tueste medio, para moler al momento.',
    stock: 20,
    relacionados: ['ollas', 'novela'],
  },
  cubrevolante: {
    vendedor: 'Taller Andino',
    descripcion: 'Cubrevolante de cuero sintético, con costura reforzada.',
    stock: 11,
    relacionados: ['zapatillas'],
  },
  novela: {
    vendedor: 'Librería Sur',
    descripcion: 'Novela contemporánea en español, edición en tapa blanda.',
    stock: 15,
    relacionados: ['cuaderno', 'cafe'],
  },
  zapatillas: {
    vendedor: 'Taller Andino',
    descripcion: 'Zapatillas urbanas de uso diario. Cada talla y color tiene su propio stock y precio.',
    variantes: [
      { talla: '38', color: 'Negro', stock: 4, price: 49990 },
      { talla: '40', color: 'Negro', stock: 2, price: 49990 },
      { talla: '40', color: 'Blanco', stock: 0, price: 52990 },
      { talla: '42', color: 'Blanco', stock: 6, price: 52990 },
    ],
    relacionados: ['cuaderno', 'bloques'],
  },
  bloques: {
    vendedor: 'Librería Sur',
    descripcion: 'Set de bloques de construcción para juego en casa.',
    stock: 12,
    relacionados: ['zapatillas', 'cuaderno'],
  },
  cuaderno: {
    vendedor: 'Librería Sur',
    descripcion: 'Cuaderno universitario de 100 hojas, cuadriculado.',
    stock: 30,
    relacionados: ['novela', 'bloques'],
  },
  aseo: {
    vendedor: 'Hogar Limpio',
    descripcion: 'Servicio de aseo para el hogar, con una visita de 3 horas.',
    stock: 5,
    relacionados: ['clases'],
  },
  clases: {
    vendedor: 'Aula Norte',
    descripcion: 'Clases particulares de matemática, en sesiones de 1 hora.',
    stock: 8,
    restriccionEdad: true,
    relacionados: ['aseo', 'reparacion'],
  },
  veterinaria: {
    vendedor: 'Clínica Patita',
    descripcion: 'Consulta veterinaria general, sin incluir exámenes de laboratorio.',
    stock: 6,
    relacionados: ['aseo'],
  },
  reparacion: {
    vendedor: 'Taller Andino',
    descripcion: 'Revisión y reparación de notebook. El valor puede cambiar si se cambian piezas.',
    stock: 4,
    relacionados: ['notebook', 'clases'],
  },
};

const sampleQuestion = {
  pregunta: '¿El despacho llega a regiones?',
  respuesta: 'Sí, el despacho se cotiza según la comuna.',
};

const sampleReview = {
  autor: 'Camila Soto',
  estrellas: 5,
  comentario: 'Llegó en el plazo indicado y coincidía con la descripción.',
};

export function getDetail(product, catalog) {
  const info = extra[product.id] || {};
  const sameCategory = catalog
    .filter((item) => item.categoryId === product.categoryId && item.id !== product.id)
    .map((item) => item.id);
  return {
    descripcion: info.descripcion || product.descripcion || product.name,
    vendedor: info.vendedor || 'Emprendedor Enbu',
    servicio: services.has(product.categoryId) || product.tipo === 'servicio',
    variantes: info.variantes || null,
    restriccionEdad: Boolean(info.restriccionEdad || product.restriccionEdad),
    stock: info.stock ?? (Number.isFinite(Number(product.stock)) ? Number(product.stock) : 8),
    preguntas: info.preguntas || [sampleQuestion],
    resenas: info.resenas || [sampleReview],
    relacionados: (info.relacionados || sameCategory).filter((id) => catalog.some((item) => item.id === id)),
  };
}

export function variantRows(variantes, talla, color) {
  if (!variantes) return [];
  return variantes.filter((row) => (!talla || row.talla === talla) && (!color || row.color === color));
}

export function optionValues(variantes, key, filters = {}) {
  return [
    ...new Set(
      variantes
        .filter((row) => Object.entries(filters).every(([name, value]) => !value || row[name] === value))
        .map((row) => row[key])
        .filter(Boolean),
    ),
  ];
}
