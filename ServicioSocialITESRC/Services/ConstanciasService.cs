using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using ServicioSocialITESRC.Common.Constants;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;
using ServicioSocialITESRC.Repositories;
using ServicioSocialITESRC.Validators;
using System.Globalization;
using System.Text.RegularExpressions;

namespace ServicioSocialITESRC.Services
{
    public class ConstanciasService
    {
        private readonly Repository<Constancia> constanciaRepo;
        private readonly Repository<Alumnoconstancia> alumnoconstanciaRepo;
        private readonly Repository<Alumno> alumnoRepo;
        private readonly Repository<Tramite> tramiteRepo;
        private readonly IWebHostEnvironment env;
        private readonly NotificacionService notificacionService;

        public ConstanciasService(
            Repository<Constancia> constanciaRepo,
            Repository<Alumnoconstancia> alumnoconstanciaRepo,
            Repository<Alumno> alumnoRepo,
            Repository<Tramite> tramiteRepo,
            IWebHostEnvironment env,
            NotificacionService notificacionService)
        {
            this.constanciaRepo = constanciaRepo;
            this.alumnoconstanciaRepo = alumnoconstanciaRepo;
            this.alumnoRepo = alumnoRepo;
            this.tramiteRepo = tramiteRepo;
            this.env = env;
            this.notificacionService = notificacionService;
        }

        public List<ConstanciaListaAdminDTO> ObtenerConstanciasAdmin()
        {
            var constancias = constanciaRepo.Query()
                .Include(c => c.Alumnoconstancia)
                    .ThenInclude(ac => ac.IdAlumnoNavigation)
                        .ThenInclude(a => a.IdCarreraNavigation)
                .Include(c => c.Alumnoconstancia)
                    .ThenInclude(ac => ac.IdAlumnoNavigation)
                        .ThenInclude(a => a.Tramite)
                .OrderByDescending(c => c.FechaRegistro)
                .ToList();

            return constancias.Select(c => new ConstanciaListaAdminDTO
            {
                Id = c.Id,
                NombreDocumento = ObtenerNombreDocumento(c),
                Horas = c.Horas,
                FechaRegistro = c.FechaRegistro.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                CantidadAlumnos = c.Alumnoconstancia.Count,
                Activa = c.Activa,
                NumeroControles = string.Join(", ", c.Alumnoconstancia
                    .Select(ac => ac.IdAlumnoNavigation.NumeroControl)
                    .Where(n => !string.IsNullOrWhiteSpace(n))
                    .Distinct()),
                ArchivoUrl = $"/api/admin/Constancias/{c.Id}/archivo",
                Alumnos = c.Alumnoconstancia
                    .OrderBy(ac => ac.IdAlumnoNavigation.NombreCompleto)
                    .Select(ac => new AlumnoConstanciaAdminDTO
                    {
                        IdAlumno = ac.IdAlumno,
                        NumeroControl = ac.IdAlumnoNavigation.NumeroControl,
                        NombreCompleto = ac.IdAlumnoNavigation.NombreCompleto,
                        Carrera = ac.IdAlumnoNavigation.IdCarreraNavigation?.NombreCarrera ?? "Sin carrera",
                        IdUltimoTramite = ac.IdAlumnoNavigation.Tramite
                            .OrderByDescending(t => t.FechaInicio)
                            .ThenByDescending(t => t.Id)
                            .Select(t => (int?)t.Id)
                            .FirstOrDefault(),
                        TieneTramiteActivo = ac.IdAlumnoNavigation.Tramite.Any(t =>
                            t.IdEstado != (int)EstadosEnum.Estados.Cancelado
                            && t.IdEstado != (int)EstadosEnum.Estados.Liberado)
                    }).ToList()
            }).ToList();
        }

