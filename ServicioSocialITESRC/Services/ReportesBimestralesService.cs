using ServicioSocialITESRC.Validators;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.Json;
using AutoMapper;
using FluentValidation;
using iText.IO.Font.Constants;
using iText.IO.Image;
using iText.Kernel.Font;
using iText.Kernel.Pdf;
using iText.Layout;
using iText.Layout.Borders;
using iText.Layout.Element;
using iText.Layout.Properties;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using ServicioSocialITESRC.Common.Constants;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;
using ServicioSocialITESRC.Repositories;

namespace ServicioSocialITESRC.Services
{
    public class ReportesBimestralesService
    {
        private const float ReporteContentWidth = 522f;
        private const float ReporteMarginX = 45f;
        private const float ReporteFieldFontSize = 11f;
        private const float ReporteValueFontSize = 10f;
        private const float EvaluacionFieldFontSize = 10.8f;
        private const float EvaluacionValueFontSize = 10.5f;
        private const float EvaluacionTableHeaderFontSize = 8.6f;
        private const float EvaluacionTableFontSize = 8.2f;

        private readonly Repository<Reporte> reporteRepo;
        private readonly Repository<Tramite> tramiteRepo;
        private readonly Repository<ConfiguracionPiePagina> piePaginaRepo;
        private readonly IValidator<ReporteBimestralDTO> reporteValidator;
        private readonly IMapper mapper;
        private readonly IWebHostEnvironment env;
        private readonly NotificacionService notificacionService;

        public ReportesBimestralesService(
            Repository<Reporte> reporteRepo,
            Repository<Tramite> tramiteRepo,
            Repository<ConfiguracionPiePagina> piePaginaRepo,
            IValidator<ReporteBimestralDTO> reporteValidator,
            IMapper mapper,
            IWebHostEnvironment env,
            NotificacionService notificacionService)
        {
            this.reporteRepo = reporteRepo;
            this.tramiteRepo = tramiteRepo;
            this.piePaginaRepo = piePaginaRepo;
            this.reporteValidator = reporteValidator;
            this.mapper = mapper;
            this.env = env;
            this.notificacionService = notificacionService;
        }

        public ReporteBimestralDTO? ObtenerReporte(int numeroReporte, int idAlumno, int? idTramite = null)
        {
            var tramite = tramiteRepo.Query()
                .Include(t => t.Cartaterminacion)
                .OrderBy(t => t.IdEstado == (int)EstadosEnum.Estados.Liberado)
                .ThenByDescending(t => t.FechaCierre)
                .ThenByDescending(t => t.Id)
                .FirstOrDefault(t => t.IdAlumno == idAlumno
                    && (idTramite.HasValue
                        ? t.Id == idTramite.Value && t.IdEstado == (int)EstadosEnum.Estados.Cancelado
                        : t.IdEstado != (int)EstadosEnum.Estados.Cancelado));
            if (tramite == null) throw new Exception("No tienes un trámite activo.");

            var reporte = reporteRepo.Query()
                .FirstOrDefault(r => r.IdTramite == tramite.Id && r.NumeroReporte == numeroReporte);

            if (reporte == null) return null;

            return MapearReporteParaLectura(reporte, tramite);
        }

        public ReporteBimestralDTO? ObtenerReportePorId(int idReporte, int idAlumno)
        {
            var reporte = reporteRepo.Query()
                .Include(r => r.IdTramiteNavigation)
                    .ThenInclude(t => t.Cartaterminacion)
                .FirstOrDefault(r => r.Id == idReporte && r.IdTramiteNavigation.IdAlumno == idAlumno);
            return reporte == null ? null : MapearReporteParaLectura(reporte, reporte.IdTramiteNavigation);
        }

        private ReporteBimestralDTO MapearReporteParaLectura(Reporte reporte, Tramite tramite)
        {
            var dto = mapper.Map<ReporteBimestralDTO>(reporte);
            dto.EsSoloLectura = tramite.IdEstado == (int)EstadosEnum.Estados.Cancelado
                || tramite.IdEstado == (int)EstadosEnum.Estados.Liberado
                || tramite.Cartaterminacion?.IdEstado == (int)EstadosEnum.Estados.EnRevision
                || tramite.Cartaterminacion?.IdEstado == (int)EstadosEnum.Estados.Aprobado;

            if (!string.IsNullOrEmpty(reporte.EvaluacionesJson))
            {
                try {
                    dto.Evaluaciones = JsonSerializer.Deserialize<EvaluacionesReporteDTO>(reporte.EvaluacionesJson, new JsonSerializerOptions {PropertyNameCaseInsensitive=true});
                } catch { } // Ignorar errores de parseo
            }

            dto.IdAlumno = tramite.IdAlumno;
            dto.VersionBorrador = VersionReporte(dto);
            return dto;
        }

