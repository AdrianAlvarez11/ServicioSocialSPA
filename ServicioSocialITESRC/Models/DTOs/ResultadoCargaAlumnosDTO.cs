namespace ServicioSocialITESRC.Models.DTOs
{
    public class ResultadoCargaAlumnosDTO
    {

            public List<string> Agregados { get; set; } = new();
            public List<string> YaExistian { get; set; } = new();
            public List<string> Invalidos { get; set; } = new();

    }
}
