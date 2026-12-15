using Microsoft.AspNetCore.Http;

namespace ServicioSocialITESRC.Models.DTOs
{
    public class GuardarConstanciaDTO
    {
        public int? Id { get; set; }
        public string NombreDocumento { get; set; } = string.Empty;
        public int Horas { get; set; }
        public string? NumeroControles { get; set; }
        public IFormFile? Archivo { get; set; }
    }

    public class ConstanciaListaAdminDTO
    {
        public int Id { get; set; }
        public string NombreDocumento { get; set; } = string.Empty;
        public int Horas { get; set; }
        public string FechaRegistro { get; set; } = string.Empty;
        public int CantidadAlumnos { get; set; }
        public int TramitesActivos { get; set; }
        public bool Activa { get; set; }
        public string NumeroControles { get; set; } = string.Empty;
        public string ArchivoUrl { get; set; } = string.Empty;
        public List<AlumnoConstanciaAdminDTO> Alumnos { get; set; } = new();
    }

    public class ConstanciasPaginaAdminDTO
    {
        public List<ConstanciaListaAdminDTO> Items {get;set;} = new();
        public int Total {get;set;}
        public bool HasMore {get;set;}
        public string? NextCursor {get;set;}
        public List<string> Carreras {get;set;} = new();
        public List<int> Anios {get;set;} = new();
    }
    public class AlumnosConstanciaPaginaDTO
    {
        public int Id {get;set;}
        public string NombreDocumento {get;set;} = "";
        public int Horas {get;set;}
        public List<AlumnoConstanciaAdminDTO> Items {get;set;} = new();
        public int Total {get;set;}
        public bool HasMore {get;set;}
        public string? NextCursor {get;set;}
    }

    public class BusquedaAlumnosConstanciaPaginaDTO
    {
        public List<AlumnoConstanciaAdminDTO> Items {get;set;} = new();
        public List<AlumnoConstanciaAdminDTO> Seleccionados {get;set;} = new();
        public int Total {get;set;}
        public bool HasMore {get;set;}
        public string? NextCursor {get;set;}
    }

    public class AlumnoConstanciaAdminDTO
    {
        public int IdAlumno { get; set; }
        public string NumeroControl { get; set; } = string.Empty;
        public string NombreCompleto { get; set; } = string.Empty;
        public string Carrera { get; set; } = string.Empty;
        public int? IdUltimoTramite { get; set; }
        public bool TieneTramiteActivo { get; set; }
    }

    public class ConstanciaDetalleAdminDTO
    {
        public int Id { get; set; }
        public string NombreDocumento { get; set; } = string.Empty;
        public int Horas { get; set; }
        public string FechaRegistro { get; set; } = string.Empty;
        public string NumeroControles { get; set; } = string.Empty;
        public string ArchivoUrl { get; set; } = string.Empty;
    }

    public class ResultadoConstanciaDTO
    {
        public int Id { get; set; }
        public string NombreDocumento { get; set; } = string.Empty;
        public List<string> Encontrados { get; set; } = new();
        public List<string> NoEncontrados { get; set; } = new();
        public List<string> Invalidos { get; set; } = new();
    }
}
