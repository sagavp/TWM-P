using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Enbu.Api.Models;

[Table("usuario")]
public class Usuario
{
    [Key]
    [Column("rut")]
    public string Rut { get; set; } = "";

    [Column("nombres")]
    public string Nombres { get; set; } = "";

    [Column("apellidos")]
    public string Apellidos { get; set; } = "";

    [Column("contraseña")]
    public string PasswordHash { get; set; } = "";

    [Column("fecha_nacimiento")]
    public DateOnly? FechaNacimiento { get; set; }

    [Column("es_admin")]
    public bool EsAdmin { get; set; }

    [Column("activo")]
    public bool Activo { get; set; } = true;
}

[Table("categoria")]
public class Categoria
{
    [Key]
    [Column("id_categoria")]
    public int Id { get; set; }

    [Column("ubicacion_pasillo")]
    public string? UbicacionPasillo { get; set; }

    [Column("nombre_categoria")]
    public string Nombre { get; set; } = "";

    [Column("descripcion")]
    public string? Descripcion { get; set; }

    [Column("activa")]
    public bool Activa { get; set; } = true;

    [Column("categoria_padre_id")]
    public int? PadreId { get; set; }
}

[Table("producto")]
public class Producto
{
    [Key]
    [Column("codigo_item")]
    public int Id { get; set; }

    [Column("nombre")]
    public string Nombre { get; set; } = "";

    [Column("estado_uso")]
    public bool EstadoUso { get; set; } = true;

    [Column("precio_base")]
    public decimal Precio { get; set; }

    [Column("sku")]
    public string? Sku { get; set; }

    [Column("cantidad_disponible")]
    public int Stock { get; set; }

    [Column("categoria_id")]
    public int CategoriaId { get; set; }
}

[Table("servicio")]
public class Servicio
{
    [Key]
    [Column("codigo_item")]
    public int Id { get; set; }

    [Column("nombre")]
    public string Nombre { get; set; } = "";

    [Column("tarifa_base")]
    public decimal Precio { get; set; }

    [Column("modalidad")]
    public string? Modalidad { get; set; }

    [Column("restriccion_edad")]
    public int RestriccionEdad { get; set; }

    [Column("categoria_id")]
    public int CategoriaId { get; set; }
}
