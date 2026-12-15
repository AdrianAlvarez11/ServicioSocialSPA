using Microsoft.AspNetCore.Http;

namespace ServicioSocialITESRC.Models.DTOs
{
    public class CartaCompromisoDTO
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

    public class UploadCartaCompromisoDTO
    {
        public IFormFile Archivo { get; set; }
    }

    public class EvaluarCartaCompromisoDTO
    {
        public int IdTramite { get; set; }
        public int IdEstado { get; set; }
        public string? MotivoRechazo { get; set; }
        public DateTime? FechaEnvioUtc { get; set; }
        public DateTime? FechaRevisionUtc { get; set; }
    }

    public class CartaCompromisoListaAdminDTO
    {
        public int Id { get; set; }
        public int IdTramite { get; set; }
        public string NombreCompleto { get; set; }
        public string NumeroControl { get; set; }
        public string Carrera { get; set; }
        public string Estado { get; set; }
        public string? MotivoRechazo { get; set; }
        public DateTime? FechaEnvioUtc { get; set; }
        public DateTime? FechaRevisionUtc { get; set; }
    }
}
