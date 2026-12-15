using ServicioSocialITESRC.Models.Entities;
using ServicioSocialITESRC.Repositories;
using ServicioSocialITESRC.Validators;
﻿using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;
using ServicioSocialITESRC.Repositories;
using ServicioSocialITESRC.Validators;
using static System.Runtime.InteropServices.JavaScript.JSType;
using ServicioSocialITESRC.Common.Constants;
using Microsoft.EntityFrameworkCore;

namespace ServicioSocialITESRC.Services
{
    public class AlumnoService
    {
        private const int HorasRequeridasParaCarta = 480;
        private const int ReportesBimestralesRequeridosParaCarta = 3;

        private readonly Repository<Alumno> alumnoRepository;
        private readonly Repository<Carrera> carreraRepository;
        private readonly Repository<Estados> estadosRepository;
        private readonly Repository<Tramite> tramiteRepository;
        private readonly Repository<Tiposprograma> tiposProgramaRepository;
        private readonly ConstanciasService constanciasService;

        public AlumnoService(Repository<Alumno> alumnoRepository, Repository<Carrera> carreraRepository, Repository<Estados> estadosRepository, Repository<Tramite> tramiteRepository,
            Repository<Tiposprograma> tiposProgramaRepository, ConstanciasService constanciasService)
        {
            this.alumnoRepository = alumnoRepository;
            this.carreraRepository = carreraRepository;
            this.estadosRepository = estadosRepository;
            this.tramiteRepository = tramiteRepository;
            this.tiposProgramaRepository = tiposProgramaRepository;
            this.constanciasService = constanciasService;
        }

        public List<AlumnoConstanciaAdminDTO> BuscarAlumnosParaConstancia(string? busqueda, string? seleccionados)
        {
            var texto = (busqueda ?? string.Empty).Trim();
            if (texto.Length > 200) texto = texto[..200];
            var controles = (seleccionados ?? string.Empty)
                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Distinct().Take(500).ToArray();
            var query = alumnoRepository.Query().AsNoTracking();
            if (texto.Length > 0)
                query = controles.Length > 0
                    ? query.Where(a => a.NombreCompleto.Contains(texto)
                        || a.NumeroControl.Contains(texto) || Enumerable.Contains(controles, a.NumeroControl))
                    : query.Where(a => a.NombreCompleto.Contains(texto) || a.NumeroControl.Contains(texto));

            // Evitar la sobrecarga de arrays basada en ReadOnlySpan que EF no puede evaluar.
            var ordenados = controles.Length > 0
                ? query.OrderByDescending(a => Enumerable.Contains(controles, a.NumeroControl)).ThenBy(a => a.NombreCompleto)
                : query.OrderBy(a => a.NombreCompleto);
            return ordenados.Take(100)
                .Select(a => new AlumnoConstanciaAdminDTO
                {
                    IdAlumno = a.Id,
                    NombreCompleto = a.NombreCompleto,
                    NumeroControl = a.NumeroControl,
                    Carrera = a.IdCarreraNavigation.NombreCarrera
                }).ToList();
        }

