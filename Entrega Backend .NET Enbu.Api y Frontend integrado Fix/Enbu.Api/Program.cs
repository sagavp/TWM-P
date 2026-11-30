using DotNetEnv;
using Enbu.Api.Config;
using Enbu.Api.Data;
using Enbu.Api.Middlewares;
using Enbu.Api.Seeds;
using Enbu.Api.Services;
using Enbu.Api.Utils;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi.Models;

// Carga opcional de archivo .env (Diapositiva 19 de Contenido backend-1.pdf)
if (File.Exists(".env"))
{
    Env.Load(".env");
}

var builder = WebApplication.CreateBuilder(args);

var connectionString = AppSettings.GetConnectionString(builder.Configuration);
var port = AppSettings.GetPort();

// Escuchar en todas las interfaces de red (0.0.0.0) para que también funcione en la Raspberry Pi (Diapositiva 50)
builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

builder.Services.AddControllers()
    .ConfigureApiBehaviorOptions(options =>
    {
        // Reemplaza ProblemDetails por el formato {success, message, data, errors} (Diapositiva 37)
        options.InvalidModelStateResponseFactory = context =>
        {
            var errors = context.ModelState.Values
                .SelectMany(v => v.Errors)
                .Select(e => e.ErrorMessage)
                .ToArray();
            return new BadRequestObjectResult(ApiResponse<object?>.Fail("Datos inválidos.", errors));
        };
    });

builder.Services.AddDbContext<AppDbContext>(opt =>
    opt.UseNpgsql(connectionString));

builder.Services.AddSingleton<DbService>();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Enbu API (.NET / PostgreSQL)",
        Version = "v1",
        Description = "API REST del Marketplace Enbu con todos los endpoints de Usuarios, Empresas, Catálogo, Carrito, Compras, Cotizaciones, Interacciones y Administración.",
    });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "Ingresa el token JWT así: Bearer {tu_token}",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer",
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" },
            },
            Array.Empty<string>()
        },
    });
});

var app = builder.Build();

app.UseMiddleware<ExceptionHandlingMiddleware>();
app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    context.Response.Headers["Referrer-Policy"] = "no-referrer";
    await next();
});
app.UseCors();
app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "Enbu API v1");
    c.RoutePrefix = "swagger";
});
app.MapControllers();

try
{
    await DatabaseSeeder.InitializeAsync(connectionString);
    Console.WriteLine($"Base de datos PostgreSQL verificada. API Enbu (.NET) escuchando en http://localhost:{port}");
}
catch (Exception ex)
{
    Console.WriteLine($"Advertencia: PostgreSQL aún no conectado ({ex.Message}). API Enbu (.NET) en http://localhost:{port}");
}

app.Run();
