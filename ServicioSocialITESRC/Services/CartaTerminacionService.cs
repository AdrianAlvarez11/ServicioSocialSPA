using AutoMapper;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using ServicioSocialITESRC.Common.Constants;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;
using ServicioSocialITESRC.Repositories;
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading.Tasks;

namespace ServicioSocialITESRC.Services
{
    public class CartaTerminacionService
    {
        private const int HorasRequeridas = 480;
        private const int ReportesBimestralesRequeridos = 3;

        private readonly Repository<Cartaterminacion> cartaRepo;
        private readonly Repository<Tramite> tramiteRepo;
        private readonly Repository<Alumnoconstancia> alumnoconstanciaRepo;
        private readonly IWebHostEnvironment env;
        private readonly IMapper mapper;
        private readonly NotificacionService notificacionService;

        public CartaTerminacionService(
            Repository<Cartaterminacion> cartaRepo,
            Repository<Tramite> tramiteRepo,
            Repository<Alumnoconstancia> alumnoconstanciaRepo,
            IWebHostEnvironment env,
            IMapper mapper,
            NotificacionService notificacionService)
        {
            this.cartaRepo = cartaRepo;
            this.tramiteRepo = tramiteRepo;
            this.alumnoconstanciaRepo = alumnoconstanciaRepo;
            this.env = env;
            this.mapper = mapper;
            this.notificacionService = notificacionService;
        }

        public async Task SubirCartaAsync(UploadCartaTerminacionDTO dto, int idAlumno)
        {
            var tramite = ObtenerTramiteActivo(idAlumno);
            ValidarRequisitosParaCarta(tramite);

            var cartaExistente = cartaRepo.Query().FirstOrDefault(c => c.IdTramite == tramite.Id);
            if (cartaExistente != null && (cartaExistente.IdEstado == (int)EstadosEnum.Estados.EnRevision || cartaExistente.IdEstado == (int)EstadosEnum.Estados.Aprobado))
            {
                throw new Exception("Ya tienes una carta en revisión o aprobada.");
            }

            if (dto.Archivo == null || dto.Archivo.Length == 0)
                throw new Exception("El archivo es inválido.");

            if (dto.Archivo.ContentType != "application/pdf")
                throw new Exception("El archivo debe ser un PDF.");

            string uploadsFolder = Path.Combine(env.WebRootPath, "CartaTerminacion");
            if (!Directory.Exists(uploadsFolder))
            {
                Directory.CreateDirectory(uploadsFolder);
            }

            string fileName = $"{tramite.Id}.pdf";
            string filePath = Path.Combine(uploadsFolder, fileName);

            using (var fileStream = new FileStream(filePath, FileMode.Create))
            {
                await dto.Archivo.CopyToAsync(fileStream);
            }

            if (cartaExistente == null)
            {
                var carta = new Cartaterminacion
                {
                    IdTramite = tramite.Id,
                    IdEstado = (int)EstadosEnum.Estados.EnRevision,
                    FechaEnvioUtc = DateTime.UtcNow
                };
                cartaRepo.Insert(carta);
            }
            else
            {
                cartaExistente.IdEstado = (int)EstadosEnum.Estados.EnRevision;
                cartaExistente.MotivoRechazo = null;
                cartaExistente.FechaEnvioUtc = DateTime.UtcNow;
                cartaExistente.FechaRevisionUtc = null;
                cartaRepo.Update(cartaExistente);
            }
        }