        private sealed record CursorBusquedaConstancia(string Nombre,int Id,string Busqueda);
        public async Task<BusquedaAlumnosConstanciaPaginaDTO> BuscarAlumnosParaConstanciaPagina(string? busqueda,string? seleccionados,int limite,string? cursor,CancellationToken cancellationToken)
        {
            var texto=(busqueda??"").Trim();if(texto.Length>200||limite<1||limite>50)throw new ArgumentException("La búsqueda o el tamaño de página no son válidos.");
            var source=alumnoRepository.Query().AsNoTracking();
            var controls=(seleccionados??"").Split(',',StringSplitOptions.RemoveEmptyEntries|StringSplitOptions.TrimEntries).Distinct().Take(500).ToList();
            var chosen=new List<AlumnoConstanciaAdminDTO>();
            if(controls.Count>0)chosen=await source.Where(a=>controls.Contains(a.NumeroControl)).Select(a=>new AlumnoConstanciaAdminDTO{IdAlumno=a.Id,NombreCompleto=a.NombreCompleto,NumeroControl=a.NumeroControl,Carrera=a.IdCarreraNavigation.NombreCarrera}).ToListAsync(cancellationToken);
            var query=source;
            if(texto!="")query=query.Where(a=>a.NombreCompleto.Contains(texto)||a.NumeroControl.Contains(texto));
            var total=await query.CountAsync(cancellationToken);
            if(!string.IsNullOrEmpty(cursor)){
                CursorBusquedaConstancia? position;
                try{
                    if(cursor.Length>2048)throw new FormatException();
                    position=System.Text.Json.JsonSerializer.Deserialize<CursorBusquedaConstancia>(Microsoft.AspNetCore.WebUtilities.WebEncoders.Base64UrlDecode(cursor));
                    if(position==null||position.Id<=0||position.Busqueda!=texto)throw new FormatException();
                }catch{throw new ArgumentException("La continuación no es válida. Reinicia la búsqueda.");}
                var name=position.Nombre;var id=position.Id;
                query=query.Where(a=>string.Compare(a.NombreCompleto,name)>0||(a.NombreCompleto==name&&a.Id>id));
            }
            var items=await query.OrderBy(a=>a.NombreCompleto).ThenBy(a=>a.Id).Take(limite+1).Select(a=>new AlumnoConstanciaAdminDTO{IdAlumno=a.Id,NombreCompleto=a.NombreCompleto,NumeroControl=a.NumeroControl,Carrera=a.IdCarreraNavigation.NombreCarrera}).ToListAsync(cancellationToken);
            var more=items.Count>limite;if(more)items.RemoveAt(items.Count-1);var last=items.LastOrDefault();
            return new BusquedaAlumnosConstanciaPaginaDTO{Items=items,Seleccionados=chosen,Total=total,HasMore=more,NextCursor=more&&last!=null?Microsoft.AspNetCore.WebUtilities.WebEncoders.Base64UrlEncode(System.Text.Json.JsonSerializer.SerializeToUtf8Bytes(new CursorBusquedaConstancia(last.NombreCompleto,last.IdAlumno,texto))):null};
        }

        public int GetHorasConstanciasVigentes(int idAlumno)
        {
            return alumnoRepository.Query()
                .Where(a => a.Id == idAlumno)
                .SelectMany(a => a.Alumnoconstancia)
                .Where(ac => ac.IdConstanciaNavigation.Activa)
                .Sum(ac => (int?)ac.IdConstanciaNavigation.Horas) ?? 0;
        }

