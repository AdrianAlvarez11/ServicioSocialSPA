namespace ServicioSocialITESRC.Models.DTOs
{
    public class ImagenDto
    {
        public string Base64 { get; set; } = string.Empty;
        public string Carpeta { get; set; } = string.Empty;
        public string NombreArchivo { get; set; } = string.Empty;  // ej. "firma_juan.png"
    }

    public class ImagenResponseDto
    {
        public string Url { get; set; } = string.Empty;
        public string Fecha { get; set; } = string.Empty;
    }

    public class VistaPreviaEncabezadoDto
    {
        public string Base64 { get; set; } = string.Empty;
        public string NombreDocumento { get; set; } = string.Empty;
    }

    public class PiePaginaDto
    {
        public string NombreDocumento { get; set; } = string.Empty;
        public string Clave { get; set; } = string.Empty;
        public DateTime Revision { get; set; }
    }

    public class ConfiguracionFirmanteDto
    {
        public string Nombre { get; set; } = string.Empty;
        public string Puesto { get; set; } = string.Empty;
    }
}
