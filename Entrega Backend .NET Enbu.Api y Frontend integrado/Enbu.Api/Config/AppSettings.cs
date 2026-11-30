namespace Enbu.Api.Config;

public static class AppSettings
{
    public static string GetConnectionString(IConfiguration configuration)
    {
        var envConn = Environment.GetEnvironmentVariable("CONNECTION_STRING");
        if (!string.IsNullOrWhiteSpace(envConn))
            return envConn;

        return configuration.GetConnectionString("Default")
            ?? "Host=localhost;Port=5432;Database=enbu;Username=postgres;Password=1212";
    }

    public static string GetJwtSecret()
    {
        var secret = Environment.GetEnvironmentVariable("JWT_SECRET");
        if (string.IsNullOrWhiteSpace(secret) || secret.Length < 32)
            return "enbu-dev-secret-key-min-32-chars-long!";
        return secret;
    }

    public static int GetPort()
    {
        var raw = Environment.GetEnvironmentVariable("PORT");
        return int.TryParse(raw, out var port) && port > 0 ? port : 3001;
    }
}