        private static string VersionReporte(ReporteBimestralDTO dto) => Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(
            System.Text.Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new {dto.Id, dto.IdAlumno, dto.IdTramite, dto.NumeroReporte, dto.IdEstado, dto.FechaInicioPeriodo, dto.FechaFinPeriodo, dto.HorasReportadas,
                Respuestas = dto.Evaluaciones?.Cualitativa?.Respuestas?.OrderBy(x => x.Key, StringComparer.Ordinal).ToArray(),
                Puntuaciones = dto.Evaluaciones?.Cuantitativa?.Puntuaciones?.OrderBy(x => x.Key, StringComparer.Ordinal).ToArray(),
                dto.MotivoRechazo, dto.FechaEnvioUtc, dto.FechaRevisionUtc}))));

        public ReporteBimestralDTO ObtenerBorrador(int numero, int idAlumno)
        {
            if (numero <= 0) throw new InvalidOperationException("Reporte inválido.");
            var tramite = tramiteRepo.Query().Include(t => t.Cartaterminacion).Include(t => t.Cartacompromiso).Include(t => t.Cartapresentacion).FirstOrDefault(t => t.IdAlumno == idAlumno
                && t.IdEstado != (int)EstadosEnum.Estados.Cancelado && t.IdEstado != (int)EstadosEnum.Estados.Liberado);
            if (tramite == null) throw new InvalidOperationException("El trámite ya no permite edición.");
            if (tramite.Cartacompromiso?.IdEstado != (int)EstadosEnum.Estados.Aprobado
                || tramite.Cartapresentacion?.IdEstado != (int)EstadosEnum.Estados.Aprobado
                || tramite.Cartaterminacion?.IdEstado == (int)EstadosEnum.Estados.EnRevision
                || tramite.Cartaterminacion?.IdEstado == (int)EstadosEnum.Estados.Aprobado)
                throw new InvalidOperationException("El trámite ya no permite editar reportes.");
            var reporte = reporteRepo.Query().FirstOrDefault(r => r.IdTramite == tramite.Id && r.NumeroReporte == numero);
            if (reporte != null) return MapearReporteParaLectura(reporte, tramite);
            var ultimo = reporteRepo.Query().Where(r => r.IdTramite == tramite.Id).OrderByDescending(r => r.NumeroReporte).FirstOrDefault();
            var siguiente = (ultimo?.NumeroReporte ?? 0) + 1;
            if (numero != siguiente || (ultimo != null && ultimo.IdEstado != (int)EstadosEnum.Estados.Aprobado)) throw new InvalidOperationException("El reporte no corresponde al siguiente periodo disponible.");
            var nuevo = new ReporteBimestralDTO {IdAlumno=idAlumno, IdTramite=tramite.Id, NumeroReporte=numero, IdEstado=(int)EstadosEnum.Estados.Borrador};
            nuevo.VersionBorrador = VersionReporte(nuevo);
            return nuevo;
        }

        public ReporteBimestralDTO GuardarBorradorAutomatico(ReporteBimestralDTO dto, int idAlumno)
        {
            using var transaction = tramiteRepo.Context.Database.BeginTransaction(System.Data.IsolationLevel.Serializable);
            var actual = ObtenerBorrador(dto.NumeroReporte, idAlumno);
            if (actual.EsSoloLectura || actual.IdEstado == (int)EstadosEnum.Estados.Rechazado || actual.IdEstado == (int)EstadosEnum.Estados.Aprobado || actual.IdEstado == (int)EstadosEnum.Estados.EnRevision
                || dto.IdTramite != actual.IdTramite || dto.Id != actual.Id)
                throw new InvalidOperationException("El reporte ya no permite edición o no corresponde al trámite activo.");
            dto.IdEstado = (int)EstadosEnum.Estados.Borrador;
            GuardarReporte(dto, idAlumno, true);
            var guardado = ObtenerBorrador(dto.NumeroReporte, idAlumno);
            transaction.Commit();
            return guardado;
        }

        public List<ReporteBimestralDTO> ObtenerReportesDeTramite(int idAlumno)
        {
            var tramite = tramiteRepo.Query()
                .OrderBy(t => t.IdEstado == (int)EstadosEnum.Estados.Liberado)
                .ThenByDescending(t => t.FechaCierre)
                .ThenByDescending(t => t.Id)
                .FirstOrDefault(t => t.IdAlumno == idAlumno && t.IdEstado != (int)EstadosEnum.Estados.Cancelado);
            if (tramite == null) throw new Exception("No tienes un trámite activo.");

            var reportes = reporteRepo.Query().Where(r => r.IdTramite == tramite.Id).OrderBy(r => r.NumeroReporte).ToList();

            var dtos = mapper.Map<List<ReporteBimestralDTO>>(reportes);
            for(int i = 0; i < reportes.Count; i++)
            {
                if (!string.IsNullOrEmpty(reportes[i].EvaluacionesJson))
                {
                    try {
                        dtos[i].Evaluaciones = JsonSerializer.Deserialize<EvaluacionesReporteDTO>(reportes[i].EvaluacionesJson, new JsonSerializerOptions {PropertyNameCaseInsensitive=true});
                    } catch { } // Ignorar errores de parseo
                }
            }
            return dtos;
        }

        public void GuardarReporte(ReporteBimestralDTO dto, int idAlumno, bool automatico = false, bool reenviando = false)
        {
            using var transaction = tramiteRepo.Context.Database.CurrentTransaction == null
                ? tramiteRepo.Context.Database.BeginTransaction(System.Data.IsolationLevel.Serializable) : null;
            var result = reporteValidator.Validate(dto);
            var errores = result.Errors
                .Where(e => !automatico || e.ErrorCode == FechasCaptura.CodigoError)
                .Select(e => e.ErrorMessage).ToArray();
            if (errores.Length > 0) throw new Exception(string.Join(" | ", errores));

            var tramite = tramiteRepo.Query()
                .Include(t => t.Cartaterminacion)
                .FirstOrDefault(t => t.IdAlumno == idAlumno
                    && t.IdEstado != (int)EstadosEnum.Estados.Cancelado
                    && t.IdEstado != (int)EstadosEnum.Estados.Liberado);
            if (tramite == null) throw new Exception("No tienes un trámite activo.");
            ValidarTramiteAceptaReportes(tramite);
            if ((dto.IdTramite > 0 && dto.IdTramite != tramite.Id)
                || (dto.Id > 0 && !reporteRepo.Query().Any(r => r.Id == dto.Id && r.IdTramite == tramite.Id && r.NumeroReporte == dto.NumeroReporte)))
                throw new InvalidOperationException("El trámite cambió. Vuelve a abrir el reporte desde el expediente.");

            if(dto.IdEstado != (int)EstadosEnum.Estados.Borrador)
            {
                throw new ArgumentException("El reporte solo puede guardarse como borrador desde este endpoint.");
            }

            var reporteExistente = reporteRepo.Query().FirstOrDefault(r => r.IdTramite == tramite.Id && r.NumeroReporte == dto.NumeroReporte);

            if (reporteExistente != null)
            {
                if (reporteExistente.IdEstado == (int)EstadosEnum.Estados.Rechazado && !reenviando)
                    throw new InvalidOperationException("Las correcciones de un reporte rechazado se guardan solo en este dispositivo hasta enviarlo.");
                if (reporteExistente.IdEstado == (int)EstadosEnum.Estados.Aprobado || reporteExistente.IdEstado == (int)EstadosEnum.Estados.EnRevision)
                {
                    throw new Exception("El reporte no puede ser modificado en su estado actual.");
                }

                reporteExistente.FechaInicioPeriodo = dto.FechaInicioPeriodo;
                reporteExistente.FechaFinPeriodo = dto.FechaFinPeriodo;
                reporteExistente.HorasReportadas = dto.HorasReportadas;
                if (reporteExistente.IdEstado != (int)EstadosEnum.Estados.Rechazado) reporteExistente.IdEstado = dto.IdEstado;

                if (dto.Evaluaciones != null)
                {
                    reporteExistente.EvaluacionesJson = JsonSerializer.Serialize(dto.Evaluaciones);
                }

                reporteRepo.Update(reporteExistente);
            }
            else
            {
                var reporte = mapper.Map<Reporte>(dto);
                reporte.IdTramite = tramite.Id;
                reporte.FechaInicioPeriodo = dto.FechaInicioPeriodo;
                reporte.FechaFinPeriodo = dto.FechaFinPeriodo;
                reporte.HorasReportadas = dto.HorasReportadas;

                if (dto.Evaluaciones != null)
                {
                    reporte.EvaluacionesJson = JsonSerializer.Serialize(dto.Evaluaciones);
                }
                else
                {
                    reporte.EvaluacionesJson = null;
                }

                reporteRepo.Insert(reporte);
            }
            transaction?.Commit();
        }

        public async Task SubirReporteFirmadoAsync(int numeroReporte, UploadReporteBimestralDTO dto, int idAlumno)
        {
            using var transaction = tramiteRepo.Context.Database.BeginTransaction(System.Data.IsolationLevel.Serializable);
            if (dto.Archivo == null || dto.Archivo.Length == 0 || dto.Archivo.Length > 10 * 1024 * 1024 || dto.Archivo.ContentType != "application/pdf")
                throw new InvalidOperationException("Selecciona un PDF válido de hasta 10 MB.");
            if (!string.IsNullOrWhiteSpace(dto.Datos))
            {
                var correccion = JsonSerializer.Deserialize<ReporteBimestralDTO>(dto.Datos, new JsonSerializerOptions {PropertyNameCaseInsensitive=true})
                    ?? throw new InvalidOperationException("No se recibieron los datos del reporte.");
                if (correccion.NumeroReporte != numeroReporte) throw new InvalidOperationException("El reporte no corresponde al seleccionado.");
                correccion.IdEstado = (int)EstadosEnum.Estados.Borrador;
                GuardarReporte(correccion, idAlumno, reenviando:true);
            }

            var tramite = tramiteRepo.Query()
                .Include(t => t.IdAlumnoNavigation)
                .Include(t => t.Cartaterminacion)
                .FirstOrDefault(t => t.IdAlumno == idAlumno
                    && t.IdEstado != (int)EstadosEnum.Estados.Cancelado
                    && t.IdEstado != (int)EstadosEnum.Estados.Liberado);

            if (tramite == null) throw new Exception("No tienes un trámite activo.");
            ValidarTramiteAceptaReportes(tramite);

            var reporte = reporteRepo.Query()
                .FirstOrDefault(r => r.IdTramite == tramite.Id && r.NumeroReporte == numeroReporte);

            if (reporte == null) throw new Exception("Guarda el reporte antes de subir el PDF firmado.");
            if (reporte.IdEstado == (int)EstadosEnum.Estados.Aprobado || reporte.IdEstado == (int)EstadosEnum.Estados.EnRevision)
                throw new Exception("El reporte no puede ser modificado en su estado actual.");

            if (dto.Archivo == null || dto.Archivo.Length == 0)
                throw new Exception("El archivo es inválido.");

            if (dto.Archivo.ContentType != "application/pdf")
                throw new Exception("El archivo debe ser un PDF.");

            ValidarDatosParaPdf(reporte, ObtenerEvaluaciones(reporte));

            var carpeta = Path.Combine(env.WebRootPath, "ReporteBimestral", tramite.Id.ToString());
            Directory.CreateDirectory(carpeta);

            var ruta = Path.Combine(carpeta, $"{numeroReporte}.pdf");
            var temporal = ruta + "." + Guid.NewGuid().ToString("N") + ".tmp";
            var respaldo = ruta + "." + Guid.NewGuid().ToString("N") + ".bak";
            var reemplazado = false;
            var confirmado = false;
            try
            {
                using (var fileStream = new FileStream(temporal, FileMode.CreateNew))
                    await dto.Archivo.CopyToAsync(fileStream);
                if (File.Exists(ruta)) File.Copy(ruta, respaldo);
                reporte.IdEstado = (int)EstadosEnum.Estados.EnRevision;
                reporte.MotivoRechazo = null;
                reporte.FechaEnvioUtc = DateTime.UtcNow;
                reporte.FechaRevisionUtc = null;
                reporteRepo.Update(reporte);
                File.Move(temporal, ruta, true);
                reemplazado = true;
                transaction.Commit();
                confirmado = true;
            }
            catch
            {
                if (reemplazado)
                {
                    if (File.Exists(respaldo)) File.Move(respaldo, ruta, true);
                    else File.Delete(ruta);
                }
                throw;
            }
            finally
            {
                if (File.Exists(temporal)) File.Delete(temporal);
                if (confirmado && File.Exists(respaldo)) File.Delete(respaldo);
            }
        }

        public List<ReporteBimestralListaAdminDTO> ObtenerReportesAdmin()
        {
            var reportes = reporteRepo.Query()
                .Include(r => r.IdEstadoNavigation)
                .Include(r => r.IdTramiteNavigation)
                    .ThenInclude(t => t.IdAlumnoNavigation)
                        .ThenInclude(a => a.IdCarreraNavigation)
                .Where(r => (r.IdEstado == (int)EstadosEnum.Estados.EnRevision
                        || r.IdEstado == (int)EstadosEnum.Estados.Rechazado)
                    && r.IdTramiteNavigation.IdEstado != (int)EstadosEnum.Estados.Cancelado
                    && r.IdTramiteNavigation.IdEstado != (int)EstadosEnum.Estados.Liberado)
                .OrderBy(r => r.NumeroReporte)
                .ToList();

            return reportes.Select(r => new ReporteBimestralListaAdminDTO
            {
                Id = r.Id,
                IdTramite = r.IdTramite,
                NumeroReporte = r.NumeroReporte,
                NombreCompleto = r.IdTramiteNavigation.IdAlumnoNavigation.NombreCompleto,
                NumeroControl = r.IdTramiteNavigation.IdAlumnoNavigation.NumeroControl,
                Carrera = r.IdTramiteNavigation.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera,
                Estado = r.IdEstadoNavigation.Nombre,
                MotivoRechazo = r.MotivoRechazo,
                Url = ObtenerUrlPdfReporte(r.IdTramite, r.NumeroReporte),
                FechaEnvioUtc = r.FechaEnvioUtc,
                FechaRevisionUtc = r.FechaRevisionUtc
            }).ToList();
        }

        public ReporteBimestralAdminDTO ObtenerReporteAdmin(int idReporte)
        {
            var reporte = reporteRepo.Query()
                .Include(r => r.IdEstadoNavigation)
                .Include(r => r.IdTramiteNavigation)
                    .ThenInclude(t => t.IdAlumnoNavigation)
                        .ThenInclude(a => a.IdCarreraNavigation)
                .FirstOrDefault(r => r.Id == idReporte);

            if (reporte == null) throw new Exception("El reporte no existe.");

            var alumno = reporte.IdTramiteNavigation.IdAlumnoNavigation;
            var dto = new ReporteBimestralAdminDTO
            {
                Id = reporte.Id,
                IdTramite = reporte.IdTramite,
                NumeroReporte = reporte.NumeroReporte,
                FechaInicioPeriodo = reporte.FechaInicioPeriodo,
                FechaFinPeriodo = reporte.FechaFinPeriodo,
                HorasReportadas = reporte.HorasReportadas,
                Calificacion = reporte.Calificacion,
                IdEstado = reporte.IdEstado,
                MotivoRechazo = reporte.MotivoRechazo,
                FechaEnvioUtc = reporte.FechaEnvioUtc,
                FechaRevisionUtc = reporte.FechaRevisionUtc,
                Estado = reporte.IdEstadoNavigation.Nombre,
                NombreCompleto = alumno.NombreCompleto,
                NumeroControl = alumno.NumeroControl,
                Carrera = alumno.IdCarreraNavigation.NombreCarrera,
                Url = ObtenerUrlPdfReporte(reporte.IdTramite, reporte.NumeroReporte),
                Evaluaciones = ObtenerEvaluaciones(reporte)
            };

            return dto;
        }

        public void ActualizarReporteAdmin(ReporteBimestralDTO dto)
        {
            var reporte = reporteRepo.Query()
                .Include(r => r.IdTramiteNavigation)
                .FirstOrDefault(r => r.Id == dto.Id);

            if (reporte == null) throw new Exception("El reporte no existe.");
            if (reporte.IdEstado != (int)EstadosEnum.Estados.EnRevision)
                throw new Exception("Solo se pueden modificar reportes en revisión.");
            if (reporte.IdTramiteNavigation.IdEstado == (int)EstadosEnum.Estados.Liberado)
                throw new Exception("No se pueden modificar reportes de un trámite liberado.");

            if (dto.Calificacion.HasValue && (dto.Calificacion < 0 || dto.Calificacion > 4))
                throw new Exception("La calificación debe estar entre 0 y 4.");

            reporte.FechaInicioPeriodo = dto.FechaInicioPeriodo;
            reporte.FechaFinPeriodo = dto.FechaFinPeriodo;
            reporte.HorasReportadas = dto.HorasReportadas;
            reporte.Calificacion = dto.Calificacion;

            if (dto.Evaluaciones != null)
            {
                reporte.EvaluacionesJson = JsonSerializer.Serialize(dto.Evaluaciones);
            }

            ValidarDatosParaPdf(reporte, ObtenerEvaluaciones(reporte));
            reporteRepo.Update(reporte);
        }

        public void EvaluarReporte(EvaluarReporteBimestralDTO dto)
        {
            if (dto.IdEstado != (int)EstadosEnum.Estados.Aprobado
                && dto.IdEstado != (int)EstadosEnum.Estados.Rechazado)
            {
                throw new Exception("El estado de evaluación no es válido.");
            }

            var reporte = reporteRepo.Query()
                .Include(r => r.IdTramiteNavigation)
                    .ThenInclude(t => t.IdAlumnoNavigation)
                .FirstOrDefault(r => r.Id == dto.Id);

            if (reporte == null) throw new Exception("El reporte no existe.");
            if (reporte.IdEstado != (int)EstadosEnum.Estados.EnRevision)
                throw new Exception("Solo se pueden evaluar reportes en revisión.");
            if (reporte.IdTramiteNavigation.IdEstado == (int)EstadosEnum.Estados.Liberado)
                throw new Exception("No se pueden evaluar reportes de un trámite liberado.");
            if (reporte.IdTramiteNavigation.IdEstado == (int)EstadosEnum.Estados.Cancelado)
                throw new Exception("No se pueden evaluar reportes de un trámite cancelado.");

            if (dto.IdEstado == (int)EstadosEnum.Estados.Rechazado
                && string.IsNullOrWhiteSpace(dto.MotivoRechazo))
            {
                throw new Exception("Ingresa el motivo de rechazo.");
            }

            reporte.IdEstado = dto.IdEstado;
            reporte.MotivoRechazo = dto.IdEstado == (int)EstadosEnum.Estados.Rechazado
                ? dto.MotivoRechazo
                : null;
            reporte.FechaRevisionUtc = DateTime.UtcNow;

            if (dto.IdEstado == (int)EstadosEnum.Estados.Aprobado)
            {
                if (!reporte.Calificacion.HasValue || reporte.Calificacion < 0 || reporte.Calificacion > 4)
                    throw new Exception("Asigna una calificación válida de 0 a 4 antes de aprobar.");

                var horas = reporte.HorasReportadas ?? 0;
                var tramite = reporte.IdTramiteNavigation;
                var alumno = tramite.IdAlumnoNavigation;

                tramite.TotalHoras = (tramite.TotalHoras ?? 0) + horas;
                alumno.TotalHoras += horas;
            }

            reporteRepo.Context.SaveChanges();

            notificacionService.CrearResultadoDocumento(
                reporte.IdTramiteNavigation.IdAlumno,
                reporte.IdTramite,
                "ReporteBimestral",
                reporte.Id,
                $"reporte bimestral {reporte.NumeroReporte}",
                TipoNotificacion.ReporteAprobado,
                TipoNotificacion.ReporteRechazado,
                dto.IdEstado == (int)EstadosEnum.Estados.Aprobado,
                reporte.MotivoRechazo);
        }

        public byte[] GenerarPdfReporteBimestral(int numeroReporte, int idAlumno, ReporteBimestralDTO? borrador = null)
        {
            var tramite = tramiteRepo.Query()
                .Include(t => t.IdAlumnoNavigation)
                    .ThenInclude(a => a.IdCarreraNavigation)
                .Include(t => t.Solicitudserviciosocial)
                .Include(t => t.Cartaterminacion)
                .FirstOrDefault(t => t.IdAlumno == idAlumno
                    && t.IdEstado != (int)EstadosEnum.Estados.Cancelado
                    && t.IdEstado != (int)EstadosEnum.Estados.Liberado);

            if (tramite == null) throw new Exception("No tienes un trámite activo.");
            ValidarTramiteAceptaReportes(tramite);

            var solicitud = tramite.Solicitudserviciosocial;
            if (solicitud == null) throw new Exception("No se encontró la solicitud de servicio social.");

            var reporte = reporteRepo.Query()
                .FirstOrDefault(r => r.IdTramite == tramite.Id && r.NumeroReporte == numeroReporte);
            if (borrador != null)
            {
                var actual = ObtenerBorrador(numeroReporte, idAlumno);
                if (actual.EsSoloLectura || !new[] {(int)EstadosEnum.Estados.Borrador,(int)EstadosEnum.Estados.Rechazado}.Contains(actual.IdEstado)
                    || borrador.Id != actual.Id || borrador.IdTramite != actual.IdTramite)
                    throw new InvalidOperationException("El reporte cambió. Vuelve a abrirlo antes de generar el PDF.");
                reporte = mapper.Map<Reporte>(borrador);
                reporte.IdTramite = tramite.Id;
                reporte.NumeroReporte = numeroReporte;
                reporte.EvaluacionesJson = borrador.Evaluaciones == null ? null : JsonSerializer.Serialize(borrador.Evaluaciones);
            }
            if (reporte == null) throw new Exception("Guarda el reporte antes de generar el PDF.");

            var evaluaciones = ObtenerEvaluaciones(reporte);
            ValidarDatosParaPdf(reporte, evaluaciones);

            using var ms = new MemoryStream();
            using var writer = new PdfWriter(ms);
            using var pdf = new PdfDocument(writer);
            using var document = new Document(pdf, iText.Kernel.Geom.PageSize.LETTER);

            document.SetMargins(30, ReporteMarginX, 48, ReporteMarginX);

            var font = PdfFontFactory.CreateFont(StandardFonts.HELVETICA);
            var bold = PdfFontFactory.CreateFont(StandardFonts.HELVETICA_BOLD);
            var contexto = new ReportePdfContext(tramite, solicitud, reporte, evaluaciones);

            AgregarPaginaReporte(document, pdf, contexto, font, bold);
            document.Add(new AreaBreak(AreaBreakType.NEXT_PAGE));

            AgregarPaginaEvaluacion(document, pdf, contexto, font, bold,
                "AutoevaluacionPrestador",
                CriteriosPrestadorAutoevaluacion(),
                "Autoevaluacion",
                "Observaciones autoevaluacion",
                "Nombre, No. de control y firma del prestador de Servicio Social",
                false,
                true);
            document.Add(new AreaBreak(AreaBreakType.NEXT_PAGE));

            AgregarPaginaEvaluacion(document, pdf, contexto, font, bold,
                "EvaluacionPrestador",
                CriteriosPrestadorEvaluacion(),
                null,
                null,
                DatosResponsableReporte(contexto) + "\nfirma del responsable de programa",
                true,
                false);
            document.Add(new AreaBreak(AreaBreakType.NEXT_PAGE));

            AgregarPaginaEvaluacion(document, pdf, contexto, font, bold,
                "EvaluacionActividades",
                CriteriosActividades(),
                "EvaluacionActividades",
                "Observaciones evaluacion actividades",
                "Nombre, no. de control y firma del prestador de Servicio Social",
                false,
                true);

            document.Close();
            return ms.ToArray();
        }

        private static string ObtenerUrlPdfReporte(int idTramite, int numeroReporte)
        {
            return $"/ReporteBimestral/{idTramite}/{numeroReporte}.pdf";
        }

        private static void ValidarTramiteAceptaReportes(Tramite tramite)
        {
            if (tramite.Cartaterminacion?.IdEstado == (int)EstadosEnum.Estados.EnRevision
                || tramite.Cartaterminacion?.IdEstado == (int)EstadosEnum.Estados.Aprobado)
            {
                throw new Exception(
                    "No puedes crear ni enviar reportes mientras la carta de terminación esté en revisión o aprobada.");
            }
        }

        private void AgregarPaginaReporte(Document document, PdfDocument pdf, ReportePdfContext ctx, PdfFont font, PdfFont bold)
        {
            AgregarHeader(document, "Reporte");

            document.Add(new Paragraph(" ").SetMarginBottom(8));
            document.Add(NumeroReporte(ctx.Reporte.NumeroReporte, font, bold));
            document.Add(new Paragraph(" ").SetMarginBottom(8));

            document.Add(CampoReporte("Nombre", ctx.Alumno.NombreCompleto, font, 48));
            document.Add(CarreraControl(ctx, font, bold));

            document.Add(new Paragraph(" ")
                .SetMarginBottom(36));

            document.Add(new Paragraph("Periodo Reportado:")
                .SetFont(bold)
                .SetFontSize(ReporteFieldFontSize)
                .SetMarginTop(2)
                .SetMarginBottom(2));
            document.Add(PeriodoReporte(ctx, font, bold));

            document.Add(CampoReporte("Dependencia", ctx.Solicitud.NombreDependencia ?? "", font, 80));
            document.Add(CampoReporte("Programa", ctx.Solicitud.NombrePrograma ?? "", font, 62));
            document.Add(LineasReporte("Resumen de actividades", Respuesta(ctx, "Descripción de actividades"), 4, font));
            document.Add(new Paragraph(" ").SetMarginBottom(18));
            document.Add(HorasReporte(ctx, font, bold));

            document.Add(TablaFirmasReporte(ctx, font, bold));
            AgregarFooter(document, pdf, "Reporte", font, bold);
        }

        private void AgregarPaginaEvaluacion(
            Document document,
            PdfDocument pdf,
            ReportePdfContext ctx,
            PdfFont font,
            PdfFont bold,
            string documento,
            string[] criterios,
            string? prefijoPuntuaciones,
            string? claveObservaciones,
            string textoFirma,
            bool firmaResponsable,
            bool mostrarResultados)
        {
            AgregarHeader(document, documento);

            document.Add(new Paragraph(" ").SetMarginBottom(8));
            document.Add(Campo("Nombre del prestador de Servicio Social", ctx.Alumno.NombreCompleto, font, bold));
            document.Add(Campo("Programa", ctx.Solicitud.NombrePrograma ?? "", font, bold));
            document.Add(Campo("Periodo de realización", $"{FormatoFecha(ctx.Reporte.FechaInicioPeriodo)} - {FormatoFecha(ctx.Reporte.FechaFinPeriodo)}", font, bold));
            document.Add(BimestreFinal(ctx, font, bold));

            document.Add(TablaEvaluacion(criterios, prefijoPuntuaciones, ctx.Evaluaciones, font, bold, mostrarResultados));
            if (mostrarResultados)
            {
                document.Add(Lineas("Observaciones", Respuesta(ctx, claveObservaciones!), 3, font, bold));
            }
            else
            {
                document.Add(Lineas("Observaciones", "", 3, font, bold));
            }

            document.Add(TablaFirmaEvaluacion(ctx, textoFirma, firmaResponsable, font, bold));
            document.Add(new Paragraph("c.c.p. Oficina de Servicio Social").SetFont(font).SetFontSize(7).SetMarginTop(4));

            AgregarFooter(document, pdf, documento, font, bold);
        }

        private Table TablaEvaluacion(string[] criterios, string? prefijo, EvaluacionesReporteDTO evaluaciones, PdfFont font, PdfFont bold, bool mostrarResultados)
        {
            var table = new Table(new float[] { 24, 190, 58, 58, 48, 48, 58 })
                .UseAllAvailableWidth()
                .SetFixedLayout()
                .SetMarginTop(6);

            table.AddHeaderCell(CeldaHeader("No.", bold));
            table.AddHeaderCell(CeldaHeader("Criterios a evaluar", bold));
            table.AddHeaderCell(CeldaHeader("Insuficiente", bold));
            table.AddHeaderCell(CeldaHeader("Suficiente", bold));
            table.AddHeaderCell(CeldaHeader("Bueno", bold));
            table.AddHeaderCell(CeldaHeader("Notable", bold));
            table.AddHeaderCell(CeldaHeader("Excelente", bold));

            for (int i = 0; i < criterios.Length; i++)
            {
                var valor = mostrarResultados && !string.IsNullOrEmpty(prefijo)
                    ? Puntuacion(evaluaciones, $"{prefijo}{i + 1}")
                    : -1;
                table.AddCell(Celda((i + 1).ToString(), font, TextAlignment.CENTER));
                table.AddCell(Celda(criterios[i], font, TextAlignment.LEFT));

                for (int c = 0; c <= 4; c++)
                    table.AddCell(Celda(valor == c ? "X" : "", bold, TextAlignment.CENTER));
            }

            return table;
        }

        private string DatosResponsableReporte(ReportePdfContext ctx)
        {
            return Respuesta(ctx, "Nombre del evaluador").Trim() + "\n"
                + Respuesta(ctx, "Cargo del evaluador").Trim();
        }

        private Table TablaFirmasReporte(ReportePdfContext ctx, PdfFont font, PdfFont bold)
        {
            var table = new Table(UnitValue.CreatePointArray(new float[] { 196, 130, 196 }))
                .SetWidth(ReporteContentWidth)
                .SetFixedLayout()
                .SetMarginTop(10)
                .SetMinHeight(180);

            table.AddCell(new Cell()
                .SetHeight(180)
                .SetTextAlignment(TextAlignment.CENTER)
                .SetVerticalAlignment(VerticalAlignment.BOTTOM)
                .Add(new Paragraph("______________________________\n" + DatosResponsableReporte(ctx) + "\nFirma del Responsable de la\nDependencia").SetFont(bold).SetFontSize(9)));

            table.AddCell(new Cell()
                .SetHeight(180)
                .SetTextAlignment(TextAlignment.CENTER)
                .SetVerticalAlignment(VerticalAlignment.TOP)
                .SetPaddingTop(12)
                .Add(new Paragraph("Sello").SetFont(bold).SetFontSize(8)));

            var cell = new Cell()
                .SetHeight(180)
                .SetTextAlignment(TextAlignment.CENTER)
                .SetVerticalAlignment(VerticalAlignment.BOTTOM);

            cell.Add(new Paragraph("______________________________\nFirma del prestante de Servicio Social").SetFont(bold).SetFontSize(9));
            AgregarFirmaDigital(cell);
            cell.Add(new Paragraph("______________________________\nVo. Bo. Oficina de Servicio Social").SetFont(bold).SetFontSize(9));
            table.AddCell(cell);

            return table;
        }

        private Table TablaFirmaEvaluacion(ReportePdfContext ctx, string textoFirma, bool firmaResponsable, PdfFont font, PdfFont bold)
        {
            var table = new Table(firmaResponsable ? new float[] { 1.2f, 1.4f, 1.2f } : new float[] { 1f })
                .UseAllAvailableWidth()
                .SetMarginTop(firmaResponsable ? 24 : 10)
                .SetMinHeight(80);

            if (firmaResponsable)
            {
                table.AddCell(new Cell()
                    .SetBorder(Border.NO_BORDER)
                    .SetHeight(80)
                    .SetTextAlignment(TextAlignment.CENTER)
                    .SetVerticalAlignment(VerticalAlignment.BOTTOM)
                    .Add(new Paragraph("______________________________\n" + textoFirma).SetFont(bold).SetFontSize(9)));
                table.AddCell(new Cell().SetBorder(Border.NO_BORDER));
                table.AddCell(new Cell()
                    .SetBorder(Border.NO_BORDER)
                    .SetHeight(80)
                    .SetTextAlignment(TextAlignment.CENTER)
                    .SetVerticalAlignment(VerticalAlignment.BOTTOM)
                    .Add(new Paragraph("Sello de la dependencia").SetFont(bold).SetFontSize(9)));
            }
            else
            {
                table.AddCell(new Cell()
                    .SetBorder(Border.NO_BORDER)
                    .SetHeight(80)
                    .SetTextAlignment(TextAlignment.CENTER)
                    .SetVerticalAlignment(VerticalAlignment.BOTTOM)
                    .Add(new Paragraph("______________________________\n" + textoFirma).SetFont(bold).SetFontSize(9)));
            }

            return table;
        }

        private void AgregarHeader(Document document, string documento)
        {
            var path = ObtenerImagenDocumento(documento);
            if (path == null)
                throw new Exception($"No se encontró el encabezado de {documento}.");

            document.Add(new Image(ImageDataFactory.Create(path))
                .SetWidth(UnitValue.CreatePercentValue(100))
                .SetMaxHeight(82));
        }

        private void AgregarFooter(Document document, PdfDocument pdf, string documento, PdfFont font, PdfFont bold)
        {
            var footer = piePaginaRepo.GetAll().FirstOrDefault(x => x.NombreDocumento == documento);
            if (footer == null) throw new Exception($"No se encontró el pie de página de {documento}.");

            var culture = new CultureInfo("es-MX");
            var revisionStr = footer.Revision.ToString("MMMM yyyy", culture);
            var fecha = char.ToUpper(revisionStr[0]) + revisionStr.Substring(1);
            const float pageWidth = ReporteContentWidth;

            var footerTable = new Table(new float[] { 1, 1 })
                .SetWidth(pageWidth)
                .SetBorder(Border.NO_BORDER)
                .SetFixedPosition(pdf.GetNumberOfPages(), ReporteMarginX, 38, pageWidth);

            footerTable.AddCell(new Cell().SetBorder(Border.NO_BORDER)
                .Add(new Paragraph(footer.Clave).SetFont(bold).SetFontSize(10).SetMargin(0)));
            footerTable.AddCell(new Cell().SetBorder(Border.NO_BORDER)
                .Add(new Paragraph($"Rev. {fecha}").SetFont(bold).SetFontSize(10).SetTextAlignment(TextAlignment.RIGHT).SetMargin(0)));

            document.Add(footerTable);
        }

        private void AgregarFirmaDigital(Cell cell)
        {
            var firma = ObtenerFirmaDigital();
            if (firma == null) return;

            cell.Add(new Image(ImageDataFactory.Create(firma))
                .SetMaxHeight(34)
                .SetHorizontalAlignment(HorizontalAlignment.CENTER)
                .SetMarginTop(8)
                .SetMarginBottom(2));
        }

        private string? ObtenerImagenDocumento(string documento)
        {
            var dir = Path.Combine(env.WebRootPath, "encabezados", "Reporte");
            if (!Directory.Exists(dir)) return null;

            return Directory.GetFiles(dir, $"*-{documento}-encabezado*.png")
                .OrderByDescending(File.GetLastWriteTime)
                .FirstOrDefault();
        }

        private string? ObtenerFirmaDigital()
        {
            var dir = Path.Combine(env.WebRootPath, "firma");
            if (!Directory.Exists(dir)) return null;

            return Directory.GetFiles(dir, "*-firma*.png")
                .OrderByDescending(File.GetLastWriteTime)
                .FirstOrDefault();
        }

        private Table NumeroReporte(int numeroReporte, PdfFont font, PdfFont bold)
        {
            var table = new Table(new float[] { 380, 86, 56 })
                .UseAllAvailableWidth()
                .SetFixedLayout()
                .SetMarginBottom(4);

            table.AddCell(new Cell().SetBorder(Border.NO_BORDER));
            table.AddCell(new Cell().SetBorder(Border.NO_BORDER)
                .SetTextAlignment(TextAlignment.RIGHT)
                .Add(new Paragraph("Reporte no.").SetFont(font).SetFontSize(ReporteFieldFontSize).SetMargin(0)));
            table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetBorderBottom(new SolidBorder(1))
                .SetTextAlignment(TextAlignment.CENTER)
                .Add(new Paragraph(numeroReporte.ToString()).SetFont(font).SetFontSize(ReporteValueFontSize).SetMargin(0)));

            return table;
        }

        private Table CampoReporte(string label, string value, PdfFont font, float labelWidth)
        {
            var table = new Table(new float[] { labelWidth, ReporteContentWidth - labelWidth })
                .UseAllAvailableWidth()
                .SetFixedLayout()
                .SetMarginBottom(5);

            table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetPadding(0)
                .SetVerticalAlignment(VerticalAlignment.BOTTOM)
                .Add(new Paragraph(label).SetFont(font).SetFontSize(ReporteFieldFontSize).SetMargin(0)));
            table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetBorderBottom(new SolidBorder(1)).SetPadding(0)
                .SetVerticalAlignment(VerticalAlignment.BOTTOM)
                .Add(new Paragraph(value ?? "").SetFont(font).SetFontSize(ReporteValueFontSize).SetMargin(0)));

            return table;
        }

        private Table CarreraControl(ReportePdfContext ctx, PdfFont font, PdfFont bold)
        {
            var table = new Table(new float[] { 48, 308, 100, 66 })
                .UseAllAvailableWidth()
                .SetFixedLayout()
                .SetMarginBottom(5);

            table.AddCell(ReporteLabel("Carrera", font));
            table.AddCell(ReporteValor(ctx.Alumno.IdCarreraNavigation.NombreCarrera, font));
            table.AddCell(ReporteLabel("No. de Control", font));
            table.AddCell(ReporteValor(ctx.Alumno.NumeroControl, font));

            return table;
        }

        private Table PeriodoReporte(ReportePdfContext ctx, PdfFont font, PdfFont bold)
        {
            var table = new Table(new float[] { 26, 218, 30, 248 })
                .UseAllAvailableWidth()
                .SetFixedLayout()
                .SetMarginBottom(5);

            table.AddCell(ReporteLabel("Del", font));
            table.AddCell(ReporteValor(FormatoFecha(ctx.Reporte.FechaInicioPeriodo), font));
            table.AddCell(ReporteLabel("; al", font));
            table.AddCell(ReporteValor(FormatoFecha(ctx.Reporte.FechaFinPeriodo), font));

            return table;
        }

        private Table HorasReporte(ReportePdfContext ctx, PdfFont font, PdfFont bold)
        {
            var table = new Table(new float[] { 166, 80, 38, 164, 74 })
                .UseAllAvailableWidth()
                .SetFixedLayout()
                .SetMarginBottom(7);

            table.AddCell(ReporteLabel("Total de horas de este reporte", font));
            table.AddCell(ReporteValor(ctx.Reporte.HorasReportadas?.ToString() ?? "", font));
            table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetPadding(0));
            table.AddCell(ReporteLabel("Total de horas acumuladas", font));
            table.AddCell(ReporteValor(HorasAcumuladas(ctx).ToString(), font));

            return table;
        }

        private Table LineasReporte(string label, string value, int lineas, PdfFont font)
        {
            var textoPorLinea = DividirEnLineas(value, lineas, 72);
            var table = new Table(new float[] { 132, 390 })
                .UseAllAvailableWidth()
                .SetFixedLayout()
                .SetMarginBottom(4);

            table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetPadding(0)
                .SetVerticalAlignment(VerticalAlignment.BOTTOM)
                .Add(new Paragraph(label).SetFont(font).SetFontSize(ReporteFieldFontSize).SetMargin(0)));
            table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetBorderBottom(new SolidBorder(1)).SetPadding(0)
                .SetMinHeight(20)
                .Add(new Paragraph(textoPorLinea[0]).SetFont(font).SetFontSize(ReporteValueFontSize).SetMargin(0)));

            for (int i = 1; i < lineas; i++)
            {
                table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetPadding(0));
                table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetBorderBottom(new SolidBorder(1)).SetPadding(0).SetMinHeight(20)
                    .Add(new Paragraph(textoPorLinea[i]).SetFont(font).SetFontSize(ReporteValueFontSize).SetMargin(0)));
            }

            return table;
        }

        private Cell ReporteLabel(string label, PdfFont bold)
        {
            return new Cell().SetBorder(Border.NO_BORDER).SetPadding(0)
                .SetVerticalAlignment(VerticalAlignment.BOTTOM)
                .Add(new Paragraph(label).SetFont(bold).SetFontSize(ReporteFieldFontSize).SetMargin(0));
        }

        private Cell ReporteValor(string value, PdfFont font)
        {
            return new Cell().SetBorder(Border.NO_BORDER).SetBorderBottom(new SolidBorder(1)).SetPadding(0)
                .SetVerticalAlignment(VerticalAlignment.BOTTOM)
                .Add(new Paragraph(value ?? "").SetFont(font).SetFontSize(ReporteValueFontSize).SetMargin(0));
        }

        private Table Campo(string label, string value, PdfFont font, PdfFont bold, float minHeight = 20, float? labelWidth = null)
        {
            var anchoEtiqueta = labelWidth ?? AnchoEtiquetaEvaluacion(label);
            var table = new Table(new float[] { anchoEtiqueta, ReporteContentWidth - anchoEtiqueta })
                .UseAllAvailableWidth()
                .SetFixedLayout()
                .SetMarginBottom(4);

            table.AddCell(new Cell().SetBorder(Border.NO_BORDER)
                .Add(new Paragraph(label).SetFont(bold).SetFontSize(EvaluacionFieldFontSize).SetMargin(0)));
            table.AddCell(new Cell().SetMinHeight(minHeight).SetBorder(Border.NO_BORDER).SetBorderBottom(new SolidBorder(1))
                .Add(new Paragraph(value ?? "").SetFont(font).SetFontSize(EvaluacionValueFontSize).SetMargin(0)));

            return table;
        }

        private static float AnchoEtiquetaEvaluacion(string label)
        {
            return Math.Clamp(label.Length * 6.2f + 14f, 70f, 220f);
        }

        private Table Lineas(string label, string value, int lineas, PdfFont font, PdfFont bold)
        {
            var textoPorLinea = DividirEnLineas(value, lineas, 105);
            var table = new Table(new float[] { 82, 440 })
                .UseAllAvailableWidth()
                .SetFixedLayout()
                .SetMarginBottom(4);

            table.AddCell(new Cell().SetBorder(Border.NO_BORDER)
                .Add(new Paragraph(label).SetFont(bold).SetFontSize(EvaluacionFieldFontSize).SetMargin(0)));
            table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetBorderBottom(new SolidBorder(1))
                .SetMinHeight(18)
                .Add(new Paragraph(textoPorLinea[0]).SetFont(font).SetFontSize(EvaluacionTableFontSize).SetMargin(0)));

            for (int i = 1; i < lineas; i++)
            {
                table.AddCell(new Cell().SetBorder(Border.NO_BORDER));
                table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetBorderBottom(new SolidBorder(1)).SetMinHeight(18)
                    .Add(new Paragraph(textoPorLinea[i]).SetFont(font).SetFontSize(EvaluacionTableFontSize).SetMargin(0)));
            }

            return table;
        }

        private static string[] DividirEnLineas(string? texto, int cantidadLineas, int maxCaracteresPorLinea)
        {
            var lineas = Enumerable.Repeat(string.Empty, cantidadLineas).ToArray();
            if (string.IsNullOrWhiteSpace(texto)) return lineas;

            var palabras = texto
                .Replace("\r", " ")
                .Replace("\n", " ")
                .Split(' ', StringSplitOptions.RemoveEmptyEntries);

            var indiceLinea = 0;
            foreach (var palabra in palabras)
            {
                if (indiceLinea >= cantidadLineas) break;

                var actual = lineas[indiceLinea] ?? "";
                if (actual.Length == 0)
                {
                    lineas[indiceLinea] = palabra.Length > maxCaracteresPorLinea
                        ? palabra.Substring(0, maxCaracteresPorLinea)
                        : palabra;
                    continue;
                }

                if (actual.Length + 1 + palabra.Length <= maxCaracteresPorLinea)
                {
                    lineas[indiceLinea] = $"{actual} {palabra}";
                    continue;
                }

                indiceLinea++;
                if (indiceLinea < cantidadLineas)
                {
                    lineas[indiceLinea] = palabra.Length > maxCaracteresPorLinea
                        ? palabra.Substring(0, maxCaracteresPorLinea)
                        : palabra;
                }
            }

            for (var i = 0; i < lineas.Length; i++)
            {
                lineas[i] ??= "";
            }

            return lineas;
        }

        private Table BimestreFinal(ReportePdfContext ctx, PdfFont font, PdfFont bold)
        {
            var table = new Table(new float[] { 255, 65, 55, 65, 55 })
                .UseAllAvailableWidth()
                .SetFixedLayout()
                .SetMarginBottom(6);

            table.AddCell(new Cell().SetBorder(Border.NO_BORDER)
                .Add(new Paragraph("Indique a que bimestre corresponde").SetFont(bold).SetFontSize(EvaluacionFieldFontSize).SetMargin(0)));
            table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetTextAlignment(TextAlignment.RIGHT)
                .Add(new Paragraph("Bimestre").SetFont(bold).SetFontSize(EvaluacionFieldFontSize).SetMargin(0)));
            table.AddCell(new Cell().SetHeight(20).SetTextAlignment(TextAlignment.CENTER)
                .SetVerticalAlignment(VerticalAlignment.MIDDLE)
                .Add(new Paragraph(ctx.Reporte.NumeroReporte.ToString()).SetFont(font).SetFontSize(EvaluacionValueFontSize).SetMargin(0)));
            table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetTextAlignment(TextAlignment.RIGHT)
                .Add(new Paragraph("Final").SetFont(bold).SetFontSize(EvaluacionFieldFontSize).SetMargin(0)));
            table.AddCell(new Cell().SetHeight(20).SetTextAlignment(TextAlignment.CENTER)
                .SetVerticalAlignment(VerticalAlignment.MIDDLE)
                .Add(new Paragraph(EsFinal(ctx) ? "X" : "").SetFont(bold).SetFontSize(EvaluacionValueFontSize).SetMargin(0)));

            return table;
        }

        private Table DosCampos(string label1, string value1, string label2, string value2, PdfFont font, PdfFont bold)
        {
            var table = new Table(new float[] { 110, 160, 110, 115 })
                .UseAllAvailableWidth()
                .SetFixedLayout()
                .SetMarginBottom(4);

            table.AddCell(new Cell().SetBorder(Border.NO_BORDER).Add(new Paragraph(label1).SetFont(bold).SetFontSize(EvaluacionFieldFontSize).SetMargin(0)));
            table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetBorderBottom(new SolidBorder(1)).Add(new Paragraph(value1 ?? "").SetFont(font).SetFontSize(EvaluacionValueFontSize).SetMargin(0)));
            table.AddCell(new Cell().SetBorder(Border.NO_BORDER).Add(new Paragraph(label2).SetFont(bold).SetFontSize(EvaluacionFieldFontSize).SetMargin(0)));
            table.AddCell(new Cell().SetBorder(Border.NO_BORDER).SetBorderBottom(new SolidBorder(1)).Add(new Paragraph(value2 ?? "").SetFont(font).SetFontSize(EvaluacionValueFontSize).SetMargin(0)));

            return table;
        }

        private Cell CeldaHeader(string text, PdfFont bold)
        {
            return new Cell()
                .SetPadding(2)
                .SetTextAlignment(TextAlignment.CENTER)
                .SetVerticalAlignment(VerticalAlignment.MIDDLE)
                .Add(new Paragraph(text).SetFont(bold).SetFontSize(EvaluacionTableHeaderFontSize).SetMargin(0));
        }

        private Cell Celda(string text, PdfFont font, TextAlignment alignment)
        {
            return new Cell()
                .SetPadding(2)
                .SetMinHeight(28)
                .SetTextAlignment(alignment)
                .SetVerticalAlignment(VerticalAlignment.MIDDLE)
                .Add(new Paragraph(text).SetFont(font).SetFontSize(EvaluacionTableFontSize).SetMargin(0));
        }

        private EvaluacionesReporteDTO ObtenerEvaluaciones(Reporte reporte)
        {
            if (string.IsNullOrWhiteSpace(reporte.EvaluacionesJson))
                return new EvaluacionesReporteDTO();

            return JsonSerializer.Deserialize<EvaluacionesReporteDTO>(reporte.EvaluacionesJson, new JsonSerializerOptions {PropertyNameCaseInsensitive=true})
                ?? new EvaluacionesReporteDTO();
        }

        private void ValidarDatosParaPdf(Reporte reporte, EvaluacionesReporteDTO evaluaciones)
        {
            var erroresFecha = reporteValidator.Validate(new ReporteBimestralDTO {
                FechaInicioPeriodo = reporte.FechaInicioPeriodo, FechaFinPeriodo = reporte.FechaFinPeriodo,
                Evaluaciones = evaluaciones
            }).Errors.Where(e => e.ErrorCode == FechasCaptura.CodigoError).Select(e => e.ErrorMessage).ToArray();
            if (erroresFecha.Length > 0) throw new ArgumentException(string.Join(" | ", erroresFecha));

            var faltantes = new List<string>();

            if (reporte.NumeroReporte <= 0) faltantes.Add("número de reporte");
            if (!reporte.FechaInicioPeriodo.HasValue) faltantes.Add("fecha de inicio");
            if (!reporte.FechaFinPeriodo.HasValue) faltantes.Add("fecha de fin");
            if (!reporte.HorasReportadas.HasValue || reporte.HorasReportadas <= 0) faltantes.Add("horas reportadas");
            if (string.IsNullOrWhiteSpace(Respuesta(evaluaciones, "Descripción de actividades"))) faltantes.Add("descripción de actividades");
            if (string.IsNullOrWhiteSpace(Respuesta(evaluaciones, "Nombre del evaluador"))) faltantes.Add("nombre del evaluador");
            if (string.IsNullOrWhiteSpace(Respuesta(evaluaciones, "Cargo del evaluador"))) faltantes.Add("cargo del evaluador");
            if (string.IsNullOrWhiteSpace(Respuesta(evaluaciones, "Fecha de evaluación"))) faltantes.Add("fecha de evaluación");

            if (faltantes.Any())
                throw new Exception("Faltan datos para generar el PDF: " + string.Join(", ", faltantes) + ".");
        }

        private string Respuesta(ReportePdfContext ctx, string key) => Respuesta(ctx.Evaluaciones, key);

        private string Respuesta(EvaluacionesReporteDTO evaluaciones, string key)
        {
            return evaluaciones.Cualitativa.Respuestas.TryGetValue(key, out var value) ? value ?? "" : "";
        }

        private int Puntuacion(EvaluacionesReporteDTO evaluaciones, string key)
        {
            return evaluaciones.Cuantitativa.Puntuaciones.TryGetValue(key, out var value) ? value : -1;
        }

        private int HorasAcumuladas(ReportePdfContext ctx)
        {
            // El acumulado global del alumno también contiene reportes de trámites anteriores.
            var horasActuales = Math.Max(0, ctx.Tramite.TotalHoras ?? 0);
            return horasActuales + (ctx.Reporte.HorasReportadas ?? 0);
        }

        private bool EsFinal(ReportePdfContext ctx) => HorasAcumuladas(ctx) >= 480;

        private string FormatoFecha(DateOnly? fecha)
        {
            return fecha.HasValue ? fecha.Value.ToString("dd/MM/yyyy") : "";
        }

        private string[] CriteriosPrestadorAutoevaluacion() => new[]
        {
            "Cumplí en tiempo y forma con las actividades encomendadas alcanzando los objetivos.",
            "Trabajé en equipo y me adapté a nuevas situaciones.",
            "Mostré liderazgo en las actividades encomendadas.",
            "Organicé mi tiempo y trabajé de manera proactiva.",
            "Interpreté la realidad y me sensibilicé aportando soluciones a la problemática con la actividad complementaria.",
            "Realicé sugerencias innovadoras para beneficio o mejora del programa en el que participa.",
            "Tuve iniciativa para ayudar en las actividades encomendadas y mostré espíritu de servicio."
        };

        private string[] CriteriosPrestadorEvaluacion() => new[]
        {
            "Cumple en tiempo y forma con las actividades encomendadas alcanzando los objetivos.",
            "Trabaja en equipo y se adapta a nuevas situaciones.",
            "Muestra liderazgo en las actividades encomendadas.",
            "Organiza su tiempo y trabaja de manera proactiva.",
            "Interpreta la realidad y se sensibiliza aportando soluciones a la problemática con la actividad complementaria.",
            "Realiza sugerencias innovadoras para beneficio o mejora del programa en el que participa.",
            "Tiene iniciativa para ayudar en las actividades encomendadas y muestra espíritu de servicio."
        };

        private string[] CriteriosActividades() => new[]
        {
            "¿Consideras importante la realización del Servicio Social?",
            "¿Consideras que las actividades que realizaste son pertinentes a los fines del Servicio Social?",
            "¿Consideras que las actividades que realizaste contribuyen a tu formación integral?",
            "¿Contribuiste en actividades de beneficio social comunitario?",
            "¿Contribuiste en actividades de protección al medio ambiente?",
            "¿Cómo consideras que las competencias que adquiriste en la escuela contribuyeron a atender asertivamente las actividades de servicio social?",
            "¿Consideras que sería factible continuar con este proyecto de Servicio Social a un proyecto de Residencias Profesionales, proyecto integrador, proyecto de investigación o desarrollo tecnológico?",
            "¿Recomendarías a otro estudiante realizar su Servicio Social en la dependencia donde lo realizaste?"
        };

        private sealed record ReportePdfContext(
            Tramite Tramite,
            Solicitudserviciosocial Solicitud,
            Reporte Reporte,
            EvaluacionesReporteDTO Evaluaciones)
        {
            public Alumno Alumno => Tramite.IdAlumnoNavigation;
        }
    }
}
