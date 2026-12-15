namespace ServicioSocialITESRC.Models.DTOs;

public class CarreraAdminDTO
{
    public int Id { get; set; }
    public string NombreCarrera { get; set; } = string.Empty;
    public string LetraCarrera { get; set; } = string.Empty;
}

public class CarreraAdminEdicionDTO
{
    public string NombreCarrera { get; set; } = string.Empty;
    public string LetraCarrera { get; set; } = string.Empty;
}
