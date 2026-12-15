using Microsoft.AspNetCore.Http;

namespace ServicioSocialITESRC.Models.DTOs
{
    public class CartaTerminacionDTO
    {
        public int Id { get; set; }
        public int IdTramite { get; set; }
        public bool EsSoloLectura { get; set; }
        public int IdEstado { get; set; }
        public string? MotivoRechazo { get; set; }
        public string? Estado { get; set; }
        public DateTime? FechaEnvioUtc { get; set; }
        public DateTime? FechaRevisionUtc { get; set; }
    }

    public class UploadCartaTerminacionDTO
    {
        public IFormFile Archivo { get; set; } = null!;
    }

    public class EvaluarCartaTerminacionDTO
    {
        public int IdTramite { get; set; }
        public int IdEstado { get; set; }
        public string? MotivoRechazo { get; set; }
        public DateTime? FechaEnvioUtc { get; set; }
        public DateTime? FechaRevisionUtc { get; set; }
    }

    public class CartaTerminacionListaAdminDTO
    {
        public int Id { get; set; }
        public int IdTramite { get; set; }
        public string NombreCompleto { get; set; } = null!;
        public string NumeroControl { get; set; } = null!;
        public string Carrera { get; set; } = null!;
        public string Estado { get; set; } = null!;
        public string? MotivoRechazo { get; set; }
        public DateTime? FechaEnvioUtc { get; set; }
        public DateTime? FechaRevisionUtc { get; set; }
    }
}