        public void EvaluarCarta(EvaluarCartaTerminacionDTO dto)
        {
            if (dto.IdEstado != (int)EstadosEnum.Estados.Aprobado
                && dto.IdEstado != (int)EstadosEnum.Estados.Rechazado)
            {
                throw new Exception("El estado de evaluación no es válido.");
            }

            var carta = cartaRepo.Query()
                .Include(c => c.IdTramiteNavigation)
                    .ThenInclude(t => t.Solicitudserviciosocial)
                .Include(c => c.IdTramiteNavigation)
                    .ThenInclude(t => t.Cartapresentacion)
                .Include(c => c.IdTramiteNavigation)
                    .ThenInclude(t => t.Cartacompromiso)
                .Include(c => c.IdTramiteNavigation)
                    .ThenInclude(t => t.IdAlumnoNavigation)
                .Include(c => c.IdTramiteNavigation)
                    .ThenInclude(t => t.Reporte)
                .FirstOrDefault(c => c.IdTramite == dto.IdTramite);
            if (carta == null) throw new Exception("La carta de terminación no existe.");
            if (carta.IdEstado != (int)EstadosEnum.Estados.EnRevision)
                throw new Exception("Solo se pueden evaluar cartas en revisión.");
            if (carta.IdTramiteNavigation.IdEstado != (int)EstadosEnum.Estados.EnProceso)
                throw new Exception("Solo se puede evaluar la carta de terminación de un trámite en proceso.");

            if (dto.IdEstado == (int)EstadosEnum.Estados.Aprobado)
            {
                ValidarRequisitosParaCarta(carta.IdTramiteNavigation);
            }

            if (dto.IdEstado == (int)EstadosEnum.Estados.Rechazado
                && string.IsNullOrWhiteSpace(dto.MotivoRechazo))
            {
                throw new Exception("Ingresa el motivo de rechazo.");
            }

            carta.IdEstado = dto.IdEstado;
            carta.MotivoRechazo = dto.IdEstado == (int)EstadosEnum.Estados.Rechazado ? dto.MotivoRechazo : null;
            carta.FechaRevisionUtc = DateTime.UtcNow;

            if (dto.IdEstado == (int)EstadosEnum.Estados.Aprobado)
            {
                carta.IdTramiteNavigation.CalificacionTotal = CalcularCalificacionTotal(carta.IdTramiteNavigation.Reporte);
                carta.IdTramiteNavigation.IdEstado = (int)EstadosEnum.Estados.Liberado;
                carta.IdTramiteNavigation.FechaCierre = DateTime.Now;
            }

            cartaRepo.Context.SaveChanges();

            if (dto.IdEstado == (int)EstadosEnum.Estados.Aprobado)
            {
                notificacionService.CrearTramiteLiberado(
                    carta.IdTramiteNavigation.IdAlumno,
                    carta.IdTramiteNavigation.Id);
            }
            else
            {
                notificacionService.CrearResultadoDocumento(
                    carta.IdTramiteNavigation.IdAlumno,
                    carta.IdTramiteNavigation.Id,
                    "CartaTerminacion",
                    carta.Id,
                    "carta de terminación",
                    TipoNotificacion.TramiteLiberado,
                    TipoNotificacion.CartaTerminacionRechazada,
                    false,
                    carta.MotivoRechazo);
            }
        }

        private static int CalcularCalificacionTotal(IEnumerable<Reporte> reportes)
        {
            var listaReportes = reportes.ToList();
            if (!listaReportes.Any())
                return 4;

            if (listaReportes.Any(r => !r.Calificacion.HasValue || r.Calificacion < 0 || r.Calificacion > 4))
                throw new Exception("Todos los reportes bimestrales deben tener una calificación válida de 0 a 4 antes de liberar el trámite.");

            return (int)Math.Ceiling(listaReportes.Average(r => r.Calificacion!.Value));
        }

        public CartaTerminacionDTO? ObtenerCarta(int idAlumno, int? idDocumento = null, int? idTramite = null)
        {
            var tramite = ObtenerTramiteParaLectura(idAlumno, idTramite);
            var carta = cartaRepo.Query().Include(c => c.IdEstadoNavigation).FirstOrDefault(c => c.IdTramite == tramite.Id && (!idDocumento.HasValue || c.Id == idDocumento.Value));
            if (carta == null)
            {
                if (!idDocumento.HasValue) ValidarRequisitosParaCarta(tramite);
                return null;
            }

            var dto = mapper.Map<CartaTerminacionDTO>(carta);
            dto.EsSoloLectura = tramite.IdEstado == (int)EstadosEnum.Estados.Cancelado
                || tramite.IdEstado == (int)EstadosEnum.Estados.Liberado;
            return dto;
        }

