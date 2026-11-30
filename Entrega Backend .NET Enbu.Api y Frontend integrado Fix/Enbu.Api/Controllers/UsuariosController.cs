using Enbu.Api.DTOs;
using Enbu.Api.Services;
using Enbu.Api.Utils;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace Enbu.Api.Controllers;

// Controlador de Usuarios con CRUD completo conectado a PostgreSQL (Diapositivas 15, 24, 30, 35, 36, 41-44)
[ApiController]
[Route("api/usuarios")]
public class UsuariosController : ControllerBase
{
    private readonly DbService _db;

    public UsuariosController(DbService db) => _db = db;

    public static async Task<List<UsuarioDto>> ListAllUsersAsync(NpgsqlConnection conn)
    {
        var list = new List<UsuarioDto>();
        await using var cmd = new NpgsqlCommand(
            @"SELECT u.rut, u.nombres, u.apellidos, to_char(u.fecha_nacimiento, 'YYYY-MM-DD'),
                     COALESCE(u.activo, TRUE), COALESCE(u.es_admin, FALSE),
                     COALESCE((SELECT c.email FROM correo c WHERE c.usuario_id = u.rut LIMIT 1), ''),
                     EXISTS (SELECT 1 FROM cliente cl WHERE cl.id_usuario = u.rut),
                     EXISTS (SELECT 1 FROM emprendedor e WHERE e.id_usuario = u.rut)
              FROM usuario u
              ORDER BY u.nombres, u.apellidos", conn);

        await using (var reader = await cmd.ExecuteReaderAsync())
        {
            while (await reader.ReadAsync())
            {
                var roles = new List<string>();
                if (reader.GetBoolean(7)) roles.Add("cliente");
                if (reader.GetBoolean(8)) roles.Add("emprendedor");
                if (reader.GetBoolean(5)) roles.Add("administrador");

                list.Add(new UsuarioDto
                {
                    Rut = reader.GetString(0),
                    Nombre = reader.GetString(1),
                    Apellido = reader.GetString(2),
                    FechaNacimiento = reader.IsDBNull(3) ? null : reader.GetString(3),
                    Activo = reader.GetBoolean(4),
                    Correo = reader.GetString(6),
                    Roles = roles,
                });
            }
        }

        foreach (var u in list)
        {
            await using var telCmd = new NpgsqlCommand("SELECT numero::text FROM telefono WHERE usuario_id = @r ORDER BY numero", conn);
            telCmd.Parameters.AddWithValue("r", u.Rut);
            await using var tr = await telCmd.ExecuteReaderAsync();
            while (await tr.ReadAsync())
                u.Telefonos.Add(tr.GetString(0));
        }

        return list;
    }

    public static async Task<UsuarioDto?> FindProfileAsync(NpgsqlConnection conn, string rut)
    {
        UsuarioDto? dto = null;
        await using (var cmd = new NpgsqlCommand(
            @"SELECT u.rut, u.nombres, u.apellidos, to_char(u.fecha_nacimiento, 'YYYY-MM-DD'),
                     COALESCE(u.activo, TRUE), COALESCE(u.es_admin, FALSE),
                     EXISTS (SELECT 1 FROM cliente c WHERE c.id_usuario = u.rut),
                     EXISTS (SELECT 1 FROM emprendedor e WHERE e.id_usuario = u.rut)
              FROM usuario u
              WHERE replace(replace(upper(u.rut), '.', ''), '-', '') = replace(replace(upper(@r), '.', ''), '-', '')", conn))
        {
            cmd.Parameters.AddWithValue("r", rut);
            await using var reader = await cmd.ExecuteReaderAsync();
            if (!await reader.ReadAsync()) return null;

            var roles = new List<string>();
            if (reader.GetBoolean(6)) roles.Add("cliente");
            if (reader.GetBoolean(7)) roles.Add("emprendedor");
            if (reader.GetBoolean(5)) roles.Add("administrador");

            dto = new UsuarioDto
            {
                Rut = reader.GetString(0),
                Nombre = reader.GetString(1),
                Apellido = reader.GetString(2),
                FechaNacimiento = reader.IsDBNull(3) ? null : reader.GetString(3),
                Activo = reader.GetBoolean(4),
                Roles = roles,
            };
        }

        await using (var mailCmd = new NpgsqlCommand("SELECT email FROM correo WHERE usuario_id = @r LIMIT 1", conn))
        {
            mailCmd.Parameters.AddWithValue("r", dto.Rut);
            dto.Correo = (await mailCmd.ExecuteScalarAsync())?.ToString() ?? "";
        }

        await using (var telCmd = new NpgsqlCommand("SELECT numero::text FROM telefono WHERE usuario_id = @r ORDER BY numero", conn))
        {
            telCmd.Parameters.AddWithValue("r", dto.Rut);
            await using var tr = await telCmd.ExecuteReaderAsync();
            while (await tr.ReadAsync())
                dto.Telefonos.Add(tr.GetString(0));
        }

        await using (var dirCmd = new NpgsqlCommand(
            @"SELECT d.c_postal, d.calle, COALESCE(d.numero::text, ''), c.nombre, r.nombre
              FROM direccion d
              JOIN comuna c ON c.id_comuna = d.comuna_id
              JOIN provincia p ON p.id_provincia = c.provincia_id
              JOIN region r ON r.id_region = p.region_id
              WHERE d.usuario_id = @r", conn))
        {
            dirCmd.Parameters.AddWithValue("r", dto.Rut);
            await using var dr = await dirCmd.ExecuteReaderAsync();
            while (await dr.ReadAsync())
            {
                var reg = dr.GetString(4);
                dto.Direcciones.Add(new DireccionDto
                {
                    Id = dr.GetInt32(0),
                    Calle = dr.GetString(1),
                    Numero = dr.GetString(2),
                    Comuna = dr.GetString(3),
                    Region = reg.StartsWith("Metropolitana", StringComparison.OrdinalIgnoreCase) ? "Metropolitana" : reg,
                });
            }
        }

        return dto;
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

    private static bool SameNormalizedRut(string a, string b)
    {
        var na = Validators.FormatRut(a);
        var nb = Validators.FormatRut(b);
        return !string.IsNullOrEmpty(na) && na == nb;
    }

    [HttpGet]
    public async Task<IActionResult> GetUsuarios()
    {
        if (CheckAdmin() is { } err) return err;
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = await ListAllUsersAsync(conn);
            return Ok(ApiResponse<List<UsuarioDto>>.Ok(list, "Usuarios obtenidos."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("me")]
    public async Task<IActionResult> GetMe()
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));

            await using var conn = await _db.OpenConnectionAsync();
            var profile = await FindProfileAsync(conn, user.Value.Rut);
            if (profile == null)
                return NotFound(ApiResponse<object?>.Fail("Usuario no encontrado."));
            return Ok(ApiResponse<UsuarioDto>.Ok(profile, "Usuario encontrado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetUsuario(string id)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("No autorizado. Token JWT requerido."));
        if (!user.Value.Admin && !SameNormalizedRut(user.Value.Rut, id))
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado."));

        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var profile = await FindProfileAsync(conn, id);
            if (profile == null)
                return NotFound(ApiResponse<object?>.Fail("Usuario no encontrado."));
            return Ok(ApiResponse<UsuarioDto>.Ok(profile, "Usuario encontrado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost]
    public Task<IActionResult> CreateUsuario([FromBody] UsuarioCreateDto body)
    {
        if (CheckAdmin() is { } err) return Task.FromResult(err);
        return CreateUsuarioInternalAsync(body);
    }

    internal async Task<IActionResult> CreateUsuarioInternalAsync(UsuarioCreateDto body)
    {
        try
        {
            if (!Validators.ValidateName(body.Nombre, "nombre", out var nombre, out var nomErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", nomErr));
            if (!Validators.ValidateEmail(body.Correo, out var correo, out var mailErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", mailErr));

            string apellido;
            if (!string.IsNullOrWhiteSpace(body.Apellido))
            {
                if (!Validators.ValidateName(body.Apellido, "apellido", out apellido, out var apeErr))
                    return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", apeErr));
            }
            else
            {
                apellido = "Enbu";
            }

            string rut;
            if (!string.IsNullOrWhiteSpace(body.Rut))
            {
                if (!Validators.ValidateRut(body.Rut, out rut, out var rutErr))
                    return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", rutErr));
            }
            else
            {
                var bodyDigits = Random.Shared.Next(10000000, 24999999).ToString();
                rut = Validators.FormatRut($"{bodyDigits}{Validators.RutCheckDigit(bodyDigits)}");
            }

            if (!string.IsNullOrWhiteSpace(body.Password) && !Validators.ValidatePassword(body.Password, out var passErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", passErr));

            var nacimiento = DateOnly.TryParse(body.FechaNacimiento, out var b) ? b : new DateOnly(1990, 1, 15);
            var roles = body.Roles?.Count > 0 ? body.Roles : new List<string> { "cliente" };
            var activo = body.Activo ?? true;
            var esAdmin = roles.Contains("administrador");
            var passwordHash = BCrypt.Net.BCrypt.HashPassword(string.IsNullOrWhiteSpace(body.Password) ? "Enbu1234" : body.Password, 10);

            await using var conn = await _db.OpenConnectionAsync();

            await using (var chkMail = new NpgsqlCommand("SELECT 1 FROM correo WHERE lower(email) = lower(@e)", conn))
            {
                chkMail.Parameters.AddWithValue("e", correo);
                if (await chkMail.ExecuteScalarAsync() != null)
                    return Conflict(ApiResponse<object?>.Fail("El correo ya está registrado.", "correo: ya existe un usuario con ese correo."));
            }

            await using (var chkRut = new NpgsqlCommand(
                "SELECT 1 FROM usuario WHERE replace(replace(upper(rut), '.', ''), '-', '') = replace(replace(upper(@r), '.', ''), '-', '')", conn))
            {
                chkRut.Parameters.AddWithValue("r", rut);
                if (await chkRut.ExecuteScalarAsync() != null)
                    return Conflict(ApiResponse<object?>.Fail("Ese RUT ya está registrado", "rut: ya existe un usuario con ese RUT."));
            }

            await using var tx = await conn.BeginTransactionAsync();
            await using (var insU = new NpgsqlCommand(
                @"INSERT INTO usuario (rut, nombres, apellidos, ""contraseña"", fecha_nacimiento, es_admin, activo)
                  VALUES (@r, @n, @a, @c, @f, @adm, @act)", conn, tx))
            {
                insU.Parameters.AddWithValue("r", rut);
                insU.Parameters.AddWithValue("n", nombre);
                insU.Parameters.AddWithValue("a", apellido);
                insU.Parameters.AddWithValue("c", passwordHash);
                insU.Parameters.AddWithValue("f", nacimiento);
                insU.Parameters.AddWithValue("adm", esAdmin);
                insU.Parameters.AddWithValue("act", activo);
                await insU.ExecuteNonQueryAsync();
            }

            if (roles.Contains("cliente"))
            {
                await using var insC = new NpgsqlCommand("INSERT INTO cliente (id_usuario) VALUES (@r) ON CONFLICT DO NOTHING", conn, tx);
                insC.Parameters.AddWithValue("r", rut);
                await insC.ExecuteNonQueryAsync();
            }
            if (roles.Contains("emprendedor"))
            {
                await using var insE = new NpgsqlCommand("INSERT INTO emprendedor (id_usuario) VALUES (@r) ON CONFLICT DO NOTHING", conn, tx);
                insE.Parameters.AddWithValue("r", rut);
                await insE.ExecuteNonQueryAsync();
            }

            await using (var insM = new NpgsqlCommand("INSERT INTO correo (email, usuario_id) VALUES (@e, @r)", conn, tx))
            {
                insM.Parameters.AddWithValue("e", correo);
                insM.Parameters.AddWithValue("r", rut);
                await insM.ExecuteNonQueryAsync();
            }

            var rawPhone = body.Telefono ?? body.Telefonos?.FirstOrDefault();
            if (!string.IsNullOrWhiteSpace(rawPhone) && Validators.ValidatePhone(rawPhone, out var telNum, out _))
            {
                await using var insT = new NpgsqlCommand(
                    "INSERT INTO telefono (numero, codigo_pais, usuario_id) VALUES (@t, '+56', @r) ON CONFLICT DO NOTHING", conn, tx);
                insT.Parameters.AddWithValue("t", telNum);
                insT.Parameters.AddWithValue("r", rut);
                await insT.ExecuteNonQueryAsync();
            }

            await tx.CommitAsync();
            var created = await FindProfileAsync(conn, rut);
            return StatusCode(StatusCodes.Status201Created, ApiResponse<UsuarioDto?>.Ok(created, "Usuario creado correctamente."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPut("me")]
    public Task<IActionResult> UpdateMe([FromBody] UsuarioCreateDto body)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Task.FromResult<IActionResult>(Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión")));
        return UpdateUsuarioInternalAsync(user.Value.Rut, body, allowPrivilegeChange: false);
    }

    [HttpPut("me/clave")]
    public async Task<IActionResult> UpdateClave([FromBody] CambioClaveDto body)
    {
        try
        {
            var user = JwtHelper.VerifyToken(Request);
            if (user == null)
                return Unauthorized(ApiResponse<object?>.Fail("Debes iniciar sesión"));
            if (string.IsNullOrWhiteSpace(body.Actual))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa tu contraseña actual"));
            if (!Validators.ValidatePassword(body.Nueva, out var passErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", passErr));

            await using var conn = await _db.OpenConnectionAsync();
            await using var cmd = new NpgsqlCommand(@"SELECT ""contraseña"" FROM usuario WHERE rut = @r", conn);
            cmd.Parameters.AddWithValue("r", user.Value.Rut);
            var stored = (await cmd.ExecuteScalarAsync())?.ToString() ?? "";
            if (!stored.StartsWith("$2") || !BCrypt.Net.BCrypt.Verify(body.Actual, stored))
                return BadRequest(ApiResponse<object?>.Fail("La contraseña actual no coincide"));

            var newHash = BCrypt.Net.BCrypt.HashPassword(body.Nueva, 10);
            await using var upd = new NpgsqlCommand(@"UPDATE usuario SET ""contraseña"" = @c WHERE rut = @r", conn);
            upd.Parameters.AddWithValue("c", newHash);
            upd.Parameters.AddWithValue("r", user.Value.Rut);
            await upd.ExecuteNonQueryAsync();

            return Ok(ApiResponse<object>.Ok(new { claveActualizada = true }, "Contraseña actualizada."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPut("{id}")]
    public Task<IActionResult> UpdateUsuario(string id, [FromBody] UsuarioCreateDto body)
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Task.FromResult<IActionResult>(Unauthorized(ApiResponse<object?>.Fail("No autorizado. Token JWT requerido.")));
        if (!user.Value.Admin && !SameNormalizedRut(user.Value.Rut, id))
            return Task.FromResult<IActionResult>(StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado.")));
        return UpdateUsuarioInternalAsync(id, body, allowPrivilegeChange: user.Value.Admin);
    }

    internal async Task<IActionResult> UpdateUsuarioInternalAsync(string id, UsuarioCreateDto body, bool allowPrivilegeChange)
    {
        try
        {
            if (!Validators.ValidateName(body.Nombre, "nombre", out var nombre, out var nomErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", nomErr));
            if (!Validators.ValidateEmail(body.Correo, out var correo, out var mailErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", mailErr));
            if (!string.IsNullOrWhiteSpace(body.Password) && !Validators.ValidatePassword(body.Password, out var passErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", passErr));

            await using var conn = await _db.OpenConnectionAsync();
            var existing = await FindProfileAsync(conn, id);
            if (existing == null)
                return NotFound(ApiResponse<object?>.Fail("Usuario no encontrado."));

            var rut = existing.Rut;
            string apellido;
            if (!string.IsNullOrWhiteSpace(body.Apellido))
            {
                if (!Validators.ValidateName(body.Apellido, "apellido", out apellido, out var apeErr))
                    return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", apeErr));
            }
            else
            {
                apellido = existing.Apellido;
            }
            var nacimiento = DateOnly.TryParse(body.FechaNacimiento, out var b) ? b : new DateOnly(1990, 1, 15);
            var roles = allowPrivilegeChange && body.Roles?.Count > 0 ? body.Roles : existing.Roles;
            var activo = allowPrivilegeChange ? (body.Activo ?? existing.Activo) : existing.Activo;
            var esAdmin = allowPrivilegeChange ? roles.Contains("administrador") : existing.Roles.Contains("administrador");

            await using (var chkMail = new NpgsqlCommand("SELECT 1 FROM correo WHERE lower(email) = lower(@e) AND usuario_id <> @r", conn))
            {
                chkMail.Parameters.AddWithValue("e", correo);
                chkMail.Parameters.AddWithValue("r", rut);
                if (await chkMail.ExecuteScalarAsync() != null)
                    return Conflict(ApiResponse<object?>.Fail("El correo ya está registrado.", "correo: ya existe un usuario con ese correo."));
            }

            await using var tx = await conn.BeginTransactionAsync();
            await using (var updU = new NpgsqlCommand(
                "UPDATE usuario SET nombres = @n, apellidos = @a, fecha_nacimiento = @f, es_admin = @adm, activo = @act WHERE rut = @r", conn, tx))
            {
                updU.Parameters.AddWithValue("n", nombre);
                updU.Parameters.AddWithValue("a", apellido);
                updU.Parameters.AddWithValue("f", nacimiento);
                updU.Parameters.AddWithValue("adm", esAdmin);
                updU.Parameters.AddWithValue("act", activo);
                updU.Parameters.AddWithValue("r", rut);
                await updU.ExecuteNonQueryAsync();
            }

            if (allowPrivilegeChange)
            {
                if (roles.Contains("cliente"))
                {
                    await using var insC = new NpgsqlCommand("INSERT INTO cliente (id_usuario) VALUES (@r) ON CONFLICT DO NOTHING", conn, tx);
                    insC.Parameters.AddWithValue("r", rut);
                    await insC.ExecuteNonQueryAsync();
                }
                if (roles.Contains("emprendedor"))
                {
                    await using var insE = new NpgsqlCommand("INSERT INTO emprendedor (id_usuario) VALUES (@r) ON CONFLICT DO NOTHING", conn, tx);
                    insE.Parameters.AddWithValue("r", rut);
                    await insE.ExecuteNonQueryAsync();
                }
            }

            if (!string.IsNullOrWhiteSpace(body.Password))
            {
                var hash = BCrypt.Net.BCrypt.HashPassword(body.Password, 10);
                await using var updPass = new NpgsqlCommand(@"UPDATE usuario SET ""contraseña"" = @c WHERE rut = @r", conn, tx);
                updPass.Parameters.AddWithValue("c", hash);
                updPass.Parameters.AddWithValue("r", rut);
                await updPass.ExecuteNonQueryAsync();
            }

            await using (var delM = new NpgsqlCommand("DELETE FROM correo WHERE usuario_id = @r", conn, tx))
            {
                delM.Parameters.AddWithValue("r", rut);
                await delM.ExecuteNonQueryAsync();
            }
            await using (var insM = new NpgsqlCommand("INSERT INTO correo (email, usuario_id) VALUES (@e, @r)", conn, tx))
            {
                insM.Parameters.AddWithValue("e", correo);
                insM.Parameters.AddWithValue("r", rut);
                await insM.ExecuteNonQueryAsync();
            }

            var phones = body.Telefonos ?? (!string.IsNullOrWhiteSpace(body.Telefono) ? new List<string> { body.Telefono } : new List<string>());
            foreach (var p in phones)
            {
                if (Validators.ValidatePhone(p, out var num, out _))
                {
                    await using (var chkPhone = new NpgsqlCommand("SELECT usuario_id FROM telefono WHERE numero = @t LIMIT 1", conn, tx))
                    {
                        chkPhone.Parameters.AddWithValue("t", num);
                        var owner = (await chkPhone.ExecuteScalarAsync())?.ToString();
                        if (!string.IsNullOrEmpty(owner) && owner != rut)
                        {
                            await tx.RollbackAsync();
                            return Conflict(ApiResponse<object?>.Fail("Ese teléfono ya está registrado por otro usuario", "telefono: ya existe otro usuario con ese teléfono."));
                        }
                    }
                    await using var insT = new NpgsqlCommand(
                        "INSERT INTO telefono (numero, codigo_pais, usuario_id) VALUES (@t, '+56', @r) ON CONFLICT (numero) DO NOTHING", conn, tx);
                    insT.Parameters.AddWithValue("t", num);
                    insT.Parameters.AddWithValue("r", rut);
                    await insT.ExecuteNonQueryAsync();
                }
            }

            await tx.CommitAsync();
            var updated = await FindProfileAsync(conn, rut);
            return Ok(ApiResponse<UsuarioDto?>.Ok(updated, "Usuario actualizado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpDelete("{id}")]
    public Task<IActionResult> DeleteUsuario(string id)
    {
        if (CheckAdmin() is { } err) return Task.FromResult(err);
        return DeleteUsuarioInternalAsync(id);
    }

    internal async Task<IActionResult> DeleteUsuarioInternalAsync(string id)
    {
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var existing = await FindProfileAsync(conn, id);
            if (existing == null)
                return NotFound(ApiResponse<object?>.Fail("Usuario no encontrado."));

            var rut = existing.Rut;
            await using var tx = await conn.BeginTransactionAsync();
            foreach (var sql in new[]
            {
                "DELETE FROM correo WHERE usuario_id = @r",
                "DELETE FROM telefono WHERE usuario_id = @r AND numero NOT IN (SELECT telefono_id FROM empresa WHERE telefono_id IS NOT NULL)",
                "DELETE FROM direccion WHERE usuario_id = @r AND c_postal NOT IN (SELECT direccion_id FROM empresa WHERE direccion_id IS NOT NULL)",
                "DELETE FROM cliente WHERE id_usuario = @r",
                "DELETE FROM emprendedor WHERE id_usuario = @r",
                "DELETE FROM usuario WHERE rut = @r",
            })
            {
                await using var cmd = new NpgsqlCommand(sql, conn, tx);
                cmd.Parameters.AddWithValue("r", rut);
                await cmd.ExecuteNonQueryAsync();
            }

            await tx.CommitAsync();
            return Ok(ApiResponse<object>.Ok(new { eliminado = true }, "Usuario eliminado."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }
}

[ApiController]
[Route("api/admin")]
public class AdminController : ControllerBase
{
    private readonly DbService _db;

    public AdminController(DbService db) => _db = db;

    private IActionResult? CheckAdmin()
    {
        var user = JwtHelper.VerifyToken(Request);
        if (user == null)
            return Unauthorized(ApiResponse<object?>.Fail("No autorizado. Token JWT requerido."));
        if (!user.Value.Admin)
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Acceso denegado. Se requiere rol de administrador."));
        return null;
    }

    [HttpGet("usuarios")]
    public async Task<IActionResult> GetUsuarios()
    {
        if (CheckAdmin() is { } err) return err;
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            var list = await UsuariosController.ListAllUsersAsync(conn);
            return Ok(ApiResponse<List<UsuarioDto>>.Ok(list, "Usuarios obtenidos."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost("usuarios")]
    public async Task<IActionResult> CreateUsuario([FromBody] UsuarioCreateDto body)
    {
        if (CheckAdmin() is { } err) return err;
        return await new UsuariosController(_db).CreateUsuarioInternalAsync(body);
    }

    [HttpPut("usuarios/{rut}")]
    public async Task<IActionResult> UpdateUsuario(string rut, [FromBody] UsuarioCreateDto body)
    {
        if (CheckAdmin() is { } err) return err;
        return await new UsuariosController(_db).UpdateUsuarioInternalAsync(rut, body, allowPrivilegeChange: true);
    }

    [HttpDelete("usuarios/{rut}")]
    public async Task<IActionResult> DeleteUsuario(string rut)
    {
        if (CheckAdmin() is { } err) return err;
        return await new UsuariosController(_db).DeleteUsuarioInternalAsync(rut);
    }

    [HttpGet("resumen")]
    [HttpGet("dashboard")]
    public async Task<IActionResult> GetResumen()
    {
        if (CheckAdmin() is { } err) return err;
        try
        {
            await using var conn = await _db.OpenConnectionAsync();
            await using var cmd = new NpgsqlCommand(
                @"SELECT
                    (SELECT COUNT(*)::int FROM usuario),
                    (SELECT COUNT(*)::int FROM cliente),
                    (SELECT COUNT(*)::int FROM emprendedor),
                    (SELECT COUNT(*)::int FROM producto),
                    (SELECT COUNT(*)::int FROM servicio),
                    (SELECT COUNT(*)::int FROM categoria),
                    (SELECT COUNT(*)::int FROM compra),
                    (SELECT COALESCE(SUM(total_pago), 0)::int FROM detalle_tributario),
                    (SELECT COALESCE(SUM(iva), 0)::int FROM detalle_tributario),
                    (SELECT COALESCE(SUM(monto_neto), 0)::int FROM detalle_tributario)", conn);
            await using var r = await cmd.ExecuteReaderAsync();
            await r.ReadAsync();
            var resumen = new
            {
                usuarios = r.GetInt32(0),
                clientes = r.GetInt32(1),
                emprendedores = r.GetInt32(2),
                productos = r.GetInt32(3),
                servicios = r.GetInt32(4),
                categorias = r.GetInt32(5),
                pedidos = r.GetInt32(6),
                ventasTotales = r.GetInt32(7),
                ivaRecaudado = r.GetInt32(8),
                montoNeto = r.GetInt32(9),
            };
            return Ok(ApiResponse<object>.Ok(resumen, "Resumen obtenido."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(500, ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }
}
