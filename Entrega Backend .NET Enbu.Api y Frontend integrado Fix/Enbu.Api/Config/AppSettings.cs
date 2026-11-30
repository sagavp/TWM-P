using System.Security.Cryptography;

namespace Enbu.Api.Config;

public static class AppSettings
{
    private static readonly string EphemeralSecret = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
    private static bool _warnedSecret;

    public static string GetConnectionString(IConfiguration configuration)
    {
        var envConn = Environment.GetEnvironmentVariable("CONNECTION_STRING");
        if (!string.IsNullOrWhiteSpace(envConn))
            return envConn;

        var configConn = configuration.GetConnectionString("Default");
        if (!string.IsNullOrWhiteSpace(configConn))
            return configConn;

        throw new InvalidOperationException("CONNECTION_STRING no configurada. Crea Enbu.Api/.env a partir de .env.example.");
    }

    public static string GetJwtSecret()
    {
        var secret = Environment.GetEnvironmentVariable("JWT_SECRET");
        if (string.IsNullOrWhiteSpace(secret) || secret.Length < 32)
        {
            if (!_warnedSecret)
            {
                _warnedSecret = true;
                Console.Error.WriteLine("[Enbu.Api Warning] JWT_SECRET no configurado o menor a 32 caracteres; usando clave efímera en memoria.");
            }
            return EphemeralSecret;
        }
        return secret;
    }

    public static int GetPort()
    {
        var raw = Environment.GetEnvironmentVariable("PORT");
        return int.TryParse(raw, out var port) && port > 0 ? port : 3001;
    }
}
