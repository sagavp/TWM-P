using Enbu.Api.DTOs;
using Enbu.Api.Services;
using Enbu.Api.Utils;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace Enbu.Api.Controllers;

[ApiController]
[Route("api/salud")]
public class SaludController : ControllerBase
{
    [HttpGet]
    public IActionResult GetSalud()
    {
        return Ok(ApiResponse<object>.Ok(new { ok = true }, "Servidor operativo."));
    }
}

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly DbService _db;

    public AuthController(DbService db) => _db = db;

    [HttpPost("registro")]
    public async Task<IActionResult> Registro([FromBody] UsuarioCreateDto body)
    {
        try
        {
            if (!Validators.ValidateRut(body.Rut, out var rut, out var rutErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", rutErr));
            if (!Validators.ValidateName(body.Nombre, "nombre", out var nombres, out var nomErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", nomErr));
            if (!Validators.ValidateName(body.Apellido, "apellido", out var apellidos, out var apeErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", apeErr));
            if (!Validators.ValidateEmail(body.Correo, out var correo, out var emailErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", emailErr));
            if (!Validators.ValidateBirthDate(body.FechaNacimiento, out var nacimiento, out var birthErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", birthErr));
            if (!Validators.ValidatePhone(body.Telefono, out var telefono, out var phoneErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", phoneErr));
            if (!Validators.ValidatePassword(body.Password, out var passErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", passErr));

            var calleRaw = body.Direccion?.Calle ?? body.Calle;
            var numRaw = body.Direccion?.Numero ?? body.Numero;
            var comunaRaw = body.Direccion?.Comuna ?? body.Comuna;
            var regionRaw = body.Direccion?.Region ?? body.Region;

            if (!Validators.ValidateStreet(calleRaw, out var calle, out var streetErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", streetErr));
            if (!int.TryParse(numRaw, out var numero) || numero < 1)
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "El número de la dirección solo puede contener dígitos"));

            await using var conn = await _db.OpenConnectionAsync();

            await using (var chkRut = new NpgsqlCommand(
                "SELECT 1 FROM usuario WHERE replace(replace(upper(rut), '.', ''), '-', '') = replace(replace(upper(@r), '.', ''), '-', '')", conn))
            {
                chkRut.Parameters.AddWithValue("r", rut);
                if (await chkRut.ExecuteScalarAsync() != null)
                    return Conflict(ApiResponse<object?>.Fail("Ese RUT ya está registrado", "rut: ya existe un usuario con ese RUT."));
            }

            await using (var chkMail = new NpgsqlCommand("SELECT 1 FROM correo WHERE lower(email) = lower(@e)", conn))
            {
                chkMail.Parameters.AddWithValue("e", correo);
                if (await chkMail.ExecuteScalarAsync() != null)
                    return Conflict(ApiResponse<object?>.Fail("El correo ya está registrado.", "correo: ya existe un usuario con ese correo."));
            }

            await using (var chkPhone = new NpgsqlCommand("SELECT 1 FROM telefono WHERE numero = @t", conn))
            {
                chkPhone.Parameters.AddWithValue("t", telefono);
                if (await chkPhone.ExecuteScalarAsync() != null)
                    return Conflict(ApiResponse<object?>.Fail("Ese teléfono ya está registrado", "telefono: ya existe un usuario con ese teléfono."));
            }

            var comunaId = await DbService.ResolveComunaIdAsync(conn, comunaRaw, regionRaw);
            var postal = await DbService.NextIdAsync(conn, "direccion", "c_postal");
            var passwordHash = BCrypt.Net.BCrypt.HashPassword(body.Password, 10);

            await using var tx = await conn.BeginTransactionAsync();
            await using (var insUser = new NpgsqlCommand(
                @"INSERT INTO usuario (rut, nombres, apellidos, ""contraseña"", fecha_nacimiento)
                  VALUES (@r, @n, @a, @c, @f)", conn, tx))
            {
                insUser.Parameters.AddWithValue("r", rut);
                insUser.Parameters.AddWithValue("n", nombres);
                insUser.Parameters.AddWithValue("a", apellidos);
                insUser.Parameters.AddWithValue("c", passwordHash);
                insUser.Parameters.AddWithValue("f", nacimiento);
                await insUser.ExecuteNonQueryAsync();
            }

            await using (var insCli = new NpgsqlCommand("INSERT INTO cliente (id_usuario) VALUES (@r)", conn, tx))
            {
                insCli.Parameters.AddWithValue("r", rut);
                await insCli.ExecuteNonQueryAsync();
            }

            await using (var insMail = new NpgsqlCommand("INSERT INTO correo (email, usuario_id) VALUES (@e, @r)", conn, tx))
            {
                insMail.Parameters.AddWithValue("e", correo);
                insMail.Parameters.AddWithValue("r", rut);
                await insMail.ExecuteNonQueryAsync();
            }

            await using (var insTel = new NpgsqlCommand("INSERT INTO telefono (numero, codigo_pais, usuario_id) VALUES (@t, '+56', @r)", conn, tx))
            {
                insTel.Parameters.AddWithValue("t", telefono);
                insTel.Parameters.AddWithValue("r", rut);
                await insTel.ExecuteNonQueryAsync();
            }

            await using (var insDir = new NpgsqlCommand(
                "INSERT INTO direccion (c_postal, numero, calle, comuna_id, usuario_id) VALUES (@p, @num, @calle, @cid, @r)", conn, tx))
            {
                insDir.Parameters.AddWithValue("p", postal);
                insDir.Parameters.AddWithValue("num", numero);
                insDir.Parameters.AddWithValue("calle", calle);
                insDir.Parameters.AddWithValue("cid", comunaId);
                insDir.Parameters.AddWithValue("r", rut);
                await insDir.ExecuteNonQueryAsync();
            }

            await tx.CommitAsync();

            var created = new { rut, nombre = nombres, roles = new[] { "cliente" } };
            return StatusCode(StatusCodes.Status201Created, ApiResponse<object>.Ok(created, "Usuario creado con éxito."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(StatusCodes.Status500InternalServerError,
                ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginDto body)
    {
        try
        {
            if (!Validators.ValidateRut(body.Rut, out var rut, out var rutErr))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", rutErr));
            if (string.IsNullOrWhiteSpace(body.Password))
                return BadRequest(ApiResponse<object?>.Fail("Datos inválidos.", "Ingresa tu contraseña"));

            var role = body.Role == "administrador" ? "administrador" : body.Role == "emprendedor" ? "emprendedor" : "cliente";

            await using var conn = await _db.OpenConnectionAsync();
            await using var cmd = new NpgsqlCommand(
                @"SELECT u.rut, u.nombres, u.""contraseña"", COALESCE(u.es_admin, FALSE), COALESCE(u.activo, TRUE),
                         EXISTS (SELECT 1 FROM cliente c WHERE c.id_usuario = u.rut),
                         EXISTS (SELECT 1 FROM emprendedor e WHERE e.id_usuario = u.rut)
                  FROM usuario u
                  WHERE replace(replace(upper(u.rut), '.', ''), '-', '') = replace(replace(upper(@r), '.', ''), '-', '')", conn);
            cmd.Parameters.AddWithValue("r", rut);

            await using var reader = await cmd.ExecuteReaderAsync();
            if (!await reader.ReadAsync())
                return BadRequest(ApiResponse<object?>.Fail("El RUT o la contraseña no coinciden"));

            var dbRut = reader.GetString(0);
            var dbNombre = reader.GetString(1);
            var dbClave = reader.GetString(2);
            var esAdmin = reader.GetBoolean(3);
            var activo = reader.GetBoolean(4);
            var esCliente = reader.GetBoolean(5);
            var esEmprendedor = reader.GetBoolean(6);

            if (!dbClave.StartsWith("$2") || !BCrypt.Net.BCrypt.Verify(body.Password, dbClave))
                return BadRequest(ApiResponse<object?>.Fail("El RUT o la contraseña no coinciden"));

            if (!activo)
                return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Esta cuenta está bloqueada"));
            if (role == "administrador" && !esAdmin)
                return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail("Esta cuenta no está registrada como administrador"));
            if (role == "emprendedor" && !esEmprendedor)
                return BadRequest(ApiResponse<object?>.Fail("Esta cuenta no está registrada como emprendedor"));
            if (role == "cliente" && !esCliente)
                return BadRequest(ApiResponse<object?>.Fail("Esta cuenta no está registrada como cliente"));

            var roles = new List<string>();
            if (esCliente) roles.Add("cliente");
            if (esEmprendedor) roles.Add("emprendedor");
            if (esAdmin) roles.Add("administrador");

            var token = JwtHelper.SignToken(dbRut, dbNombre, esAdmin, roles);
            var session = new { token, rut = dbRut, nombre = dbNombre, roles };
            return Ok(ApiResponse<object>.Ok(session, "Inicio de sesión exitoso."));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[Enbu.Api Error] {ex.Message}");
            return StatusCode(StatusCodes.Status500InternalServerError,
                ApiResponse<object?>.Fail("Error interno del servidor."));
        }
    }
}
