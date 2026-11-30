using System.Text.RegularExpressions;
using Enbu.Api.Config;
using Npgsql;

namespace Enbu.Api.Services;

public class DbService
{
    private static readonly Regex SqlIdentifierRegex = new(@"^[a-z_ñ]+$");
    private readonly string _connectionString;

    public DbService(IConfiguration configuration)
    {
        _connectionString = AppSettings.GetConnectionString(configuration);
    }

    public async Task<NpgsqlConnection> OpenConnectionAsync()
    {
        var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync();
        return conn;
    }

    public static async Task<int> NextIdAsync(NpgsqlConnection conn, string table, string column, NpgsqlTransaction? tx = null)
    {
        if (!SqlIdentifierRegex.IsMatch(table) || !SqlIdentifierRegex.IsMatch(column))
            throw new ArgumentException("Identificador SQL inválido.");
        await using var cmd = new NpgsqlCommand($"SELECT COALESCE(MAX({column}), 0) + 1 FROM {table}", conn, tx);
        var val = await cmd.ExecuteScalarAsync();
        return Convert.ToInt32(val ?? 1);
    }

    public static async Task<int> ResolveComunaIdAsync(NpgsqlConnection conn, string? comunaName, string? regionName, NpgsqlTransaction? tx = null)
    {
        var comuna = string.IsNullOrWhiteSpace(comunaName) ? "Santiago" : comunaName.Trim();
        var region = string.IsNullOrWhiteSpace(regionName) ? "Metropolitana" : regionName.Trim();

        await using (var findCmd = new NpgsqlCommand(
            @"SELECT c.id_comuna
              FROM comuna c
              JOIN provincia p ON p.id_provincia = c.provincia_id
              JOIN region r ON r.id_region = p.region_id
              WHERE c.nombre ILIKE @c AND (r.nombre ILIKE @r OR r.nombre ILIKE (@r || '%') OR r.nombre ILIKE ('%' || @r || '%'))
              LIMIT 1", conn, tx))
        {
            findCmd.Parameters.AddWithValue("c", comuna);
            findCmd.Parameters.AddWithValue("r", region);
            var existing = await findCmd.ExecuteScalarAsync();
            if (existing != null && existing != DBNull.Value)
                return Convert.ToInt32(existing);
        }

        int regId;
        await using (var regCmd = new NpgsqlCommand("SELECT id_region FROM region WHERE nombre ILIKE @r OR nombre ILIKE (@r || '%') LIMIT 1", conn, tx))
        {
            regCmd.Parameters.AddWithValue("r", region);
            var rVal = await regCmd.ExecuteScalarAsync();
            if (rVal != null && rVal != DBNull.Value)
                regId = Convert.ToInt32(rVal);
            else
            {
                regId = await NextIdAsync(conn, "region", "id_region", tx);
                await using var insReg = new NpgsqlCommand("INSERT INTO region (id_region, nombre, superficie) VALUES (@id, @n, 10000)", conn, tx);
                insReg.Parameters.AddWithValue("id", regId);
                insReg.Parameters.AddWithValue("n", region);
                await insReg.ExecuteNonQueryAsync();
            }
        }

        int provId;
        await using (var provCmd = new NpgsqlCommand("SELECT id_provincia FROM provincia WHERE region_id = @rid LIMIT 1", conn, tx))
        {
            provCmd.Parameters.AddWithValue("rid", regId);
            var pVal = await provCmd.ExecuteScalarAsync();
            if (pVal != null && pVal != DBNull.Value)
                provId = Convert.ToInt32(pVal);
            else
            {
                provId = await NextIdAsync(conn, "provincia", "id_provincia", tx);
                await using var insProv = new NpgsqlCommand("INSERT INTO provincia (id_provincia, nombre, superficie, region_id) VALUES (@id, @n, 5000, @rid)", conn, tx);
                insProv.Parameters.AddWithValue("id", provId);
                insProv.Parameters.AddWithValue("n", region);
                insProv.Parameters.AddWithValue("rid", regId);
                await insProv.ExecuteNonQueryAsync();
            }
        }

        var comId = await NextIdAsync(conn, "comuna", "id_comuna", tx);
        await using (var insCom = new NpgsqlCommand("INSERT INTO comuna (id_comuna, nombre, superficie, provincia_id) VALUES (@id, @n, 300, @pid)", conn, tx))
        {
            insCom.Parameters.AddWithValue("id", comId);
            insCom.Parameters.AddWithValue("n", comuna);
            insCom.Parameters.AddWithValue("pid", provId);
            await insCom.ExecuteNonQueryAsync();
        }
        return comId;
    }

    private static readonly Dictionary<string, string> SlugToCategory = new(StringComparer.OrdinalIgnoreCase)
    {
        ["electronica"] = "Electrónica y Televisión",
        ["hogar"] = "Hogar y Cocina",
        ["ropa"] = "Ropa, moda y calzado",
        ["vehiculos-servicio"] = "Vehículos",
        ["abogados"] = "Abogados",
        ["computacion"] = "Computación y Tecnología",
        ["computacion-tecnologia"] = "Computación y Tecnología",
        ["computacion-profesional"] = "Computación y Tecnología",
        ["audio"] = "Audio y Música",
        ["juegos"] = "Juegos y Consolas",
        ["celulares"] = "Celulares",
        ["alimentacion"] = "Alimentación",
        ["banqueteria"] = "Alimentación",
        ["accesorios-vehiculos"] = "Accesorios para vehículos",
        ["libros"] = "Libros e instrumentos",
        ["juguetes"] = "Juguetes y Niños",
        ["utiles"] = "Útiles y librería",
        ["aseo"] = "Servicios domésticos",
        ["jardin"] = "Servicios domésticos",
        ["servicios-domesticos"] = "Servicios domésticos",
        ["clases"] = "Clases particulares",
        ["educativos"] = "Clases particulares",
        ["salud"] = "Servicio de salud",
        ["medico"] = "Servicio de salud",
        ["dentista"] = "Servicio de salud",
        ["veterinarios"] = "Servicio de salud",
    };

    public static async Task<int> ResolveCategoryIdAsync(NpgsqlConnection conn, string? rawValue, NpgsqlTransaction? tx = null)
    {
        if (int.TryParse(rawValue, out var num) && num > 0)
        {
            await using var checkCmd = new NpgsqlCommand("SELECT id_categoria FROM categoria WHERE id_categoria = @id", conn, tx);
            checkCmd.Parameters.AddWithValue("id", num);
            var exists = await checkCmd.ExecuteScalarAsync();
            if (exists != null && exists != DBNull.Value)
                return num;
        }

        var key = (rawValue ?? "").Trim();
        var mapped = SlugToCategory.TryGetValue(key, out var name) ? name : (string.IsNullOrWhiteSpace(key) ? "General" : key);
        await using (var byNameCmd = new NpgsqlCommand(
            "SELECT id_categoria FROM categoria WHERE nombre_categoria ILIKE @m OR nombre_categoria ILIKE (@k || '%') LIMIT 1", conn, tx))
        {
            byNameCmd.Parameters.AddWithValue("m", mapped);
            byNameCmd.Parameters.AddWithValue("k", key);
            var found = await byNameCmd.ExecuteScalarAsync();
            if (found != null && found != DBNull.Value)
                return Convert.ToInt32(found);
        }

        var newId = await NextIdAsync(conn, "categoria", "id_categoria", tx);
        var cleanName = mapped.Length > 30 ? mapped[..30] : mapped;
        await using var insCat = new NpgsqlCommand(
            "INSERT INTO categoria (id_categoria, nombre_categoria, descripcion, activa) VALUES (@id, @n, @d, TRUE)", conn, tx);
        insCat.Parameters.AddWithValue("id", newId);
        insCat.Parameters.AddWithValue("n", cleanName);
        insCat.Parameters.AddWithValue("d", $"Categoría {cleanName}");
        await insCat.ExecuteNonQueryAsync();
        return newId;
    }
}