        private sealed record CursorConstancias(DateTime Fecha,int Id,int Horas,string Nombre,string Filtro);
        private sealed record CursorAlumnosConstancia(int IdConstancia,string Nombre,int IdAlumno);
        private static string CodificarCursor<T>(T cursor) => Microsoft.AspNetCore.WebUtilities.WebEncoders.Base64UrlEncode(System.Text.Json.JsonSerializer.SerializeToUtf8Bytes(cursor));
        private static T LeerCursor<T>(string cursor) where T:class
        {
            try {
                if(cursor.Length>2048)throw new FormatException();
                return System.Text.Json.JsonSerializer.Deserialize<T>(Microsoft.AspNetCore.WebUtilities.WebEncoders.Base64UrlDecode(cursor))??throw new FormatException();
            }catch {throw new ArgumentException("La continuación no es válida. Reinicia la búsqueda.");}
        }
        public async Task<ConstanciasPaginaAdminDTO> ObtenerConstanciasPaginaAdmin(string? busqueda,string? carrera,string estado,string? horas,int? anio,string orden,bool ascendente,int limite,string? cursor,CancellationToken cancellationToken)
        {
            busqueda=(busqueda??"").Trim();carrera=(carrera??"").Trim();horas??="";
            if(busqueda.Length>200||carrera.Length>200||!(estado==""||estado=="true"||estado=="false")||!(horas==""||horas=="0-40"||horas=="41-")
                ||!(orden=="fechaRegistro"||orden=="nombreDocumento"||orden=="horas")||limite<1||limite>50||anio is <1000 or >9999)
                throw new ArgumentException("Los filtros de constancias no son válidos.");
            var source=constanciaRepo.Query().AsNoTracking();
            var carreras=await source.SelectMany(c=>c.Alumnoconstancia.Select(a=>a.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera)).Distinct().OrderBy(x=>x).ToListAsync(cancellationToken);
            var anios=await source.Select(c=>c.FechaRegistro.Year).Distinct().OrderByDescending(x=>x).ToListAsync(cancellationToken);
            var query=source;
            if(estado!=""){var activa=estado=="true";query=query.Where(c=>c.Activa==activa);}
            if(busqueda!="")query=query.Where(c=>(c.NombreDocumento??"").Contains(busqueda)||c.Alumnoconstancia.Any(a=>a.IdAlumnoNavigation.NombreCompleto.Contains(busqueda)||a.IdAlumnoNavigation.NumeroControl.Contains(busqueda)));
            if(carrera!="")query=query.Where(c=>c.Alumnoconstancia.Any(a=>a.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera==carrera));
            if(horas=="0-40")query=query.Where(c=>c.Horas<=40);else if(horas=="41-")query=query.Where(c=>c.Horas>40);
            if(anio.HasValue){var year=anio.Value;query=query.Where(c=>c.FechaRegistro.Year==year);}
            var total=await query.CountAsync(cancellationToken);
            var filtro=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(System.Text.Json.JsonSerializer.Serialize(new{busqueda,carrera,estado,horas,anio,orden,ascendente}))));
            if(!string.IsNullOrEmpty(cursor)){
                var position=LeerCursor<CursorConstancias>(cursor);
                if(position.Id<=0||position.Filtro!=filtro)throw new ArgumentException("La continuación no corresponde a estos filtros.");
                var id=position.Id;var fecha=position.Fecha;var cantidad=position.Horas;var nombre=position.Nombre;
                query=orden=="horas" ? (ascendente?query.Where(c=>c.Horas>cantidad||(c.Horas==cantidad&&c.Id>id)):query.Where(c=>c.Horas<cantidad||(c.Horas==cantidad&&c.Id<id)))
                    :orden=="nombreDocumento" ? (ascendente?query.Where(c=>string.Compare(c.NombreDocumento??"",nombre)>0||((c.NombreDocumento??"")==nombre&&c.Id>id)):query.Where(c=>string.Compare(c.NombreDocumento??"",nombre)<0||((c.NombreDocumento??"")==nombre&&c.Id<id)))
                    :ascendente?query.Where(c=>c.FechaRegistro>fecha||(c.FechaRegistro==fecha&&c.Id>id)):query.Where(c=>c.FechaRegistro<fecha||(c.FechaRegistro==fecha&&c.Id<id));
            }
            var ordered=orden=="horas"?(ascendente?query.OrderBy(c=>c.Horas).ThenBy(c=>c.Id):query.OrderByDescending(c=>c.Horas).ThenByDescending(c=>c.Id))
                :orden=="nombreDocumento"?(ascendente?query.OrderBy(c=>c.NombreDocumento??"").ThenBy(c=>c.Id):query.OrderByDescending(c=>c.NombreDocumento??"").ThenByDescending(c=>c.Id))
                :ascendente?query.OrderBy(c=>c.FechaRegistro).ThenBy(c=>c.Id):query.OrderByDescending(c=>c.FechaRegistro).ThenByDescending(c=>c.Id);
            var rows=await ordered.Take(limite+1).Select(c=>new {c.Id,c.NombreDocumento,c.FechaRegistro,c.Horas,c.Activa,Cantidad=c.Alumnoconstancia.Count,
                TramitesActivos=c.Alumnoconstancia.Count(a=>a.IdAlumnoNavigation.Tramite.Any(t=>t.IdEstado!=(int)EstadosEnum.Estados.Cancelado&&t.IdEstado!=(int)EstadosEnum.Estados.Liberado))}).ToListAsync(cancellationToken);
            var more=rows.Count>limite;if(more)rows.RemoveAt(rows.Count-1);var last=rows.LastOrDefault();
            return new ConstanciasPaginaAdminDTO {Total=total,Carreras=carreras,Anios=anios,HasMore=more,
                NextCursor=more&&last!=null?CodificarCursor(new CursorConstancias(last.FechaRegistro,last.Id,last.Horas,last.NombreDocumento??"",filtro)):null,
                Items=rows.Select(c=>new ConstanciaListaAdminDTO{Id=c.Id,NombreDocumento=c.NombreDocumento??$"Constancia {c.Id}",FechaRegistro=c.FechaRegistro.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture),Horas=c.Horas,Activa=c.Activa,CantidadAlumnos=c.Cantidad,TramitesActivos=c.TramitesActivos,ArchivoUrl=$"/api/admin/Constancias/{c.Id}/archivo"}).ToList()};
        }
        public async Task<AlumnosConstanciaPaginaDTO> ObtenerAlumnosConstanciaPagina(int id,int limite,string? cursor,CancellationToken cancellationToken)
        {
            if(limite<1||limite>50)throw new ArgumentException("El tamaño de página no es válido.");
            var certificate=await constanciaRepo.Query().AsNoTracking().Where(c=>c.Id==id).Select(c=>new{c.Id,c.NombreDocumento,c.Horas}).FirstOrDefaultAsync(cancellationToken)
                ??throw new KeyNotFoundException("La constancia no existe.");
            var query=alumnoconstanciaRepo.Query().AsNoTracking().Where(a=>a.IdConstancia==id);
            var total=await query.CountAsync(cancellationToken);
            if(!string.IsNullOrEmpty(cursor)){
                var position=LeerCursor<CursorAlumnosConstancia>(cursor);if(position.IdConstancia!=id||position.IdAlumno<=0)throw new ArgumentException("La continuación no corresponde a esta constancia.");
                var nombre=position.Nombre;var alumno=position.IdAlumno;
                query=query.Where(a=>string.Compare(a.IdAlumnoNavigation.NombreCompleto,nombre)>0||(a.IdAlumnoNavigation.NombreCompleto==nombre&&a.IdAlumno>alumno));
            }
            var rows=await query.OrderBy(a=>a.IdAlumnoNavigation.NombreCompleto).ThenBy(a=>a.IdAlumno).Take(limite+1).Select(a=>new AlumnoConstanciaAdminDTO{
                IdAlumno=a.IdAlumno,NombreCompleto=a.IdAlumnoNavigation.NombreCompleto,NumeroControl=a.IdAlumnoNavigation.NumeroControl,Carrera=a.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera
            }).ToListAsync(cancellationToken);
            var more=rows.Count>limite;if(more)rows.RemoveAt(rows.Count-1);var last=rows.LastOrDefault();
            return new AlumnosConstanciaPaginaDTO{Id=id,NombreDocumento=certificate.NombreDocumento??$"Constancia {id}",Horas=certificate.Horas,Items=rows,Total=total,HasMore=more,
                NextCursor=more&&last!=null?CodificarCursor(new CursorAlumnosConstancia(id,last.NombreCompleto,last.IdAlumno)):null};
        }

        public ConstanciaDetalleAdminDTO ObtenerConstanciaAdmin(int id)
        {
            var constancia = constanciaRepo.Query()
                .Include(c => c.Alumnoconstancia)
                    .ThenInclude(ac => ac.IdAlumnoNavigation)
                .FirstOrDefault(c => c.Id == id && c.Activa);

            if (constancia == null)
                throw new Exception("La constancia no existe.");

            return new ConstanciaDetalleAdminDTO
            {
                Id = constancia.Id,
                NombreDocumento = ObtenerNombreDocumento(constancia),
                Horas = constancia.Horas,
                FechaRegistro = constancia.FechaRegistro.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                NumeroControles = string.Join(", ", constancia.Alumnoconstancia
                    .Select(ac => ac.IdAlumnoNavigation.NumeroControl)
                    .Where(n => !string.IsNullOrWhiteSpace(n))
                    .Distinct()),
                ArchivoUrl = $"/api/admin/Constancias/{constancia.Id}/archivo"
            };
        }

        public async Task<ResultadoConstanciaDTO> GuardarConstanciaAsync(GuardarConstanciaDTO dto)
        {
            if (string.IsNullOrWhiteSpace(dto.NombreDocumento))
                throw new Exception("Ingresa el nombre de la constancia.");

            if (!dto.Id.HasValue && (dto.Archivo == null || dto.Archivo.Length == 0))
                throw new Exception("Selecciona un archivo PDF valido.");

            if (dto.Archivo != null && dto.Archivo.Length > 0 && dto.Archivo.ContentType != "application/pdf")
                throw new Exception("El archivo debe ser un PDF.");

            if (dto.Horas <= 0)
                throw new Exception("Las horas deben ser mayores a cero.");

            if (dto.Horas > 500)
                throw new Exception("Las horas de la constancia no pueden ser mayores a 500.");

            var constanciaExistente = dto.Id.HasValue
                ? constanciaRepo.Query()
                    .Include(c => c.Alumnoconstancia)
                        .ThenInclude(ac => ac.IdAlumnoNavigation)
                    .FirstOrDefault(c => c.Id == dto.Id.Value && c.Activa)
                : null;

            if (dto.Id.HasValue && constanciaExistente == null)
                throw new Exception("La constancia no existe.");

            var controles = ParsearControles(dto.NumeroControles);
            if (!dto.Id.HasValue && controles.Count == 0)
                throw new Exception("Ingresa al menos un numero de control valido.");

            var alumnosEncontrados = new List<Alumno>();
            var encontrados = new List<string>();
            var noEncontrados = new List<string>();
            var invalidos = new List<string>();

            var letrasCarrera = constanciaRepo.Context.Set<Carrera>().AsNoTracking()
                .Select(c => c.LetraCarrera).ToArray();
            foreach (var control in controles)
            {
                if (!NumControlValidator.EsValido(control, letrasCarrera))
                {
                    invalidos.Add(control);
                    continue;
                }

                var alumno = alumnoRepo.Query()
                    .FirstOrDefault(a => a.NumeroControl == control);

                if (alumno == null)
                {
                    noEncontrados.Add(control);
                    continue;
                }

                alumnosEncontrados.Add(alumno);
                encontrados.Add(alumno.NumeroControl);
            }

            var alumnosUnicos = alumnosEncontrados
                .GroupBy(a => a.NumeroControl)
                .Select(g => g.First())
                .ToList();

            if (!dto.Id.HasValue && alumnosUnicos.Count == 0)
                throw new Exception("No se encontro ningun numero de control valido.");

            var carpeta = Path.Combine(env.WebRootPath, "Constancias");
            Directory.CreateDirectory(carpeta);
            await using var transaction = await constanciaRepo.Context.Database.BeginTransactionAsync();

            if (!dto.Id.HasValue)
            {
                var constancia = new Constancia
                {
                    NombreDocumento = dto.NombreDocumento.Trim(),
                    Activa = true,
                    Horas = dto.Horas,
                    FechaRegistro = DateTime.Now
                };

                constanciaRepo.Insert(constancia);

                await GuardarArchivoConstanciaAsync(constancia.Id, dto.NombreDocumento, dto.Archivo!, carpeta);

                foreach (var alumno in alumnosUnicos)
                {
                    alumnoconstanciaRepo.Insert(new Alumnoconstancia
                    {
                        IdAlumno = alumno.Id,
                        IdConstancia = constancia.Id
                    });

                    AjustarHorasAlumnoYTramite(alumno.Id, dto.Horas);
                    notificacionService.CrearNuevaConstancia(alumno.Id, constancia.Id, constancia.NombreDocumento);
                }

                var resultado = new ResultadoConstanciaDTO
                {
                    Id = constancia.Id,
                    NombreDocumento = ObtenerNombreDocumento(constancia),
                    Encontrados = encontrados.Distinct().ToList(),
                    NoEncontrados = noEncontrados,
                    Invalidos = invalidos
                };
                await transaction.CommitAsync();
                return resultado;
            }

            var horasAnterior = constanciaExistente!.Horas;
            var controlesAnteriores = constanciaExistente.Alumnoconstancia
                .Select(ac => ac.IdAlumnoNavigation.NumeroControl)
                .Where(n => !string.IsNullOrWhiteSpace(n))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToHashSet(StringComparer.OrdinalIgnoreCase);

            constanciaExistente.Horas = dto.Horas;
            constanciaExistente.NombreDocumento = dto.NombreDocumento.Trim();
            constanciaRepo.Update(constanciaExistente);

            if (dto.Archivo != null && dto.Archivo.Length > 0)
            {
                await GuardarArchivoConstanciaAsync(constanciaExistente.Id, dto.NombreDocumento, dto.Archivo, carpeta);
                EliminarArchivosDuplicados(constanciaExistente.Id, dto.NombreDocumento, carpeta);
            }
            else
            {
                RenombrarArchivoConstancia(constanciaExistente.Id, dto.NombreDocumento, carpeta);
            }

            var controlesActuales = alumnosUnicos
                .Select(a => a.NumeroControl)
                .ToHashSet(StringComparer.OrdinalIgnoreCase);

            var retirados = constanciaExistente.Alumnoconstancia
                .Where(ac => !controlesActuales.Contains(ac.IdAlumnoNavigation.NumeroControl))
                .ToList();

            foreach (var relacion in retirados)
            {
                AjustarHorasAlumnoYTramite(relacion.IdAlumno, -horasAnterior);
                alumnoconstanciaRepo.Delete(relacion.Id);
            }

            var conservados = constanciaExistente.Alumnoconstancia
                .Where(ac => controlesActuales.Contains(ac.IdAlumnoNavigation.NumeroControl))
                .ToList();

            var deltaHoras = dto.Horas - horasAnterior;
            if (deltaHoras != 0)
            {
                foreach (var relacion in conservados)
                {
                    AjustarHorasAlumnoYTramite(relacion.IdAlumno, deltaHoras);
                }
            }

            foreach (var alumno in alumnosUnicos.Where(a => !controlesAnteriores.Contains(a.NumeroControl)))
            {
                alumnoconstanciaRepo.Insert(new Alumnoconstancia
                {
                    IdAlumno = alumno.Id,
                    IdConstancia = constanciaExistente.Id
                });

                AjustarHorasAlumnoYTramite(alumno.Id, dto.Horas);
                notificacionService.CrearNuevaConstancia(
                    alumno.Id,
                    constanciaExistente.Id,
                    constanciaExistente.NombreDocumento);
            }

            var resultadoEdicion = new ResultadoConstanciaDTO
            {
                Id = constanciaExistente.Id,
                NombreDocumento = ObtenerNombreDocumento(constanciaExistente),
                Encontrados = encontrados.Distinct().ToList(),
                NoEncontrados = noEncontrados,
                Invalidos = invalidos
            };
            await transaction.CommitAsync();
            return resultadoEdicion;
        }

        public void DesactivarConstancia(int id)
        {
            using var transaction = constanciaRepo.Context.Database.BeginTransaction();
            var constancia = constanciaRepo.Query()
                .Include(c => c.Alumnoconstancia)
                .ThenInclude(ac => ac.IdAlumnoNavigation)
                .FirstOrDefault(c => c.Id == id);

            if (constancia == null || !constancia.Activa)
                throw new Exception("La constancia no existe.");

            foreach (var relacion in constancia.Alumnoconstancia.ToList())
            {
                AjustarHorasAlumnoYTramite(relacion.IdAlumno, -constancia.Horas);
            }

            constancia.Activa = false;
            constanciaRepo.Update(constancia);
            transaction.Commit();
        }

        public void ReactivarConstancia(int id)
        {
            using var transaction = constanciaRepo.Context.Database.BeginTransaction();
            var constancia = constanciaRepo.Query()
                .Include(c => c.Alumnoconstancia)
                .FirstOrDefault(c => c.Id == id);

            if (constancia == null)
                throw new Exception("La constancia no existe.");

            if (constancia.Activa)
                throw new InvalidOperationException("La constancia ya está activa.");

            foreach (var relacion in constancia.Alumnoconstancia)
            {
                AjustarHorasAlumnoYTramite(relacion.IdAlumno, constancia.Horas);
            }

            constancia.Activa = true;
            constanciaRepo.Update(constancia);
            transaction.Commit();
        }

        public Task<string> ObtenerArchivoConstanciaAsync(int id)
        {
            var archivo = BuscarArchivoConstancia(id);
            if (archivo == null)
                throw new Exception("No se encontro el archivo de la constancia.");

            return Task.FromResult(archivo);
        }

        public bool ExisteArchivoConstancia(int idConstancia)
        {
            return BuscarArchivoConstancia(idConstancia) != null;
        }

        public Task<string> ObtenerArchivoConstanciaAlumnoAsync(int idConstancia, int idAlumno)
        {
            var asignada = alumnoconstanciaRepo.Query()
                .Any(ac => ac.IdConstancia == idConstancia && ac.IdAlumno == idAlumno);

            if (!asignada)
                throw new UnauthorizedAccessException("La constancia no pertenece al alumno.");

            return ObtenerArchivoConstanciaAsync(idConstancia);
        }

        private static List<string> ParsearControles(string? controles)
        {
            if (string.IsNullOrWhiteSpace(controles))
                return new List<string>();

            return Regex.Split(controles.ToUpperInvariant(), @"[\s,;]+")
                .Select(x => x.Trim())
                .Where(x => !string.IsNullOrWhiteSpace(x))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();
        }

        private async Task GuardarArchivoConstanciaAsync(int idConstancia, string nombreDocumento, IFormFile archivo, string carpeta)
        {
            var ruta = Path.Combine(carpeta, ConstruirNombreArchivo(idConstancia, nombreDocumento));
            using var fileStream = new FileStream(ruta, FileMode.Create);
            await archivo.CopyToAsync(fileStream);
        }

        private void EliminarArchivosDuplicados(int idConstancia, string nombreDocumento, string carpeta)
        {
            var archivoEsperado = Path.Combine(carpeta, ConstruirNombreArchivo(idConstancia, nombreDocumento));
            var archivos = Directory.GetFiles(carpeta, $"{idConstancia}_*.pdf");

            foreach (var archivo in archivos)
            {
                if (!string.Equals(archivo, archivoEsperado, StringComparison.OrdinalIgnoreCase) && File.Exists(archivo))
                {
                    File.Delete(archivo);
                }
            }
        }

        private void RenombrarArchivoConstancia(int idConstancia, string nombreDocumento, string carpeta)
        {
            var archivoActual = BuscarArchivoConstancia(idConstancia);
            if (archivoActual == null)
                throw new Exception("No se encontró el archivo de la constancia que se desea renombrar.");

            var archivoRenombrado = Path.Combine(carpeta, ConstruirNombreArchivo(idConstancia, nombreDocumento));
            if (string.Equals(archivoActual, archivoRenombrado, StringComparison.Ordinal))
                return;

            if (string.Equals(archivoActual, archivoRenombrado, StringComparison.OrdinalIgnoreCase))
            {
                var archivoTemporal = Path.Combine(carpeta, $"{idConstancia}_{Guid.NewGuid():N}.tmp");
                File.Move(archivoActual, archivoTemporal);
                File.Move(archivoTemporal, archivoRenombrado, true);
            }
            else
            {
                File.Move(archivoActual, archivoRenombrado, true);
            }

            EliminarArchivosDuplicados(idConstancia, nombreDocumento, carpeta);
        }

        private void EliminarArchivosConstancia(int idConstancia)
        {
            var carpeta = Path.Combine(env.WebRootPath, "Constancias");
            if (!Directory.Exists(carpeta))
                return;

            foreach (var archivo in Directory.GetFiles(carpeta, $"{idConstancia}_*.pdf"))
            {
                if (File.Exists(archivo))
                {
                    File.Delete(archivo);
                }
            }
        }

        private void AjustarHorasAlumnoYTramite(int idAlumno, int deltaHoras)
        {
            if (deltaHoras == 0)
                return;

            var alumno = alumnoRepo.Query().FirstOrDefault(a => a.Id == idAlumno);
            if (alumno == null)
                return;

            var horasAlumnoAnteriores = alumno.TotalHoras;
            alumno.TotalHoras = Math.Max(0, alumno.TotalHoras + deltaHoras);
            alumnoRepo.Update(alumno);

            var tramite = tramiteRepo.Query()
                .FirstOrDefault(t => t.IdAlumno == idAlumno
                    && t.IdEstado != (int)EstadosEnum.Estados.Cancelado
                    && t.IdEstado != (int)EstadosEnum.Estados.Liberado);

            if (tramite != null)
            {
                tramite.TotalHoras = Math.Max(0, (tramite.TotalHoras ?? horasAlumnoAnteriores) + deltaHoras);
                tramiteRepo.Update(tramite);
            }
        }

        public string ObtenerNombreDocumento(int idConstancia)
        {
            var constancia = constanciaRepo.Query().FirstOrDefault(c => c.Id == idConstancia);
            return constancia == null ? $"Constancia {idConstancia}" : ObtenerNombreDocumento(constancia);
        }

        private string ObtenerNombreDocumento(Constancia constancia)
        {
            if (!string.IsNullOrWhiteSpace(constancia.NombreDocumento))
                return constancia.NombreDocumento;

            var idConstancia = constancia.Id;
            var archivo = BuscarArchivoConstancia(idConstancia);
            if (archivo == null)
                return $"Constancia {idConstancia}";

            var nombreArchivo = Path.GetFileNameWithoutExtension(archivo);
            var prefijo = $"{idConstancia}_";

            return nombreArchivo.StartsWith(prefijo, StringComparison.OrdinalIgnoreCase)
                ? nombreArchivo[prefijo.Length..]
                : nombreArchivo;
        }

        private string ConstruirNombreArchivo(int idConstancia, string nombreDocumento)
        {
            var nombreLimpio = Regex.Replace(nombreDocumento.Trim(), @"[\\/:*?""<>|]", "_");
            nombreLimpio = Regex.Replace(nombreLimpio, @"\s+", " ").Trim();
            return $"{idConstancia}_{nombreLimpio}.pdf";
        }

        private string? BuscarArchivoConstancia(int idConstancia)
        {
            var carpeta = Path.Combine(env.WebRootPath, "Constancias");
            if (!Directory.Exists(carpeta))
                return null;

            return Directory.GetFiles(carpeta, $"{idConstancia}_*.pdf")
                .OrderByDescending(File.GetLastWriteTimeUtc)
                .FirstOrDefault();
        }
    }
}
