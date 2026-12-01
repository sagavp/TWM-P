using System.Text.Json;
using System.Text.RegularExpressions;
using Enbu.Api.Services;
using Enbu.Api.Utils;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using NpgsqlTypes;

namespace Enbu.Api.Controllers;

[ApiController]
[Route("api/empresas")]
public class EmpresasController : ControllerBase
{
    private readonly DbService _db;

    public EmpresasController(DbService db) => _db = db;

    [HttpGet("me")]
    public async Task<IActionResult> GetMe()
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));
            if (!JwtHelper.IsSellerOrAdmin(user.Value))
                return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado. Se requiere rol de emprendedor."));

            await using var conn = await _db.OpenConnectionAsync();
            await using var cmd = new NpgsqlCommand(
                @"SELECT e.rut_empresa, e.razon_social, COALESCE(e.giro, ''), COALESCE(e.sitio_web, ''),
                         COALESCE(d.calle, ''), COALESCE(c.email, ''), COALESCE(e.telefono_id, 0)
                  FROM representa r
                  JOIN empresa e ON e.rut_empresa = r.empresa_id
                  LEFT JOIN direccion d ON d.c_postal = e.direccion_id
                  LEFT JOIN correo c ON c.usuario_id = r.emprendedor_id
                  WHERE r.emprendedor_id = @r
                  LIMIT 1", conn);
            cmd.Parameters.AddWithValue("r", user.Value.Rut);
            await using var reader = await cmd.ExecuteReaderAsync();
            if (!await reader.ReadAsync())
                return Ok(ApiResponse<object?>.Ok(null, "Sin empresa asociada."));

            var giro = reader.GetString(2).ToLowerInvariant();
            var tipos = new List<string>();
            if (giro.Contains("productos")) tipos.Add("productos");
            if (giro.Contains("servicios")) tipos.Add("servicios");
            var telId = reader.GetInt32(6);

            var data = new
            {
                rutEmpresa = reader.GetString(0),
                nombreEmpresa = reader.GetString(1),
                sitioWeb = reader.GetString(3),
                direccion = reader.GetString(4),
                correo = reader.GetString(5),
                telefonos = telId > 0 ? new[] { telId.ToString() } : Array.Empty<string>(),
                tipoNegocio = tipos,
            };
            return Ok(ApiResponse<object>.Ok(data, "Empresa obtenida."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost]
    public async Task<IActionResult> CreateEmpresa([FromBody] JsonElement body)
    {
        try
        {
            var emp = body.TryGetProperty("emprendedor", out var eObj) && eObj.ValueKind == JsonValueKind.Object ? eObj : body;
            var runRaw = emp.TryGetProperty("run", out var rProp) ? rProp.GetString() : null;
            if (!Validators.ValidateRut(runRaw, out var run, out var runErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", runErr));

            var empNomRaw = emp.TryGetProperty("nombre", out var nProp) ? nProp.GetString() : "";
            if (!Validators.ValidateName(empNomRaw, "nombre del emprendedor", out var nombreEmp, out var empNomErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", empNomErr));

            var correoEmp = emp.TryGetProperty("correo", out var cProp) ? cProp.GetString() : "";
            if (!Validators.ValidateEmail(correoEmp, out var correoPersona, out var mailErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", mailErr));

            var telEmp = emp.TryGetProperty("telefono", out var tProp) ? tProp.GetString() : "";
            if (!Validators.ValidatePhone(telEmp, out var telefonoPersona, out var telErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", telErr));

            var rutEmpRaw = body.TryGetProperty("rutEmpresa", out var reProp) ? reProp.GetString() : "";
            if (!Validators.ValidateRut(rutEmpRaw, out var rutEmpresa, out var reErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", reErr));

            var razonRaw = body.TryGetProperty("nombreEmpresa", out var neProp) ? neProp.GetString() : "";
            if (!Validators.ValidateCompanyName(razonRaw, out var razon, out var razErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", razErr));

            var sitioRaw = body.TryGetProperty("sitioWeb", out var swProp) ? swProp.GetString() : "";
            if (!Validators.ValidateUrl(sitioRaw, out var sitio, out var swErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", swErr));

            var tipos = new List<string>();
            if (body.TryGetProperty("tipoNegocio", out var tnProp) && tnProp.ValueKind == JsonValueKind.Array)
            {
                foreach (var el in tnProp.EnumerateArray())
                    if (el.GetString() is { } s && !string.IsNullOrWhiteSpace(s)) tipos.Add(s);
            }
            if (tipos.Count == 0)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Elige al menos un tipo de negocio"));

            var phones = new List<int>();
            if (body.TryGetProperty("telefonos", out var phProp) && phProp.ValueKind == JsonValueKind.Array)
            {
                foreach (var el in phProp.EnumerateArray())
                {
                    if (Validators.ValidatePhone(el.ToString(), out var pn, out var pErr))
                        phones.Add(pn);
                    else
                        return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", pErr));
                }
            }
            if (phones.Count == 0)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa el teléfono de la empresa"));

            var pass = body.TryGetProperty("password", out var pwProp) ? (pwProp.GetString() ?? "") : "";
            if (!Validators.ValidatePassword(pass, out var pwErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", pwErr));

            var calle = body.TryGetProperty("direccion", out var dProp) && !string.IsNullOrWhiteSpace(dProp.GetString())
                ? dProp.GetString()!.Trim()
                : (emp.TryGetProperty("direccion", out var edProp) ? (edProp.GetString() ?? "Local") : "Local");
            if (calle.Length > 30) calle = calle[..30];

            await using var conn = await _db.OpenConnectionAsync();
            await using (var chkEmp = new NpgsqlCommand("SELECT 1 FROM empresa WHERE rut_empresa = @r", conn))
            {
                chkEmp.Parameters.AddWithValue("r", rutEmpresa);
                if (await chkEmp.ExecuteScalarAsync() != null)
                    return Conflict(ApiResponse<object?>.Fail("Esa empresa ya está registrada", "rutEmpresa: ya existe una empresa con ese RUT."));
            }

            var comunaRef = await DbService.ResolveComunaIdAsync(conn, "Santiago", "Metropolitana");
            var postal = await DbService.NextIdAsync(conn, "direccion", "c_postal");
            var clave = BCrypt.Net.BCrypt.HashPassword(pass, 10);
            var giro = string.Join(" ", tipos);
            if (giro.Length > 30) giro = giro[..30];

            await using var tx = await conn.BeginTransactionAsync();
            await using (var insU = new NpgsqlCommand(
                @"INSERT INTO usuario (rut, nombres, apellidos, ""contraseña"", fecha_nacimiento, fecha_inicio_actividades)
                  VALUES (@r, @n, @n, @c, '1990-01-15', CURRENT_DATE)
                  ON CONFLICT (rut) DO NOTHING", conn, tx))
            {
                insU.Parameters.AddWithValue("r", run);
                insU.Parameters.AddWithValue("n", nombreEmp);
                insU.Parameters.AddWithValue("c", clave);
                await insU.ExecuteNonQueryAsync();
            }

            await using (var insCli = new NpgsqlCommand("INSERT INTO cliente (id_usuario) VALUES (@r) ON CONFLICT DO NOTHING", conn, tx))
            {
                insCli.Parameters.AddWithValue("r", run);
                await insCli.ExecuteNonQueryAsync();
            }
            await using (var insEmpRole = new NpgsqlCommand("INSERT INTO emprendedor (id_usuario) VALUES (@r) ON CONFLICT DO NOTHING", conn, tx))
            {
                insEmpRole.Parameters.AddWithValue("r", run);
                await insEmpRole.ExecuteNonQueryAsync();
            }

            await using (var insMail = new NpgsqlCommand("INSERT INTO correo (email, usuario_id) VALUES (@e, @r) ON CONFLICT DO NOTHING", conn, tx))
            {
                insMail.Parameters.AddWithValue("e", correoPersona);
                insMail.Parameters.AddWithValue("r", run);
                await insMail.ExecuteNonQueryAsync();
            }

            foreach (var num in new[] { telefonoPersona }.Concat(phones).Distinct())
            {
                await using var insTel = new NpgsqlCommand("INSERT INTO telefono (numero, codigo_pais, usuario_id) VALUES (@t, '+56', @r) ON CONFLICT DO NOTHING", conn, tx);
                insTel.Parameters.AddWithValue("t", num);
                insTel.Parameters.AddWithValue("r", run);
                await insTel.ExecuteNonQueryAsync();
            }

            await using (var insDir = new NpgsqlCommand("INSERT INTO direccion (c_postal, numero, calle, comuna_id, usuario_id) VALUES (@p, 1, @c, @cid, @r)", conn, tx))
            {
                insDir.Parameters.AddWithValue("p", postal);
                insDir.Parameters.AddWithValue("c", calle);
                insDir.Parameters.AddWithValue("cid", comunaRef);
                insDir.Parameters.AddWithValue("r", run);
                await insDir.ExecuteNonQueryAsync();
            }

            await using (var insEmp = new NpgsqlCommand(
                "INSERT INTO empresa (rut_empresa, razon_social, giro, sitio_web, telefono_id, direccion_id) VALUES (@re, @rz, @g, @sw, @tel, @dir)", conn, tx))
            {
                insEmp.Parameters.AddWithValue("re", rutEmpresa);
                insEmp.Parameters.AddWithValue("rz", razon);
                insEmp.Parameters.AddWithValue("g", giro);
                insEmp.Parameters.AddWithValue("sw", string.IsNullOrWhiteSpace(sitio) ? DBNull.Value : sitio);
                insEmp.Parameters.AddWithValue("tel", phones[0]);
                insEmp.Parameters.AddWithValue("dir", postal);
                await insEmp.ExecuteNonQueryAsync();
            }

            await using (var insRep = new NpgsqlCommand("INSERT INTO representa (emprendedor_id, empresa_id) VALUES (@run, @re) ON CONFLICT DO NOTHING", conn, tx))
            {
                insRep.Parameters.AddWithValue("run", run);
                insRep.Parameters.AddWithValue("re", rutEmpresa);
                await insRep.ExecuteNonQueryAsync();
            }

            await tx.CommitAsync();
            return StatusCode(StatusCodes.Status201Created,
                ApiResponse<object>.Ok(new { rutEmpresa, razonSocial = razon }, "Empresa registrada con éxito."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPut("me")]
    public async Task<IActionResult> UpdateMe([FromBody] JsonElement body)
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));
            if (!JwtHelper.IsSellerOrAdmin(user.Value))
                return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Solo cuentas de emprendedor pueden editar el perfil de empresa"));

            var razonRaw = body.TryGetProperty("nombreEmpresa", out var neProp) ? neProp.GetString() : "";
            if (!Validators.ValidateCompanyName(razonRaw, out var razon, out var razErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", razErr));

            var sitioRaw = body.TryGetProperty("sitioWeb", out var swProp) ? swProp.GetString() : "";
            if (!Validators.ValidateUrl(sitioRaw, out var sitio, out var swErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", swErr));

            var dirRaw = body.TryGetProperty("direccion", out var dProp) ? (dProp.GetString() ?? "").Trim() : "";
            if (!string.IsNullOrWhiteSpace(dirRaw) && !Validators.ValidateStreet(dirRaw, out _, out var dirErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", dirErr));

            var tipos = new List<string>();
            if (body.TryGetProperty("tipoNegocio", out var tnProp) && tnProp.ValueKind == JsonValueKind.Array)
            {
                foreach (var el in tnProp.EnumerateArray())
                    if (el.GetString() is { } s && !string.IsNullOrWhiteSpace(s)) tipos.Add(s);
            }
            if (tipos.Count == 0)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Elige al menos un tipo de negocio"));

            var giro = string.Join(" ", tipos);
            if (giro.Length > 30) giro = giro[..30];

            await using var conn = await _db.OpenConnectionAsync();
            string? rutEmp = null;
            int? dirId = null;
            await using (var findCmd = new NpgsqlCommand(
                @"SELECT e.rut_empresa, e.direccion_id
                  FROM representa r
                  JOIN empresa e ON e.rut_empresa = r.empresa_id
                  WHERE r.emprendedor_id = @r
                  LIMIT 1", conn))
            {
                findCmd.Parameters.AddWithValue("r", user.Value.Rut);
                await using var reader = await findCmd.ExecuteReaderAsync();
                if (await reader.ReadAsync())
                {
                    rutEmp = reader.GetString(0);
                    dirId = reader.IsDBNull(1) ? null : reader.GetInt32(1);
                }
            }

            if (rutEmp == null)
            {
                await using var tx = await conn.BeginTransactionAsync();
                await using (var insEmpRole = new NpgsqlCommand("INSERT INTO emprendedor (id_usuario) VALUES (@r) ON CONFLICT DO NOTHING", conn, tx))
                {
                    insEmpRole.Parameters.AddWithValue("r", user.Value.Rut);
                    await insEmpRole.ExecuteNonQueryAsync();
                }

                int? telId = null;
                await using (var telCmd = new NpgsqlCommand("SELECT numero FROM telefono WHERE usuario_id = @r LIMIT 1", conn, tx))
                {
                    telCmd.Parameters.AddWithValue("r", user.Value.Rut);
                    var tObj = await telCmd.ExecuteScalarAsync();
                    if (tObj != null && tObj != DBNull.Value) telId = Convert.ToInt32(tObj);
                }
                if (!telId.HasValue)
                {
                    await using var maxTelCmd = new NpgsqlCommand("SELECT GREATEST(COALESCE(MAX(numero), 900000000) + 1, 900000001) FROM telefono", conn, tx);
                    telId = Convert.ToInt32(await maxTelCmd.ExecuteScalarAsync());
                    await using var insTel = new NpgsqlCommand("INSERT INTO telefono (numero, codigo_pais, usuario_id) VALUES (@t, '+56', @r) ON CONFLICT DO NOTHING", conn, tx);
                    insTel.Parameters.AddWithValue("t", telId.Value);
                    insTel.Parameters.AddWithValue("r", user.Value.Rut);
                    await insTel.ExecuteNonQueryAsync();
                }

                var comunaRef = await DbService.ResolveComunaIdAsync(conn, "Santiago", "Metropolitana");
                var postal = await DbService.NextIdAsync(conn, "direccion", "c_postal", tx);
                var cleanDir = string.IsNullOrWhiteSpace(dirRaw) ? "Av Providencia" : (dirRaw.Length > 30 ? dirRaw[..30] : dirRaw);
                await using (var insDir = new NpgsqlCommand("INSERT INTO direccion (c_postal, numero, calle, comuna_id, usuario_id) VALUES (@p, 1, @c, @cid, @r)", conn, tx))
                {
                    insDir.Parameters.AddWithValue("p", postal);
                    insDir.Parameters.AddWithValue("c", cleanDir);
                    insDir.Parameters.AddWithValue("cid", comunaRef);
                    insDir.Parameters.AddWithValue("r", user.Value.Rut);
                    await insDir.ExecuteNonQueryAsync();
                }

                rutEmp = user.Value.Rut;
                await using (var chkRutEmp = new NpgsqlCommand("SELECT 1 FROM empresa WHERE rut_empresa = @re", conn, tx))
                {
                    chkRutEmp.Parameters.AddWithValue("re", rutEmp);
                    if (await chkRutEmp.ExecuteScalarAsync() != null)
                        rutEmp = $"76.{postal % 1000:D3}.000-K";
                }

                await using (var insEmp = new NpgsqlCommand(
                    "INSERT INTO empresa (rut_empresa, razon_social, giro, sitio_web, telefono_id, direccion_id) VALUES (@re, @rz, @g, @sw, @tel, @dir)", conn, tx))
                {
                    insEmp.Parameters.AddWithValue("re", rutEmp);
                    insEmp.Parameters.AddWithValue("rz", razon);
                    insEmp.Parameters.AddWithValue("g", giro);
                    insEmp.Parameters.AddWithValue("sw", string.IsNullOrWhiteSpace(sitio) ? DBNull.Value : sitio);
                    insEmp.Parameters.AddWithValue("tel", telId.Value);
                    insEmp.Parameters.AddWithValue("dir", postal);
                    await insEmp.ExecuteNonQueryAsync();
                }

                await using (var insRep = new NpgsqlCommand("INSERT INTO representa (emprendedor_id, empresa_id) VALUES (@run, @re) ON CONFLICT DO NOTHING", conn, tx))
                {
                    insRep.Parameters.AddWithValue("run", user.Value.Rut);
                    insRep.Parameters.AddWithValue("re", rutEmp);
                    await insRep.ExecuteNonQueryAsync();
                }

                await tx.CommitAsync();
                return Ok(ApiResponse<object>.Ok(
                    new { rutEmpresa = rutEmp, nombreEmpresa = razon, sitioWeb = sitio, direccion = dirRaw, tipoNegocio = tipos },
                    "Empresa registrada y actualizada."));
            }

            await using (var updEmp = new NpgsqlCommand(
                "UPDATE empresa SET razon_social = @rz, giro = @g, sitio_web = @sw WHERE rut_empresa = @re", conn))
            {
                updEmp.Parameters.AddWithValue("rz", razon);
                updEmp.Parameters.AddWithValue("g", giro);
                updEmp.Parameters.AddWithValue("sw", string.IsNullOrWhiteSpace(sitio) ? DBNull.Value : sitio);
                updEmp.Parameters.AddWithValue("re", rutEmp);
                await updEmp.ExecuteNonQueryAsync();
            }

            if (!string.IsNullOrWhiteSpace(dirRaw) && dirId.HasValue)
            {
                var cleanCalle = dirRaw.Length > 30 ? dirRaw[..30] : dirRaw;
                await using var updDir = new NpgsqlCommand("UPDATE direccion SET calle = @c WHERE c_postal = @id", conn);
                updDir.Parameters.AddWithValue("c", cleanCalle);
                updDir.Parameters.AddWithValue("id", dirId.Value);
                await updDir.ExecuteNonQueryAsync();
            }

            return Ok(ApiResponse<object>.Ok(
                new { rutEmpresa = rutEmp, nombreEmpresa = razon, sitioWeb = sitio, direccion = dirRaw, tipoNegocio = tipos },
                "Empresa actualizada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }
}

[ApiController]
[Route("api/publicaciones")]
public class PublicacionesController : ControllerBase
{
    private readonly DbService _db;

    public PublicacionesController(DbService db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> GetPublicaciones()
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));
            if (!JwtHelper.IsSellerOrAdmin(user.Value))
                return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado. Se requiere rol de emprendedor."));

            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();

            await using (var pCmd = new NpgsqlCommand(
                @"SELECT p.codigo_item, p.nombre, p.categoria_id,
                         CASE WHEN p.estado_uso IS FALSE THEN 'Pausado' ELSE 'Publicado' END,
                         p.precio_base, COALESCE(p.sku, ''), COALESCE(p.cantidad_disponible, 0), p.especificaciones::text
                  FROM publica_producto pp
                  JOIN producto p ON p.codigo_item = pp.producto_id
                  WHERE pp.emprendedor_id = @r
                  ORDER BY p.codigo_item", conn))
            {
                pCmd.Parameters.AddWithValue("r", user.Value.Rut);
                await using var r = await pCmd.ExecuteReaderAsync();
                while (await r.ReadAsync())
                {
                    var specs = new Dictionary<string, string>();
                    if (!r.IsDBNull(7))
                    {
                        try { specs = JsonSerializer.Deserialize<Dictionary<string, string>>(r.GetString(7)) ?? new(); } catch { }
                    }
                    list.Add(new
                    {
                        id = r.GetInt32(0),
                        tipo = "producto",
                        nombre = r.GetString(1),
                        categoriaId = specs.TryGetValue("categoriaSlug", out var slug) && !string.IsNullOrWhiteSpace(slug) ? slug : r.GetInt32(2).ToString(),
                        estado = r.GetString(3),
                        precioBase = r.GetDecimal(4),
                        sku = r.GetString(5),
                        stock = r.GetInt32(6),
                        tamano = specs.GetValueOrDefault("tamano", ""),
                        peso = specs.GetValueOrDefault("peso", ""),
                        color = specs.GetValueOrDefault("color", ""),
                        material = specs.GetValueOrDefault("material", ""),
                        precioOferta = specs.GetValueOrDefault("precioOferta", ""),
                        ofertaInicio = specs.GetValueOrDefault("ofertaInicio", ""),
                        ofertaFin = specs.GetValueOrDefault("ofertaFin", ""),
                        restriccionEdad = false,
                        tiempo = "",
                    });
                }
            }

            await using (var sCmd = new NpgsqlCommand(
                @"SELECT s.codigo_item, s.nombre, s.categoria_id, s.tarifa_base, COALESCE(s.restriccion_edad, 0), COALESCE(s.modalidad, '')
                  FROM publica_servicio ps
                  JOIN servicio s ON s.codigo_item = ps.servicio_id
                  WHERE ps.emprendedor_id = @r
                  ORDER BY s.codigo_item", conn))
            {
                sCmd.Parameters.AddWithValue("r", user.Value.Rut);
                await using var r = await sCmd.ExecuteReaderAsync();
                while (await r.ReadAsync())
                {
                    list.Add(new
                    {
                        id = r.GetInt32(0),
                        tipo = "servicio",
                        nombre = r.GetString(1),
                        categoriaId = r.GetInt32(2).ToString(),
                        estado = "Publicado",
                        precioBase = r.GetDecimal(3),
                        sku = "",
                        restriccionEdad = r.GetInt32(4) >= 18,
                        tiempo = r.GetString(5),
                        stock = "",
                        tamano = "",
                        peso = "",
                        color = "",
                        material = "",
                        precioOferta = "",
                        ofertaInicio = "",
                        ofertaFin = "",
                    });
                }
            }

            return Ok(ApiResponse<List<object>>.Ok(list, "Publicaciones obtenidas."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost]
    public Task<IActionResult> CreatePublicacion([FromBody] JsonElement body) => SavePublicacionAsync(null, body);

    [HttpPut("{id:int}")]
    public Task<IActionResult> UpdatePublicacion(int id, [FromBody] JsonElement body) => SavePublicacionAsync(id, body);

    private async Task<IActionResult> SavePublicacionAsync(int? id, JsonElement body)
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));
            if (!JwtHelper.IsSellerOrAdmin(user.Value))
                return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado. Se requiere rol de emprendedor."));

            var tipo = body.TryGetProperty("tipo", out var tProp) && tProp.GetString() == "servicio" ? "servicio" : "producto";
            var nombre = body.TryGetProperty("nombre", out var nProp) ? (nProp.GetString() ?? "").Trim() : "";
            if (string.IsNullOrWhiteSpace(nombre))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa el nombre"));
            if (nombre.Length > 30) nombre = nombre[..30];

            var precio = body.TryGetProperty("precioBase", out var pProp) && pProp.TryGetDecimal(out var dVal) ? dVal : -1m;
            if (precio < 0)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa un precio válido"));

            var catRaw = body.TryGetProperty("categoriaId", out var cProp) ? cProp.ToString() : "computacion";
            var estado = body.TryGetProperty("estado", out var eProp) && eProp.GetString() == "Pausado" ? "Pausado" : "Publicado";

            await using var conn = await _db.OpenConnectionAsync();
            if (id.HasValue && !user.Value.Admin)
            {
                var ownerSql = tipo == "servicio"
                    ? "SELECT 1 FROM publica_servicio WHERE servicio_id = @id AND emprendedor_id = @r LIMIT 1"
                    : "SELECT 1 FROM publica_producto WHERE producto_id = @id AND emprendedor_id = @r LIMIT 1";
                await using var ownCmd = new NpgsqlCommand(ownerSql, conn);
                ownCmd.Parameters.AddWithValue("id", id.Value);
                ownCmd.Parameters.AddWithValue("r", user.Value.Rut);
                if (await ownCmd.ExecuteScalarAsync() == null)
                    return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("No tienes permiso para modificar esta publicación."));
            }
            var catId = await DbService.ResolveCategoryIdAsync(conn, catRaw);
            var itemId = id ?? await DbService.NextIdAsync(conn, tipo == "servicio" ? "servicio" : "producto", "codigo_item");

            await using var tx = await conn.BeginTransactionAsync();
            await using (var insEmp = new NpgsqlCommand("INSERT INTO emprendedor (id_usuario) VALUES (@r) ON CONFLICT DO NOTHING", conn, tx))
            {
                insEmp.Parameters.AddWithValue("r", user.Value.Rut);
                await insEmp.ExecuteNonQueryAsync();
            }

            if (tipo == "servicio")
            {
                var edad = body.TryGetProperty("restriccionEdad", out var re) && re.ValueKind == JsonValueKind.True ? 18 : 0;
                var tiempo = body.TryGetProperty("tiempo", out var tm) ? (tm.GetString() ?? "1 hora") : "1 hora";
                if (tiempo.Length > 20) tiempo = tiempo[..20];

                if (id.HasValue)
                {
                    await using var upd = new NpgsqlCommand(
                        "UPDATE servicio SET nombre = @n, tarifa_base = @p, modalidad = @m, restriccion_edad = @e, categoria_id = @cid WHERE codigo_item = @id", conn, tx);
                    upd.Parameters.AddWithValue("id", itemId);
                    upd.Parameters.AddWithValue("n", nombre);
                    upd.Parameters.AddWithValue("p", precio);
                    upd.Parameters.AddWithValue("m", tiempo);
                    upd.Parameters.AddWithValue("e", edad);
                    upd.Parameters.AddWithValue("cid", catId);
                    await upd.ExecuteNonQueryAsync();
                }
                else
                {
                    await using var ins = new NpgsqlCommand(
                        "INSERT INTO servicio (codigo_item, nombre, tarifa_base, modalidad, restriccion_edad, duracion_estimada, categoria_id) VALUES (@id, @n, @p, @m, @e, '01:00:00', @cid)", conn, tx);
                    ins.Parameters.AddWithValue("id", itemId);
                    ins.Parameters.AddWithValue("n", nombre);
                    ins.Parameters.AddWithValue("p", precio);
                    ins.Parameters.AddWithValue("m", tiempo);
                    ins.Parameters.AddWithValue("e", edad);
                    ins.Parameters.AddWithValue("cid", catId);
                    await ins.ExecuteNonQueryAsync();

                    await using var pub = new NpgsqlCommand("INSERT INTO publica_servicio (emprendedor_id, servicio_id) VALUES (@r, @id) ON CONFLICT DO NOTHING", conn, tx);
                    pub.Parameters.AddWithValue("r", user.Value.Rut);
                    pub.Parameters.AddWithValue("id", itemId);
                    await pub.ExecuteNonQueryAsync();
                }
            }
            else
            {
                var stock = body.TryGetProperty("stock", out var st) && int.TryParse(st.ToString(), out var stVal) ? stVal : 0;
                var sku = body.TryGetProperty("sku", out var sk) ? (sk.GetString() ?? "") : "";
                if (sku.Length > 40) sku = sku[..40];

                var specsJson = JsonSerializer.Serialize(new Dictionary<string, string>
                {
                    ["categoriaSlug"] = catRaw,
                    ["tamano"] = body.TryGetProperty("tamano", out var v1) ? v1.ToString() : "",
                    ["peso"] = body.TryGetProperty("peso", out var v2) ? v2.ToString() : "",
                    ["color"] = body.TryGetProperty("color", out var v3) ? v3.ToString() : "",
                    ["material"] = body.TryGetProperty("material", out var v4) ? v4.ToString() : "",
                    ["precioOferta"] = body.TryGetProperty("precioOferta", out var v5) ? v5.ToString() : "",
                    ["ofertaInicio"] = body.TryGetProperty("ofertaInicio", out var v6) ? v6.ToString() : "",
                    ["ofertaFin"] = body.TryGetProperty("ofertaFin", out var v7) ? v7.ToString() : "",
                });

                if (id.HasValue)
                {
                    await using var upd = new NpgsqlCommand(
                        @"UPDATE producto SET nombre = @n, estado_uso = @eu, precio_base = @p, sku = @sku, especificaciones = @sp::json, cantidad_disponible = @st, categoria_id = @cid
                          WHERE codigo_item = @id", conn, tx);
                    upd.Parameters.AddWithValue("id", itemId);
                    upd.Parameters.AddWithValue("n", nombre);
                    upd.Parameters.AddWithValue("eu", estado != "Pausado");
                    upd.Parameters.AddWithValue("p", precio);
                    upd.Parameters.AddWithValue("sku", sku);
                    upd.Parameters.AddWithValue("sp", specsJson);
                    upd.Parameters.AddWithValue("st", stock);
                    upd.Parameters.AddWithValue("cid", catId);
                    await upd.ExecuteNonQueryAsync();
                }
                else
                {
                    await using var ins = new NpgsqlCommand(
                        @"INSERT INTO producto (codigo_item, nombre, estado_uso, precio_base, sku, especificaciones, cantidad_disponible, categoria_id)
                          VALUES (@id, @n, @eu, @p, @sku, @sp::json, @st, @cid)", conn, tx);
                    ins.Parameters.AddWithValue("id", itemId);
                    ins.Parameters.AddWithValue("n", nombre);
                    ins.Parameters.AddWithValue("eu", estado != "Pausado");
                    ins.Parameters.AddWithValue("p", precio);
                    ins.Parameters.AddWithValue("sku", sku);
                    ins.Parameters.AddWithValue("sp", specsJson);
                    ins.Parameters.AddWithValue("st", stock);
                    ins.Parameters.AddWithValue("cid", catId);
                    await ins.ExecuteNonQueryAsync();

                    await using var pub = new NpgsqlCommand("INSERT INTO publica_producto (emprendedor_id, producto_id) VALUES (@r, @id) ON CONFLICT DO NOTHING", conn, tx);
                    pub.Parameters.AddWithValue("r", user.Value.Rut);
                    pub.Parameters.AddWithValue("id", itemId);
                    await pub.ExecuteNonQueryAsync();
                }
            }

            await tx.CommitAsync();
            var result = new { id = itemId, tipo, nombre, categoriaId = catRaw, estado, precioBase = precio };
            return id.HasValue
                ? Ok(ApiResponse<object>.Ok(result, "Publicación actualizada."))
                : StatusCode(StatusCodes.Status201Created, ApiResponse<object>.Ok(result, "Publicación creada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeletePublicacion(int id, [FromQuery] string? tipo)
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));
            if (!JwtHelper.IsSellerOrAdmin(user.Value))
                return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado. Se requiere rol de emprendedor."));

            await using var conn = await _db.OpenConnectionAsync();
            if (!user.Value.Admin)
            {
                var ownerSql = tipo == "servicio"
                    ? "SELECT 1 FROM publica_servicio WHERE servicio_id = @id AND emprendedor_id = @r LIMIT 1"
                    : "SELECT 1 FROM publica_producto WHERE producto_id = @id AND emprendedor_id = @r LIMIT 1";
                await using var ownCmd = new NpgsqlCommand(ownerSql, conn);
                ownCmd.Parameters.AddWithValue("id", id);
                ownCmd.Parameters.AddWithValue("r", user.Value.Rut);
                if (await ownCmd.ExecuteScalarAsync() == null)
                    return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("No tienes permiso para eliminar esta publicación."));
            }
            await using var tx = await conn.BeginTransactionAsync();
            if (tipo == "servicio")
            {
                foreach (var sql in new[]
                {
                    "DELETE FROM aplica_servicio WHERE servicio_id = @id",
                    "DELETE FROM publica_servicio WHERE servicio_id = @id",
                    "DELETE FROM servicio WHERE codigo_item = @id",
                })
                {
                    await using var cmd = new NpgsqlCommand(sql, conn, tx);
                    cmd.Parameters.AddWithValue("id", id);
                    await cmd.ExecuteNonQueryAsync();
                }
            }
            else
            {
                foreach (var sql in new[]
                {
                    "DELETE FROM aplica_producto WHERE producto_id = @id",
                    "DELETE FROM publica_producto WHERE producto_id = @id",
                    "DELETE FROM producto WHERE codigo_item = @id",
                })
                {
                    await using var cmd = new NpgsqlCommand(sql, conn, tx);
                    cmd.Parameters.AddWithValue("id", id);
                    await cmd.ExecuteNonQueryAsync();
                }
            }
            await tx.CommitAsync();
            return Ok(ApiResponse<object>.Ok(new { eliminado = true }, "Publicación eliminada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }
}

[ApiController]
[Route("api/compras")]
[Route("api/pedidos")]
public class ComprasController : ControllerBase
{
    private readonly DbService _db;

    public ComprasController(DbService db) => _db = db;

    [HttpGet]
    [HttpGet("mis-pedidos")]
    public async Task<IActionResult> GetCompras()
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand(
                @"SELECT c.id_compra, to_char(c.fecha, 'YYYY-MM-DD'), COALESCE(dt.total_pago, 0), COALESCE(dt.monto_neto, 0), COALESCE(dt.iva, 0), c.despacho_id,
                         COALESCE(NULLIF(c.estado_compra, ''), (SELECT t.estado_despacho_id FROM tiene t WHERE t.despacho_id = c.despacho_id ORDER BY t.fecha DESC, t.hora DESC LIMIT 1), 'En Preparación'),
                         ARRAY(SELECT p.nombre FROM tiene_producto tp JOIN producto p ON p.codigo_item = tp.producto_id WHERE tp.compra_id = c.id_compra)
                  FROM compra c
                  LEFT JOIN detalle_tributario dt ON dt.id_tributario = c.tributario_id
                  WHERE c.cliente_id = @r
                  ORDER BY c.id_compra DESC", conn);
            cmd.Parameters.AddWithValue("r", user.Value.Rut);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                var estado = r.GetString(6);
                var prods = r.IsDBNull(7) ? Array.Empty<string>() : (string[])r.GetValue(7);
                list.Add(new
                {
                    numero = r.GetInt32(0).ToString(),
                    fecha = r.IsDBNull(1) ? "" : r.GetString(1),
                    vendedor = "Taller Andino",
                    comprador = user.Value.Nombre,
                    estado,
                    estadoTransaccion = estado == "Cancelada" ? "Cancelada" : (estado == "Entregado" ? "Completada" : "Pendiente"),
                    requiereDespacho = !r.IsDBNull(5),
                    productos = prods.Length > 0 ? prods : new[] { "Compra Enbu" },
                    total = r.GetInt32(2),
                    neto = r.GetInt32(3),
                    iva = r.GetInt32(4),
                });
            }
            return Ok(ApiResponse<List<object>>.Ok(list, "Compras obtenidas."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("ventas")]
    public async Task<IActionResult> GetVentas()
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));
            if (!JwtHelper.IsSellerOrAdmin(user.Value))
                return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado. Se requiere rol de emprendedor."));

            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand(
                @"SELECT c.id_compra, to_char(c.fecha, 'YYYY-MM-DD'),
                         COALESCE(NULLIF(TRIM(u.nombres || ' ' || u.apellidos), ''), 'Cliente'),
                         COALESCE(dt.total_pago, 0), c.despacho_id,
                         COALESCE(NULLIF(c.estado_compra, ''), (SELECT t.estado_despacho_id FROM tiene t WHERE t.despacho_id = c.despacho_id ORDER BY t.fecha DESC, t.hora DESC LIMIT 1), 'En Preparación'),
                         COALESCE(d.empresa_transporte, 'Starken'),
                         ARRAY(SELECT p.nombre FROM tiene_producto tp JOIN producto p ON p.codigo_item = tp.producto_id WHERE tp.compra_id = c.id_compra)
                  FROM compra c
                  LEFT JOIN usuario u ON u.rut = c.cliente_id
                  LEFT JOIN detalle_tributario dt ON dt.id_tributario = c.tributario_id
                  LEFT JOIN despacho d ON d.numero_seguimiento = c.despacho_id
                  ORDER BY c.id_compra DESC", conn);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                var rawEstado = r.GetString(5);
                var estado = rawEstado == "Despachado" ? "Enviado" : rawEstado;
                var prods = r.IsDBNull(7) ? Array.Empty<string>() : (string[])r.GetValue(7);
                var despId = r.IsDBNull(4) ? (int?)null : r.GetInt32(4);
                var courier = r.GetString(6);
                list.Add(new
                {
                    numero = r.GetInt32(0).ToString(),
                    fecha = r.IsDBNull(1) ? "" : r.GetString(1),
                    comprador = r.GetString(2),
                    estado,
                    estadoTransaccion = estado == "Cancelada" ? "Cancelada" : (estado == "Entregado" ? "Completada" : "Pendiente"),
                    requiereDespacho = despId.HasValue,
                    productos = prods.Length > 0 ? prods : new[] { "Compra Enbu" },
                    total = r.GetInt32(3),
                    seguimiento = despId.HasValue
                        ? new
                        {
                            numero = despId.Value.ToString(),
                            courier,
                            entrega = "Por Confirmar",
                            destino = "Santiago",
                            eventos = Array.Empty<object>(),
                        }
                        : null,
                });
            }
            return Ok(ApiResponse<List<object>>.Ok(list, "Ventas obtenidas."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost]
    public async Task<IActionResult> CreateCompra([FromBody] JsonElement body)
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

            decimal rawTotal = body.TryGetProperty("total", out var tProp) && tProp.TryGetDecimal(out var dVal) ? dVal : 13990m;
            if (rawTotal <= 0)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "El total de la compra debe ser mayor a 0"));
            var (neto, iva, total) = Validators.ComputeValidTax(rawTotal);
            var requiereDespacho = body.TryGetProperty("retiro", out var retProp) && retProp.GetString() == "Despacho A Domicilio";
            var envio = body.TryGetProperty("envio", out var envProp) && envProp.TryGetDecimal(out var eVal) ? Math.Max(0, eVal) : 0m;
            var medio = body.TryGetProperty("medio", out var mProp) ? (mProp.GetString() ?? "Tarjeta") : "Tarjeta";

            var rawItems = new List<(int? ProductId, string? Name, int Quantity, decimal Price)>();
            if (body.TryGetProperty("productos", out var itemsProp) && itemsProp.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in itemsProp.EnumerateArray())
                {
                    var rawPid = item.TryGetProperty("producto", out var p1) ? p1.ToString()
                        : (item.TryGetProperty("productId", out var p2) ? p2.ToString() : "");
                    rawPid = Regex.Replace(rawPid, @"^(producto|servicio)-", "");
                    int? parsedPid = int.TryParse(rawPid, out var pid) && pid > 0 ? pid : null;
                    var itemName = item.TryGetProperty("nombre", out var nProp) ? nProp.GetString() : null;
                    var qty = item.TryGetProperty("cantidad", out var q1) && q1.TryGetInt32(out var qv1) ? qv1
                        : (item.TryGetProperty("quantity", out var q2) && q2.TryGetInt32(out var qv2) ? qv2 : 1);
                    var price = item.TryGetProperty("precio", out var pr1) && pr1.TryGetDecimal(out var pv1) ? pv1 : 0m;
                    if (qty < 1) qty = 1;
                    rawItems.Add((parsedPid, itemName, qty, Math.Max(0, price)));
                }
            }

            await using var conn = await _db.OpenConnectionAsync();
            await using var tx = await conn.BeginTransactionAsync();

            var purchasedItems = new List<(int ProductId, int Quantity, decimal Price)>();
            foreach (var (rawPid, itemName, qty, price) in rawItems)
            {
                var resolvedPid = rawPid;
                if (!resolvedPid.HasValue && !string.IsNullOrWhiteSpace(itemName))
                {
                    var cleanName = itemName.Trim();
                    await using var exactCmd = new NpgsqlCommand(
                        "SELECT codigo_item FROM producto WHERE lower(nombre) = lower(@n) LIMIT 1", conn, tx);
                    exactCmd.Parameters.AddWithValue("n", cleanName);
                    var found = await exactCmd.ExecuteScalarAsync();
                    if (found == null || found == DBNull.Value)
                    {
                        await using var likeCmd = new NpgsqlCommand(
                            "SELECT codigo_item FROM producto WHERE nombre ILIKE @p LIMIT 1", conn, tx);
                        likeCmd.Parameters.AddWithValue("p", $"%{cleanName}%");
                        found = await likeCmd.ExecuteScalarAsync();
                    }
                    if (found != null && found != DBNull.Value)
                        resolvedPid = Convert.ToInt32(found);
                }
                if (resolvedPid.HasValue && resolvedPid.Value > 0)
                    purchasedItems.Add((resolvedPid.Value, qty, price));
            }

            foreach (var (pid, qty, _) in purchasedItems)
            {
                await using var chkProd = new NpgsqlCommand("SELECT COALESCE(cantidad_disponible, 0) FROM producto WHERE codigo_item = @id", conn, tx);
                chkProd.Parameters.AddWithValue("id", pid);
                var stockObj = await chkProd.ExecuteScalarAsync();
                if (stockObj != null && stockObj != DBNull.Value)
                {
                    var avail = Convert.ToInt32(stockObj);
                    if (avail < qty)
                    {
                        await tx.RollbackAsync();
                        return BadRequest(ApiResponse<object?>.Fail("Stock insuficiente para completar la compra."));
                    }
                    await using var updStock = new NpgsqlCommand(
                        "UPDATE producto SET cantidad_disponible = cantidad_disponible - @q WHERE codigo_item = @id", conn, tx);
                    updStock.Parameters.AddWithValue("q", qty);
                    updStock.Parameters.AddWithValue("id", pid);
                    await updStock.ExecuteNonQueryAsync();
                }
            }

            await using (var insCli = new NpgsqlCommand("INSERT INTO cliente (id_usuario) VALUES (@r) ON CONFLICT DO NOTHING", conn, tx))
            {
                insCli.Parameters.AddWithValue("r", user.Value.Rut);
                await insCli.ExecuteNonQueryAsync();
            }

            var tribId = await DbService.NextIdAsync(conn, "detalle_tributario", "id_tributario", tx);
            await using (var insTrib = new NpgsqlCommand(
                "INSERT INTO detalle_tributario (id_tributario, total_pago, iva, monto_neto) VALUES (@id, @tot, @iva, @neto)", conn, tx))
            {
                insTrib.Parameters.AddWithValue("id", tribId);
                insTrib.Parameters.AddWithValue("tot", total);
                insTrib.Parameters.AddWithValue("iva", iva);
                insTrib.Parameters.AddWithValue("neto", neto);
                await insTrib.ExecuteNonQueryAsync();
            }

            int? despachoId = null;
            if (requiereDespacho)
            {
                despachoId = await DbService.NextIdAsync(conn, "despacho", "numero_seguimiento", tx);
                await using (var insDesp = new NpgsqlCommand(
                    "INSERT INTO despacho (numero_seguimiento, fecha_salida, eta, costo_envio, empresa_transporte) VALUES (@id, CURRENT_DATE, CURRENT_DATE + INTERVAL '3 days', @c, 'Starken')", conn, tx))
                {
                    insDesp.Parameters.AddWithValue("id", despachoId.Value);
                    insDesp.Parameters.AddWithValue("c", envio);
                    await insDesp.ExecuteNonQueryAsync();
                }
                await using (var insTiene = new NpgsqlCommand(
                    "INSERT INTO tiene (estado_despacho_id, despacho_id, fecha, hora) VALUES ('En Preparación', @id, CURRENT_DATE, CURRENT_TIME)", conn, tx))
                {
                    insTiene.Parameters.AddWithValue("id", despachoId.Value);
                    await insTiene.ExecuteNonQueryAsync();
                }
            }

            var medioId = 1;
            await using (var mCmd = new NpgsqlCommand("SELECT id_mediopago FROM medio_pago WHERE nombre_medio ILIKE @m LIMIT 1", conn, tx))
            {
                mCmd.Parameters.AddWithValue("m", medio);
                var foundM = await mCmd.ExecuteScalarAsync();
                if (foundM != null && foundM != DBNull.Value) medioId = Convert.ToInt32(foundM);
            }

            var compraId = await DbService.NextIdAsync(conn, "compra", "id_compra", tx);
            await using (var insCompra = new NpgsqlCommand(
                "INSERT INTO compra (id_compra, fecha, tributario_id, despacho_id, medio_pago_id, cliente_id) VALUES (@id, CURRENT_DATE, @tid, @did, @mid, @r)", conn, tx))
            {
                insCompra.Parameters.AddWithValue("id", compraId);
                insCompra.Parameters.AddWithValue("tid", tribId);
                insCompra.Parameters.AddWithValue("did", (object?)despachoId ?? DBNull.Value);
                insCompra.Parameters.AddWithValue("mid", medioId);
                insCompra.Parameters.AddWithValue("r", user.Value.Rut);
                await insCompra.ExecuteNonQueryAsync();
            }

            foreach (var (pid, _, price) in purchasedItems)
            {
                await using var chkExists = new NpgsqlCommand("SELECT 1 FROM producto WHERE codigo_item = @id", conn, tx);
                chkExists.Parameters.AddWithValue("id", pid);
                if (await chkExists.ExecuteScalarAsync() != null)
                {
                    await using var insTp = new NpgsqlCommand(
                        "INSERT INTO tiene_producto (producto_id, compra_id, precios) VALUES (@pid, @cid, @pr) ON CONFLICT DO NOTHING", conn, tx);
                    insTp.Parameters.AddWithValue("pid", pid);
                    insTp.Parameters.AddWithValue("cid", compraId);
                    insTp.Parameters.AddWithValue("pr", price);
                    await insTp.ExecuteNonQueryAsync();
                }
            }

            await tx.CommitAsync();
            var created = new
            {
                numero = compraId.ToString(),
                fecha = DateTime.Today.ToString("yyyy-MM-dd"),
                estado = "En Preparación",
                neto,
                iva,
                total,
            };
            return StatusCode(StatusCodes.Status201Created, ApiResponse<object>.Ok(created, "Compra registrada con éxito."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPut("{id:int}/estado")]
    public async Task<IActionResult> UpdateEstado(int id, [FromBody] JsonElement body)
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));
            if (!JwtHelper.IsSellerOrAdmin(user.Value))
                return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado. Se requiere rol de emprendedor."));

            var raw = body.TryGetProperty("estado", out var eProp) ? (eProp.GetString() ?? "") : "";
            var mapped = raw == "Enviado" || raw == "Despachado" ? "Despachado" : raw == "Entregado" ? "Entregado" : "En Preparación";
            var courier = body.TryGetProperty("courier", out var cProp) ? (cProp.GetString() ?? "").Trim() : "";

            await using var conn = await _db.OpenConnectionAsync();
            int? despachoId = null;
            await using (var chk = new NpgsqlCommand("SELECT despacho_id FROM compra WHERE id_compra = @id", conn))
            {
                chk.Parameters.AddWithValue("id", id);
                var found = await chk.ExecuteScalarAsync();
                if (found == null)
                    return NotFound(ApiResponse<object?>.Fail("Compra no encontrada."));
                if (found != DBNull.Value)
                    despachoId = Convert.ToInt32(found);
            }

            if (despachoId.HasValue)
            {
                await using (var updTiene = new NpgsqlCommand(
                    @"INSERT INTO tiene (estado_despacho_id, despacho_id, fecha, hora)
                      VALUES (@est, @did, CURRENT_DATE, CURRENT_TIME)
                      ON CONFLICT (estado_despacho_id, despacho_id) DO UPDATE SET fecha = CURRENT_DATE, hora = CURRENT_TIME", conn))
                {
                    updTiene.Parameters.AddWithValue("est", mapped);
                    updTiene.Parameters.AddWithValue("did", despachoId.Value);
                    await updTiene.ExecuteNonQueryAsync();
                }

                if (!string.IsNullOrWhiteSpace(courier))
                {
                    if (courier.Length > 20) courier = courier[..20];
                    await using var updDesp = new NpgsqlCommand("UPDATE despacho SET empresa_transporte = @c WHERE numero_seguimiento = @did", conn);
                    updDesp.Parameters.AddWithValue("c", courier);
                    updDesp.Parameters.AddWithValue("did", despachoId.Value);
                    await updDesp.ExecuteNonQueryAsync();
                }
            }

            await using (var updCompraEst = new NpgsqlCommand("UPDATE compra SET estado_compra = @est WHERE id_compra = @id", conn))
            {
                updCompraEst.Parameters.AddWithValue("est", mapped);
                updCompraEst.Parameters.AddWithValue("id", id);
                await updCompraEst.ExecuteNonQueryAsync();
            }

            return Ok(ApiResponse<object>.Ok(new { numero = id.ToString(), estado = raw, estadoDespacho = mapped }, "Estado actualizado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPut("{id:int}/cancelar")]
    public async Task<IActionResult> CancelarCompra(int id)
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

            await using var conn = await _db.OpenConnectionAsync();
            string clienteId;
            int? despachoId = null;
            string estadoActual;

            await using (var chk = new NpgsqlCommand(
                "SELECT cliente_id, despacho_id, COALESCE(estado_compra, '') FROM compra WHERE id_compra = @id", conn))
            {
                chk.Parameters.AddWithValue("id", id);
                await using var r = await chk.ExecuteReaderAsync();
                if (!await r.ReadAsync())
                    return NotFound(ApiResponse<object?>.Fail("Compra no encontrada."));
                clienteId = r.GetString(0);
                despachoId = r.IsDBNull(1) ? null : r.GetInt32(1);
                estadoActual = r.GetString(2);
            }

            if (!user.Value.Admin && !string.Equals(clienteId, user.Value.Rut, StringComparison.OrdinalIgnoreCase))
                return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("No tienes permiso para cancelar esta compra."));

            if (estadoActual.Equals("Cancelada", StringComparison.OrdinalIgnoreCase))
            {
                return Ok(ApiResponse<object>.Ok(
                    new { numero = id.ToString(), estado = "Cancelada", estadoTransaccion = "Cancelada" },
                    "La compra ya estaba cancelada."));
            }

            await using var tx = await conn.BeginTransactionAsync();

            await using (var updCompra = new NpgsqlCommand("UPDATE compra SET estado_compra = 'Cancelada' WHERE id_compra = @id", conn, tx))
            {
                updCompra.Parameters.AddWithValue("id", id);
                await updCompra.ExecuteNonQueryAsync();
            }

            await using (var restoreStock = new NpgsqlCommand(
                @"UPDATE producto SET cantidad_disponible = COALESCE(cantidad_disponible, 0) + 1
                  WHERE codigo_item IN (SELECT producto_id FROM tiene_producto WHERE compra_id = @id)", conn, tx))
            {
                restoreStock.Parameters.AddWithValue("id", id);
                await restoreStock.ExecuteNonQueryAsync();
            }

            await tx.CommitAsync();
            return Ok(ApiResponse<object>.Ok(
                new { numero = id.ToString(), estado = "Cancelada", estadoTransaccion = "Cancelada" },
                "Compra cancelada con éxito."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost("{id:int}/devolucion")]
    public async Task<IActionResult> CreateDevolucion(int id, [FromBody] JsonElement body)
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

            var motivo = body.TryGetProperty("motivo", out var mProp) ? (mProp.GetString() ?? "Devolución") : "Devolución";
            if (motivo.Length > 50) motivo = motivo[..50];

            await using var conn = await _db.OpenConnectionAsync();
            var devId = await DbService.NextIdAsync(conn, "devolucion", "id_devolucion");
            await using var ins = new NpgsqlCommand(
                "INSERT INTO devolucion (id_devolucion, motivo, fecha_solicitud, cliente_id, compra_id) VALUES (@id, @m, CURRENT_DATE, @r, @cid)", conn);
            ins.Parameters.AddWithValue("id", devId);
            ins.Parameters.AddWithValue("m", motivo);
            ins.Parameters.AddWithValue("r", user.Value.Rut);
            ins.Parameters.AddWithValue("cid", id);
            await ins.ExecuteNonQueryAsync();

            return StatusCode(StatusCodes.Status201Created,
                ApiResponse<object>.Ok(new { id = devId, orden = id.ToString(), motivo, estado = "Solicitada" }, "Devolución solicitada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }
}

[ApiController]
[Route("api/cotizaciones")]
public class CotizacionesController : ControllerBase
{
    private readonly DbService _db;

    public CotizacionesController(DbService db) => _db = db;

    private async Task<IActionResult?> CheckOwnerOrAdminAsync(
        NpgsqlConnection conn,
        int id,
        (string Rut, string Nombre, bool Admin, string[] Roles) user,
        string accion)
    {
        string? ownerRut;
        bool linkedInCotiza;
        await using (var chk = new NpgsqlCommand(
            @"SELECT c.usuario_rut,
                     EXISTS (
                         SELECT 1 FROM cotiza cz
                         WHERE cz.cotizacion_id = c.num_cotizacion
                           AND (
                               replace(replace(upper(cz.cliente_id), '.', ''), '-', '') = replace(replace(upper(@r), '.', ''), '-', '')
                               OR replace(replace(upper(cz.emprendedor_id), '.', ''), '-', '') = replace(replace(upper(@r), '.', ''), '-', '')
                           )
                     )
              FROM cotizacion c
              WHERE c.num_cotizacion = @id", conn))
        {
            chk.Parameters.AddWithValue("id", id);
            chk.Parameters.AddWithValue("r", user.Rut);
            await using var reader = await chk.ExecuteReaderAsync();
            if (!await reader.ReadAsync())
                return NotFound(ApiResponse<object?>.Fail("Cotización no encontrada."));
            ownerRut = reader.IsDBNull(0) ? null : reader.GetString(0);
            linkedInCotiza = reader.GetBoolean(1);
        }

        if (user.Admin)
            return null;

        var isOwner = (!string.IsNullOrWhiteSpace(ownerRut) &&
                       string.Equals(Validators.FormatRut(ownerRut), Validators.FormatRut(user.Rut), StringComparison.OrdinalIgnoreCase))
                      || linkedInCotiza;
        if (!isOwner)
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail($"No tienes permiso para {accion} esta cotización."));

        return null;
    }

    private static string NormalizeEstado(string? raw)
    {
        var s = (raw ?? "").Trim();
        if (s.Equals("Respondida", StringComparison.OrdinalIgnoreCase)) return "Respondida";
        if (s.StartsWith("Aceptada", StringComparison.OrdinalIgnoreCase)) return "Aceptada por el cliente";
        if (s.Equals("Expirada", StringComparison.OrdinalIgnoreCase)) return "Expirada";
        return "Solicitada";
    }

    private static (object Items, decimal Descuento, string SolicitudDescuento, string Notas) ParseDetalle(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return (Array.Empty<object>(), 0m, "", "");
        try
        {
            using var doc = JsonDocument.Parse(raw);
            var root = doc.RootElement;
            object items = Array.Empty<object>();
            if (root.TryGetProperty("items", out var itemsProp) && itemsProp.ValueKind == JsonValueKind.Array)
                items = JsonSerializer.Deserialize<object>(itemsProp.GetRawText()) ?? Array.Empty<object>();
            var desc = root.TryGetProperty("descuento", out var dProp) && dProp.TryGetDecimal(out var dVal) ? dVal : 0m;
            var sol = root.TryGetProperty("solicitudDescuento", out var sProp) ? (sProp.GetString() ?? "") : "";
            var notas = root.TryGetProperty("notas", out var nProp) ? (nProp.GetString() ?? "") : "";
            return (items, desc, sol, notas);
        }
        catch
        {
            return (Array.Empty<object>(), 0m, "", "");
        }
    }

    private static string? ExtractDetalleJson(JsonElement body, bool requireAnyDetailField = false)
    {
        var hasItems = body.TryGetProperty("items", out var itemsProp) && itemsProp.ValueKind == JsonValueKind.Array;
        decimal dVal = 0m;
        var hasDesc = body.TryGetProperty("descuento", out var dProp) && dProp.TryGetDecimal(out dVal);
        var hasSol = body.TryGetProperty("solicitudDescuento", out var sProp);
        var hasNotas = body.TryGetProperty("notas", out var nProp);
        if (requireAnyDetailField && !hasItems && !hasDesc && !hasSol && !hasNotas)
            return null;

        var payload = new Dictionary<string, object?>
        {
            ["items"] = hasItems ? JsonSerializer.Deserialize<object>(itemsProp.GetRawText()) : Array.Empty<object>(),
            ["descuento"] = hasDesc ? dVal : 0m,
            ["solicitudDescuento"] = hasSol ? (sProp.GetString() ?? "") : "",
            ["notas"] = hasNotas ? (nProp.GetString() ?? "") : "",
        };
        return JsonSerializer.Serialize(payload);
    }

    [HttpGet]
    public async Task<IActionResult> GetCotizaciones()
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand(
                @"SELECT num_cotizacion, to_char(fecha_solicitud, 'YYYY-MM-DD'), COALESCE(estado, 'Solicitada'), detalle_json
                  FROM cotizacion ORDER BY num_cotizacion DESC", conn);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                var (items, descuento, solicitudDescuento, notas) = ParseDetalle(r.IsDBNull(3) ? null : r.GetString(3));
                list.Add(new
                {
                    id = r.GetInt32(0),
                    fecha = r.GetString(1),
                    estado = r.GetString(2),
                    items,
                    descuento,
                    solicitudDescuento,
                    notas,
                });
            }
            return Ok(ApiResponse<List<object>>.Ok(list, "Cotizaciones obtenidas."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetCotizacion(int id)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            await using var cmd = new NpgsqlCommand(
                @"SELECT num_cotizacion, to_char(fecha_solicitud, 'YYYY-MM-DD'), COALESCE(estado, 'Solicitada'), detalle_json
                  FROM cotizacion WHERE num_cotizacion = @id", conn);
            cmd.Parameters.AddWithValue("id", id);
            await using var r = await cmd.ExecuteReaderAsync();
            if (!await r.ReadAsync())
                return NotFound(ApiResponse<object?>.Fail("Cotización no encontrada."));

            var (items, descuento, solicitudDescuento, notas) = ParseDetalle(r.IsDBNull(3) ? null : r.GetString(3));
            var dto = new
            {
                id = r.GetInt32(0),
                fecha = r.GetString(1),
                estado = r.GetString(2),
                items,
                descuento,
                solicitudDescuento,
                notas,
            };
            return Ok(ApiResponse<object>.Ok(dto, "Cotización encontrada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost]
    public async Task<IActionResult> CreateCotizacion([FromBody] JsonElement body)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        try
        {
            var estadoRaw = body.TryGetProperty("estado", out var eProp) ? eProp.GetString() : "Solicitada";
            var estado = NormalizeEstado(estadoRaw);
            var detalleJson = ExtractDetalleJson(body) ?? "{}";
            var (items, descuento, solicitudDescuento, notas) = ParseDetalle(detalleJson);

            await using var conn = await _db.OpenConnectionAsync();
            var id = await DbService.NextIdAsync(conn, "cotizacion", "num_cotizacion");
            await using var cmd = new NpgsqlCommand(
                "INSERT INTO cotizacion (num_cotizacion, fecha_solicitud, estado, detalle_json, usuario_rut) VALUES (@id, CURRENT_DATE, @e, @dj, @rut)", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("e", estado);
            cmd.Parameters.AddWithValue("dj", detalleJson);
            cmd.Parameters.AddWithValue("rut", user.Value.Rut);
            await cmd.ExecuteNonQueryAsync();

            return StatusCode(StatusCodes.Status201Created,
                ApiResponse<object>.Ok(
                    new { id, fecha = DateTime.Today.ToString("yyyy-MM-dd"), estado, items, descuento, solicitudDescuento, notas },
                    "Cotización creada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateCotizacion(int id, [FromBody] JsonElement body)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        try
        {
            var estadoRaw = body.TryGetProperty("estado", out var eProp) ? eProp.GetString() : "Solicitada";
            var estado = NormalizeEstado(estadoRaw);
            var detalleJson = ExtractDetalleJson(body, requireAnyDetailField: true);

            await using var conn = await _db.OpenConnectionAsync();
            if (await CheckOwnerOrAdminAsync(conn, id, user.Value, "modificar") is { } authErr)
                return authErr;

            await using var cmd = new NpgsqlCommand(
                "UPDATE cotizacion SET estado = @e, detalle_json = COALESCE(@dj, detalle_json) WHERE num_cotizacion = @id", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("e", estado);
            cmd.Parameters.AddWithValue("dj", (object?)detalleJson ?? DBNull.Value);
            var rows = await cmd.ExecuteNonQueryAsync();
            if (rows == 0)
                return NotFound(ApiResponse<object?>.Fail("Cotización no encontrada."));

            return Ok(ApiResponse<object>.Ok(new { id, estado }, "Cotización actualizada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteCotizacion(int id)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            if (await CheckOwnerOrAdminAsync(conn, id, user.Value, "eliminar") is { } authErr)
                return authErr;

            foreach (var sql in new[]
            {
                "DELETE FROM cotiza_servicio WHERE cotizacion_id = @id",
                "DELETE FROM cotiza WHERE cotizacion_id = @id",
            })
            {
                await using var cmd = new NpgsqlCommand(sql, conn);
                cmd.Parameters.AddWithValue("id", id);
                await cmd.ExecuteNonQueryAsync();
            }
            await using var del = new NpgsqlCommand("DELETE FROM cotizacion WHERE num_cotizacion = @id", conn);
            del.Parameters.AddWithValue("id", id);
            var rows = await del.ExecuteNonQueryAsync();
            if (rows == 0)
                return NotFound(ApiResponse<object?>.Fail("Cotización no encontrada."));

            return Ok(ApiResponse<object>.Ok(new { eliminado = true }, "Cotización eliminada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }
}

[ApiController]
[Route("api")]
public class InteraccionesController : ControllerBase
{
    private readonly DbService _db;

    public InteraccionesController(DbService db) => _db = db;

    [HttpGet("favoritos")]
    public async Task<IActionResult> GetFavoritos()
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand(
                "SELECT 'producto-' || producto_id, favoritos_id FROM marca_producto WHERE cliente_id = @r", conn);
            cmd.Parameters.AddWithValue("r", user.Value.Rut);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
                list.Add(new { id = r.GetString(0), favoritoId = r.GetInt32(1) });
            return Ok(ApiResponse<List<object>>.Ok(list, "Favoritos obtenidos."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost("favoritos")]
    public async Task<IActionResult> AddFavorito([FromBody] JsonElement body)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var id = await DbService.NextIdAsync(conn, "favoritos", "id_favoritos");
            await using (var cmd = new NpgsqlCommand("INSERT INTO favoritos (id_favoritos, fecha_agregado) VALUES (@id, CURRENT_DATE)", conn))
            {
                cmd.Parameters.AddWithValue("id", id);
                await cmd.ExecuteNonQueryAsync();
            }

            var rawPid = body.TryGetProperty("productoId", out var p1) ? p1.ToString()
                : (body.TryGetProperty("productId", out var p2) ? p2.ToString() : "");
            rawPid = Regex.Replace(rawPid, @"^producto-", "");
            if (int.TryParse(rawPid, out var pid) && pid > 0)
            {
                await using var chkProd = new NpgsqlCommand("SELECT 1 FROM producto WHERE codigo_item = @pid", conn);
                chkProd.Parameters.AddWithValue("pid", pid);
                if (await chkProd.ExecuteScalarAsync() != null)
                {
                    await using (var insCli = new NpgsqlCommand("INSERT INTO cliente (id_usuario) VALUES (@r) ON CONFLICT DO NOTHING", conn))
                    {
                        insCli.Parameters.AddWithValue("r", user.Value.Rut);
                        await insCli.ExecuteNonQueryAsync();
                    }
                    await using var link = new NpgsqlCommand(
                        "INSERT INTO marca_producto (cliente_id, producto_id, favoritos_id) VALUES (@r, @pid, @fid) ON CONFLICT DO NOTHING", conn);
                    link.Parameters.AddWithValue("r", user.Value.Rut);
                    link.Parameters.AddWithValue("pid", pid);
                    link.Parameters.AddWithValue("fid", id);
                    await link.ExecuteNonQueryAsync();
                }
            }

            return StatusCode(StatusCodes.Status201Created, ApiResponse<object>.Ok(new { id, guardado = true }, "Favorito guardado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpDelete("favoritos/{id}")]
    public async Task<IActionResult> RemoveFavorito(string id)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        try
        {
            var rawPid = Regex.Replace(id ?? "", @"^producto-", "");
            if (int.TryParse(rawPid, out var pid) && pid > 0)
            {
                await using var conn = await _db.OpenConnectionAsync();
                await using var cmd = new NpgsqlCommand(
                    "DELETE FROM marca_producto WHERE cliente_id = @r AND (producto_id = @pid OR favoritos_id = @pid)", conn);
                cmd.Parameters.AddWithValue("r", user.Value.Rut);
                cmd.Parameters.AddWithValue("pid", pid);
                await cmd.ExecuteNonQueryAsync();
            }
            return Ok(ApiResponse<object>.Ok(new { eliminado = true }, "Favorito eliminado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("preguntas")]
    public async Task<IActionResult> GetPreguntas()
    {
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand(
                "SELECT id_preguntas, texto_pregunta, COALESCE(texto_respuesta, ''), to_char(fecha, 'YYYY-MM-DD') FROM preguntas ORDER BY id_preguntas DESC", conn);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
                list.Add(new { id = r.GetInt32(0), pregunta = r.GetString(1), respuesta = r.GetString(2), fecha = r.IsDBNull(3) ? "" : r.GetString(3) });
            return Ok(ApiResponse<List<object>>.Ok(list, "Preguntas obtenidas."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPut("preguntas/{id:int}/respuesta")]
    public async Task<IActionResult> ReplyPregunta(int id, [FromBody] JsonElement body)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));
        if (!JwtHelper.IsSellerOrAdmin(user.Value))
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Solo vendedores o administradores pueden responder preguntas."));

        try
        {
            var resp = body.TryGetProperty("respuesta", out var rProp) ? (rProp.GetString() ?? "").Trim() : "";
            if (string.IsNullOrWhiteSpace(resp))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Escribe la respuesta"));
            if (resp.Length > 50) resp = resp[..50];

            await using var conn = await _db.OpenConnectionAsync();
            await using var cmd = new NpgsqlCommand(
                @"UPDATE preguntas
                  SET texto_respuesta = @r, fecha_respuesta = CURRENT_DATE, hora_respuesta = GREATEST(CURRENT_TIME, COALESCE(hora, CURRENT_TIME))
                  WHERE id_preguntas = @id", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("r", resp);
            var rows = await cmd.ExecuteNonQueryAsync();
            if (rows == 0)
                return NotFound(ApiResponse<object?>.Fail("Pregunta no encontrada."));
            return Ok(ApiResponse<object>.Ok(new { id, respuesta = resp }, "Respuesta publicada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost("preguntas")]
    public async Task<IActionResult> CreatePregunta([FromBody] JsonElement body)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        try
        {
            var texto = body.TryGetProperty("pregunta", out var pProp) ? (pProp.GetString() ?? "").Trim() : "";
            if (string.IsNullOrWhiteSpace(texto))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Escribe tu pregunta"));
            if (texto.Length > 50) texto = texto[..50];

            await using var conn = await _db.OpenConnectionAsync();
            var id = await DbService.NextIdAsync(conn, "preguntas", "id_preguntas");
            await using var cmd = new NpgsqlCommand(
                "INSERT INTO preguntas (id_preguntas, texto_pregunta, fecha, hora) VALUES (@id, @t, CURRENT_DATE, CURRENT_TIME)", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("t", texto);
            await cmd.ExecuteNonQueryAsync();

            return StatusCode(StatusCodes.Status201Created,
                ApiResponse<object>.Ok(new { id, pregunta = texto, respuesta = "" }, "Pregunta publicada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("resenas")]
    public async Task<IActionResult> GetResenas()
    {
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand(
                "SELECT id_reseñas, COALESCE(puntuacion, 5), COALESCE(comentario, ''), to_char(fecha, 'YYYY-MM-DD') FROM reseñas ORDER BY id_reseñas DESC", conn);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
                list.Add(new { id = r.GetInt32(0), estrellas = r.GetInt32(1), comentario = r.GetString(2), fecha = r.IsDBNull(3) ? "" : r.GetString(3) });
            return Ok(ApiResponse<List<object>>.Ok(list, "Reseñas obtenidas."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpDelete("resenas/{id:int}")]
    public async Task<IActionResult> DeleteResena(int id)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));
        if (!user.Value.Admin)
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado. Se requiere rol de administrador."));

        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            foreach (var sql in new[]
            {
                "DELETE FROM califica_producto WHERE reseñas_id = @id",
                "DELETE FROM califica_servicio WHERE reseñas_id = @id",
                "DELETE FROM reseñas WHERE id_reseñas = @id",
            })
            {
                await using var cmd = new NpgsqlCommand(sql, conn);
                cmd.Parameters.AddWithValue("id", id);
                await cmd.ExecuteNonQueryAsync();
            }
            return Ok(ApiResponse<object>.Ok(new { eliminado = true }, "Reseña eliminada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost("resenas")]
    public async Task<IActionResult> CreateResena([FromBody] JsonElement body)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        try
        {
            var estrellas = body.TryGetProperty("estrellas", out var eProp) && eProp.TryGetInt32(out var eVal) ? eVal : 5;
            if (estrellas < 1 || estrellas > 5)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "La calificación debe ser entre 1 y 5 estrellas"));
            var comentario = body.TryGetProperty("comentario", out var cProp) ? (cProp.GetString() ?? "").Trim() : "";
            if (string.IsNullOrWhiteSpace(comentario))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Escribe tu reseña"));
            if (comentario.Length > 50) comentario = comentario[..50];

            await using var conn = await _db.OpenConnectionAsync();
            var id = await DbService.NextIdAsync(conn, "reseñas", "id_reseñas");
            await using var cmd = new NpgsqlCommand(
                "INSERT INTO reseñas (id_reseñas, fecha, puntuacion, comentario, hora) VALUES (@id, CURRENT_DATE, @e, @c, CURRENT_TIME)", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("e", estrellas);
            cmd.Parameters.AddWithValue("c", comentario);
            await cmd.ExecuteNonQueryAsync();

            return StatusCode(StatusCodes.Status201Created,
                ApiResponse<object>.Ok(new { id, estrellas, comentario }, "Reseña guardada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("mensajes")]
    public async Task<IActionResult> GetMensajes()
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = new List<object>();
            await using var cmd = new NpgsqlCommand(
                "SELECT id_mensaje, COALESCE(cuerpo, ''), COALESCE(archivo_adjunto, ''), COALESCE(estado_lectura, FALSE), to_char(fecha_envio, 'YYYY-MM-DD') FROM mensajeria ORDER BY id_mensaje ASC", conn);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
                list.Add(new { id = r.GetInt32(0), de = "Cliente", para = "Vendedor", texto = r.GetString(1), archivo = r.GetString(2), leido = r.GetBoolean(3), fecha = r.IsDBNull(4) ? "" : r.GetString(4) });
            return Ok(ApiResponse<List<object>>.Ok(list, "Mensajes obtenidos."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPut("mensajes/{id:int}/respuesta")]
    public async Task<IActionResult> ReplyMensaje(int id)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            await using var cmd = new NpgsqlCommand(
                @"UPDATE mensajeria
                  SET estado_lectura = TRUE, fecha_respuesta = CURRENT_DATE, hora_respuesta = GREATEST(CURRENT_TIME, COALESCE(hora_envio, CURRENT_TIME))
                  WHERE id_mensaje = @id", conn);
            cmd.Parameters.AddWithValue("id", id);
            var rows = await cmd.ExecuteNonQueryAsync();
            if (rows == 0)
                return NotFound(ApiResponse<object?>.Fail("Mensaje no encontrado."));
            return Ok(ApiResponse<object>.Ok(new { id, leido = true }, "Mensaje respondido."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost("mensajes")]
    public async Task<IActionResult> CreateMensaje([FromBody] JsonElement body)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

        try
        {
            var texto = body.TryGetProperty("mensaje", out var mProp) ? (mProp.GetString() ?? "").Trim() : "Adjunto";
            if (texto.Length > 40) texto = texto[..40];

            await using var conn = await _db.OpenConnectionAsync();
            var id = await DbService.NextIdAsync(conn, "mensajeria", "id_mensaje");
            await using var cmd = new NpgsqlCommand(
                "INSERT INTO mensajeria (id_mensaje, cuerpo, estado_lectura, fecha_envio, hora_envio) VALUES (@id, @c, FALSE, CURRENT_DATE, CURRENT_TIME)", conn);
            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("c", string.IsNullOrWhiteSpace(texto) ? "Adjunto" : texto);
            await cmd.ExecuteNonQueryAsync();

            return StatusCode(StatusCodes.Status201Created,
                ApiResponse<object>.Ok(new { id, texto }, "Mensaje enviado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }
}