        public DashboardAlumnoDTO GetDashboard(int idAlumno)
        {
            var infoAlumno = alumnoRepository.Query()
                .Include(a => a.IdCarreraNavigation)
                .Include(a => a.Alumnoconstancia)
                .ThenInclude(ac => ac.IdConstanciaNavigation)
                .FirstOrDefault(a => a.Id == idAlumno);
                
            if (infoAlumno == null)
            {
                throw new Exception("Alumno no encontrado.");
            }

            var dto = new DashboardAlumnoDTO
            {
                NombreCompleto = infoAlumno.NombreCompleto,
                NumeroControl = infoAlumno.NumeroControl,
                HorasAcumuladas = 0,
                Carrera = infoAlumno.IdCarreraNavigation.NombreCarrera
            };

            var tramiteActivo = tramiteRepository.Query()
                .Include(t => t.Solicitudserviciosocial)
                .Include(t => t.Cartacompromiso)
                .Include(t => t.Cartapresentacion)
                .Include(t => t.Reporte)
                .Include(t => t.Cartaterminacion)
                .FirstOrDefault(t => t.IdAlumno == idAlumno && t.IdEstado != (int)EstadosEnum.Estados.Cancelado && t.IdEstado != (int)EstadosEnum.Estados.Liberado);

            var tramiteLiberado = tramiteActivo == null
                ? tramiteRepository.Query()
                    .Include(t => t.Solicitudserviciosocial)
                    .Include(t => t.Cartacompromiso)
                    .Include(t => t.Cartapresentacion)
                    .Include(t => t.Reporte)
                    .Include(t => t.Cartaterminacion)
                    .OrderByDescending(t => t.FechaCierre)
                    .ThenByDescending(t => t.Id)
                    .FirstOrDefault(t => t.IdAlumno == idAlumno && t.IdEstado == (int)EstadosEnum.Estados.Liberado)
                : null;

            var tramiteDashboard = tramiteActivo ?? tramiteLiberado;
            // El avance pertenece al expediente mostrado, no a los trámites anteriores.
            var horasConstancias = infoAlumno.Alumnoconstancia
                .Where(ac => ac.IdConstanciaNavigation.Activa)
                .Sum(ac => ac.IdConstanciaNavigation.Horas);
            dto.HorasAcumuladas = Math.Max(0, tramiteDashboard?.TotalHoras
                ?? (horasConstancias + (tramiteDashboard?.Reporte
                    .Where(r => r.IdEstado == (int)EstadosEnum.Estados.Aprobado)
                    .Sum(r => r.HorasReportadas ?? 0) ?? 0)));
            dto.EstadoTramite = tramiteDashboard == null ? "Sin iniciar" : GetEstadoString(tramiteDashboard.IdEstado);
            dto.FechaInicio = tramiteDashboard?.FechaInicio;
            dto.FechaCierre = tramiteDashboard?.FechaCierre;
            var tramiteSoloLectura = tramiteDashboard?.IdEstado == (int)EstadosEnum.Estados.Liberado;
            dto.PuedeGenerarConstanciaTerminacion = tramiteSoloLectura;

            dto.Solicitud = new DocumentoEstadoDTO { IdEstado = 0, EstadoString = "No creado" };
            dto.CartaCompromiso = new DocumentoEstadoDTO { IdEstado = -1, EstadoString = "Bloqueado" };
            dto.CartaPresentacion = new DocumentoEstadoDTO { IdEstado = -1, EstadoString = "Bloqueado" };
            dto.CartaTerminacion = new DocumentoEstadoDTO { IdEstado = -1, EstadoString = "Bloqueado" };
            dto.ReportesBimestrales = new List<DocumentoEstadoDTO>();

            // Validar si el alumno cumple con el requisito de séptimo semestre
            bool cumpleRequisito = EsElegibleParaServicio(infoAlumno.NumeroControl);

            if (!cumpleRequisito && tramiteDashboard == null)
            {
                dto.Solicitud.IdEstado = -1;
                dto.Solicitud.EstadoString = "Bloqueado";
            }

            if (tramiteDashboard != null)
            {
                if (tramiteSoloLectura && tramiteDashboard.TotalHoras.HasValue)
                {
                    dto.HorasAcumuladas = tramiteDashboard.TotalHoras.Value;
                }

                if (tramiteDashboard.Solicitudserviciosocial != null)
                {
                    dto.Solicitud.IdEstado = tramiteDashboard.Solicitudserviciosocial.IdEstado;
                    dto.Solicitud.EstadoString = GetEstadoString(dto.Solicitud.IdEstado);
                    dto.Solicitud.FechaEnvioUtc = tramiteDashboard.Solicitudserviciosocial.FechaEnvioUtc;
                    dto.Solicitud.FechaRevisionUtc = tramiteDashboard.Solicitudserviciosocial.FechaRevisionUtc;
                }

                if (dto.Solicitud.IdEstado == (int)EstadosEnum.Estados.Aprobado)
                {
                    dto.CartaCompromiso.IdEstado = tramiteDashboard.Cartacompromiso?.IdEstado ?? 0;
                    dto.CartaCompromiso.EstadoString = GetEstadoString(dto.CartaCompromiso.IdEstado);
                    dto.CartaCompromiso.FechaEnvioUtc = tramiteDashboard.Cartacompromiso?.FechaEnvioUtc;
                    dto.CartaCompromiso.FechaRevisionUtc = tramiteDashboard.Cartacompromiso?.FechaRevisionUtc;
                    dto.CartaCompromiso.ArchivoUrl = tramiteDashboard.Cartacompromiso != null
                        ? $"/CartaCompromiso/{tramiteDashboard.Id}.pdf"
                        : null;

                    dto.CartaPresentacion.IdEstado = tramiteDashboard.Cartapresentacion?.IdEstado ?? 0;
                    dto.CartaPresentacion.EstadoString = GetEstadoString(dto.CartaPresentacion.IdEstado);
                    dto.CartaPresentacion.FechaEnvioUtc = tramiteDashboard.Cartapresentacion?.FechaEnvioUtc;
                    dto.CartaPresentacion.FechaRevisionUtc = tramiteDashboard.Cartapresentacion?.FechaRevisionUtc;
                    dto.CartaPresentacion.ArchivoUrl = tramiteDashboard.Cartapresentacion != null
                        ? $"/CartaPresentacion/{tramiteDashboard.Id}.pdf"
                        : null;
                }

                bool reportesHabilitados = dto.CartaCompromiso.IdEstado == (int)EstadosEnum.Estados.Aprobado &&
                                           dto.CartaPresentacion.IdEstado == (int)EstadosEnum.Estados.Aprobado;

                var cartaTerminacionBloqueaNuevosReportes =
                    tramiteDashboard.Cartaterminacion?.IdEstado == (int)EstadosEnum.Estados.EnRevision
                    || tramiteDashboard.Cartaterminacion?.IdEstado == (int)EstadosEnum.Estados.Aprobado;
                var ocultarBorradores = tramiteSoloLectura || cartaTerminacionBloqueaNuevosReportes;

                if (reportesHabilitados)
                {
                    foreach (var r in tramiteDashboard.Reporte
                        .Where(r => !ocultarBorradores
                            || r.IdEstado != (int)EstadosEnum.Estados.Borrador)
                        .OrderBy(x => x.Id))
                    {
                        dto.ReportesBimestrales.Add(new DocumentoEstadoDTO
                        {
                            Id = r.Id,
                            IdEstado = r.IdEstado,
                            EstadoString = GetEstadoString(r.IdEstado),
                            NumeroReporte = r.NumeroReporte,
                            FechaEnvioUtc = r.FechaEnvioUtc,
                            FechaRevisionUtc = r.FechaRevisionUtc
                        });
                    }

                    if (!tramiteSoloLectura
                        && !cartaTerminacionBloqueaNuevosReportes
                        && (!dto.ReportesBimestrales.Any() || dto.ReportesBimestrales.Last().IdEstado == (int)EstadosEnum.Estados.Aprobado))
                    {
                        var siguienteNumero = tramiteDashboard.Reporte.Any()
                            ? tramiteDashboard.Reporte.Max(r => r.NumeroReporte) + 1
                            : 1;

                        dto.ReportesBimestrales.Add(new DocumentoEstadoDTO
                        {
                            IdEstado = 0,
                            EstadoString = "No creado",
                            NumeroReporte = siguienteNumero
                        });
                    }
                }

                var tieneConstanciaDeHorasCompletas = infoAlumno.Alumnoconstancia
                    .Any(ac => ac.IdConstanciaNavigation.Activa
                        && ac.IdConstanciaNavigation.Horas >= HorasRequeridasParaCarta);
                var hayReportesEnRevision = tramiteDashboard.Reporte.Any(r =>
                    r.IdEstado == (int)EstadosEnum.Estados.EnRevision);
                var reportesAprobados = tramiteDashboard.Reporte.Count(r =>
                    r.IdEstado == (int)EstadosEnum.Estados.Aprobado);

                var documentosPreviosAprobados =
                    dto.Solicitud.IdEstado == (int)EstadosEnum.Estados.Aprobado
                    && dto.CartaPresentacion.IdEstado == (int)EstadosEnum.Estados.Aprobado
                    && dto.CartaCompromiso.IdEstado == (int)EstadosEnum.Estados.Aprobado;

                if (documentosPreviosAprobados
                    && !hayReportesEnRevision
                    && dto.HorasAcumuladas >= HorasRequeridasParaCarta
                    && (tieneConstanciaDeHorasCompletas || reportesAprobados >= ReportesBimestralesRequeridosParaCarta))
                {
                    dto.CartaTerminacion.IdEstado = tramiteDashboard.Cartaterminacion?.IdEstado ?? 0;
                    dto.CartaTerminacion.EstadoString = GetEstadoString(dto.CartaTerminacion.IdEstado);
                    dto.CartaTerminacion.FechaEnvioUtc = tramiteDashboard.Cartaterminacion?.FechaEnvioUtc;
                    dto.CartaTerminacion.FechaRevisionUtc = tramiteDashboard.Cartaterminacion?.FechaRevisionUtc;
                    dto.CartaTerminacion.ArchivoUrl = tramiteDashboard.Cartaterminacion != null
                        ? $"/CartaTerminacion/{tramiteDashboard.Id}.pdf"
                        : null;
                }
            }

            if (tramiteDashboard != null)
            {
                dto.Solicitud.Id = tramiteDashboard.Solicitudserviciosocial?.Id;
                dto.CartaCompromiso.Id = tramiteDashboard.Cartacompromiso?.Id;
                dto.CartaPresentacion.Id = tramiteDashboard.Cartapresentacion?.Id;
                dto.CartaTerminacion.Id = tramiteDashboard.Cartaterminacion?.Id;
                foreach (var documento in new[] {dto.Solicitud, dto.CartaCompromiso, dto.CartaPresentacion, dto.CartaTerminacion}.Concat(dto.ReportesBimestrales))
                    documento.IdTramite = tramiteDashboard.Id;
            }

            foreach (var ac in infoAlumno.Alumnoconstancia
                .Where(x => x.IdConstanciaNavigation.Activa)
                .OrderBy(x => x.Id))
            {
                dto.Constancias.Add(new DocumentoEstadoDTO
                {
                    Id = ac.IdConstancia,
                    IdEstado = (int)EstadosEnum.Estados.Aprobado,
                    EstadoString = "Activa",
                    NombreDocumento = constanciasService.ObtenerNombreDocumento(ac.IdConstancia),
                    Horas = ac.IdConstanciaNavigation.Horas,
                    Fecha = ac.IdConstanciaNavigation.FechaRegistro.ToString("yyyy-MM-dd"),
                    ArchivoUrl = constanciasService.ExisteArchivoConstancia(ac.IdConstancia)
                        ? $"/api/Alumno/constancias/{ac.IdConstancia}/archivo"
                        : null
                });
            }

            return dto;
        }

