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
    public class CartaPresentacionService
    {
        private readonly Repository<Cartapresentacion> cartaRepo;
        private readonly Repository<Tramite> tramiteRepo;
        private readonly IWebHostEnvironment env;
        private readonly IMapper mapper;
        private readonly NotificacionService notificacionService;

        public CartaPresentacionService(
            Repository<Cartapresentacion> cartaRepo,
            Repository<Tramite> tramiteRepo,
            IWebHostEnvironment env,
            IMapper mapper,
            NotificacionService notificacionService)
        {
            this.cartaRepo = cartaRepo;
            this.tramiteRepo = tramiteRepo;
            this.env = env;
            this.mapper = mapper;
            this.notificacionService = notificacionService;
        }

        public async Task SubirCartaAsync(UploadCartaPresentacionDTO dto, int idAlumno)
        {
            var tramite = tramiteRepo.Query().Include(t => t.Solicitudserviciosocial).FirstOrDefault(t => t.IdAlumno == idAlumno && t.IdEstado != (int)EstadosEnum.Estados.Cancelado && t.IdEstado != (int)EstadosEnum.Estados.Liberado);
            if (tramite == null) throw new Exception("No tienes un trámite activo.");
            if (tramite.Solicitudserviciosocial?.IdEstado != (int)EstadosEnum.Estados.Aprobado)
                throw new UnauthorizedAccessException("La solicitud de servicio social debe estar aprobada para enviar la carta de presentación.");

            var cartaExitente = cartaRepo.Query().FirstOrDefault(c => c.IdTramite == tramite.Id);
            if (cartaExitente != null && (cartaExitente.IdEstado == (int)EstadosEnum.Estados.EnRevision || cartaExitente.IdEstado == (int)EstadosEnum.Estados.Aprobado))
            {
                throw new Exception("Ya tienes una carta en revisión o aprobada.");
            }

            if (dto.Archivo == null || dto.Archivo.Length == 0)
                throw new Exception("El archivo es inválido.");

            if (dto.Archivo.ContentType != "application/pdf")
                throw new Exception("El archivo debe ser un PDF.");

            string uploadsFolder = Path.Combine(env.WebRootPath, "CartaPresentacion");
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


            if (cartaExitente == null)
            {
                var carta = new Cartapresentacion
                {
                    IdTramite = tramite.Id,
                    IdEstado = (int)EstadosEnum.Estados.EnRevision,
                    FechaEnvioUtc = DateTime.UtcNow
                };
                cartaRepo.Insert(carta);
            }
            else
            {
                cartaExitente.IdEstado = (int)EstadosEnum.Estados.EnRevision;
                cartaExitente.MotivoRechazo = null; 
                cartaExitente.FechaEnvioUtc = DateTime.UtcNow;
                cartaExitente.FechaRevisionUtc = null;
                cartaRepo.Update(cartaExitente);
            }
        }

        public void EvaluarCarta(EvaluarCartaPresentacionDTO dto)
        {
            var carta = cartaRepo.Query().FirstOrDefault(c => c.IdTramite == dto.IdTramite);
            if (carta == null) throw new Exception("La carta de presentación no existe.");

            dto.MotivoRechazo = dto.MotivoRechazo?.Trim();
            if (dto.IdEstado == (int)EstadosEnum.Estados.Rechazado
                && string.IsNullOrWhiteSpace(dto.MotivoRechazo))
            {
                throw new Exception("Ingresa el motivo de rechazo.");
            }

            carta.IdEstado = dto.IdEstado;
            carta.MotivoRechazo = dto.IdEstado == (int)EstadosEnum.Estados.Rechazado ? dto.MotivoRechazo : null;
            carta.FechaRevisionUtc = DateTime.UtcNow;

            cartaRepo.Update(carta);

            var tramite = tramiteRepo.Query().First(t => t.Id == carta.IdTramite);
            notificacionService.CrearResultadoDocumento(
                tramite.IdAlumno,
                tramite.Id,
                "CartaPresentacion",
                carta.Id,
                "carta de presentación",
                TipoNotificacion.CartaPresentacionAceptada,
                TipoNotificacion.CartaPresentacionRechazada,
                dto.IdEstado == (int)EstadosEnum.Estados.Aprobado,
                carta.MotivoRechazo);
        }

        public CartaPresentacionDTO? ObtenerCarta(int idAlumno, int? idDocumento = null, int? idTramite = null)
        {
            var tramite = tramiteRepo.Query()
                .OrderBy(t => t.IdEstado == (int)EstadosEnum.Estados.Liberado)
                .ThenByDescending(t => t.FechaCierre)
                .ThenByDescending(t => t.Id)
                .FirstOrDefault(t => t.IdAlumno == idAlumno && (idTramite.HasValue ? t.Id == idTramite.Value : t.IdEstado != (int)EstadosEnum.Estados.Cancelado));
            if (tramite == null) throw new Exception("No tienes un trámite activo.");

            var carta = cartaRepo.Query().Include(c => c.IdEstadoNavigation).FirstOrDefault(c => c.IdTramite == tramite.Id && (!idDocumento.HasValue || c.Id == idDocumento.Value));
            if (carta == null) return null;

            var dto = mapper.Map<CartaPresentacionDTO>(carta);
            dto.EsSoloLectura = tramite.IdEstado == (int)EstadosEnum.Estados.Cancelado
                || tramite.IdEstado == (int)EstadosEnum.Estados.Liberado;
            return dto;
        }

        public List<CartaPresentacionListaAdminDTO> ObtenerCartasAdmin()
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

            return cartas.Select(c => mapper.Map<CartaPresentacionListaAdminDTO>(c)).ToList();
        }
    }
}
