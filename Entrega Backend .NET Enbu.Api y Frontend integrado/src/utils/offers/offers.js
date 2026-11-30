export function offerPrice(listing, today) {
  if (listing.precioOferta === '' || listing.precioOferta == null) return null;
  const price = Number(listing.precioOferta);
  if (!price) return null;
  if (listing.ofertaInicio && today < listing.ofertaInicio) return null;
  if (listing.ofertaFin && today > listing.ofertaFin) return null;
  return price;
}

export function offerForName(nombre, listings, today) {
  const listing = listings.find((item) => item.nombre === nombre && item.estado === 'Publicado');
  if (!listing) return null;
  const price = offerPrice(listing, today);
  return price == null ? null : { price, base: listing.precioBase };
}

export function todayIso(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
