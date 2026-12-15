namespace ServicioSocialITESRC.Models.DTOs
{
    public class DashboardAdminDTO
    {
        public int TotalAlumnosRegistrados { get; init; }
        public int TotalAlumnosConTramiteEnProceso { get; init; }
        public int TotalAlumnosConTramiteLiberado { get; init; }
        public int TotalReportesPendientesRevision { get; init; }
        public int TotalSolicitudesPendientesRevision { get; init; }
    }
}