        private string GetEstadoString(int idEstado)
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

        public bool EsElegibleParaServicio(string numControl)
        {
            try
            {
                int yy = int.Parse(numControl.Substring(0, 2));
                int añoIngreso = 2000 + yy;
                int añoElegible = añoIngreso + 3;
                DateTime fechaRequisito = new DateTime(añoElegible, 8, 1);
                return DateTime.Now >= fechaRequisito;
            }
            catch
            {
                // Si ocurre algún error parseando el número de control, devolvemos true o false según lo que convenga, 
                // pero por seguridad bloqueamos si no es formato válido.
                return false;
            }
        }

        public (bool res, int id) ExisteAlumno(string numControl, string nombre)
        {
            var alumno = GetByNumControl(numControl);
            if (alumno != null)
            {
                if (string.IsNullOrWhiteSpace(alumno.NombreCompleto) && !string.IsNullOrWhiteSpace(nombre))
                {
                    alumno.NombreCompleto = nombre;
                    alumnoRepository.Update(alumno);
                }
                return (true, alumno.Id);
            }
            else
            {
                return (false, 0);
            }
        }

        public int RegistrarAlumno(string numControl, string nombre)
        {
            var letrasCarrera = carreraRepository.Query().AsNoTracking()
                .Select(c => c.LetraCarrera).ToArray();
            if (!NumControlValidator.EsValido(numControl, letrasCarrera))
            {
                throw new ArgumentException("El número de control no es válido");
            }
            if (string.IsNullOrWhiteSpace(nombre))
            {
                throw new ArgumentException("El nombre del usuario no es válido");
            }

            if (EsElegibleParaServicio(numControl))
            {
                Alumno alumno = new Alumno()
                {
                    NumeroControl = numControl,
                    NombreCompleto = nombre,
                    FechaRegistroSistema = DateTime.Now,
                    IdCarrera = GetIdCarreraByNumControl(numControl),
                };
                alumnoRepository.Insert(alumno);
                return alumno.Id;
            }
            else
            {
                int yy = int.Parse(numControl.Substring(0, 2));
                int añoElegible = 2000 + yy + 3;
                throw new InvalidOperationException($"Aún no cumple el requisito. Fecha mínima: 01/08/{añoElegible}");
            }
        }
        public int GetIdCarreraByNumControl(string numeroControl)
        {
            var letra = numeroControl.Substring(3, 1).ToUpper();
            return carreraRepository.GetAll().Where(x => x.LetraCarrera == letra).Select(x => x.Id).First();

        }
        public Alumno? GetByNumControl(string numControl)
        {
            return alumnoRepository.GetAll().FirstOrDefault(x=>x.NumeroControl == numControl);
        }

