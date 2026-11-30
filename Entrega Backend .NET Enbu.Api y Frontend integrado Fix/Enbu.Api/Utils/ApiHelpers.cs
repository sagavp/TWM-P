using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Text.RegularExpressions;
using Enbu.Api.Config;
using Microsoft.IdentityModel.Tokens;

namespace Enbu.Api.Utils;

// Formato estándar de respuesta JSON exigido por Contenido backend-1.pdf (Diapositivas 35 y 36)
public class ApiResponse<T>
{
    public bool Success { get; set; }
    public string Message { get; set; } = "";
    public T? Data { get; set; }
    public List<string>? Errors { get; set; }

    public static ApiResponse<T> Ok(T data, string message = "Operación exitosa.") =>
        new() { Success = true, Message = message, Data = data, Errors = null };

    public static ApiResponse<object?> Fail(string message, params string[] errors) =>
        new()
        {
            Success = false,
            Message = message,
            Data = null,
            Errors = errors.Length > 0 ? errors.ToList() : null,
        };
}

public static class Validators
{
    private static readonly Regex EmailRegex = new(@"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$");
    private static readonly Regex NameRegex = new(@"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?: [A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$");
    private static readonly Regex StreetRegex = new(@"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 ]+$");
    private static readonly Regex CompanyNameRegex = new(@"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9. ]+$");
    private static readonly Regex UrlRegex = new(@"^(https?:\/\/)?[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}(\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=-]*)?$");

    public static char RutCheckDigit(string body)
    {
        var sum = 0;
        var factor = 2;
        for (var i = body.Length - 1; i >= 0; i--)
        {
            sum += (body[i] - '0') * factor;
            factor = factor == 7 ? 2 : factor + 1;
        }
        var rest = 11 - (sum % 11);
        if (rest == 11) return '0';
        if (rest == 10) return 'K';
        return (char)('0' + rest);
    }

    public static string FormatRut(string? raw)
    {
        var clean = Regex.Replace((raw ?? "").ToUpperInvariant(), @"[^0-9K]", "");
        clean = Regex.Replace(clean, @"K(?=.)", "");
        if (clean.Length <= 1) return clean;
        var body = clean[..^1];
        var dv = clean[^1];
        var dotted = Regex.Replace(body, @"\B(?=(\d{3})+(?!\d))", ".");
        return $"{dotted}-{dv}";
    }

    public static bool ValidateRut(string? raw, out string formatted, out string error)
    {
        formatted = "";
        error = "";
        if (string.IsNullOrWhiteSpace(raw))
        {
            error = "Ingresa tu Rut";
            return false;
        }
        var clean = Regex.Replace(raw.ToUpperInvariant(), @"[^0-9K]", "");
        clean = Regex.Replace(clean, @"K(?=.)", "");
        if (!Regex.IsMatch(clean, @"^\d{7,8}[0-9K]$"))
        {
            error = "Ingresa un RUT con formato 12.345.678-5";
            return false;
        }
        if (RutCheckDigit(clean[..^1]) != clean[^1])
        {
            error = "El dígito verificador del RUT no es válido";
            return false;
        }
        formatted = FormatRut(raw);
        return true;
    }

    public static bool ValidateName(string? value, string field, out string clean, out string error)
    {
        clean = (value ?? "").Trim();
        error = "";
        if (string.IsNullOrWhiteSpace(clean))
        {
            error = $"Ingresa tu {field}";
            return false;
        }
        if (clean.Length < 2 || clean.Length > 30 || !NameRegex.IsMatch(clean))
        {
            error = $"El {field} solo puede contener letras (entre 2 y 30 caracteres)";
            return false;
        }
        return true;
    }

    public static bool ValidateEmail(string? value, out string clean, out string error)
    {
        clean = (value ?? "").Trim();
        error = "";
        if (string.IsNullOrWhiteSpace(clean))
        {
            error = "Ingresa tu correo electrónico";
            return false;
        }
        if (clean.Length > 50 || !EmailRegex.IsMatch(clean))
        {
            error = "El correo no tiene un formato válido.";
            return false;
        }
        return true;
    }

