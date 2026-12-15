using AutoMapper;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using ServicioSocialITESRC.Common.Constants;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;
using ServicioSocialITESRC.Repositories;
using ServicioSocialITESRC.Validators;

namespace ServicioSocialITESRC.Services
{
    public class TramiteService
    {
        private readonly Repository<Tiposprograma> tiposProgramaRepo;

        public TramiteService(
            Repository<Solicitudserviciosocial> solicitudRepo,
            Repository<Tramite> tramiteRepo, Repository<Dependencia> dependenciaRepo, Repository<Tiposprograma> tiposProgramaRepo,
            IValidator<SolicitudDTO> solicitudValidator,
            IMapper mapper,AlumnoService alumnoService,
            NotificacionService notificacionService)
        {
            SolicitudRepo = solicitudRepo;
            TramiteRepo = tramiteRepo;
            DependenciaRepo = dependenciaRepo;
            this.tiposProgramaRepo = tiposProgramaRepo;
            SolicitudValidator = solicitudValidator;
            Mapper = mapper;
            AlumnoService = alumnoService;
            NotificacionService = notificacionService;
        }

        public Repository<Solicitudserviciosocial> SolicitudRepo { get; }
        public Repository<Tramite> TramiteRepo { get; }
        public Repository<Dependencia> DependenciaRepo { get; }
        public IValidator<SolicitudDTO> SolicitudValidator { get; }
        public IMapper Mapper { get; }
        public AlumnoService AlumnoService { get; }
        public NotificacionService NotificacionService { get; }

        public SolicitudViewDTO ObtenerSolicitud(int idAlumno, int? idDocumento = null, int? idTramite = null, bool incluirCatalogos = true)
        {
            var infoAlumno = AlumnoService.GetById(idAlumno);
            if(infoAlumno == null)
            {
                throw new Exception("Alumno no encontrado.");
            }
            else
            {
                var solicitud = Mapper.Map<SolicitudViewDTO>(infoAlumno);

                var tramite = TramiteRepo.Query()
                            .Include(x => x.Solicitudserviciosocial)
                                .ThenInclude(s => s.IdTipoProgramaNavigation)
                            .Where(t => t.IdAlumno == infoAlumno.Id
                                && (idTramite.HasValue ? t.Id == idTramite.Value : t.IdEstado != (int)EstadosEnum.Estados.Cancelado)
                                && (!idDocumento.HasValue || (t.Solicitudserviciosocial != null && t.Solicitudserviciosocial.Id == idDocumento.Value)))
                            .OrderBy(t => t.IdEstado == (int)EstadosEnum.Estados.Liberado)
                            .ThenByDescending(t => t.FechaCierre)
                            .ThenByDescending(t => t.Id)
                            .FirstOrDefault();
                if ((idDocumento.HasValue || idTramite.HasValue) && tramite == null)
                    throw new Exception("Solicitud no encontrada en el trámite seleccionado.");
                solicitud.IdTramite = tramite?.Id;
                if (tramite != null && tramite.Solicitudserviciosocial != null)
                {
                   solicitud.FechaEnvioUtc = tramite.Solicitudserviciosocial.FechaEnvioUtc;
                   solicitud.FechaRevisionUtc = tramite.Solicitudserviciosocial.FechaRevisionUtc;
                   var solicitudServicio = Mapper.Map<SolicitudDTO>(tramite.Solicitudserviciosocial);
                   solicitudServicio.IdEstado = tramite.Solicitudserviciosocial.IdEstado;
                   solicitudServicio.Dependencia = tramite.Solicitudserviciosocial.NombreDependencia;
                   if (tramite.Solicitudserviciosocial.IdTipoProgramaNavigation != null)
                   {
                       solicitudServicio.TipoPrograma = tramite.Solicitudserviciosocial.IdTipoProgramaNavigation.Nombre;
                   }
                   solicitud.Solicitud = solicitudServicio;

                   if (tramite.IdEstado == (int)EstadosEnum.Estados.Cancelado
                       || tramite.IdEstado == (int)EstadosEnum.Estados.Liberado
                       || solicitudServicio.IdEstado == (int)EstadosEnum.Estados.Aprobado
                       || solicitudServicio.IdEstado == (int)EstadosEnum.Estados.EnRevision)
                   {
                       solicitud.EsSoloLectura = true;
                   }
                }

                if (incluirCatalogos)
                {
                solicitud.DependenciasExistentes = DependenciaRepo.Query()
                    .Select(d => d.Nombre)
                    .Distinct()     
                    .OrderBy(n => n) 
                    .ToList();

                solicitud.TiposPrograma = tiposProgramaRepo.Query()
                    .Select(d => d.Nombre ?? "")
                    .Distinct()
                    .OrderBy(n => n)
                    .ToList();

                    solicitud.Carreras = AlumnoService.GetCarreras();
                }

                solicitud.IdCarrera = infoAlumno.IdCarrera;
                solicitud.IdAlumno = idAlumno;
                solicitud.VersionBorrador = VersionSolicitud(solicitud);
                return solicitud;
            }
               
        }

        public SolicitudAdminDTO ObtenerSolicitudAdminById(int id)
        {
            var solicitud = SolicitudRepo.Query()
                .Include(s => s.IdTramiteNavigation)
                    .ThenInclude(t => t.IdAlumnoNavigation)
                        .ThenInclude(a => a.IdCarreraNavigation)
                .Include(s => s.IdDependenciaNavigation)
                .Include(s => s.IdTipoProgramaNavigation)
                .FirstOrDefault(s => s.Id == id);

            if (solicitud == null)
                throw new Exception("Solicitud no encontrada.");

            // 🔹 Mapear datos principales (incluye correo generado)
            var dto = Mapper.Map<SolicitudAdminDTO>(solicitud);
            dto.IdTramite = solicitud.IdTramite;

            if(solicitud.IdTipoProgramaNavigation != null)
            {
                dto.TipoPrograma = solicitud.IdTipoProgramaNavigation.Nombre;
            }

            // 🔥 Llenar catálogos (combos del form)
            dto.Carreras = AlumnoService.GetCarreras();

            dto.DependenciasExistentes = DependenciaRepo.Query()
                .Select(d => d.Nombre)
                .Distinct()
                .OrderBy(n => n)
                .ToList();

            dto.TiposPrograma = tiposProgramaRepo.Query()
                .Select(t => t.Nombre ?? "")
                .Distinct()
                .OrderBy(n => n)
                .ToList();

            return dto;
        }

