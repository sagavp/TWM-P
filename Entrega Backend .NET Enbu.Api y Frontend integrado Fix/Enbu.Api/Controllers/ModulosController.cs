using System.Collections.Concurrent;
using System.Text.Json;
using Enbu.Api.Services;
using Enbu.Api.Utils;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace Enbu.Api.Controllers;

// 1. CARRITO DE COMPRAS (/api/carrito) - BACKEND.md sección 5
[ApiController]
[Route("api/carrito")]
public class CarritoController : ControllerBase
{
    public class CartLineItem
    {
        public string Id { get; set; } = "";
        public string ProductId { get; set; } = "";
        public string Name { get; set; } = "";
        public decimal UnitPrice { get; set; }
        public int Quantity { get; set; } = 1;
        public string Color { get; set; } = "";
        public string Talla { get; set; } = "";
        public string Vendedor { get; set; } = "";
    }

    private static readonly ConcurrentDictionary<string, List<CartLineItem>> CartsByUser = new();

    private List<CartLineItem> GetUserCart(string rut) =>
        CartsByUser.GetOrAdd(rut, _ => new List<CartLineItem>());

    [HttpGet]
    public IActionResult GetCarrito()
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

            var items = GetUserCart(user.Value.Rut);
            var rawTotal = items.Sum(i => i.UnitPrice * i.Quantity);
            var (neto, iva, total) = Validators.ComputeValidTax(rawTotal);
            return Ok(ApiResponse<object>.Ok(new { items, neto, iva, total }, "Carrito obtenido."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost]
    public IActionResult AddToCarrito([FromBody] JsonElement body)
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

            var productId = body.TryGetProperty("productId", out var p1) ? p1.ToString()
                : (body.TryGetProperty("productoId", out var p2) ? p2.ToString() : "");
            if (string.IsNullOrWhiteSpace(productId))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Indica el producto"));

            var name = body.TryGetProperty("name", out var n1) ? (n1.GetString() ?? productId)
                : (body.TryGetProperty("nombre", out var n2) ? (n2.GetString() ?? productId) : productId);
            var unitPrice = body.TryGetProperty("unitPrice", out var u1) && u1.TryGetDecimal(out var d1) ? d1
                : (body.TryGetProperty("precio", out var u2) && u2.TryGetDecimal(out var d2) ? d2 : 0m);
            var quantity = body.TryGetProperty("quantity", out var q1) && q1.TryGetInt32(out var qi1) ? Math.Max(1, qi1)
                : (body.TryGetProperty("cantidad", out var q2) && q2.TryGetInt32(out var qi2) ? Math.Max(1, qi2) : 1);
            var color = body.TryGetProperty("color", out var cProp) ? (cProp.GetString() ?? "") : "";
            var talla = body.TryGetProperty("talla", out var tProp) ? (tProp.GetString() ?? "") : "";
            var vendedor = body.TryGetProperty("vendedor", out var vProp) ? (vProp.GetString() ?? "") : "";

            var items = GetUserCart(user.Value.Rut);
            if (!string.IsNullOrWhiteSpace(vendedor) && items.Any(i => !string.IsNullOrWhiteSpace(i.Vendedor) && i.Vendedor != vendedor))
                return BadRequest(ApiResponse<object?>.Fail("Solo puedes comprar a un vendedor por pedido"));

            var lineId = $"{productId}|{talla}|{color}";
            var existing = items.FirstOrDefault(i => i.Id == lineId);
            if (existing != null)
            {
                existing.Quantity += quantity;
                if (unitPrice > 0) existing.UnitPrice = unitPrice;
            }
            else
            {
                items.Add(new CartLineItem
                {
                    Id = lineId,
                    ProductId = productId,
                    Name = name,
                    UnitPrice = unitPrice,
                    Quantity = quantity,
                    Color = color,
                    Talla = talla,
                    Vendedor = vendedor,
                });
            }

            return StatusCode(StatusCodes.Status201Created, ApiResponse<List<CartLineItem>>.Ok(items, "Producto agregado al carrito."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPut("{id}")]
    public IActionResult UpdateCarritoItem(string id, [FromBody] JsonElement body)
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

            var items = GetUserCart(user.Value.Rut);
            var target = items.FirstOrDefault(i => i.Id == id || i.ProductId == id);
            if (target == null)
                return NotFound(ApiResponse<object?>.Fail("Ítem no encontrado en el carrito."));

            if (body.TryGetProperty("quantity", out var q1) && q1.TryGetInt32(out var qi1))
                target.Quantity = Math.Max(1, qi1);
            else if (body.TryGetProperty("cantidad", out var q2) && q2.TryGetInt32(out var qi2))
                target.Quantity = Math.Max(1, qi2);

            if (body.TryGetProperty("color", out var cProp) && cProp.GetString() is { } cVal)
                target.Color = cVal;

            return Ok(ApiResponse<CartLineItem>.Ok(target, "Carrito actualizado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpDelete("{id}")]
    public IActionResult RemoveCarritoItem(string id)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        var items = GetUserCart(user.Value.Rut);
        items.RemoveAll(i => i.Id == id || i.ProductId == id);
        return Ok(ApiResponse<object>.Ok(new { eliminado = true, items }, "Ítem eliminado del carrito."));
    }

    [HttpDelete]
    public IActionResult ClearCarrito()
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        CartsByUser[user.Value.Rut] = new List<CartLineItem>();
        return Ok(ApiResponse<object>.Ok(new { vaciado = true, items = Array.Empty<object>() }, "Carrito vaciado."));
    }
}

// 2. SERVICIOS (/api/servicios) - Tabla SERVICIO + PUBLICA_SERVICIO
[ApiController]
[Route("api/servicios")]
public class ServiciosController : ControllerBase
{
    private readonly DbService _db;

    public ServiciosController(DbService db) => _db = db;

    private IActionResult? CheckSellerOrAdmin()
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("No autorizado. Token JWT requerido."));
        if (!JwtHelper.IsSellerOrAdmin(user.Value))
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado. Se requiere rol de emprendedor o administrador."));
        return null;
    }

