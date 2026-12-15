using ServicioSocialITESRC.Common.Constants;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;
using ServicioSocialITESRC.Repositories;

namespace ServicioSocialITESRC.Services
{
    public class AdminService
    {
        private readonly Repository<Administrador> adminRepository;
        private readonly Repository<Alumno> alumnoRepository;
        private readonly Repository<Tramite> tramiteRepository;
        private readonly Repository<Reporte> reporteRepository;
        private readonly Repository<Solicitudserviciosocial> solicitudRepository;

        public AdminService(
            Repository<Administrador> adminRepository,
            Repository<Alumno> alumnoRepository,
            Repository<Tramite> tramiteRepository,
            Repository<Reporte> reporteRepository,
            Repository<Solicitudserviciosocial> solicitudRepository)
        {
            this.adminRepository = adminRepository;
            this.alumnoRepository = alumnoRepository;
            this.tramiteRepository = tramiteRepository;
            this.reporteRepository = reporteRepository;
            this.solicitudRepository = solicitudRepository;
        }

        public (bool res, int id) ExisteAdmin(string correo)
        {
            if (string.IsNullOrWhiteSpace(correo))
            {
                return (false, 0);
            }

            var admin = adminRepository.Query().FirstOrDefault(x => x.Correo.ToLower() == correo.ToLower());
            return admin is null ? (false, 0) : (true, admin.Id);
        }

        public DashboardAdminDTO ObtenerMetricasDashboard()
        {
            var estadoEnProceso = (int)EstadosEnum.Estados.EnProceso;
            var estadoLiberado = (int)EstadosEnum.Estados.Liberado;
            var estadoEnRevision = (int)EstadosEnum.Estados.EnRevision;

            return new DashboardAdminDTO
            {
                TotalAlumnosRegistrados = alumnoRepository.Query().Count(),
                TotalAlumnosConTramiteEnProceso = tramiteRepository.Query()
                    .Where(tramite => tramite.IdEstado == estadoEnProceso)
                    .Select(tramite => tramite.IdAlumno)
                    .Distinct()
                    .Count(),
                TotalAlumnosConTramiteLiberado = tramiteRepository.Query()
                    .Where(tramite => tramite.IdEstado == estadoLiberado)
                    .Select(tramite => tramite.IdAlumno)
                    .Distinct()
                    .Count(),
                TotalReportesPendientesRevision = reporteRepository.Query()
                    .Count(reporte => reporte.IdEstado == estadoEnRevision
                        && reporte.IdTramiteNavigation.IdEstado != (int)EstadosEnum.Estados.Cancelado
                        && reporte.IdTramiteNavigation.IdEstado != estadoLiberado),
                TotalSolicitudesPendientesRevision = solicitudRepository.Query()
                    .Count(solicitud => solicitud.IdEstado == estadoEnRevision
                        && solicitud.IdTramiteNavigation.IdEstado != (int)EstadosEnum.Estados.Cancelado
                        && solicitud.IdTramiteNavigation.IdEstado != estadoLiberado)
            };
        }
    }
}
