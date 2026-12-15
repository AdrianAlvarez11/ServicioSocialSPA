using System.Collections.Generic;

namespace ServicioSocialITESRC.Models.DTOs
{
    public class DashboardAlumnoDTO
    {
        public string NombreCompleto { get; set; } = null!;
        public string NumeroControl { get; set; } = null!;
        public int HorasAcumuladas { get; set; }
        public string Carrera { get; set; } = string.Empty;
        public string EstadoTramite { get; set; } = string.Empty;
        public DateTime? FechaInicio { get; set; }
        public DateTime? FechaCierre { get; set; }
        public bool PuedeGenerarConstanciaTerminacion { get; set; }

        public DocumentoEstadoDTO Solicitud { get; set; } = null!;
        public DocumentoEstadoDTO CartaCompromiso { get; set; } = null!;
        public DocumentoEstadoDTO CartaPresentacion { get; set; } = null!;
        public List<DocumentoEstadoDTO> ReportesBimestrales { get; set; } = new();
        public DocumentoEstadoDTO CartaTerminacion { get; set; } = null!;
        
        public List<DocumentoEstadoDTO> Constancias { get; set; } = new();
    }

    public class DocumentoEstadoDTO
    {
        public int? Id { get; set; }
        public int? IdTramite { get; set; }
        public int IdEstado { get; set; } // Map to EstadosEnum.Estados (or 0 if missing, -1 if locked)
        public string EstadoString { get; set; } = string.Empty; // e.g. "En revision", "Aprobado", "Cancelado"
        public string? Fecha { get; set; } 
        public DateTime? FechaEnvioUtc { get; set; }
        public DateTime? FechaRevisionUtc { get; set; }
        public string? NombreDocumento { get; set; }
        public int? NumeroReporte { get; set; }
        public string? ArchivoUrl { get; set; }
        public int? Horas { get; set; }
    }
}