        public Alumno? GetById(int id)
        {
            return alumnoRepository.Query().Include(x => x.IdCarreraNavigation).FirstOrDefault(x => x.Id == id);
        }

        public void Update(Alumno alumno)
        {
            alumnoRepository.Update(alumno);
        }

        public List<CarreraDTO> GetCarreras()
        {
            return carreraRepository.GetAll()
                .Where(c => c.Activa)
                .Select(c => new CarreraDTO { Id = c.Id, Nombre = c.NombreCarrera })
                .OrderBy(c => c.Nombre)
                .ToList();
        }

        public ResultadoCargaAlumnosDTO CrearAlumnosEspeciales(string numeros)
        {
            var resultado = new ResultadoCargaAlumnosDTO();

            var listanumeros = numeros.ToUpper()
            .Split(',', StringSplitOptions.RemoveEmptyEntries)
            .Select(x => x.Trim())
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Distinct()
            .ToList();

            // Un solo arreglo del catalogo por carga, no una consulta por cada alumno.
            var letrasCarrera = carreraRepository.Query().AsNoTracking()
                .Select(c => c.LetraCarrera).ToArray();
            foreach (var numero in listanumeros)
            {
                if (!NumControlValidator.EsValido(numero, letrasCarrera))
                {
                    resultado.Invalidos.Add(numero);
                    continue;
                }

                var existe = alumnoRepository.GetAll().Any(x=>x.NumeroControl==numero);

                if (existe)
                {
                    resultado.YaExistian.Add(numero);
                    continue;
                }


                var alumno = new Alumno
                {
                    NumeroControl = numero,
                    NombreCompleto = "", 
                    FechaRegistroSistema = DateTime.Now,
                    IdCarrera = GetIdCarreraByNumControl(numero) 
                };

                alumnoRepository.Insert(alumno);

                resultado.Agregados.Add(numero);

            }

            return resultado;
        }