        public List<SolicitudesListaAdminDTO> ObtenerSolicitudesAdmin()
        {
            var solicitudes = SolicitudRepo.Query().Include(x=>x.IdEstadoNavigation).Include(x => x.IdTramiteNavigation).ThenInclude(x => x.IdAlumnoNavigation).ThenInclude(x => x.IdCarreraNavigation)
                .Where(x => (x.IdEstado == (int)EstadosEnum.Estados.EnRevision
                        || x.IdEstado == (int)EstadosEnum.Estados.Rechazado)
                    && x.IdTramiteNavigation.IdEstado != (int)EstadosEnum.Estados.Cancelado
                    && x.IdTramiteNavigation.IdEstado != (int)EstadosEnum.Estados.Liberado);
            return solicitudes.Select(s => Mapper.Map<SolicitudesListaAdminDTO>(s)).ToList();
        }

        private sealed record CursorSolicitudes(DateTime Fecha, int Id, string Filtro);

        public Task<SolicitudesPaginaAdminDTO> ObtenerSolicitudesPaginaAdmin(string? busqueda, string? carrera, string estado, string orden, int limite, string? cursor, CancellationToken cancellationToken)
            => ObtenerValidacionesPaginaAdmin("solicitudes", busqueda, carrera, estado, orden, limite, cursor, cancellationToken);

