using System.Text.Json;
using System.Text.RegularExpressions;
using Enbu.Api.Data;
using Enbu.Api.DTOs;
using Enbu.Api.Services;
using Enbu.Api.Utils;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Enbu.Api.Controllers;

[ApiController]
[Route("api/categorias")]
public class CategoriasController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly DbService _db;

    public CategoriasController(AppDbContext context, DbService db)
    {
        _context = context;
        _db = db;
    }

    private IActionResult? CheckAdmin()
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("No autorizado. Token JWT requerido."));
        if (!user.Value.Admin)
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado. Se requiere rol de administrador."));
        return null;
    }

    [HttpGet]
    public async Task<IActionResult> GetCategorias()
    {
        try
        {
            var list = await _context.Categorias
                .OrderBy(c => c.Nombre)
                .Select(c => new CategoriaDto
                {
                    Id = c.Id,
                    Nombre = c.Nombre,
                    Descripcion = c.Descripcion,
                    Activa = c.Activa,
                    PadreId = c.PadreId,
                })
                .ToListAsync();
            return Ok(ApiResponse<List<CategoriaDto>>.Ok(list, "Categorías obtenidas."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetCategoria(int id)
    {
        try
        {
            var cat = await _context.Categorias.FindAsync(id);
            if (cat == null)
                return NotFound(ApiResponse<object?>.Fail("Categoría no encontrada."));
            return Ok(ApiResponse<CategoriaDto>.Ok(new CategoriaDto
            {
                Id = cat.Id,
                Nombre = cat.Nombre,
                Descripcion = cat.Descripcion,
                Activa = cat.Activa,
                PadreId = cat.PadreId,
            }, "Categoría encontrada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost]
    public async Task<IActionResult> CreateCategoria([FromBody] CategoriaCreateDto body)
    {
        if (CheckAdmin() is { } err) return err;
        try
        {
            var rawName = (body.Nombre ?? body.Label ?? "").Trim();
            if (string.IsNullOrWhiteSpace(rawName) || rawName.Length < 2)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa el nombre de la categoría"));

            var nombre = rawName.Length > 30 ? rawName[..30] : rawName;
            var desc = string.IsNullOrWhiteSpace(body.Descripcion)
                ? null
                : (body.Descripcion.Trim().Length > 50 ? body.Descripcion.Trim()[..50] : body.Descripcion.Trim());
            var activa = body.Activa ?? true;

            await using var conn = await _db.OpenConnectionAsync();
            await using (var chk = new NpgsqlCommand("SELECT 1 FROM categoria WHERE lower(nombre_categoria) = lower(@n)", conn))
            {
                chk.Parameters.AddWithValue("n", nombre);
                if (await chk.ExecuteScalarAsync() != null)
                    return Conflict(ApiResponse<object?>.Fail("La categoría ya está registrada.", "nombre: ya existe una categoría con ese nombre."));
            }

            var id = await DbService.NextIdAsync(conn, "categoria", "id_categoria");
            await using var ins = new NpgsqlCommand(
                "INSERT INTO categoria (id_categoria, nombre_categoria, descripcion, activa, categoria_padre_id) VALUES (@id, @n, @d, @a, @p)", conn);
            ins.Parameters.AddWithValue("id", id);
            ins.Parameters.AddWithValue("n", nombre);
            ins.Parameters.AddWithValue("d", (object?)desc ?? DBNull.Value);
            ins.Parameters.AddWithValue("a", activa);
            ins.Parameters.AddWithValue("p", (object?)body.PadreId ?? DBNull.Value);
            await ins.ExecuteNonQueryAsync();

            var dto = new CategoriaDto { Id = id, Nombre = nombre, Descripcion = desc, Activa = activa, PadreId = body.PadreId };
            return StatusCode(StatusCodes.Status201Created, ApiResponse<CategoriaDto>.Ok(dto, "Categoría creada correctamente."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateCategoria(int id, [FromBody] CategoriaCreateDto body)
    {
        if (CheckAdmin() is { } err) return err;
        try
        {
            var rawName = (body.Nombre ?? body.Label ?? "").Trim();
            if (string.IsNullOrWhiteSpace(rawName) || rawName.Length < 2)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa el nombre de la categoría"));

            var nombre = rawName.Length > 30 ? rawName[..30] : rawName;
            var desc = string.IsNullOrWhiteSpace(body.Descripcion)
                ? null
                : (body.Descripcion.Trim().Length > 50 ? body.Descripcion.Trim()[..50] : body.Descripcion.Trim());
            var activa = body.Activa ?? true;

            await using var conn = await _db.OpenConnectionAsync();
            await using var upd = new NpgsqlCommand(
                @"UPDATE categoria SET nombre_categoria = @n, descripcion = @d, activa = @a, categoria_padre_id = @p
                  WHERE id_categoria = @id", conn);
            upd.Parameters.AddWithValue("id", id);
            upd.Parameters.AddWithValue("n", nombre);
            upd.Parameters.AddWithValue("d", (object?)desc ?? DBNull.Value);
            upd.Parameters.AddWithValue("a", activa);
            upd.Parameters.AddWithValue("p", (object?)body.PadreId ?? DBNull.Value);
            var rows = await upd.ExecuteNonQueryAsync();
            if (rows == 0)
                return NotFound(ApiResponse<object?>.Fail("Categoría no encontrada."));

            var dto = new CategoriaDto { Id = id, Nombre = nombre, Descripcion = desc, Activa = activa, PadreId = body.PadreId };
            return Ok(ApiResponse<CategoriaDto>.Ok(dto, "Categoría actualizada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteCategoria(int id)
    {
        if (CheckAdmin() is { } err) return err;
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            await using (var chkChild = new NpgsqlCommand("SELECT 1 FROM categoria WHERE categoria_padre_id = @id LIMIT 1", conn))
            {
                chkChild.Parameters.AddWithValue("id", id);
                if (await chkChild.ExecuteScalarAsync() != null)
                    return BadRequest(ApiResponse<object?>.Fail("La categoría tiene subcategorías"));
            }
            await using (var chkUsed = new NpgsqlCommand(
                "SELECT 1 FROM producto WHERE categoria_id = @id UNION ALL SELECT 1 FROM servicio WHERE categoria_id = @id LIMIT 1", conn))
            {
                chkUsed.Parameters.AddWithValue("id", id);
                if (await chkUsed.ExecuteScalarAsync() != null)
                    return BadRequest(ApiResponse<object?>.Fail("La categoría tiene productos o servicios asociados"));
            }

            await using var del = new NpgsqlCommand("DELETE FROM categoria WHERE id_categoria = @id", conn);
            del.Parameters.AddWithValue("id", id);
            var rows = await del.ExecuteNonQueryAsync();
            if (rows == 0)
                return NotFound(ApiResponse<object?>.Fail("Categoría no encontrada."));

            return Ok(ApiResponse<object>.Ok(new { eliminado = true }, "Categoría eliminada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }
}

[ApiController]
[Route("api/productos")]
public class ProductosController : ControllerBase
{
    private readonly DbService _db;

    public ProductosController(DbService db) => _db = db;

    private IActionResult? CheckSellerOrAdmin()
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("No autorizado. Token JWT requerido."));
        if (!JwtHelper.IsSellerOrAdmin(user.Value))
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado. Se requiere rol de emprendedor o administrador."));
        return null;
    }

    private static (string? Tipo, int Id)? ParseItemId(string raw)
    {
        var m = Regex.Match(raw ?? "", @"^(producto|servicio)-(\d+)$");
        if (m.Success) return (m.Groups[1].Value, int.Parse(m.Groups[2].Value));
        if (int.TryParse(raw, out var n)) return (null, n);
        return null;
    }

    [HttpGet]
    public async Task<IActionResult> GetProductos()
    {
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();

            await using (var pCmd = new NpgsqlCommand(
                @"SELECT p.codigo_item, p.nombre, p.precio_base, p.cantidad_disponible, COALESCE(p.sku, ''),
                         p.especificaciones::text, p.categoria_id, c.nombre_categoria
                  FROM producto p
                  JOIN categoria c ON c.id_categoria = p.categoria_id
                  ORDER BY p.codigo_item", conn))
            await using (var r = await pCmd.ExecuteReaderAsync())
            {
                while (await r.ReadAsync())
                {
                    object? specs = null;
                    if (!r.IsDBNull(5))
                    {
                        try { specs = JsonSerializer.Deserialize<Dictionary<string, object>>(r.GetString(5)); } catch { }
                    }
                    list.Add(new
                    {
                        id = r.GetInt32(0),
                        nombre = r.GetString(1),
                        precio = r.GetDecimal(2),
                        stock = r.IsDBNull(3) ? 0 : r.GetInt32(3),
                        sku = r.GetString(4),
                        especificaciones = specs,
                        categoriaId = r.GetInt32(6),
                        categoria = r.GetString(7),
                        tipo = "producto",
                    });
                }
            }

            await using (var sCmd = new NpgsqlCommand(
                @"SELECT s.codigo_item, s.nombre, s.tarifa_base, COALESCE(s.restriccion_edad, 0),
                         COALESCE(s.modalidad, ''), s.categoria_id, c.nombre_categoria
                  FROM servicio s
                  JOIN categoria c ON c.id_categoria = s.categoria_id
                  ORDER BY s.codigo_item", conn))
            await using (var r = await sCmd.ExecuteReaderAsync())
            {
                while (await r.ReadAsync())
                {
                    list.Add(new
                    {
                        id = r.GetInt32(0),
                        nombre = r.GetString(1),
                        precio = r.GetDecimal(2),
                        restriccionEdad = r.GetInt32(3),
                        modalidad = r.GetString(4),
                        categoriaId = r.GetInt32(5),
                        categoria = r.GetString(6),
                        tipo = "servicio",
                    });
                }
            }

            return Ok(ApiResponse<List<object>>.Ok(list, "Productos obtenidos."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetProducto(string id)
    {
        try
        {
            var parsed = ParseItemId(id);
            if (parsed == null)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "El identificador no es válido"));

            await using var conn = await _db.OpenConnectionAsync();
            if (parsed.Value.Tipo != "servicio")
            {
                await using var pCmd = new NpgsqlCommand(
                    @"SELECT p.codigo_item, p.nombre, p.precio_base, COALESCE(p.cantidad_disponible, 0),
                             COALESCE(p.sku, ''), p.especificaciones::text, p.categoria_id, c.nombre_categoria
                      FROM producto p
                      JOIN categoria c ON c.id_categoria = p.categoria_id
                      WHERE p.codigo_item = @id", conn);
                pCmd.Parameters.AddWithValue("id", parsed.Value.Id);
                await using var r = await pCmd.ExecuteReaderAsync();
                if (await r.ReadAsync())
                {
                    object? specs = null;
                    if (!r.IsDBNull(5))
                    {
                        try { specs = JsonSerializer.Deserialize<Dictionary<string, object>>(r.GetString(5)); } catch { }
                    }
                    var item = new
                    {
                        id = r.GetInt32(0),
                        nombre = r.GetString(1),
                        precio = r.GetDecimal(2),
                        stock = r.GetInt32(3),
                        sku = r.GetString(4),
                        especificaciones = specs,
                        categoriaId = r.GetInt32(6),
                        categoria = r.GetString(7),
                        tipo = "producto",
                    };
                    return Ok(ApiResponse<object>.Ok(item, "Producto encontrado."));
                }
                if (parsed.Value.Tipo == "producto")
                    return NotFound(ApiResponse<object?>.Fail("No encontramos el producto"));
            }

            await using var sCmd = new NpgsqlCommand(
                @"SELECT s.codigo_item, s.nombre, s.tarifa_base, COALESCE(s.restriccion_edad, 0),
                         COALESCE(s.modalidad, ''), s.categoria_id, c.nombre_categoria
                  FROM servicio s
                  JOIN categoria c ON c.id_categoria = s.categoria_id
                  WHERE s.codigo_item = @id", conn);
            sCmd.Parameters.AddWithValue("id", parsed.Value.Id);
            await using var sr = await sCmd.ExecuteReaderAsync();
            if (!await sr.ReadAsync())
                return NotFound(ApiResponse<object?>.Fail("No encontramos el producto"));

            var serv = new
            {
                id = sr.GetInt32(0),
                nombre = sr.GetString(1),
                precio = sr.GetDecimal(2),
                restriccionEdad = sr.GetInt32(3),
                modalidad = sr.GetString(4),
                categoriaId = sr.GetInt32(5),
                categoria = sr.GetString(6),
                tipo = "servicio",
            };
            return Ok(ApiResponse<object>.Ok(serv, "Servicio encontrado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost]
    public async Task<IActionResult> CreateProducto([FromBody] JsonElement body)
    {
        if (CheckSellerOrAdmin() is { } err) return err;
        try
        {
            var nombre = body.TryGetProperty("nombre", out var nProp) ? (nProp.GetString() ?? "").Trim() : "";
            if (string.IsNullOrWhiteSpace(nombre))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa el nombre del producto"));
            if (nombre.Length > 30) nombre = nombre[..30];

            decimal precio = 0;
            if (body.TryGetProperty("precio", out var p1) && p1.TryGetDecimal(out var d1)) precio = d1;
            else if (body.TryGetProperty("precioBase", out var p2) && p2.TryGetDecimal(out var d2)) precio = d2;
            if (precio < 0)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa un precio válido"));

            var stock = body.TryGetProperty("stock", out var st) && st.TryGetInt32(out var stVal) ? stVal : 0;
            if (stock < 0)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa un stock válido"));

            var catRaw = body.TryGetProperty("categoriaId", out var cProp) ? cProp.ToString() : "computacion";
            var sku = body.TryGetProperty("sku", out var skProp) ? (skProp.GetString() ?? "") : "";

            await using var conn = await _db.OpenConnectionAsync();
            var catId = await DbService.ResolveCategoryIdAsync(conn, catRaw);
            var id = await DbService.NextIdAsync(conn, "producto", "codigo_item");

            await using var cmd = new NpgsqlCommand(
                @"INSERT INTO producto (codigo_item, nombre, estado_uso, precio_base, sku, cantidad_disponible, categoria_id)
                  VALUES (@id, @n, TRUE, @p, @sku, @st, @cid)", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("n", nombre);
            cmd.Parameters.AddWithValue("p", precio);
            cmd.Parameters.AddWithValue("sku", sku);
            cmd.Parameters.AddWithValue("st", stock);
            cmd.Parameters.AddWithValue("cid", catId);
            await cmd.ExecuteNonQueryAsync();

            var created = new { id, nombre, precio, stock, sku, categoriaId = catId, tipo = "producto" };
            return StatusCode(StatusCodes.Status201Created, ApiResponse<object>.Ok(created, "Producto creado correctamente."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateProducto(string id, [FromBody] JsonElement body)
    {
        if (CheckSellerOrAdmin() is { } err) return err;
        try
        {
            var parsed = ParseItemId(id);
            if (parsed == null)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "El identificador no es válido"));

            var nombre = body.TryGetProperty("nombre", out var nProp) ? (nProp.GetString() ?? "").Trim() : "";
            if (string.IsNullOrWhiteSpace(nombre))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa el nombre del producto"));
            if (nombre.Length > 30) nombre = nombre[..30];

            decimal precio = -1m;
            if (body.TryGetProperty("precio", out var p1) && p1.TryGetDecimal(out var d1)) precio = d1;
            else if (body.TryGetProperty("precioBase", out var p2) && p2.TryGetDecimal(out var d2)) precio = d2;
            if (precio < 0)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa un precio válido"));

            var stock = body.TryGetProperty("stock", out var st) && st.TryGetInt32(out var stVal) ? stVal : 0;
            if (stock < 0)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa un stock válido"));
            var catRaw = body.TryGetProperty("categoriaId", out var cProp) ? cProp.ToString() : "computacion";
            var sku = body.TryGetProperty("sku", out var skProp) ? (skProp.GetString() ?? "") : "";

            await using var conn = await _db.OpenConnectionAsync();
            var catId = await DbService.ResolveCategoryIdAsync(conn, catRaw);

            await using var cmd = new NpgsqlCommand(
                @"UPDATE producto SET nombre = @n, precio_base = @p, cantidad_disponible = @st, sku = @sku, categoria_id = @cid
                  WHERE codigo_item = @id", conn);
            cmd.Parameters.AddWithValue("id", parsed.Value.Id);
            cmd.Parameters.AddWithValue("n", nombre);
            cmd.Parameters.AddWithValue("p", precio);
            cmd.Parameters.AddWithValue("st", stock);
            cmd.Parameters.AddWithValue("sku", sku);
            cmd.Parameters.AddWithValue("cid", catId);
            var rows = await cmd.ExecuteNonQueryAsync();
            if (rows == 0)
                return NotFound(ApiResponse<object?>.Fail("No encontramos el producto"));

            var updated = new { id = parsed.Value.Id, nombre, precio, stock, sku, categoriaId = catId, tipo = "producto" };
            return Ok(ApiResponse<object>.Ok(updated, "Producto actualizado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteProducto(string id)
    {
        if (CheckSellerOrAdmin() is { } err) return err;
        try
        {
            var parsed = ParseItemId(id);
            if (parsed == null)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "El identificador no es válido"));

            await using var conn = await _db.OpenConnectionAsync();
            await using var tx = await conn.BeginTransactionAsync();
            foreach (var sql in new[]
            {
                "DELETE FROM aplica_producto WHERE producto_id = @id",
                "DELETE FROM publica_producto WHERE producto_id = @id",
            })
            {
                await using var c = new NpgsqlCommand(sql, conn, tx);
                c.Parameters.AddWithValue("id", parsed.Value.Id);
                await c.ExecuteNonQueryAsync();
            }

            await using var del = new NpgsqlCommand("DELETE FROM producto WHERE codigo_item = @id", conn, tx);
            del.Parameters.AddWithValue("id", parsed.Value.Id);
            var rows = await del.ExecuteNonQueryAsync();
            if (rows == 0)
            {
                await tx.RollbackAsync();
                return NotFound(ApiResponse<object?>.Fail("No encontramos el producto"));
            }

            await tx.CommitAsync();
            return Ok(ApiResponse<object>.Ok(new { eliminado = true }, "Producto eliminado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }
}
