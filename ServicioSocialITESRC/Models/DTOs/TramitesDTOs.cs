namespace ServicioSocialITESRC.Models.DTOs
{
    public class SolicitudDTO
    {
        public int? IdTramite { get; set; }
        public string? VersionBorrador { get; set; }
        public int Id { get; set; }
        public int IdAlumno { get; set; }   
        public int IdCarrera { get; set; }
        public string? Sexo { get; set; }
        public string? Domicilio { get; set; }
        public string? Telefono { get; set; }
        public string? Periodo { get; set; } 
        public int? Semestre { get; set; }
        public string? LugarDireccion { get; set; }
        public string? Dependencia { get; set; } 
        public string? TitularDependencia { get; set; }
        public string? PuestoTitularDependencia { get; set; }
        public bool Externo { get; set; }
        public string? NombrePrograma { get; set; }
        public DateOnly? FechaInicioPrograma { get; set; }
        public DateOnly? FechaFinPrograma { get; set; }
        public string? ProgramaActividades { get; set; } 
        public string? TipoPrograma { get; set; }
        public string? MotivoRechazo { get; set; }
        public string? Observaciones { get; set; }

        public int IdEstado { get; set; } 

        
    }

    public class SolicitudViewDTO
    {
        public int IdAlumno { get; set; }
        public string? VersionBorrador { get; set; }
        public int? IdTramite { get; set; }

        public string NombreCompleto { get; set; }
        public string NumeroControl { get; set; }
        public string Correo { get; set; }
        public int IdCarrera { get; set; }

        // Booleano auxiliar para que el frontend sepa si bloquear el formulario
        public bool EsSoloLectura { get; set; }
        public DateTime? FechaEnvioUtc { get; set; }
        public DateTime? FechaRevisionUtc { get; set; }

        public List<CarreraDTO> Carreras { get; set; } = new();

        public List<string> DependenciasExistentes { get; set; }
        public List<string> TiposPrograma { get; set; } 

        

        public SolicitudDTO? Solicitud { get; set; }
    }

    
    //DTOs para admin

    
    public class SolicitudesListaAdminDTO
    {
        public int Id { get; set; }
        [System.Text.Json.Serialization.JsonIgnore] public int IdEstado { get; set; }
        [System.Text.Json.Serialization.JsonIgnore] public int IdEstadoTramite { get; set; }
        public int IdTramite { get; set; }
        public string? MotivoRechazo { get; set; }
        public string NombreCompleto { get; set; }
        public string NumeroControl { get; set; }
        public string Carrera { get; set; }

        public string Estado { get; set; }
        public DateTime? FechaEnvioUtc { get; set; }
        public DateTime? FechaRevisionUtc { get; set; }
    }
    public class SolicitudesPaginaAdminDTO
    {
        public List<SolicitudesListaAdminDTO> Items { get; set; } = new();
        public int Total { get; set; }
        public int Pendientes { get; set; }
        public int Rechazadas { get; set; }
        public bool HasMore { get; set; }
        public string? NextCursor { get; set; }
        public List<string> Carreras { get; set; } = new();
    }

    public class SolicitudAdminDTO
    {
        public int IdTramite { get; set; }
        public int Id { get; set; }
        public int IdEstado { get; set; }
        public string NombreCompleto { get; set; }=null!;
        public string NumeroControl { get; set; }=null!;
        public string Correo { get; set; }=null!;
        public int idCarrera { get; set; }
        public string Carrera { get; set; }=null!;
        public string Sexo { get; set; }=null!;
        public string Domicilio { get; set; }=null!;    
        public string Telefono { get; set; }=null!;
        public string Periodo { get; set; }=null!;  
        public int Semestre { get; set; }
        public string LugarDireccion { get; set; }=null!;
        public string Dependencia { get; set; }=null!;
        public string TitularDependencia { get; set; }=null!;
        public string PuestoTitularDependencia { get; set; } = null!;
        public bool Externo { get; set; }
        public string NombrePrograma { get; set; }=null!;   
        public DateOnly FechaInicioPrograma { get; set; }
        public DateOnly FechaFinPrograma { get; set; }
        public string ProgramaActividades { get; set; }=null!;
        public string? Observaciones { get; set; }
        public int? IdTipoPrograma { get; set; }
        public string? TipoPrograma { get; set; }
        public DateTime? FechaEnvioUtc { get; set; }
        public DateTime? FechaRevisionUtc { get; set; }

        public List<CarreraDTO> Carreras { get; set; } = new();

        public List<string> DependenciasExistentes { get; set; }=new();
        public List<string> TiposPrograma { get; set; }=new();
    }


    public class CarreraDTO
    {
        public int Id { get; set; }
        public string Nombre { get; set; } = null!;
    }

    public class ExpedienteFiltroDTO
    {
        public int? IdCarrera { get; set; }
        public int? IdEstado { get; set; }
        public int? AnioIngreso { get; set; }
        public int? AnioFinalizacion { get; set; }
        public string? Alumno { get; set; }
    }

    public class ExpedienteListaAdminDTO
    {
        public int? IdTramite { get; set; }
        public int IdAlumno { get; set; }
        public bool TieneTramite { get; set; }
        [System.Text.Json.Serialization.JsonIgnore] public DateTime? FechaOrden { get; set; }
        public string NumeroControl { get; set; } = null!;
        public string NombreCompleto { get; set; } = null!;
        public string Carrera { get; set; } = null!;
        public int IdEstado { get; set; }
        public string Estado { get; set; } = null!;
        public int Horas { get; set; }
    }

    public class ExpedienteDetalleAdminDTO
    {
        public int IdTramite { get; set; }
        public string NumeroControl { get; set; } = null!;
        public string NombreCompleto { get; set; } = null!;
        public string Carrera { get; set; } = null!;
        public int? Semestre { get; set; }
        public int Horas { get; set; }
        public int IdEstado { get; set; }
        public string Estado { get; set; } = null!;
        public DateTime? FechaInicio { get; set; }
        public DateTime? FechaCierre { get; set; }
        public bool EsUltimoTramite { get; set; }
        public SolicitudDTO? DatosSolicitud { get; set; }
        public List<DocumentoExpedienteAdminDTO> Documentos { get; set; } = new();
    }

    public class HistorialTramitesCanceladosAdminDTO
    {
        public string NumeroControl { get; set; } = null!;
        public string NombreCompleto { get; set; } = null!;
        public List<TramiteCanceladoResumenAdminDTO> Tramites { get; set; } = new();
    }

    public class TramiteCanceladoResumenAdminDTO
    {
        public int IdTramite { get; set; }
        public DateTime? FechaInicio { get; set; }
        public DateTime? FechaCierre { get; set; }
        public int Horas { get; set; }
        public string Estado { get; set; } = null!;
    }

    public class DocumentoExpedienteAdminDTO
    {
        public string Tipo { get; set; } = null!;
        public string Nombre { get; set; } = null!;
        public int? IdDocumento { get; set; }
        public int IdEstado { get; set; }
        public string Estado { get; set; } = null!;
        public string? Fecha { get; set; }
        public string? MotivoRechazo { get; set; }
        public string? Url { get; set; }
        public int? Horas { get; set; }
        public int? Calificacion { get; set; }
        public DateTime? FechaEnvioUtc { get; set; }
        public DateTime? FechaRevisionUtc { get; set; }
    }

    public class ExpedienteCatalogosAdminDTO
    {
        public List<CarreraDTO> Carreras { get; set; } = new();
        public List<EstadoDTO> Estados { get; set; } = new();
        public List<int> AniosIngreso { get; set; } = new();
        public List<int> AniosFinalizacion { get; set; } = new();
    }

    public class EstadoDTO
    {
        public int Id { get; set; }
        public string Nombre { get; set; } = null!;
    }
}