    public static bool ValidatePhone(string? value, out int number, out string error)
    {
        number = 0;
        error = "";
        var text = Regex.Replace(value ?? "", @"\s+", "");
        if (text.StartsWith("+56"))
            text = text[3..];
        else if (text.StartsWith("56") && text.Length == 11)
            text = text[2..];
        if (string.IsNullOrWhiteSpace(text))
        {
            error = "Ingresa tu teléfono";
            return false;
        }
        if (!Regex.IsMatch(text, @"^\d{8,10}$") || !int.TryParse(text, out number))
        {
            error = "El teléfono debe tener entre 8 y 10 dígitos numéricos";
            return false;
        }
        return true;
    }

    public static bool ValidateBirthDate(string? value, out DateOnly birth, out string error)
    {
        birth = new DateOnly(1990, 1, 15);
        error = "";
        if (string.IsNullOrWhiteSpace(value))
        {
            error = "Ingresa tu fecha de nacimiento";
            return false;
        }
        if (!DateOnly.TryParse(value, out birth))
        {
            error = "La fecha de nacimiento no es válida";
            return false;
        }
        var today = DateOnly.FromDateTime(DateTime.Today);
        if (birth > today)
        {
            error = "La fecha no puede ser futura";
            return false;
        }
        if (birth < new DateOnly(1940, 1, 1))
        {
            error = "La fecha de nacimiento debe ser posterior a 1940-01-01";
            return false;
        }
        return true;
    }

    public static bool ValidateStreet(string? value, out string clean, out string error)
    {
        clean = (value ?? "").Trim();
        error = "";
        if (string.IsNullOrWhiteSpace(clean))
        {
            error = "Ingresa la calle";
            return false;
        }
        if (clean.Length < 3 || clean.Length > 30 || !StreetRegex.IsMatch(clean))
        {
            error = "La calle solo puede tener letras, números y espacios";
            return false;
        }
        return true;
    }

    public static bool ValidatePassword(string? value, out string error)
    {
        var text = value ?? "";
        error = "";
        if (string.IsNullOrWhiteSpace(text))
        {
            error = "Ingresa tu contraseña";
            return false;
        }
        if (Regex.IsMatch(text, @"\s"))
        {
            error = "La contraseña no puede tener espacios";
            return false;
        }
        if (text.Length < 8 || text.Length > 72)
        {
            error = "La contraseña debe tener entre 8 y 72 caracteres";
            return false;
        }
        if (!Regex.IsMatch(text, @"[A-Za-z]") || !Regex.IsMatch(text, @"\d"))
        {
            error = "La contraseña debe combinar letras y números";
            return false;
        }
        return true;
    }

    public static bool ValidateCompanyName(string? value, out string clean, out string error)
    {
        clean = Regex.Replace((value ?? "").Trim(), @"\s{2,}", " ");
        error = "";
        if (string.IsNullOrWhiteSpace(clean))
        {
            error = "Ingresa el nombre de la empresa";
            return false;
        }
        if (clean.Length < 2 || clean.Length > 60 || !CompanyNameRegex.IsMatch(clean) || !Regex.IsMatch(clean, @"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]"))
        {
            error = "El nombre de la empresa solo admite letras, números, puntos y espacios (2 a 60 caracteres)";
            return false;
        }
        return true;
    }

    public static bool ValidateUrl(string? value, out string clean, out string error)
    {
        clean = (value ?? "").Trim();
        error = "";
        if (string.IsNullOrEmpty(clean))
            return true;
        if (clean.Length > 60)
        {
            error = "El sitio web admite hasta 60 caracteres";
            return false;
        }
        if (!UrlRegex.IsMatch(clean))
        {
            error = "Ingresa un sitio web válido (ej: https://mitienda.cl)";
            return false;
        }
        return true;
    }

