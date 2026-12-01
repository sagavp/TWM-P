using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Enbu.Api.Migrations;

/// <summary>
/// Migración inicial parcial con las 3 tablas base (region, categoria y usuario).
/// El esquema completo de 28 tablas normalizadas se inicializa mediante el script SQL del proyecto (create_tables.txt / ENTREGA_Script_SQL (1).txt) y se complementa al iniciar con DatabaseSeeder.
/// </summary>
public partial class InitialCreate : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(@"
            CREATE TABLE IF NOT EXISTS region (
                id_region INTEGER PRIMARY KEY,
                nombre VARCHAR(45) NOT NULL,
                superficie NUMERIC(10, 2)
            );
            CREATE TABLE IF NOT EXISTS categoria (
                id_categoria INTEGER PRIMARY KEY,
                ubicacion_pasillo VARCHAR(15),
                nombre_categoria VARCHAR(30) NOT NULL,
                descripcion VARCHAR(50),
                activa BOOLEAN DEFAULT TRUE,
                categoria_padre_id INTEGER REFERENCES categoria(id_categoria) ON DELETE SET NULL
            );
            CREATE TABLE IF NOT EXISTS usuario (
                rut VARCHAR(12) PRIMARY KEY,
                nombres VARCHAR(30) NOT NULL,
                apellidos VARCHAR(30) NOT NULL,
                ""contraseña"" VARCHAR(72) NOT NULL,
                fecha_nacimiento DATE NOT NULL,
                fecha_inicio_actividades DATE,
                es_admin BOOLEAN NOT NULL DEFAULT FALSE,
                activo BOOLEAN NOT NULL DEFAULT TRUE
            );
        ");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(@"
            DROP TABLE IF EXISTS usuario CASCADE;
            DROP TABLE IF EXISTS categoria CASCADE;
            DROP TABLE IF EXISTS region CASCADE;
        ");
    }
}