        public async Task<SolicitudesPaginaAdminDTO> ObtenerValidacionesPaginaAdmin(
            string modulo, string? busqueda, string? carrera, string estado, string orden, int limite, string? cursor, CancellationToken cancellationToken)
        {
            busqueda = (busqueda ?? "").Trim();
            carrera = (carrera ?? "").Trim();
            if (busqueda.Length > 200 || carrera.Length > 200 || !(estado == "enrevision" || estado == "rechazado")
                || !(orden == "oldest" || orden == "newest") || limite < 1 || limite > 50)
                throw new ArgumentException("Los filtros de validación no son válidos.");
            IQueryable<SolicitudesListaAdminDTO> source = modulo switch {
                "solicitudes" => SolicitudRepo.Context.Set<Solicitudserviciosocial>().AsNoTracking().Select(s => new SolicitudesListaAdminDTO {
                    Id=s.Id,IdTramite=s.IdTramite,IdEstado=s.IdEstado,IdEstadoTramite=s.IdTramiteNavigation.IdEstado,
                    NombreCompleto=s.IdTramiteNavigation.IdAlumnoNavigation.NombreCompleto,NumeroControl=s.IdTramiteNavigation.IdAlumnoNavigation.NumeroControl,
                    Carrera=s.IdTramiteNavigation.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera,
                    Estado=s.IdEstado==(int)EstadosEnum.Estados.Rechazado?"Rechazado":"En revisión",
                    FechaEnvioUtc=s.FechaEnvioUtc,FechaRevisionUtc=s.FechaRevisionUtc,MotivoRechazo=s.MotivoRechazo
                }),
                "carta_compromiso" => SolicitudRepo.Context.Set<Cartacompromiso>().AsNoTracking().Select(s => new SolicitudesListaAdminDTO {
                    Id=s.Id,IdTramite=s.IdTramite,IdEstado=s.IdEstado,IdEstadoTramite=s.IdTramiteNavigation.IdEstado,
                    NombreCompleto=s.IdTramiteNavigation.IdAlumnoNavigation.NombreCompleto,NumeroControl=s.IdTramiteNavigation.IdAlumnoNavigation.NumeroControl,
                    Carrera=s.IdTramiteNavigation.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera,
                    Estado=s.IdEstado==(int)EstadosEnum.Estados.Rechazado?"Rechazado":"En revisión",
                    FechaEnvioUtc=s.FechaEnvioUtc,FechaRevisionUtc=s.FechaRevisionUtc,MotivoRechazo=s.MotivoRechazo
                }),
                "carta_presentacion" => SolicitudRepo.Context.Set<Cartapresentacion>().AsNoTracking().Select(s => new SolicitudesListaAdminDTO {
                    Id=s.Id,IdTramite=s.IdTramite,IdEstado=s.IdEstado,IdEstadoTramite=s.IdTramiteNavigation.IdEstado,
                    NombreCompleto=s.IdTramiteNavigation.IdAlumnoNavigation.NombreCompleto,NumeroControl=s.IdTramiteNavigation.IdAlumnoNavigation.NumeroControl,
                    Carrera=s.IdTramiteNavigation.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera,
                    Estado=s.IdEstado==(int)EstadosEnum.Estados.Rechazado?"Rechazado":"En revisión",
                    FechaEnvioUtc=s.FechaEnvioUtc,FechaRevisionUtc=s.FechaRevisionUtc,MotivoRechazo=s.MotivoRechazo
                }),
                "carta_terminacion" => SolicitudRepo.Context.Set<Cartaterminacion>().AsNoTracking().Select(s => new SolicitudesListaAdminDTO {
                    Id=s.Id,IdTramite=s.IdTramite,IdEstado=s.IdEstado,IdEstadoTramite=s.IdTramiteNavigation.IdEstado,
                    NombreCompleto=s.IdTramiteNavigation.IdAlumnoNavigation.NombreCompleto,NumeroControl=s.IdTramiteNavigation.IdAlumnoNavigation.NumeroControl,
                    Carrera=s.IdTramiteNavigation.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera,
                    Estado=s.IdEstado==(int)EstadosEnum.Estados.Rechazado?"Rechazado":"En revisión",
                    FechaEnvioUtc=s.FechaEnvioUtc,FechaRevisionUtc=s.FechaRevisionUtc,MotivoRechazo=s.MotivoRechazo
                }),
                "reportes" => SolicitudRepo.Context.Set<Reporte>().AsNoTracking().Select(s => new SolicitudesListaAdminDTO {
                    Id=s.Id,IdTramite=s.IdTramite,IdEstado=s.IdEstado,IdEstadoTramite=s.IdTramiteNavigation.IdEstado,
                    NombreCompleto=s.IdTramiteNavigation.IdAlumnoNavigation.NombreCompleto,NumeroControl=s.IdTramiteNavigation.IdAlumnoNavigation.NumeroControl,
                    Carrera=s.IdTramiteNavigation.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera,
                    Estado=s.IdEstado==(int)EstadosEnum.Estados.Rechazado?"Rechazado":"En revisión",
                    FechaEnvioUtc=s.FechaEnvioUtc,FechaRevisionUtc=s.FechaRevisionUtc,MotivoRechazo=s.MotivoRechazo
                }),
                _ => throw new ArgumentException("El módulo de validación no es válido.")
            };
            var baseQuery=source.Where(s => (s.IdEstado==(int)EstadosEnum.Estados.EnRevision||s.IdEstado==(int)EstadosEnum.Estados.Rechazado)
                && s.IdEstadoTramite!=(int)EstadosEnum.Estados.Cancelado && s.IdEstadoTramite!=(int)EstadosEnum.Estados.Liberado);
            var carreras = await baseQuery.Select(s => s.Carrera)
                .Distinct().OrderBy(c => c).ToListAsync(cancellationToken);
            var filtered = baseQuery;
            if (busqueda.Length > 0) filtered = filtered.Where(s => s.NombreCompleto.Contains(busqueda)
                || s.NumeroControl.Contains(busqueda));
            if (carrera.Length > 0) filtered = filtered.Where(s => s.Carrera == carrera);
            var pendientes = await filtered.CountAsync(s => s.IdEstado == (int)EstadosEnum.Estados.EnRevision, cancellationToken);
            var rechazadas = await filtered.CountAsync(s => s.IdEstado == (int)EstadosEnum.Estados.Rechazado, cancellationToken);
            int idEstado = estado == "rechazado" ? (int)EstadosEnum.Estados.Rechazado : (int)EstadosEnum.Estados.EnRevision;
            var query = filtered.Where(s => s.IdEstado == idEstado);
            var fechaVacia = new DateTime(1000, 1, 1);
            var filtro = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(
                System.Text.Json.JsonSerializer.Serialize(new {modulo,busqueda,carrera,estado,orden}))));
            if (!string.IsNullOrEmpty(cursor))
            {
                CursorSolicitudes? posicion;
                try {
                    if (cursor.Length > 1024) throw new FormatException();
                    posicion = System.Text.Json.JsonSerializer.Deserialize<CursorSolicitudes>(Microsoft.AspNetCore.WebUtilities.WebEncoders.Base64UrlDecode(cursor));
                    if (posicion == null || posicion.Id <= 0 || posicion.Filtro != filtro) throw new FormatException();
                } catch { throw new ArgumentException("La continuación de documentos no es válida. Reinicia la búsqueda."); }
                var fecha = posicion.Fecha; var id = posicion.Id;
                query = orden == "newest"
                    ? query.Where(s => (s.FechaEnvioUtc ?? fechaVacia) < fecha || ((s.FechaEnvioUtc ?? fechaVacia) == fecha && s.Id < id))
                    : query.Where(s => (s.FechaEnvioUtc ?? fechaVacia) > fecha || ((s.FechaEnvioUtc ?? fechaVacia) == fecha && s.Id > id));
            }
            var ordenados = orden == "newest"
                ? query.OrderByDescending(s => s.FechaEnvioUtc ?? fechaVacia).ThenByDescending(s => s.Id)
                : query.OrderBy(s => s.FechaEnvioUtc ?? fechaVacia).ThenBy(s => s.Id);
            var items = await ordenados.Take(limite + 1).ToListAsync(cancellationToken);
            var hasMore = items.Count > limite;
            if (hasMore) items.RemoveAt(items.Count - 1);
            var ultimo = items.LastOrDefault();
            return new SolicitudesPaginaAdminDTO {
                Items=items, Total=estado == "rechazado" ? rechazadas : pendientes, Pendientes=pendientes, Rechazadas=rechazadas,
                Carreras=carreras, HasMore=hasMore,
                NextCursor=hasMore && ultimo != null ? Microsoft.AspNetCore.WebUtilities.WebEncoders.Base64UrlEncode(
                    System.Text.Json.JsonSerializer.SerializeToUtf8Bytes(new CursorSolicitudes(ultimo.FechaEnvioUtc ?? fechaVacia, ultimo.Id, filtro))) : null
            };
        }

        public ExpedienteCatalogosAdminDTO ObtenerCatalogosExpediente()
        {
            var tramites = TramiteRepo.Query()
                .Include(t => t.IdAlumnoNavigation)
                .ToList();
            var ultimosTramites = ObtenerUltimosTramitesPorAlumno(tramites);

            return new ExpedienteCatalogosAdminDTO
            {
                Carreras = AlumnoService.GetCarreras(),
                Estados = new[]
                    {
                        EstadosEnum.Estados.Liberado,
                        EstadosEnum.Estados.Cancelado,
                        EstadosEnum.Estados.EnProceso
                    }
                    .Select(e => new EstadoDTO
                    {
                        Id = (int)e,
                        Nombre = GetEstadoString((int)e)
                    })
                    .ToList(),
                AniosIngreso = ultimosTramites
                    .Select(t => ObtenerAnioIngreso(t.IdAlumnoNavigation.NumeroControl))
                    .Where(a => a.HasValue)
                    .Select(a => a!.Value)
                    .Distinct()
                    .OrderByDescending(a => a)
                    .ToList(),
                AniosFinalizacion = ultimosTramites
                    .Where(t => t.FechaCierre.HasValue)
                    .Select(t => t.FechaCierre!.Value.Year)
                    .Distinct()
                    .OrderByDescending(a => a)
                    .ToList()
            };
        }

        public List<ExpedienteListaAdminDTO> ObtenerExpedientesAdmin(ExpedienteFiltroDTO filtro)
        {
            var busqueda=(filtro.Alumno??"").Trim();
            if(busqueda.Length==0||busqueda.Length>200)throw new ArgumentException("Escribe un nombre o número de control de hasta 200 caracteres.");
            var tramites = TramiteRepo.Query().AsNoTracking()
                .Where(t=>t.IdAlumnoNavigation.NombreCompleto.Contains(busqueda)||t.IdAlumnoNavigation.NumeroControl.Contains(busqueda))
                .Include(t => t.IdAlumnoNavigation)
                    .ThenInclude(a => a.IdCarreraNavigation)
                .ToList();

            // La gestión muestra un único expediente por alumno. Los filtros se
            // aplican después de seleccionar su trámite más reciente para evitar
            // que una coincidencia histórica sustituya al expediente actual.
            var ultimosTramites = ObtenerUltimosTramitesPorAlumno(tramites);

            if (filtro.IdCarrera.HasValue)
            {
                ultimosTramites = ultimosTramites
                    .Where(t => t.IdAlumnoNavigation.IdCarrera == filtro.IdCarrera.Value)
                    .ToList();
            }

            if (filtro.IdEstado.HasValue)
            {
                ultimosTramites = ultimosTramites
                    .Where(t => t.IdEstado == filtro.IdEstado.Value)
                    .ToList();
            }

            if (filtro.AnioFinalizacion.HasValue)
            {
                ultimosTramites = ultimosTramites
                    .Where(t => t.FechaCierre.HasValue
                        && t.FechaCierre.Value.Year == filtro.AnioFinalizacion.Value)
                    .ToList();
            }

            if (filtro.AnioIngreso.HasValue)
            {
                ultimosTramites = ultimosTramites
                    .Where(t => ObtenerAnioIngreso(t.IdAlumnoNavigation.NumeroControl) == filtro.AnioIngreso.Value)
                    .ToList();
            }

            var resultados = ultimosTramites
                .OrderByDescending(t => t.FechaInicio)
                .ThenByDescending(t => t.Id)
                .Select(t => new ExpedienteListaAdminDTO
            {
                IdTramite = t.Id, IdAlumno=t.IdAlumno, TieneTramite=true, FechaOrden=t.FechaInicio,
                NumeroControl = t.IdAlumnoNavigation.NumeroControl,
                NombreCompleto = string.IsNullOrWhiteSpace(t.IdAlumnoNavigation.NombreCompleto)
                    ? "Sin nombre registrado"
                    : t.IdAlumnoNavigation.NombreCompleto,
                Carrera = t.IdAlumnoNavigation.IdCarreraNavigation?.NombreCarrera ?? "Sin carrera",
                IdEstado = t.IdEstado,
                Estado = GetEstadoString(t.IdEstado),
                Horas = t.TotalHoras ?? t.IdAlumnoNavigation.TotalHoras
                }).ToList();
            // Un alumno recién añadido puede existir antes de iniciar su primer trámite.
            if(!filtro.IdEstado.HasValue && !filtro.AnioFinalizacion.HasValue){
                var sinTramiteQuery=TramiteRepo.Context.Set<Alumno>().AsNoTracking()
                    .Where(a=>!a.Tramite.Any()&&(a.NombreCompleto.Contains(busqueda)||a.NumeroControl.Contains(busqueda)));
                if(filtro.IdCarrera.HasValue)sinTramiteQuery=sinTramiteQuery.Where(a=>a.IdCarrera==filtro.IdCarrera.Value);
                var sinTramite=sinTramiteQuery.Select(a=>new ExpedienteListaAdminDTO{
                    IdAlumno=a.Id,IdTramite=null,TieneTramite=false,FechaOrden=a.FechaRegistroSistema,
                    NumeroControl=a.NumeroControl,NombreCompleto="—",Carrera="—",Estado="—",IdEstado=0,Horas=0
                }).ToList();
                if(filtro.AnioIngreso.HasValue)sinTramite=sinTramite.Where(a=>ObtenerAnioIngreso(a.NumeroControl)==filtro.AnioIngreso.Value).ToList();
                resultados.AddRange(sinTramite);
            }
            return resultados.OrderByDescending(r=>r.FechaOrden).ThenByDescending(r=>r.IdTramite??0).ThenByDescending(r=>r.IdAlumno).ToList();
        }

        public ExpedienteDetalleAdminDTO ObtenerExpedienteAdminByTramite(int idTramite)
        {
            var tramite = TramiteRepo.Query()
                .Include(t => t.IdAlumnoNavigation)
                    .ThenInclude(a => a.IdCarreraNavigation)
                .Include(t => t.Solicitudserviciosocial)
                    .ThenInclude(s => s!.IdTipoProgramaNavigation)
                .Include(t => t.Cartacompromiso)
                .Include(t => t.Cartapresentacion)
                .Include(t => t.Reporte)
                .Include(t => t.Cartaterminacion)
                .FirstOrDefault(t => t.Id == idTramite);

            if (tramite == null)
                throw new Exception("Trámite no encontrado.");

            var documentos = new List<DocumentoExpedienteAdminDTO>();

            if (tramite.Solicitudserviciosocial != null
                && EsDocumentoVisibleEnExpediente(tramite.Solicitudserviciosocial.IdEstado))
            {
                documentos.Add(new DocumentoExpedienteAdminDTO
                {
                    Tipo = "solicitud",
                    Nombre = "Solicitud de servicio social",
                    IdDocumento = tramite.Solicitudserviciosocial.Id,
                    IdEstado = tramite.Solicitudserviciosocial.IdEstado,
                    Estado = GetEstadoString(tramite.Solicitudserviciosocial.IdEstado),
                    Fecha = tramite.Solicitudserviciosocial.FechaInicioPrograma?.ToString("yyyy-MM-dd"),
                    FechaEnvioUtc = tramite.Solicitudserviciosocial.FechaEnvioUtc,
                    FechaRevisionUtc = tramite.Solicitudserviciosocial.FechaRevisionUtc,
                    MotivoRechazo = tramite.Solicitudserviciosocial.MotivoRechazo
                });
            }

            if (tramite.Cartacompromiso != null
                && EsDocumentoVisibleEnExpediente(tramite.Cartacompromiso.IdEstado))
            {
                documentos.Add(new DocumentoExpedienteAdminDTO
                {
                    Tipo = "carta_compromiso",
                    Nombre = "Carta compromiso",
                    IdDocumento = tramite.Cartacompromiso.Id,
                    IdEstado = tramite.Cartacompromiso.IdEstado,
                    Estado = GetEstadoString(tramite.Cartacompromiso.IdEstado),
                    FechaEnvioUtc = tramite.Cartacompromiso.FechaEnvioUtc,
                    FechaRevisionUtc = tramite.Cartacompromiso.FechaRevisionUtc,
                    MotivoRechazo = tramite.Cartacompromiso.MotivoRechazo,
                    Url = $"/CartaCompromiso/{tramite.Id}.pdf"
                });
            }

            if (tramite.Cartapresentacion != null
                && EsDocumentoVisibleEnExpediente(tramite.Cartapresentacion.IdEstado))
            {
                documentos.Add(new DocumentoExpedienteAdminDTO
                {
                    Tipo = "carta_presentacion",
                    Nombre = "Carta presentación",
                    IdDocumento = tramite.Cartapresentacion.Id,
                    IdEstado = tramite.Cartapresentacion.IdEstado,
                    Estado = GetEstadoString(tramite.Cartapresentacion.IdEstado),
                    FechaEnvioUtc = tramite.Cartapresentacion.FechaEnvioUtc,
                    FechaRevisionUtc = tramite.Cartapresentacion.FechaRevisionUtc,
                    MotivoRechazo = tramite.Cartapresentacion.MotivoRechazo,
                    Url = $"/CartaPresentacion/{tramite.Id}.pdf"
                });
            }

            foreach (var reporte in tramite.Reporte
                .Where(r => EsDocumentoVisibleEnExpediente(r.IdEstado))
                .OrderBy(r => r.NumeroReporte))
            {
                documentos.Add(new DocumentoExpedienteAdminDTO
                {
                    Tipo = "reporte",
                    Nombre = $"Reporte bimestral {reporte.NumeroReporte}",
                    IdDocumento = reporte.Id,
                    IdEstado = reporte.IdEstado,
                    Estado = GetEstadoString(reporte.IdEstado),
                    Fecha = $"{reporte.FechaInicioPeriodo:yyyy-MM-dd} al {reporte.FechaFinPeriodo:yyyy-MM-dd}",
                    FechaEnvioUtc = reporte.FechaEnvioUtc,
                    FechaRevisionUtc = reporte.FechaRevisionUtc,
                    MotivoRechazo = reporte.MotivoRechazo,
                    Horas = reporte.HorasReportadas,
                    Calificacion = reporte.Calificacion,
                    Url = $"/ReporteBimestral/{tramite.Id}/{reporte.NumeroReporte}.pdf"
                });
            }

            if (tramite.Cartaterminacion != null
                && EsDocumentoVisibleEnExpediente(tramite.Cartaterminacion.IdEstado))
            {
                documentos.Add(new DocumentoExpedienteAdminDTO
                {
                    Tipo = "carta_terminacion",
                    Nombre = "Carta de terminación",
                    IdDocumento = tramite.Cartaterminacion.Id,
                    IdEstado = tramite.Cartaterminacion.IdEstado,
                    Estado = GetEstadoString(tramite.Cartaterminacion.IdEstado),
                    FechaEnvioUtc = tramite.Cartaterminacion.FechaEnvioUtc,
                    FechaRevisionUtc = tramite.Cartaterminacion.FechaRevisionUtc,
                    MotivoRechazo = tramite.Cartaterminacion.MotivoRechazo,
                    Url = $"/CartaTerminacion/{tramite.Id}.pdf"
                });
            }

            var solicitud = tramite.Solicitudserviciosocial;
            var solicitudVisible = solicitud != null
                && EsDocumentoVisibleEnExpediente(solicitud.IdEstado);
            var datosSolicitud = solicitudVisible ? Mapper.Map<SolicitudDTO>(solicitud!) : null;
            if (datosSolicitud != null)
            {
                datosSolicitud.Dependencia = solicitud!.NombreDependencia;
                datosSolicitud.TipoPrograma = solicitud.IdTipoProgramaNavigation?.Nombre;
            }
            var idUltimoTramiteAlumno = TramiteRepo.Query()
                .Where(t => t.IdAlumno == tramite.IdAlumno)
                .OrderByDescending(t => t.FechaInicio)
                .ThenByDescending(t => t.Id)
                .Select(t => t.Id)
                .First();

            return new ExpedienteDetalleAdminDTO
            {
                IdTramite = tramite.Id,
                NumeroControl = tramite.IdAlumnoNavigation.NumeroControl,
                NombreCompleto = string.IsNullOrWhiteSpace(tramite.IdAlumnoNavigation.NombreCompleto)
                    ? "Sin nombre registrado"
                    : tramite.IdAlumnoNavigation.NombreCompleto,
                Carrera = tramite.IdAlumnoNavigation.IdCarreraNavigation?.NombreCarrera ?? "Sin carrera",
                Semestre = solicitudVisible ? solicitud!.Semestre : null,
                Horas = tramite.TotalHoras
                    ?? (tramite.Id == idUltimoTramiteAlumno ? tramite.IdAlumnoNavigation.TotalHoras : 0),
                IdEstado = tramite.IdEstado,
                Estado = GetEstadoString(tramite.IdEstado),
                FechaInicio = tramite.FechaInicio,
                FechaCierre = tramite.FechaCierre,
                EsUltimoTramite = tramite.Id == idUltimoTramiteAlumno,
                DatosSolicitud = datosSolicitud,
                Documentos = documentos
            };
        }

        private static bool EsDocumentoVisibleEnExpediente(int idEstado)
        {
            return idEstado != (int)EstadosEnum.Estados.Borrador;
        }

        public void DeshacerAprobacionDocumentoAdmin(int idTramite, string tipoDocumento, int idDocumento)
        {
            using var transaction = TramiteRepo.Context.Database.BeginTransaction();

            var tramite = TramiteRepo.Query()
                .Include(t => t.IdAlumnoNavigation)
                .Include(t => t.Solicitudserviciosocial)
                .Include(t => t.Cartapresentacion)
                .Include(t => t.Cartacompromiso)
                .Include(t => t.Cartaterminacion)
                .Include(t => t.Reporte)
                .FirstOrDefault(t => t.Id == idTramite);

            if (tramite == null)
                throw new KeyNotFoundException("Trámite no encontrado.");

            var idUltimoTramite = TramiteRepo.Query()
                .Where(t => t.IdAlumno == tramite.IdAlumno)
                .OrderByDescending(t => t.FechaInicio)
                .ThenByDescending(t => t.Id)
                .Select(t => t.Id)
                .First();

            if (tramite.Id != idUltimoTramite)
                throw new InvalidOperationException("No se pueden modificar documentos de un trámite histórico.");

            if (tramite.IdEstado == (int)EstadosEnum.Estados.Cancelado)
                throw new InvalidOperationException("No se pueden modificar documentos de un trámite cancelado.");

            var tipo = (tipoDocumento ?? string.Empty).Trim().ToLowerInvariant().Replace('-', '_');

            if (tramite.Cartaterminacion?.IdEstado == (int)EstadosEnum.Estados.EnRevision
                && tipo != "carta_terminacion")
            {
                throw new InvalidOperationException(
                    "Primero debes rechazar la carta de terminación antes de deshacer la aprobación de otro documento.");
            }

            if (tramite.IdEstado == (int)EstadosEnum.Estados.Liberado && tipo != "carta_terminacion")
            {
                throw new InvalidOperationException(
                    "Primero debes deshacer la aprobación de la carta de terminación para reabrir el trámite.");
            }

            switch (tipo)
            {
                case "solicitud":
                    var solicitud = tramite.Solicitudserviciosocial;
                    ValidarDocumentoAprobado(solicitud?.Id, solicitud?.IdEstado, idDocumento, "La solicitud");
                    solicitud!.IdEstado = (int)EstadosEnum.Estados.EnRevision;
                    solicitud.MotivoRechazo = null;
                    break;

                case "carta_presentacion":
                    var cartaPresentacion = tramite.Cartapresentacion;
                    ValidarDocumentoAprobado(cartaPresentacion?.Id, cartaPresentacion?.IdEstado, idDocumento, "La carta de presentación");
                    cartaPresentacion!.IdEstado = (int)EstadosEnum.Estados.EnRevision;
                    cartaPresentacion.MotivoRechazo = null;
                    break;

                case "carta_compromiso":
                    var cartaCompromiso = tramite.Cartacompromiso;
                    ValidarDocumentoAprobado(cartaCompromiso?.Id, cartaCompromiso?.IdEstado, idDocumento, "La carta compromiso");
                    cartaCompromiso!.IdEstado = (int)EstadosEnum.Estados.EnRevision;
                    cartaCompromiso.MotivoRechazo = null;
                    break;

                case "reporte":
                    var reporte = tramite.Reporte.FirstOrDefault(r => r.Id == idDocumento);
                    ValidarDocumentoAprobado(reporte?.Id, reporte?.IdEstado, idDocumento, "El reporte");

                    var horasReporte = Math.Max(0, reporte!.HorasReportadas ?? 0);
                    tramite.TotalHoras = Math.Max(0, (tramite.TotalHoras ?? 0) - horasReporte);
                    tramite.IdAlumnoNavigation.TotalHoras = Math.Max(
                        0,
                        tramite.IdAlumnoNavigation.TotalHoras - horasReporte);
                    reporte.IdEstado = (int)EstadosEnum.Estados.EnRevision;
                    reporte.MotivoRechazo = null;
                    break;

                case "carta_terminacion":
                    var cartaTerminacion = tramite.Cartaterminacion;
                    ValidarDocumentoAprobado(cartaTerminacion?.Id, cartaTerminacion?.IdEstado, idDocumento, "La carta de terminación");
                    cartaTerminacion!.IdEstado = (int)EstadosEnum.Estados.EnRevision;
                    cartaTerminacion.MotivoRechazo = null;
                    tramite.IdEstado = (int)EstadosEnum.Estados.EnProceso;
                    tramite.FechaCierre = null;
                    tramite.TotalHoras ??= AlumnoService.GetHorasConstanciasVigentes(tramite.IdAlumno)
                        + tramite.Reporte.Where(r => r.IdEstado == (int)EstadosEnum.Estados.Aprobado)
                            .Sum(r => r.HorasReportadas ?? 0);
                    break;

                default:
                    throw new InvalidOperationException("El tipo de documento no permite deshacer la aprobación.");
            }

            TramiteRepo.Context.SaveChanges();
            transaction.Commit();
        }

        private static void ValidarDocumentoAprobado(
            int? idDocumentoEncontrado,
            int? idEstado,
            int idDocumentoSolicitado,
            string nombreDocumento)
        {
            if (!idDocumentoEncontrado.HasValue || idDocumentoEncontrado.Value != idDocumentoSolicitado)
                throw new KeyNotFoundException($"{nombreDocumento} no pertenece al trámite seleccionado.");

            if (idEstado != (int)EstadosEnum.Estados.Aprobado)
                throw new InvalidOperationException($"{nombreDocumento} ya no se encuentra aprobado.");
        }

        public HistorialTramitesCanceladosAdminDTO ObtenerHistorialCanceladosAlumno(int idAlumno)
        {
            var alumno = AlumnoService.GetById(idAlumno);
            if (alumno == null)
                throw new Exception("Alumno no encontrado.");

            var tramites = TramiteRepo.Query()
                .Where(t => t.IdAlumno == idAlumno
                    && t.IdEstado == (int)EstadosEnum.Estados.Cancelado)
                .OrderByDescending(t => t.FechaCierre)
                .ThenByDescending(t => t.FechaInicio)
                .ThenByDescending(t => t.Id)
                .Select(t => new TramiteCanceladoResumenAdminDTO
                {
                    IdTramite = t.Id,
                    FechaInicio = t.FechaInicio,
                    FechaCierre = t.FechaCierre,
                    Horas = t.TotalHoras ?? 0,
                    Estado = "Cancelado"
                })
                .ToList();

            return new HistorialTramitesCanceladosAdminDTO
            {
                NumeroControl = alumno.NumeroControl,
                NombreCompleto = string.IsNullOrWhiteSpace(alumno.NombreCompleto)
                    ? "Sin nombre registrado"
                    : alumno.NombreCompleto,
                Tramites = tramites
            };
        }

        public ExpedienteDetalleAdminDTO ObtenerExpedienteCanceladoAlumno(int idAlumno, int idTramite)
        {
            var perteneceAlAlumno = TramiteRepo.Query().Any(t => t.Id == idTramite
                && t.IdAlumno == idAlumno
                && t.IdEstado == (int)EstadosEnum.Estados.Cancelado);

            if (!perteneceAlAlumno)
                throw new Exception("Trámite cancelado no encontrado.");

            return ObtenerExpedienteAdminByTramite(idTramite);
        }

        public HistorialTramitesCanceladosAdminDTO ObtenerHistorialCanceladosAdmin(int idTramiteReferencia)
        {
            var tramiteReferencia = TramiteRepo.Query()
                .Include(t => t.IdAlumnoNavigation)
                .FirstOrDefault(t => t.Id == idTramiteReferencia);

            if (tramiteReferencia == null)
                throw new Exception("Trámite no encontrado.");

            var alumno = tramiteReferencia.IdAlumnoNavigation;
            var tramitesCancelados = TramiteRepo.Query()
                .Where(t => t.IdAlumno == tramiteReferencia.IdAlumno
                    && t.Id != idTramiteReferencia
                    && t.IdEstado == (int)EstadosEnum.Estados.Cancelado)
                .OrderByDescending(t => t.FechaCierre)
                .ThenByDescending(t => t.FechaInicio)
                .ThenByDescending(t => t.Id)
                .Select(t => new TramiteCanceladoResumenAdminDTO
                {
                    IdTramite = t.Id,
                    FechaInicio = t.FechaInicio,
                    FechaCierre = t.FechaCierre,
                    Horas = t.TotalHoras ?? 0,
                    Estado = "Cancelado"
                })
                .ToList();

            return new HistorialTramitesCanceladosAdminDTO
            {
                NumeroControl = alumno.NumeroControl,
                NombreCompleto = string.IsNullOrWhiteSpace(alumno.NombreCompleto)
                    ? "Sin nombre registrado"
                    : alumno.NombreCompleto,
                Tramites = tramitesCancelados
            };
        }

        public void CancelarTramiteAdmin(int idTramite)
        {
            var tramite = TramiteRepo.Query().FirstOrDefault(t => t.Id == idTramite);
            if (tramite == null)
                throw new Exception("Trámite no encontrado.");

            if (tramite.IdEstado == (int)EstadosEnum.Estados.Cancelado)
                throw new InvalidOperationException("El trámite ya está cancelado.");

            if (tramite.IdEstado == (int)EstadosEnum.Estados.Liberado)
                throw new InvalidOperationException("Un trámite liberado no puede cancelarse.");

            tramite.IdEstado = (int)EstadosEnum.Estados.Cancelado;
            tramite.FechaCierre = DateTime.Now;
            TramiteRepo.Update(tramite);
            NotificacionService.CrearTramiteCancelado(tramite.IdAlumno, tramite.Id);
        }


        private static string VersionSolicitud(SolicitudViewDTO datos) => Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(
            System.Text.Encoding.UTF8.GetBytes(System.Text.Json.JsonSerializer.Serialize(new {datos.IdAlumno, datos.IdTramite, datos.IdCarrera, datos.Solicitud}))));

        public SolicitudViewDTO GuardarBorradorAutomatico(SolicitudDTO dto, int idAlumno)
        {
            using var transaction = TramiteRepo.Context.Database.BeginTransaction(System.Data.IsolationLevel.Serializable);
            var actual = ObtenerSolicitud(idAlumno, incluirCatalogos:false);
            if (actual.EsSoloLectura || actual.Solicitud?.IdEstado == (int)EstadosEnum.Estados.Rechazado || dto.Id != (actual.Solicitud?.Id ?? 0) || dto.IdTramite != actual.IdTramite)
                throw new InvalidOperationException("La solicitud ya no permite edición o no corresponde al trámite activo.");
            dto.IdAlumno = idAlumno;
            dto.Id = actual.Solicitud?.Id ?? 0;
            dto.IdTramite = actual.IdTramite;
            dto.IdEstado = (int)EstadosEnum.Estados.Borrador;
            CrearSolicitud(dto);
            var guardado = ObtenerSolicitud(idAlumno, incluirCatalogos:false);
            transaction.Commit();
            return guardado;
        }

        public void CrearSolicitud(SolicitudDTO dto)
        {
            using var transaction = TramiteRepo.Context.Database.CurrentTransaction == null
                ? TramiteRepo.Context.Database.BeginTransaction(System.Data.IsolationLevel.Serializable) : null;
            var result = SolicitudValidator.Validate(dto);

            if (!result.IsValid)
            {
                var errores = result.Errors
                    .Select(e => e.ErrorMessage)
                    .ToList();

                throw new Exception(string.Join(" | ", errores));
            }


            var tramiteActivo = TramiteRepo.Query()
                .FirstOrDefault(t => t.IdAlumno == dto.IdAlumno
                    && t.IdEstado != (int)EstadosEnum.Estados.Liberado && t.IdEstado != (int)EstadosEnum.Estados.Cancelado);

            Tramite tramite;

            var alumno = AlumnoService.GetById(dto.IdAlumno);
            if (alumno == null) throw new Exception("El alumno proporcionado no existe.");

            if ((dto.IdTramite.HasValue && dto.IdTramite.Value != tramiteActivo?.Id)
                || (dto.Id > 0 && (tramiteActivo == null || !SolicitudRepo.Query().Any(x => x.Id == dto.Id && x.IdTramite == tramiteActivo.Id))))
                throw new InvalidOperationException("El trámite cambió. Vuelve a abrir la solicitud desde el expediente.");

            if (tramiteActivo != null)
            {

                tramite = tramiteActivo;
            }
            else
            {
                if (!AlumnoService.EsElegibleParaServicio(alumno.NumeroControl))
                {
                    throw new Exception("Aún no tienes permitido realizar el trámite de servicio social.");
                }

                tramite = new Tramite
                {
                    IdAlumno = dto.IdAlumno,
                    FechaInicio = DateTime.Now,
                    IdEstado = (int)EstadosEnum.Estados.EnProceso,
                    // Se reconocen las constancias vigentes, no los reportes de otros trámites.
                    TotalHoras = AlumnoService.GetHorasConstanciasVigentes(alumno.Id)
                };

                TramiteRepo.Insert(tramite);
            }

            var idtipoPrograma = tiposProgramaRepo.Query()
                .Where(tp => tp.Nombre == dto.TipoPrograma)
                .Select(tp => (int?)tp.Id)
                .FirstOrDefault();

            var solicitudExistente = SolicitudRepo.Query()
                .FirstOrDefault(s => s.IdTramite == tramite.Id);


            if(solicitudExistente != null)
            {
                if (solicitudExistente.IdEstado == (int)EstadosEnum.Estados.Rechazado && dto.IdEstado == (int)EstadosEnum.Estados.Borrador)
                    throw new InvalidOperationException("Las correcciones de una solicitud rechazada se guardan solo en este dispositivo hasta enviarla.");
                if (solicitudExistente.IdEstado == (int)EstadosEnum.Estados.Aprobado || solicitudExistente.IdEstado == (int)EstadosEnum.Estados.EnRevision)
                {
                    throw new Exception("La solicitud no puede ser modificada en su estado actual.");
                }
            }
            

            if (dto.IdCarrera != 0 && alumno.IdCarrera != dto.IdCarrera)
            {
                alumno.IdCarrera = dto.IdCarrera;
                AlumnoService.Update(alumno);
            }

            var nombreDependenciaBuscado = dto.Dependencia?.Trim().ToUpper();

            var dependenciaBuscada = DependenciaRepo.Query()
            .FirstOrDefault(d => d.Nombre.ToUpper() == nombreDependenciaBuscado);
            // si ya existe, usamos su ID, si es nueva solo guardamos el nombre y esperar a que el admin la agregue 

            if(dto.IdEstado != (int)EstadosEnum.Estados.EnRevision && dto.IdEstado!= (int)EstadosEnum.Estados.Borrador)
            {
                throw new ArgumentException("El estado no se envió correctamente");
            }

            if (solicitudExistente != null)
            {
                var conservarRechazo = dto.IdEstado == (int)EstadosEnum.Estados.Borrador && solicitudExistente.IdEstado == (int)EstadosEnum.Estados.Rechazado;
                var envioAnterior = solicitudExistente.FechaEnvioUtc;
                var revisionAnterior = solicitudExistente.FechaRevisionUtc;
                var motivoAnterior = solicitudExistente.MotivoRechazo;
                dto.Id = solicitudExistente.Id;
                dto.IdTramite = tramite.Id;
                Mapper.Map(dto, solicitudExistente);
                solicitudExistente.Sexo = dto.Sexo;
                solicitudExistente.NombreDependencia = dto.Dependencia;
                solicitudExistente.IdDependencia = dependenciaBuscada?.Id;
                solicitudExistente.IdTipoPrograma = idtipoPrograma;
                solicitudExistente.IdEstado = dto.IdEstado;
                solicitudExistente.FechaEnvioUtc = dto.IdEstado == (int)EstadosEnum.Estados.EnRevision ? DateTime.UtcNow : null;
                solicitudExistente.FechaRevisionUtc = null;
                if (conservarRechazo)
                {
                    solicitudExistente.IdEstado = (int)EstadosEnum.Estados.Rechazado;
                    solicitudExistente.FechaEnvioUtc = envioAnterior;
                    solicitudExistente.FechaRevisionUtc = revisionAnterior;
                    solicitudExistente.MotivoRechazo = motivoAnterior;
                }


                SolicitudRepo.Update(solicitudExistente);
            }
            else
            {
                var solicitud = Mapper.Map<Solicitudserviciosocial>(dto);
                solicitud.IdTramite = tramite.Id;
                solicitud.Sexo = dto.Sexo;
                solicitud.NombreDependencia = dto.Dependencia;
                solicitud.IdDependencia = dependenciaBuscada?.Id;
                solicitud.IdTipoPrograma = idtipoPrograma;
                solicitud.IdEstado = dto.IdEstado;
                solicitud.FechaEnvioUtc = dto.IdEstado == (int)EstadosEnum.Estados.EnRevision ? DateTime.UtcNow : null;

                SolicitudRepo.Insert(solicitud);
            }


            
                TramiteRepo.Update(tramite);
            
            transaction?.Commit();
        }

        private static int? ObtenerAnioIngreso(string numeroControl)
        {
            if (string.IsNullOrWhiteSpace(numeroControl) || numeroControl.Length < 2)
                return null;

            return int.TryParse(numeroControl.Substring(0, 2), out var anio)
                ? 2000 + anio
                : null;
        }

        private static List<Tramite> ObtenerUltimosTramitesPorAlumno(IEnumerable<Tramite> tramites)
        {
            return tramites
                .GroupBy(t => t.IdAlumno)
                .Select(grupo => grupo
                    .OrderByDescending(t => t.FechaInicio ?? DateTime.MinValue)
                    .ThenByDescending(t => t.Id)
                    .First())
                .ToList();
        }

        private static string GetEstadoString(int idEstado)
        {
            if (idEstado == 0) return "No creado";
            if (idEstado == -1) return "Bloqueado";

            var estado = (EstadosEnum.Estados)idEstado;
            return estado switch
            {
                EstadosEnum.Estados.EnRevision => "En revisión",
                EstadosEnum.Estados.EnProceso => "En proceso",
                _ => estado.ToString()
            };
        }


        //Metodo para editar Admin
        public void EditarSolicitud(SolicitudDTO dto)
        {
            var erroresFecha = SolicitudValidator.Validate(dto).Errors
                .Where(e => e.ErrorCode == FechasCaptura.CodigoError).Select(e => e.ErrorMessage).ToArray();
            if (erroresFecha.Length > 0) throw new ArgumentException(string.Join(" | ", erroresFecha));
            
            var solicitud = SolicitudRepo.Query()
                .FirstOrDefault(s => s.Id == dto.Id);

            if (solicitud == null)
                throw new Exception("La solicitud no existe.");

            var tramite = TramiteRepo.Query()
                .FirstOrDefault(t => t.Id == solicitud.IdTramite);

            if (tramite == null)
                throw new Exception("El trámite no existe.");

            dto.Observaciones = dto.Observaciones?.Trim();
            if (dto.IdEstado == (int)EstadosEnum.Estados.Rechazado
                && string.IsNullOrWhiteSpace(dto.Observaciones))
            {
                throw new Exception("Ingresa las observaciones para rechazar la solicitud.");
            }

     
            var idtipoPrograma = tiposProgramaRepo.Query()
                .Where(tp => tp.Nombre == dto.TipoPrograma)
                .Select(tp => (int?)tp.Id)
                .FirstOrDefault();

           
            var alumno = AlumnoService.GetById(tramite.IdAlumno);
            if (alumno != null && dto.IdCarrera != 0 && alumno.IdCarrera != dto.IdCarrera)
            {
                alumno.IdCarrera = dto.IdCarrera;
                AlumnoService.Update(alumno);
            }

          
            var nombreDependenciaBuscado = dto.Dependencia?.Trim().ToUpper();

            var dependenciaBuscada = DependenciaRepo.Query()
                .FirstOrDefault(d => d.Nombre.ToUpper() == nombreDependenciaBuscado);

            // Las dependencias nuevas entran al catalogo solo al aprobar la solicitud.
            if (dto.IdEstado == (int)EstadosEnum.Estados.Aprobado
                && dependenciaBuscada == null && !string.IsNullOrWhiteSpace(nombreDependenciaBuscado))
            {
                dependenciaBuscada = new Dependencia { Nombre = nombreDependenciaBuscado };
                DependenciaRepo.Insert(dependenciaBuscada);
            }

            Mapper.Map(dto, solicitud);

           
            solicitud.NombreDependencia = dto.Dependencia?.ToUpper();
            solicitud.IdDependencia = dependenciaBuscada?.Id;
            solicitud.IdTipoPrograma = idtipoPrograma;

           
           

        
            if (dto.IdEstado != 0 )
            {
                solicitud.IdEstado = dto.IdEstado;
                if (dto.IdEstado == (int)EstadosEnum.Estados.Aprobado
                    || dto.IdEstado == (int)EstadosEnum.Estados.Rechazado)
                {
                    solicitud.FechaRevisionUtc = DateTime.UtcNow;
                }
              
            
            }

            SolicitudRepo.Update(solicitud);

            if (dto.IdEstado == (int)EstadosEnum.Estados.Aprobado
                || dto.IdEstado == (int)EstadosEnum.Estados.Rechazado)
            {
                NotificacionService.CrearResultadoDocumento(
                    tramite.IdAlumno,
                    tramite.Id,
                    "SolicitudServicioSocial",
                    solicitud.Id,
                    "solicitud de servicio social",
                    TipoNotificacion.SolicitudAprobada,
                    TipoNotificacion.SolicitudRechazada,
                    dto.IdEstado == (int)EstadosEnum.Estados.Aprobado,
                    dto.IdEstado == (int)EstadosEnum.Estados.Rechazado ? dto.Observaciones : null);
            }
           
        }


    }
}
