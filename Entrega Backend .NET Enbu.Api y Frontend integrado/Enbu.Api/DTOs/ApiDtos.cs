namespace Enbu.Api.DTOs;

public class UsuarioDto
{
    public string Rut { get; set; } = "";
    public string Nombre { get; set; } = "";
    public string Apellido { get; set; } = "";
    public string Correo { get; set; } = "";
    public List<string> Telefonos { get; set; } = new();
    public string? FechaNacimiento { get; set; }
    public List<string> Roles { get; set; } = new();
    public bool Activo { get; set; } = true;
    public List<DireccionDto> Direcciones { get; set; } = new();
}

public class DireccionDto
{
    public int? Id { get; set; }
    public string Calle { get; set; } = "";
    public string Numero { get; set; } = "";
    public string Comuna { get; set; } = "";
    public string Region { get; set; } = "";
}

public class UsuarioCreateDto
{
    public string Rut { get; set; } = "";
    public string Nombre { get; set; } = "";
    public string? Apellido { get; set; }
    public string Correo { get; set; } = "";
    public string? FechaNacimiento { get; set; }
    public string? Telefono { get; set; }
    public List<string>? Telefonos { get; set; }
    public string? Password { get; set; }
    public DireccionDto? Direccion { get; set; }
    public List<DireccionDto>? Direcciones { get; set; }
    public string? Calle { get; set; }
    public string? Numero { get; set; }
    public string? Comuna { get; set; }
    public string? Region { get; set; }
    public List<string>? Roles { get; set; }
    public bool? Activo { get; set; }
}

public class LoginDto
{
    public string Rut { get; set; } = "";
    public string Password { get; set; } = "";
    public string? Role { get; set; }
}

public class CambioClaveDto
{
    public string Actual { get; set; } = "";
    public string Nueva { get; set; } = "";
}

public class CategoriaDto
{
    public int Id { get; set; }
    public string Nombre { get; set; } = "";
    public string? Descripcion { get; set; }
    public bool Activa { get; set; } = true;
    public int? PadreId { get; set; }
}

public class CategoriaCreateDto
{
    public string? Nombre { get; set; }
    public string? Label { get; set; }
    public string? Descripcion { get; set; }
    public bool? Activa { get; set; }
    public int? PadreId { get; set; }
}

public class ProductoDto
{
    public int Id { get; set; }
    public string Nombre { get; set; } = "";
    public decimal Precio { get; set; }
    public int? Stock { get; set; }
    public string? Sku { get; set; }
    public int CategoriaId { get; set; }
    public string Categoria { get; set; } = "";
    public string Tipo { get; set; } = "producto";
    public int? RestriccionEdad { get; set; }
    public string? Modalidad { get; set; }
    public Dictionary<string, object>? Especificaciones { get; set; }
}