    // Cálculo exacto de IVA 19% que cumple chk_detalle_iva y chk_detalle_bruto de create_tables.txt
    public static (int Neto, int Iva, int Total) ComputeValidTax(decimal rawTotal)
    {
        var target = Math.Max(0, (int)Math.Round(rawTotal));
        var neto = (int)Math.Round(target / 1.19m);
        var iva = (int)Math.Round(neto * 0.19m);
        if (neto + iva != target)
        {
            for (var delta = -2; delta <= 2; delta++)
            {
                var cand = Math.Max(0, neto + delta);
                var candIva = (int)Math.Round(cand * 0.19m);
                if (cand + candIva == target)
                {
                    neto = cand;
                    iva = candIva;
                    break;
                }
            }
        }
        return (neto, iva, neto + iva);
    }
}

public static class JwtHelper
{
    public static string SignToken(string rut, string nombre, bool admin)
    {
        var secret = Encoding.UTF8.GetBytes(AppSettings.GetJwtSecret());
        var handler = new JwtSecurityTokenHandler();
        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(new[]
            {
                new Claim("rut", rut),
                new Claim("nombre", nombre),
                new Claim("admin", admin ? "true" : "false"),
            }),
            Expires = DateTime.UtcNow.AddHours(8),
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(secret),
                SecurityAlgorithms.HmacSha256Signature
            ),
        };
        var token = handler.CreateToken(descriptor);
        return handler.WriteToken(token);
    }

    public static string SignToken(string rut, string nombre, bool admin, IEnumerable<string>? roles)
    {
        var secret = Encoding.UTF8.GetBytes(AppSettings.GetJwtSecret());
        var handler = new JwtSecurityTokenHandler();
        var roleStr = roles != null ? string.Join(",", roles) : (admin ? "administrador" : "cliente");
        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(new[]
            {
                new Claim("rut", rut),
                new Claim("nombre", nombre),
                new Claim("admin", admin ? "true" : "false"),
                new Claim("roles", roleStr),
            }),
            Expires = DateTime.UtcNow.AddHours(8),
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(secret),
                SecurityAlgorithms.HmacSha256Signature
            ),
        };
        var token = handler.CreateToken(descriptor);
        return handler.WriteToken(token);
    }

    public static bool IsSellerOrAdmin((string Rut, string Nombre, bool Admin, string[] Roles) user) =>
        user.Admin || user.Roles.Any(r => r.Equals("emprendedor", StringComparison.OrdinalIgnoreCase));

    public static (string Rut, string Nombre, bool Admin, string[] Roles)? VerifyToken(HttpRequest request)
    {
        var auth = request.Headers.Authorization.FirstOrDefault() ?? "";
        if (!auth.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            return null;
        var token = auth[7..].Trim();
        if (string.IsNullOrWhiteSpace(token))
            return null;

        try
        {
            var secret = Encoding.UTF8.GetBytes(AppSettings.GetJwtSecret());
            var handler = new JwtSecurityTokenHandler { MapInboundClaims = false };
            var principal = handler.ValidateToken(token, new TokenValidationParameters
            {
                ValidateIssuer = false,
                ValidateAudience = false,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(secret),
                ClockSkew = TimeSpan.FromMinutes(2),
            }, out _);

            var rut = principal.FindFirst("rut")?.Value ?? "";
            if (string.IsNullOrWhiteSpace(rut))
                return null;
            var nombre = principal.FindFirst("nombre")?.Value ?? "Cliente";
            var admin = principal.FindFirst("admin")?.Value == "true";
            var roles = principal.FindAll("roles")
                .Concat(principal.FindAll(ClaimTypes.Role))
                .SelectMany(c => c.Value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();
            if (admin && !roles.Any(r => r.Equals("administrador", StringComparison.OrdinalIgnoreCase)))
                roles.Add("administrador");
            if (roles.Count == 0)
                roles.Add("cliente");
            return (rut, nombre, admin, roles.ToArray());
        }
        catch
        {
            return null;
        }
    }
}
