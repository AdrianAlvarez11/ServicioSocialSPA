namespace ServicioSocialITESRC.Models.Entities;

public partial class ConfiguracionPiePagina
{
    public int Id { get; set; }

    public string NombreDocumento { get; set; } = null!;

    public string Clave { get; set; } = null!;

    public DateTime Revision { get; set; }
}