        public void PrepararTablaCarreras()
        {
            var carreras = new List<Carrera>()
            {
                 new Carrera { NombreCarrera = "Ing. en Sistemas Computacionales", LetraCarrera = "G", Activa = true },
                 new Carrera { NombreCarrera = "Ing. Industrial", LetraCarrera = "D", Activa = true },
                 new Carrera { NombreCarrera = "Ing. Mecatrónica", LetraCarrera = "M", Activa = true },
                 new Carrera { NombreCarrera = "Ing. Química", LetraCarrera = "Q", Activa = true },
                 new Carrera { NombreCarrera = "Ing. Electromecánica", LetraCarrera = "T", Activa = true },
                 new Carrera { NombreCarrera = "Ing. en Animación Digital y E. Visuales", LetraCarrera = "V", Activa = true },
                 new Carrera { NombreCarrera = "Ing. en Administración", LetraCarrera = "A", Activa = true },
                 new Carrera { NombreCarrera = "Ing. Petrolera", LetraCarrera = "P", Activa = true }

            };

            var carrerasGuardadas = carreraRepository.GetAll().Select(x=>x.NombreCarrera);

            foreach (var c in carreras)
            {
                if (!carrerasGuardadas.Contains(c.NombreCarrera))
                {
                    carreraRepository.Insert(c);
                };
                
            }
        }

        public void PrepararTablaEstados()
        {
            var estadosEnum = Enum.GetValues(typeof(EstadosEnum.Estados))
                            .Cast<EstadosEnum.Estados>();

            foreach (var estado in estadosEnum)
            {
                int id = (int)estado;
                string nombre = estado.ToString();

                bool existe = estadosRepository.GetAll()
                    .Any(p => p.Id == id);

                if (!existe)
                {
                    estadosRepository.Insert(new Estados
                    {
                        Id = id,
                        Nombre = nombre
                    });
                }

            }
        }

        public void PrepararTablaTiposPrograma()
        {
            var tipos = new List<string>
            {
                "Educación para adultos",
                "Desarrollo de comunidad",
                "Actividades deportivas",
                "Actividades cívicas",
                "Actividades culturales",
                "Medio ambiente",
                "Desarrollo sustentable",
                "Apoyo a la salud",
                "Otros"
            };

            var tiposGuardados = tiposProgramaRepository.GetAll().Select(x => x.Nombre).ToList();

            foreach (var tipo in tipos)
            {
                if (!tiposGuardados.Contains(tipo))
                {
                    tiposProgramaRepository.Insert(new Tiposprograma { Nombre = tipo });
                }
            }
        }

    }
}