    [HttpGet]
    public async Task<IActionResult> GetServicios()
    {
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand(
                @"SELECT s.codigo_item, s.nombre, s.tarifa_base, COALESCE(s.modalidad, ''),
                         COALESCE(s.restriccion_edad, 0), s.categoria_id, c.nombre_categoria
                  FROM servicio s
                  JOIN categoria c ON c.id_categoria = s.categoria_id
                  ORDER BY s.codigo_item", conn);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                list.Add(new
                {
                    id = r.GetInt32(0),
                    nombre = r.GetString(1),
                    precio = r.GetDecimal(2),
                    modalidad = r.GetString(3),
                    restriccionEdad = r.GetInt32(4),
                    categoriaId = r.GetInt32(5),
                    categoria = r.GetString(6),
                    tipo = "servicio",
                });
            }
            return Ok(ApiResponse<List<object>>.Ok(list, "Servicios obtenidos."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetServicio(int id)
    {
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            await using var cmd = new NpgsqlCommand(
                @"SELECT s.codigo_item, s.nombre, s.tarifa_base, COALESCE(s.modalidad, ''),
                         COALESCE(s.restriccion_edad, 0), s.categoria_id, c.nombre_categoria
                  FROM servicio s
                  JOIN categoria c ON c.id_categoria = s.categoria_id
                  WHERE s.codigo_item = @id", conn);
            cmd.Parameters.AddWithValue("id", id);
            await using var r = await cmd.ExecuteReaderAsync();
            if (!await r.ReadAsync())
                return NotFound(ApiResponse<object?>.Fail("Servicio no encontrado."));

            var dto = new
            {
                id = r.GetInt32(0),
                nombre = r.GetString(1),
                precio = r.GetDecimal(2),
                modalidad = r.GetString(3),
                restriccionEdad = r.GetInt32(4),
                categoriaId = r.GetInt32(5),
                categoria = r.GetString(6),
                tipo = "servicio",
            };
            return Ok(ApiResponse<object>.Ok(dto, "Servicio encontrado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost]
    public async Task<IActionResult> CreateServicio([FromBody] JsonElement body)
    {
        if (CheckSellerOrAdmin() is { } err) return err;
        try
        {
            var nombre = body.TryGetProperty("nombre", out var nProp) ? (nProp.GetString() ?? "").Trim() : "";
            if (string.IsNullOrWhiteSpace(nombre))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa el nombre del servicio"));
            if (nombre.Length > 30) nombre = nombre[..30];

            var precio = body.TryGetProperty("precio", out var p1) && p1.TryGetDecimal(out var d1) ? d1
                : (body.TryGetProperty("precioBase", out var p2) && p2.TryGetDecimal(out var d2) ? d2 : -1m);
            if (precio < 0)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa un precio válido"));
            var modalidad = body.TryGetProperty("modalidad", out var m1) ? (m1.GetString() ?? "1 hora")
                : (body.TryGetProperty("tiempo", out var m2) ? (m2.GetString() ?? "1 hora") : "1 hora");
            if (modalidad.Length > 20) modalidad = modalidad[..20];
            var edad = body.TryGetProperty("restriccionEdad", out var re) && (re.ValueKind == JsonValueKind.True || (re.TryGetInt32(out var ei) && ei >= 18)) ? 18 : 0;
            var catRaw = body.TryGetProperty("categoriaId", out var cProp) ? cProp.ToString() : "aseo";

            await using var conn = await _db.OpenConnectionAsync();
            var catId = await DbService.ResolveCategoryIdAsync(conn, catRaw);
            var id = await DbService.NextIdAsync(conn, "servicio", "codigo_item");

            await using var cmd = new NpgsqlCommand(
                "INSERT INTO servicio (codigo_item, nombre, tarifa_base, modalidad, restriccion_edad, duracion_estimada, categoria_id) VALUES (@id, @n, @p, @m, @e, '01:00:00', @cid)", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("n", nombre);
            cmd.Parameters.AddWithValue("p", precio);
            cmd.Parameters.AddWithValue("m", modalidad);
            cmd.Parameters.AddWithValue("e", edad);
            cmd.Parameters.AddWithValue("cid", catId);
            await cmd.ExecuteNonQueryAsync();

            var created = new { id, nombre, precio, modalidad, restriccionEdad = edad, categoriaId = catId, tipo = "servicio" };
            return StatusCode(StatusCodes.Status201Created, ApiResponse<object>.Ok(created, "Servicio creado correctamente."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateServicio(int id, [FromBody] JsonElement body)
    {
        if (CheckSellerOrAdmin() is { } err) return err;
        try
        {
            var nombre = body.TryGetProperty("nombre", out var nProp) ? (nProp.GetString() ?? "").Trim() : "";
            if (string.IsNullOrWhiteSpace(nombre))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa el nombre del servicio"));
            if (nombre.Length > 30) nombre = nombre[..30];

            var precio = body.TryGetProperty("precio", out var p1) && p1.TryGetDecimal(out var d1) ? d1
                : (body.TryGetProperty("precioBase", out var p2) && p2.TryGetDecimal(out var d2) ? d2 : -1m);
            if (precio < 0)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa un precio válido"));
            var modalidad = body.TryGetProperty("modalidad", out var m1) ? (m1.GetString() ?? "1 hora") : "1 hora";
            if (modalidad.Length > 20) modalidad = modalidad[..20];
            var edad = body.TryGetProperty("restriccionEdad", out var re) && (re.ValueKind == JsonValueKind.True || (re.TryGetInt32(out var ei) && ei >= 18)) ? 18 : 0;
            var catRaw = body.TryGetProperty("categoriaId", out var cProp) ? cProp.ToString() : "aseo";

            await using var conn = await _db.OpenConnectionAsync();
            var catId = await DbService.ResolveCategoryIdAsync(conn, catRaw);
            await using var cmd = new NpgsqlCommand(
                "UPDATE servicio SET nombre = @n, tarifa_base = @p, modalidad = @m, restriccion_edad = @e, categoria_id = @cid WHERE codigo_item = @id", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("n", nombre);
            cmd.Parameters.AddWithValue("p", precio);
            cmd.Parameters.AddWithValue("m", modalidad);
            cmd.Parameters.AddWithValue("e", edad);
            cmd.Parameters.AddWithValue("cid", catId);
            var rows = await cmd.ExecuteNonQueryAsync();
            if (rows == 0)
                return NotFound(ApiResponse<object?>.Fail("Servicio no encontrado."));

            return Ok(ApiResponse<object>.Ok(new { id, nombre, precio, modalidad, restriccionEdad = edad, categoriaId = catId, tipo = "servicio" }, "Servicio actualizado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteServicio(int id)
    {
        if (CheckSellerOrAdmin() is { } err) return err;
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            foreach (var sql in new[]
            {
                "DELETE FROM aplica_servicio WHERE servicio_id = @id",
                "DELETE FROM publica_servicio WHERE servicio_id = @id",
            })
            {
                await using var c = new NpgsqlCommand(sql, conn);
                c.Parameters.AddWithValue("id", id);
                await c.ExecuteNonQueryAsync();
            }
            await using var del = new NpgsqlCommand("DELETE FROM servicio WHERE codigo_item = @id", conn);
            del.Parameters.AddWithValue("id", id);
            var rows = await del.ExecuteNonQueryAsync();
            if (rows == 0)
                return NotFound(ApiResponse<object?>.Fail("Servicio no encontrado."));
            return Ok(ApiResponse<object>.Ok(new { eliminado = true }, "Servicio eliminado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }
}

// 3. OFERTAS, DESPACHOS, DEVOLUCIONES, DIRECCIONES, REGIONES, COMUNAS, BANCOS, MEDIOS DE PAGO, INVENTARIO
[ApiController]
[Route("api")]
public class DominioController : ControllerBase
{
    private readonly DbService _db;

    public DominioController(DbService db) => _db = db;

    private IActionResult? CheckAuth(out (string Rut, string Nombre, bool Admin, string[] Roles) currentUser)
    {
        currentUser = default;
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("No autorizado. Token JWT requerido."));
        currentUser = user.Value;
        return null;
    }

    private IActionResult? CheckSellerOrAdmin()
    {
        if (CheckAuth(out var user) is { } err) return err;
        if (!JwtHelper.IsSellerOrAdmin(user))
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado. Se requiere rol de emprendedor o administrador."));
        return null;
    }

    private IActionResult? CheckAdmin()
    {
        if (CheckAuth(out var user) is { } err) return err;
        if (!user.Admin)
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado. Se requiere rol de administrador."));
        return null;
    }

    [HttpGet("ofertas")]
    public async Task<IActionResult> GetOfertas()
    {
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand(
                "SELECT id_oferta, nombre_promocion, COALESCE(porcentaje, 0), to_char(fecha_inicio, 'YYYY-MM-DD'), to_char(fecha_fin, 'YYYY-MM-DD') FROM oferta ORDER BY id_oferta DESC", conn);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                list.Add(new
                {
                    id = r.GetInt32(0),
                    nombre = r.GetString(1),
                    porcentaje = r.GetDecimal(2),
                    fechaInicio = r.GetString(3),
                    fechaFin = r.GetString(4),
                });
            }
            return Ok(ApiResponse<List<object>>.Ok(list, "Ofertas obtenidas."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost("ofertas")]
    public async Task<IActionResult> CreateOferta([FromBody] JsonElement body)
    {
        if (CheckSellerOrAdmin() is { } err) return err;
        try
        {
            var nombre = body.TryGetProperty("nombre", out var nProp) ? (nProp.GetString() ?? "").Trim() : "";
            if (string.IsNullOrWhiteSpace(nombre))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa el nombre de la oferta"));
            if (nombre.Length > 30) nombre = nombre[..30];

            var porcentaje = body.TryGetProperty("porcentaje", out var pProp) && pProp.TryGetDecimal(out var pVal) ? pVal : 10m;
            if (porcentaje <= 0 || porcentaje > 100)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "El porcentaje debe estar entre 1 y 100"));
            var inicioStr = body.TryGetProperty("fechaInicio", out var fi) ? (fi.GetString() ?? "2026-10-01") : "2026-10-01";
            var finStr = body.TryGetProperty("fechaFin", out var ff) ? (ff.GetString() ?? "2026-12-31") : "2026-12-31";
            if (!DateOnly.TryParse(inicioStr, out var dInicio) || !DateOnly.TryParse(finStr, out var dFin) || dInicio >= dFin)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "La fecha de inicio debe ser anterior a la fecha de fin"));

            await using var conn = await _db.OpenConnectionAsync();
            var id = await DbService.NextIdAsync(conn, "oferta", "id_oferta");
            await using var cmd = new NpgsqlCommand(
                "INSERT INTO oferta (id_oferta, nombre_promocion, porcentaje, fecha_inicio, fecha_fin) VALUES (@id, @n, @p, @fi, @ff)", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("n", nombre);
            cmd.Parameters.AddWithValue("p", porcentaje);
            cmd.Parameters.AddWithValue("fi", dInicio);
            cmd.Parameters.AddWithValue("ff", dFin);
            await cmd.ExecuteNonQueryAsync();

            return StatusCode(StatusCodes.Status201Created,
                ApiResponse<object>.Ok(new { id, nombre, porcentaje, fechaInicio = inicioStr, fechaFin = finStr }, "Oferta creada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpDelete("ofertas/{id:int}")]
    public async Task<IActionResult> DeleteOferta(int id)
    {
        if (CheckSellerOrAdmin() is { } err) return err;
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            foreach (var sql in new[]
            {
                "DELETE FROM aplica_producto WHERE oferta_id = @id",
                "DELETE FROM aplica_servicio WHERE oferta_id = @id",
                "DELETE FROM oferta WHERE id_oferta = @id",
            })
            {
                await using var cmd = new NpgsqlCommand(sql, conn);
                cmd.Parameters.AddWithValue("id", id);
                await cmd.ExecuteNonQueryAsync();
            }
            return Ok(ApiResponse<object>.Ok(new { eliminado = true }, "Oferta eliminada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("despachos")]
    public async Task<IActionResult> GetDespachos()
    {
        if (CheckAuth(out _) is { } err) return err;
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand(
                "SELECT numero_seguimiento, to_char(fecha_salida, 'YYYY-MM-DD'), to_char(eta, 'YYYY-MM-DD'), COALESCE(costo_envio, 0), COALESCE(empresa_transporte, 'Starken') FROM despacho ORDER BY numero_seguimiento DESC", conn);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                list.Add(new
                {
                    numero = r.GetInt32(0).ToString(),
                    fechaSalida = r.IsDBNull(1) ? "" : r.GetString(1),
                    entrega = r.IsDBNull(2) ? "" : r.GetString(2),
                    costo = r.GetDecimal(3),
                    courier = r.GetString(4),
                });
            }
            return Ok(ApiResponse<List<object>>.Ok(list, "Despachos obtenidos."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("despachos/{id:int}")]
    public async Task<IActionResult> GetDespacho(int id)
    {
        if (CheckAuth(out _) is { } err) return err;
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            await using var cmd = new NpgsqlCommand(
                "SELECT numero_seguimiento, to_char(fecha_salida, 'YYYY-MM-DD'), to_char(eta, 'YYYY-MM-DD'), COALESCE(costo_envio, 0), COALESCE(empresa_transporte, 'Starken') FROM despacho WHERE numero_seguimiento = @id", conn);
            cmd.Parameters.AddWithValue("id", id);
            await using var r = await cmd.ExecuteReaderAsync();
            if (!await r.ReadAsync())
                return NotFound(ApiResponse<object?>.Fail("Despacho no encontrado."));

            var dto = new
            {
                numero = r.GetInt32(0).ToString(),
                fechaSalida = r.IsDBNull(1) ? "" : r.GetString(1),
                entrega = r.IsDBNull(2) ? "" : r.GetString(2),
                costo = r.GetDecimal(3),
                courier = r.GetString(4),
                destino = "Santiago",
                eventos = Array.Empty<object>(),
            };
            return Ok(ApiResponse<object>.Ok(dto, "Despacho encontrado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("devoluciones")]
    public async Task<IActionResult> GetDevoluciones()
    {
        if (CheckAuth(out _) is { } err) return err;
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand(
                "SELECT id_devolucion, compra_id::text, cliente_id, COALESCE(motivo, ''), to_char(fecha_solicitud, 'YYYY-MM-DD') FROM devolucion ORDER BY id_devolucion DESC", conn);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                list.Add(new
                {
                    id = r.GetInt32(0),
                    orden = r.GetString(1),
                    clienteRut = r.GetString(2),
                    motivo = r.GetString(3),
                    fecha = r.IsDBNull(4) ? "" : r.GetString(4),
                    estado = "Solicitada",
                });
            }
            return Ok(ApiResponse<List<object>>.Ok(list, "Devoluciones obtenidas."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost("devoluciones")]
    public async Task<IActionResult> CreateDevolucion([FromBody] JsonElement body)
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

            var compraId = body.TryGetProperty("orden", out var oProp) && int.TryParse(oProp.ToString(), out var cId) ? cId : 0;
            if (compraId <= 0)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Indica una orden de compra válida"));

            var motivo = body.TryGetProperty("motivo", out var mProp) ? (mProp.GetString() ?? "").Trim() : "";
            if (string.IsNullOrWhiteSpace(motivo))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa el motivo de la devolución"));
            if (motivo.Length > 50) motivo = motivo[..50];

            await using var conn = await _db.OpenConnectionAsync();
            var id = await DbService.NextIdAsync(conn, "devolucion", "id_devolucion");
            await using var cmd = new NpgsqlCommand(
                @"INSERT INTO devolucion (id_devolucion, motivo, fecha_solicitud, cliente_id, compra_id)
                  VALUES (@id, @m, CURRENT_DATE, @r, @cid)
                  ON CONFLICT (compra_id) DO UPDATE SET motivo = EXCLUDED.motivo", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("m", motivo);
            cmd.Parameters.AddWithValue("r", user.Value.Rut);
            cmd.Parameters.AddWithValue("cid", compraId);
            await cmd.ExecuteNonQueryAsync();

            return StatusCode(StatusCodes.Status201Created,
                ApiResponse<object>.Ok(new { id, orden = compraId.ToString(), motivo, estado = "Solicitada" }, "Devolución registrada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPut("devoluciones/{id}")]
    public async Task<IActionResult> DecideDevolucion(string id, [FromBody] JsonElement body)
    {
        if (CheckSellerOrAdmin() is { } err) return err;
        if (!int.TryParse(id, out var devId))
            return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "ID de devolución inválido"));
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            await using var cmd = new NpgsqlCommand("SELECT 1 FROM devolucion WHERE id_devolucion = @id OR compra_id = @id LIMIT 1", conn);
            cmd.Parameters.AddWithValue("id", devId);
            if (await cmd.ExecuteScalarAsync() == null)
                return NotFound(ApiResponse<object?>.Fail("Devolución no encontrada."));
            var estado = body.TryGetProperty("estado", out var eProp) ? (eProp.GetString() ?? "Aprobada") : "Aprobada";
            return Ok(ApiResponse<object>.Ok(new { id, orden = id, estado }, "Estado de devolución actualizado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("direcciones")]
    public async Task<IActionResult> GetDirecciones()
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand(
                @"SELECT d.c_postal, d.calle, COALESCE(d.numero::text, ''), c.nombre, r.nombre
                  FROM direccion d
                  JOIN comuna c ON c.id_comuna = d.comuna_id
                  JOIN provincia p ON p.id_provincia = c.provincia_id
                  JOIN region r ON r.id_region = p.region_id
                  WHERE d.usuario_id = @r
                  ORDER BY d.c_postal", conn);
            cmd.Parameters.AddWithValue("r", user.Value.Rut);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                list.Add(new
                {
                    id = r.GetInt32(0),
                    calle = r.GetString(1),
                    numero = r.GetString(2),
                    comuna = r.GetString(3),
                    region = r.GetString(4),
                });
            }
            return Ok(ApiResponse<List<object>>.Ok(list, "Direcciones obtenidas."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost("direcciones")]
    public async Task<IActionResult> CreateDireccion([FromBody] JsonElement body)
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

            var calle = body.TryGetProperty("calle", out var cProp) ? (cProp.GetString() ?? "").Trim() : "";
            if (string.IsNullOrWhiteSpace(calle))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa la calle"));
            if (calle.Length > 30) calle = calle[..30];

            var numero = body.TryGetProperty("numero", out var nProp) && int.TryParse(nProp.ToString(), out var nVal) ? nVal : 0;
            if (numero < 1)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa un número válido"));

            var comuna = body.TryGetProperty("comuna", out var cmProp) ? (cmProp.GetString() ?? "Santiago") : "Santiago";
            var region = body.TryGetProperty("region", out var rgProp) ? (rgProp.GetString() ?? "Metropolitana") : "Metropolitana";

            await using var conn = await _db.OpenConnectionAsync();
            var comId = await DbService.ResolveComunaIdAsync(conn, comuna, region);
            var id = await DbService.NextIdAsync(conn, "direccion", "c_postal");
            await using var cmd = new NpgsqlCommand(
                "INSERT INTO direccion (c_postal, numero, calle, comuna_id, usuario_id) VALUES (@id, @num, @c, @cid, @r)", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("num", numero);
            cmd.Parameters.AddWithValue("c", calle);
            cmd.Parameters.AddWithValue("cid", comId);
            cmd.Parameters.AddWithValue("r", user.Value.Rut);
            await cmd.ExecuteNonQueryAsync();

            return StatusCode(StatusCodes.Status201Created,
                ApiResponse<object>.Ok(new { id, calle, numero = numero.ToString(), comuna, region }, "Dirección creada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("regiones")]
    public async Task<IActionResult> GetRegiones()
    {
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var regs = new List<(int Id, string Nombre)>();
            await using (var rCmd = new NpgsqlCommand("SELECT id_region, nombre FROM region ORDER BY id_region", conn))
            await using (var rr = await rCmd.ExecuteReaderAsync())
            {
                while (await rr.ReadAsync()) regs.Add((rr.GetInt32(0), rr.GetString(1)));
            }

            var coms = new List<(int RegionId, string Nombre)>();
            await using (var cCmd = new NpgsqlCommand("SELECT p.region_id, c.nombre FROM comuna c JOIN provincia p ON p.id_provincia = c.provincia_id ORDER BY c.nombre", conn))
            await using (var cr = await cCmd.ExecuteReaderAsync())
            {
                while (await cr.ReadAsync()) coms.Add((cr.GetInt32(0), cr.GetString(1)));
            }

            var list = regs.Select(r => new
            {
                id = r.Id,
                region = r.Nombre.StartsWith("Metropolitana", StringComparison.OrdinalIgnoreCase) ? "Metropolitana" : r.Nombre,
                comunas = coms.Where(c => c.RegionId == r.Id).Select(c => c.Nombre).ToArray(),
            }).ToList();

            return Ok(ApiResponse<object>.Ok(list, "Regiones obtenidas."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("comunas")]
    public async Task<IActionResult> GetComunas([FromQuery] string? region)
    {
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand(
                @"SELECT c.id_comuna, c.nombre, r.nombre
                  FROM comuna c
                  JOIN provincia p ON p.id_provincia = c.provincia_id
                  JOIN region r ON r.id_region = p.region_id
                  WHERE (@reg = '' OR r.nombre ILIKE (@reg || '%'))
                  ORDER BY c.nombre", conn);
            cmd.Parameters.AddWithValue("reg", (region ?? "").Trim());
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                list.Add(new { id = r.GetInt32(0), nombre = r.GetString(1), region = r.GetString(2) });
            }
            return Ok(ApiResponse<List<object>>.Ok(list, "Comunas obtenidas."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("medios-pago")]
    public async Task<IActionResult> GetMediosPago()
    {
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand("SELECT id_mediopago, nombre_medio, COALESCE(descripcion, ''), COALESCE(activo, TRUE) FROM medio_pago ORDER BY id_mediopago", conn);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                list.Add(new { id = r.GetInt32(0), nombre = r.GetString(1), descripcion = r.GetString(2), activo = r.GetBoolean(3) });
            }
            return Ok(ApiResponse<List<object>>.Ok(list, "Medios de pago obtenidos."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("bancos")]
    public async Task<IActionResult> GetBancos()
    {
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand("SELECT id_banco, nombre_banco, COALESCE(codigo_sbif, '') FROM banco ORDER BY id_banco", conn);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                list.Add(new { id = r.GetInt32(0), nombre = r.GetString(1), codigo = r.GetString(2) });
            }
            return Ok(ApiResponse<List<object>>.Ok(list, "Bancos obtenidos."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost("bancos")]
    public async Task<IActionResult> CreateBanco([FromBody] JsonElement body)
    {
        if (CheckAdmin() is { } err) return err;
        try
        {
            var nombre = body.TryGetProperty("nombre", out var nProp) ? (nProp.GetString() ?? "").Trim() : "";
            if (string.IsNullOrWhiteSpace(nombre))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa el nombre del banco"));
            if (nombre.Length > 30) nombre = nombre[..30];
            var codigo = body.TryGetProperty("codigo", out var cProp) ? (cProp.GetString() ?? "001") : "001";
            if (codigo.Length > 3) codigo = codigo[..3];

            await using var conn = await _db.OpenConnectionAsync();
            var id = await DbService.NextIdAsync(conn, "banco", "id_banco");
            await using var cmd = new NpgsqlCommand("INSERT INTO banco (id_banco, nombre_banco, codigo_sbif) VALUES (@id, @n, @c)", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("n", nombre);
            cmd.Parameters.AddWithValue("c", codigo);
            await cmd.ExecuteNonQueryAsync();

            return StatusCode(StatusCodes.Status201Created, ApiResponse<object>.Ok(new { id, nombre, codigo }, "Banco creado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("inventario")]
    public async Task<IActionResult> GetInventario()
    {
        if (CheckSellerOrAdmin() is { } err) return err;
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand("SELECT codigo_lote, COALESCE(ubicacion_pasillo, ''), to_char(expiracion, 'YYYY-MM-DD') FROM inventario ORDER BY codigo_lote DESC", conn);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                list.Add(new { id = r.GetInt32(0), pasillo = r.GetString(1), expiracion = r.IsDBNull(2) ? "" : r.GetString(2) });
            }
            return Ok(ApiResponse<List<object>>.Ok(list, "Inventario obtenido."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost("inventario")]
    public async Task<IActionResult> CreateInventario([FromBody] JsonElement body)
    {
        if (CheckSellerOrAdmin() is { } err) return err;
        try
        {
            var pasillo = body.TryGetProperty("pasillo", out var pProp) ? (pProp.GetString() ?? "Bodega Central") : "Bodega Central";
            if (pasillo.Length > 30) pasillo = pasillo[..30];
            var expStr = body.TryGetProperty("expiracion", out var eProp) ? (eProp.GetString() ?? "2028-12-31") : "2028-12-31";
            if (!DateOnly.TryParse(expStr, out var expDate)) expDate = new DateOnly(2028, 12, 31);

            await using var conn = await _db.OpenConnectionAsync();
            var id = await DbService.NextIdAsync(conn, "inventario", "codigo_lote");
            await using var cmd = new NpgsqlCommand("INSERT INTO inventario (codigo_lote, ubicacion_pasillo, expiracion) VALUES (@id, @p, @e)", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("p", pasillo);
            cmd.Parameters.AddWithValue("e", expDate);
            await cmd.ExecuteNonQueryAsync();

            return StatusCode(StatusCodes.Status201Created, ApiResponse<object>.Ok(new { id, pasillo, expiracion = expStr }, "Lote de inventario creado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }
}
