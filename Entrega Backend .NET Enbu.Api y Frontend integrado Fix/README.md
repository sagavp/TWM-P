# TWM-Proyecto — Marketplace Enbu

Proyecto Tecnologías Web y Móviles (Grupo 2)

## Integrantes
- Matías Ojeda
- Vicente Opazo
- Vicente Pardo
- Benjamín Parra
- Cristóbal Hernández

**Link Figma:** https://www.figma.com/design/HjoQr7eHSvSBZJ8t1FYAMI/PROYECTO?node-id=0-1&t=m8TKzFPAxWEvV4fR-1

---

## Ejecución del Backend (.NET + PostgreSQL)

1. Crear la base de datos `enbu` en PostgreSQL y ejecutar el script `create_tables.txt`.
2. Copiar `Enbu.Api/.env.example` como `Enbu.Api/.env` y configurar `CONNECTION_STRING`.
3. Ejecutar la API:
   ```bash
   cd Enbu.Api
   dotnet run
   ```
   - API disponible en: `http://localhost:3001`
   - Documentación Swagger UI: `http://localhost:3001/swagger`
   - Colección Postman: `Enbu.postman_collection.json`

## Ejecución del Frontend (React + Vite)

1. Copiar `.env.example` como `.env` (`VITE_API_URL=http://localhost:3001`).
2. En la carpeta raíz ejecutar:
   ```bash
   npm install
   npm run dev
   ```