        public List<CartaTerminacionListaAdminDTO> ObtenerCartasAdmin()
        {
            var cartas = cartaRepo.Query()
                .Include(c => c.IdEstadoNavigation)
                .Include(c => c.IdTramiteNavigation)
                    .ThenInclude(t => t.IdAlumnoNavigation)
                        .ThenInclude(a => a.IdCarreraNavigation)
                .Where(c => (c.IdEstado == (int)EstadosEnum.Estados.EnRevision
                        || c.IdEstado == (int)EstadosEnum.Estados.Rechazado)
                    && c.IdTramiteNavigation.IdEstado != (int)EstadosEnum.Estados.Cancelado
                    && c.IdTramiteNavigation.IdEstado != (int)EstadosEnum.Estados.Liberado)
                .ToList();

            return cartas.Select(c => mapper.Map<CartaTerminacionListaAdminDTO>(c)).ToList();
        }

        private Tramite ObtenerTramiteActivo(int idAlumno)
        {
            var tramite = tramiteRepo.Query()
                .Include(t => t.IdAlumnoNavigation)
                .Include(t => t.Reporte)
                .Include(t => t.Solicitudserviciosocial)
                .Include(t => t.Cartapresentacion)
                .Include(t => t.Cartacompromiso)
                .FirstOrDefault(t => t.IdAlumno == idAlumno
                    && t.IdEstado != (int)EstadosEnum.Estados.Cancelado
                    && t.IdEstado != (int)EstadosEnum.Estados.Liberado);

            if (tramite == null) throw new Exception("No tienes un trámite activo.");
            return tramite;
        }

        private Tramite ObtenerTramiteParaLectura(int idAlumno, int? idTramite = null)
        {
            var tramite = tramiteRepo.Query()
                .Include(t => t.IdAlumnoNavigation)
                .Include(t => t.Reporte)
                .Include(t => t.Solicitudserviciosocial)
                .Include(t => t.Cartapresentacion)
                .Include(t => t.Cartacompromiso)
                .OrderBy(t => t.IdEstado == (int)EstadosEnum.Estados.Liberado)
                .ThenByDescending(t => t.FechaCierre)
                .ThenByDescending(t => t.Id)
                .FirstOrDefault(t => t.IdAlumno == idAlumno
                    && (idTramite.HasValue ? t.Id == idTramite.Value : t.IdEstado != (int)EstadosEnum.Estados.Cancelado));

            if (tramite == null) throw new Exception("No tienes un trámite activo.");
            return tramite;
        }

        private void ValidarRequisitosParaCarta(Tramite tramite)
        {
            ValidarDocumentosPreviosAprobados(tramite);

            if (tramite.Reporte.Any(r => r.IdEstado == (int)EstadosEnum.Estados.EnRevision))
            {
                throw new Exception(
                    "No puedes continuar con la carta de terminación mientras haya reportes bimestrales en revisión.");
            }

            var horas = tramite.TotalHoras ?? 0;
            if (horas < HorasRequeridas)
            {
                throw new Exception($"Debes acumular al menos {HorasRequeridas} horas para subir la carta de terminación.");
            }

            var tieneConstanciaDeHorasCompletas = alumnoconstanciaRepo.Query()
                .Include(ac => ac.IdConstanciaNavigation)
                .Any(ac => ac.IdAlumno == tramite.IdAlumno
                    && ac.IdConstanciaNavigation.Activa
                    && ac.IdConstanciaNavigation.Horas >= HorasRequeridas);

            if (tieneConstanciaDeHorasCompletas)
                return;

            var reportesAprobados = tramite.Reporte.Count(r =>
                r.IdEstado == (int)EstadosEnum.Estados.Aprobado);
            if (reportesAprobados < ReportesBimestralesRequeridos)
            {
                throw new Exception($"Debes tener al menos {ReportesBimestralesRequeridos} reportes bimestrales aprobados para subir la carta de terminación.");
            }
        }

        private static void ValidarDocumentosPreviosAprobados(Tramite tramite)
        {
            if (tramite.Solicitudserviciosocial?.IdEstado != (int)EstadosEnum.Estados.Aprobado
                || tramite.Cartapresentacion?.IdEstado != (int)EstadosEnum.Estados.Aprobado
                || tramite.Cartacompromiso?.IdEstado != (int)EstadosEnum.Estados.Aprobado)
            {
                throw new Exception(
                    "La solicitud, la carta de presentación y la carta compromiso deben estar aprobadas antes de continuar con la carta de terminación.");
            }
        }
    }
}
