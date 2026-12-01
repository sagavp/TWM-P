using Enbu.Api.Services;
using Npgsql;

namespace Enbu.Api.Seeds;

// Inicializa las tablas vacías de create_tables.txt con los catálogos base y usuario admin
public static class DatabaseSeeder
{
    public static async Task InitializeAsync(string connectionString)
    {
        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync();

        await ExecuteAsync(conn, @"ALTER TABLE usuario ALTER COLUMN ""contraseña"" TYPE varchar(72)");
        await ExecuteAsync(conn, @"ALTER TABLE usuario ADD COLUMN IF NOT EXISTS es_admin BOOLEAN NOT NULL DEFAULT FALSE");
        await ExecuteAsync(conn, @"ALTER TABLE usuario ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE");
        await ExecuteAsync(conn, @"ALTER TABLE categoria ADD COLUMN IF NOT EXISTS categoria_padre_id INTEGER REFERENCES categoria(id_categoria) ON DELETE SET NULL");
        await ExecuteAsync(conn, @"ALTER TABLE empresa ALTER COLUMN sitio_web TYPE varchar(60)");
        await ExecuteAsync(conn, @"ALTER TABLE compra ADD COLUMN IF NOT EXISTS estado_compra VARCHAR(30)");
        await ExecuteAsync(conn, @"ALTER TABLE cotizacion ADD COLUMN IF NOT EXISTS detalle_json TEXT");
        await ExecuteAsync(conn, @"ALTER TABLE cotizacion ADD COLUMN IF NOT EXISTS usuario_rut VARCHAR(12) REFERENCES usuario(rut) ON DELETE SET NULL");
        await ExecuteAsync(conn, @"
            DO $$
            BEGIN
              IF EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'cotizacion' AND column_name = 'estado' AND data_type = 'boolean'
              ) THEN
                ALTER TABLE cotizacion
                  ALTER COLUMN estado TYPE varchar(30)
                  USING CASE WHEN estado IS TRUE THEN 'Aceptada por el cliente' ELSE 'Solicitada' END;
              END IF;
            END $$;");

        bool hasComunas;
        await using (var chkComuna = new NpgsqlCommand("SELECT 1 FROM comuna LIMIT 1", conn))
        {
            hasComunas = await chkComuna.ExecuteScalarAsync() != null;
        }

        if (!hasComunas)
        {
            var regions = new (int Id, string Nombre, string Provincia, string[] Comunas)[]
            {
                (1, "Metropolitana de Santiago", "Santiago", new[] { "Santiago", "Providencia", "Maipú", "Ñuñoa" }),
                (2, "Valparaíso", "Valparaíso", new[] { "Valparaíso", "Viña Del Mar" }),
                (3, "Ñuble", "Diguillín", new[] { "Chillán", "San Carlos" }),
                (4, "Biobío", "Concepción", new[] { "Concepción", "Talcahuano" }),
            };

            var comunaId = 1;
            foreach (var r in regions)
            {
                await ExecuteAsync(conn,
                    "INSERT INTO region (id_region, nombre, superficie) VALUES (@id, @n, 15000) ON CONFLICT (id_region) DO NOTHING",
                    ("id", r.Id), ("n", r.Nombre));
                await ExecuteAsync(conn,
                    "INSERT INTO provincia (id_provincia, nombre, superficie, region_id) VALUES (@id, @p, 5000, @id) ON CONFLICT (id_provincia) DO NOTHING",
                    ("id", r.Id), ("p", r.Provincia));
                foreach (var c in r.Comunas)
                {
                    await ExecuteAsync(conn,
                        @"INSERT INTO comuna (id_comuna, nombre, superficie, provincia_id)
                          SELECT @cid, @cn, 300, @pid
                          WHERE NOT EXISTS (SELECT 1 FROM comuna WHERE lower(nombre) = lower(@cn))
                          ON CONFLICT (id_comuna) DO NOTHING",
                        ("cid", comunaId), ("cn", c), ("pid", r.Id));
                    comunaId++;
                }
            }
        }

        var estados = new[]
        {
            ("En Preparación", "Pedido recibido y en preparación"),
            ("Despachado", "Pedido entregado al transporte"),
            ("En reparto", "Pedido en camino al destino"),
            ("Entregado", "Pedido recibido por el cliente"),
        };
        foreach (var (nombre, desc) in estados)
        {
            await ExecuteAsync(conn,
                "INSERT INTO estado_despacho (nombre_estado, descripcion) VALUES (@n, @d) ON CONFLICT (nombre_estado) DO NOTHING",
                ("n", nombre), ("d", desc));
        }

        var medios = new[]
        {
            (1, "Tarjeta", "Pago con tarjeta"),
            (2, "Transferencia", "Transferencia bancaria"),
            (3, "Onepay", "Billetera digital Onepay"),
        };
        foreach (var (id, nombre, desc) in medios)
        {
            await ExecuteAsync(conn,
                "INSERT INTO medio_pago (id_mediopago, nombre_medio, descripcion, activo) VALUES (@id, @n, @d, TRUE) ON CONFLICT (id_mediopago) DO NOTHING",
                ("id", id), ("n", nombre), ("d", desc));
        }

        var categorias = new (int Id, string? Pasillo, string Nombre, string Desc)[]
        {
            (1, "Pasillo 1", "Electrónica y Televisión", "Tecnología: audio, celulares y electrónica"),
            (2, "Pasillo 2", "Hogar y Cocina", "Muebles, decoración y artículos de cocina"),
            (3, "Pasillo 3", "Ropa, moda y calzado", "Vestuario, accesorios de moda y calzado"),
            (4, null, "Vehículos", "Reparación, pintura y mecánica general"),
            (5, null, "Abogados", "Asesoría legal y servicios jurídicos"),
            (6, "Pasillo 4", "Computación y Tecnología", "Equipos informáticos y soporte técnico"),
            (7, "Pasillo 5", "Audio y Música", "Audífonos, parlantes e instrumentos"),
            (8, "Pasillo 6", "Juegos y Consolas", "Consolas y videojuegos"),
            (9, "Pasillo 7", "Celulares", "Smartphones y accesorios"),
            (10, "Pasillo 8", "Alimentación", "Alimentos, café y despensa"),
            (11, "Pasillo 9", "Accesorios para vehículos", "Repuestos y accesorios automotrices"),
            (12, "Pasillo 10", "Libros e instrumentos", "Lectura y cultura"),
            (13, "Pasillo 11", "Juguetes y Niños", "Juegos didácticos e infantiles"),
            (14, "Pasillo 12", "Útiles y librería", "Cuadernos y artículos escolares"),
            (15, null, "Servicios domésticos", "Aseo, jardín y hogar"),
            (16, null, "Clases particulares", "Educación y tutorías"),
            (17, null, "Servicio de salud", "Consultas médicas y bienestar"),
        };
        foreach (var (id, pasillo, nombre, desc) in categorias)
        {
            await ExecuteAsync(conn,
                @"INSERT INTO categoria (id_categoria, ubicacion_pasillo, nombre_categoria, descripcion, activa)
                  VALUES (@id, @p, @n, @d, TRUE) ON CONFLICT (id_categoria) DO NOTHING",
                ("id", id), ("p", (object?)pasillo ?? DBNull.Value), ("n", nombre), ("d", desc));
        }

        // Hashear contraseñas en texto plano si existieran
        var plainUsers = new List<(string Rut, string Clave)>();
        await using (var cmd = new NpgsqlCommand(@"SELECT rut, ""contraseña"" FROM usuario WHERE ""contraseña"" NOT LIKE '$2%'", conn))
        await using (var reader = await cmd.ExecuteReaderAsync())
        {
            while (await reader.ReadAsync())
                plainUsers.Add((reader.GetString(0), reader.GetString(1)));
        }
        foreach (var (rut, clave) in plainUsers)
        {
            var hashed = BCrypt.Net.BCrypt.HashPassword(clave, 10);
            await ExecuteAsync(conn, @"UPDATE usuario SET ""contraseña"" = @h WHERE rut = @r", ("h", hashed), ("r", rut));
        }

        if (Environment.GetEnvironmentVariable("ENABLE_DEMO_SEED") != "false")
        {
            var demoUsers = new (string Rut, string Nombre, string Apellido, string Correo, int Telefono, string Clave, DateOnly Nacimiento, bool EsAdmin, bool EsCliente, bool EsEmprendedor)[]
            {
                ("22.222.222-2", "Admin", "Enbu", Environment.GetEnvironmentVariable("ADMIN_EMAIL") ?? "admin@enbu.cl", 922222222, Environment.GetEnvironmentVariable("ADMIN_PASSWORD") ?? "Admin1234", new DateOnly(1985, 3, 10), true, true, true),
                ("11.111.111-1", "Cliente", "Enbu", "cliente@enbu.cl", 911111111, "Enbu1234", new DateOnly(1990, 1, 15), false, true, true),
                ("15.234.567-4", "Camila", "Soto", "camila@enbu.cl", 933333333, "Vende1234", new DateOnly(1994, 7, 21), false, true, true),
                ("17.654.321-3", "Andrés", "Muñoz", "andres@enbu.cl", 944444444, "Vende1234", new DateOnly(2001, 11, 2), false, true, false),
            };

            foreach (var u in demoUsers)
            {
                var hash = BCrypt.Net.BCrypt.HashPassword(u.Clave, 10);
                await ExecuteAsync(conn,
                    @"INSERT INTO usuario (rut, nombres, apellidos, ""contraseña"", fecha_nacimiento, es_admin, activo)
                      VALUES (@r, @n, @a, @h, @f, @adm, TRUE)
                      ON CONFLICT (rut) DO UPDATE SET es_admin = EXCLUDED.es_admin",
                    ("r", u.Rut), ("n", u.Nombre), ("a", u.Apellido), ("h", hash), ("f", u.Nacimiento), ("adm", u.EsAdmin));
                if (u.EsCliente)
                    await ExecuteAsync(conn, "INSERT INTO cliente (id_usuario) VALUES (@r) ON CONFLICT DO NOTHING", ("r", u.Rut));
                if (u.EsEmprendedor)
                    await ExecuteAsync(conn, "INSERT INTO emprendedor (id_usuario) VALUES (@r) ON CONFLICT DO NOTHING", ("r", u.Rut));
                await ExecuteAsync(conn, "INSERT INTO correo (email, usuario_id) VALUES (@e, @r) ON CONFLICT DO NOTHING", ("e", u.Correo), ("r", u.Rut));
                await ExecuteAsync(conn, "INSERT INTO telefono (numero, codigo_pais, usuario_id) VALUES (@t, '+56', @r) ON CONFLICT DO NOTHING", ("t", u.Telefono), ("r", u.Rut));
            }

            // Semilla inicial de los productos del catálogo en PostgreSQL (sin duplicar si ya existen)
            var catalogProducts = new (string Nombre, decimal Precio, string Sku, int Stock, int CategoriaId, string EmprendedorRut)[]
            {
                ("Notebook 14 Pulgadas", 549990m, "NB-14-001", 8, 6, "15.234.567-4"),
                ("Audífonos Inalámbricos", 39990m, "AUD-IN-002", 15, 7, "15.234.567-4"),
                ("Consola De Juegos", 429990m, "CON-JG-003", 10, 8, "15.234.567-4"),
                ("Smart TV 50 Pulgadas", 329990m, "TV-50-004", 6, 1, "15.234.567-4"),
                ("Celular 128 GB", 279990m, "CEL-128-04", 10, 9, "11.111.111-1"),
                ("Juego De Ollas", 45990m, "OLL-JG-006", 12, 2, "11.111.111-1"),
                ("Café En Grano 1 Kg", 12990m, "CAF-GR-03", 20, 10, "11.111.111-1"),
                ("Cubrevolante De Cuero", 18990m, "CUB-CU-008", 14, 11, "15.234.567-4"),
                ("Novela Contemporánea", 14990m, "NOV-CO-009", 18, 12, "11.111.111-1"),
                ("Zapatillas Urbanas", 49990m, "ZAP-UR-010", 12, 3, "15.234.567-4"),
                ("Set De Bloques", 22990m, "BLO-ST-011", 16, 13, "11.111.111-1"),
                ("Cuaderno Universitario", 3990m, "CUA-UN-012", 40, 14, "11.111.111-1"),
            };

            foreach (var prod in catalogProducts)
            {
                await using var chkProd = new NpgsqlCommand("SELECT codigo_item FROM producto WHERE lower(nombre) = lower(@n) LIMIT 1", conn);
                chkProd.Parameters.AddWithValue("n", prod.Nombre);
                var existingId = await chkProd.ExecuteScalarAsync();
                int itemId;
                if (existingId != null && existingId != DBNull.Value)
                {
                    itemId = Convert.ToInt32(existingId);
                }
                else
                {
                    await using var maxCmd = new NpgsqlCommand("SELECT COALESCE(MAX(codigo_item), 0) + 1 FROM producto", conn);
                    itemId = Convert.ToInt32(await maxCmd.ExecuteScalarAsync());
                    await ExecuteAsync(conn,
                        @"INSERT INTO producto (codigo_item, nombre, estado_uso, precio_base, sku, cantidad_disponible, categoria_id)
                          VALUES (@id, @n, TRUE, @p, @sku, @st, @cid) ON CONFLICT (codigo_item) DO NOTHING",
                        ("id", itemId), ("n", prod.Nombre), ("p", prod.Precio), ("sku", prod.Sku), ("st", prod.Stock), ("cid", prod.CategoriaId));
                }

                await using var chkPub = new NpgsqlCommand("SELECT 1 FROM publica_producto WHERE producto_id = @id LIMIT 1", conn);
                chkPub.Parameters.AddWithValue("id", itemId);
                if (await chkPub.ExecuteScalarAsync() == null)
                {
                    await ExecuteAsync(conn,
                        "INSERT INTO publica_producto (emprendedor_id, producto_id) VALUES (@r, @id) ON CONFLICT DO NOTHING",
                        ("r", prod.EmprendedorRut), ("id", itemId));
                }
            }
            await ExecuteAsync(conn,
                @"INSERT INTO servicio (codigo_item, nombre, tarifa_base, modalidad, restriccion_edad, duracion_estimada, categoria_id)
                  VALUES
                    (1, 'Servicio De Aseo', 25000, '2 horas', 0, '02:00:00', 15),
                    (2, 'Clases De Matemática', 18000, '1 hora', 0, '01:00:00', 16)
                  ON CONFLICT (codigo_item) DO NOTHING");
            await ExecuteAsync(conn,
                @"INSERT INTO publica_servicio (emprendedor_id, servicio_id)
                  VALUES ('15.234.567-4', 1), ('15.234.567-4', 2)
                  ON CONFLICT DO NOTHING");

            // Semilla inicial de empresa para el emprendedor demo
            await using (var chkRep = new NpgsqlCommand("SELECT 1 FROM representa WHERE emprendedor_id = '15.234.567-4' LIMIT 1", conn))
            {
                if (await chkRep.ExecuteScalarAsync() == null)
                {
                    await using var maxPostalCmd = new NpgsqlCommand("SELECT COALESCE(MAX(c_postal), 0) + 1 FROM direccion", conn);
                    var empPostal = Convert.ToInt32(await maxPostalCmd.ExecuteScalarAsync());
                    var empComunaId = await ResolveDefaultComunaIdAsync(conn);
                    await ExecuteAsync(conn,
                        @"INSERT INTO direccion (c_postal, numero, calle, comuna_id, usuario_id)
                          VALUES (@p, 1234, 'Av Providencia', @cid, '15.234.567-4')
                          ON CONFLICT (c_postal) DO NOTHING",
                        ("p", empPostal), ("cid", empComunaId));
                    await ExecuteAsync(conn,
                        @"INSERT INTO empresa (rut_empresa, razon_social, giro, sitio_web, telefono_id, direccion_id)
                          VALUES ('76.543.210-K', 'Taller Andino', 'Productos Servicios', 'https://tallerandino.cl', 933333333, @p)
                          ON CONFLICT (rut_empresa) DO NOTHING",
                        ("p", empPostal));
                    await ExecuteAsync(conn,
                        @"INSERT INTO representa (emprendedor_id, empresa_id)
                          VALUES ('15.234.567-4', '76.543.210-K')
                          ON CONFLICT DO NOTHING");
                }
            }
        }
    }

    private static async Task<int> ResolveDefaultComunaIdAsync(NpgsqlConnection conn)
    {
        await using (var cmd = new NpgsqlCommand(
            @"SELECT id_comuna
              FROM comuna
              ORDER BY
                  CASE
                      WHEN lower(nombre) = 'providencia' THEN 0
                      WHEN lower(nombre) = 'santiago' THEN 1
                      ELSE 2
                  END,
                  id_comuna
              LIMIT 1", conn))
        {
            var found = await cmd.ExecuteScalarAsync();
            if (found != null && found != DBNull.Value)
                return Convert.ToInt32(found);
        }

        return await DbService.ResolveComunaIdAsync(conn, "Providencia", "Metropolitana");
    }

    private static async Task ExecuteAsync(NpgsqlConnection conn, string sql, params (string Name, object Value)[] parameters)
    {
        await using var cmd = new NpgsqlCommand(sql, conn);
        foreach (var (name, val) in parameters)
            cmd.Parameters.AddWithValue(name, val);
        await cmd.ExecuteNonQueryAsync();
    }
}
