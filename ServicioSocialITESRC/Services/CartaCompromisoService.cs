using AutoMapper;
using iText.IO.Font.Constants;
using iText.IO.Image;
using iText.Kernel.Font;
using iText.Kernel.Pdf;
using iText.Kernel.Pdf.Canvas.Draw;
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
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Threading.Tasks;

namespace ServicioSocialITESRC.Services
{
    public class CartaCompromisoService
    {
        private const float CartaFontSize = 10f;
        private const float CartaSubtextFontSize = 7f;
        private const float CartaFooterFontSize = 9f;
        private readonly Repository<Cartacompromiso> cartaRepo;
        private readonly Repository<Tramite> tramiteRepo;
        private readonly Repository<Solicitudserviciosocial> solicitudRepo;
        private readonly Repository<ConfiguracionPiePagina> piePaginaRepo;
        private readonly IWebHostEnvironment env;
        private readonly IMapper mapper;
        private readonly NotificacionService notificacionService;

        public CartaCompromisoService(
            Repository<Cartacompromiso> cartaRepo,
            Repository<Tramite> tramiteRepo,
            Repository<Solicitudserviciosocial> solicitudRepo,
            Repository<ConfiguracionPiePagina> piePaginaRepo,
            IWebHostEnvironment env,
            IMapper mapper,
            NotificacionService notificacionService)
        {
            this.cartaRepo = cartaRepo;
            this.tramiteRepo = tramiteRepo;
            this.solicitudRepo = solicitudRepo;
            this.piePaginaRepo = piePaginaRepo;
            this.env = env;
            this.mapper = mapper;
            this.notificacionService = notificacionService;
        }

        public async Task SubirCartaAsync(UploadCartaCompromisoDTO dto, int idAlumno)
        {
            var tramite = tramiteRepo.Query().FirstOrDefault(t => t.IdAlumno == idAlumno && t.IdEstado != (int)EstadosEnum.Estados.Cancelado && t.IdEstado != (int)EstadosEnum.Estados.Liberado);
            if (tramite == null) throw new Exception("No tienes un trámite activo.");
            ObtenerSolicitudAprobada(tramite.Id);

            var cartaExistente = cartaRepo.Query().FirstOrDefault(c => c.IdTramite == tramite.Id);
            if (cartaExistente != null && (cartaExistente.IdEstado == (int)EstadosEnum.Estados.EnRevision || cartaExistente.IdEstado == (int)EstadosEnum.Estados.Aprobado))
            {
                throw new Exception("Ya tienes una carta en revisión o aprobada.");
            }

            if (dto.Archivo == null || dto.Archivo.Length == 0)
                throw new Exception("El archivo es inválido.");

            if (dto.Archivo.ContentType != "application/pdf")
                throw new Exception("El archivo debe ser un PDF.");

            string uploadsFolder = Path.Combine(env.WebRootPath, "CartaCompromiso");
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
                var carta = new Cartacompromiso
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

        public void EvaluarCarta(EvaluarCartaCompromisoDTO dto)
        {
            var carta = cartaRepo.Query().FirstOrDefault(c => c.IdTramite == dto.IdTramite);
            if (carta == null) throw new Exception("La carta compromiso no existe.");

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
                "CartaCompromiso",
                carta.Id,
                "carta compromiso",
                TipoNotificacion.CartaCompromisoAprobada,
                TipoNotificacion.CartaCompromisoRechazada,
                dto.IdEstado == (int)EstadosEnum.Estados.Aprobado,
                carta.MotivoRechazo);
        }

        public CartaCompromisoDTO? ObtenerCarta(int idAlumno, int? idDocumento = null, int? idTramite = null)
        {
            var tramite = tramiteRepo.Query()
                .OrderBy(t => t.IdEstado == (int)EstadosEnum.Estados.Liberado)
                .ThenByDescending(t => t.FechaCierre)
                .ThenByDescending(t => t.Id)
                .FirstOrDefault(t => t.IdAlumno == idAlumno && (idTramite.HasValue ? t.Id == idTramite.Value : t.IdEstado != (int)EstadosEnum.Estados.Cancelado));
            if (tramite == null) throw new Exception("No tienes un trámite activo.");

            var carta = cartaRepo.Query().Include(c => c.IdEstadoNavigation).FirstOrDefault(c => c.IdTramite == tramite.Id && (!idDocumento.HasValue || c.Id == idDocumento.Value));
            if (carta == null) return null;

            var dto = mapper.Map<CartaCompromisoDTO>(carta);
            dto.EsSoloLectura = tramite.IdEstado == (int)EstadosEnum.Estados.Cancelado
                || tramite.IdEstado == (int)EstadosEnum.Estados.Liberado;
            return dto;
        }

        public List<CartaCompromisoListaAdminDTO> ObtenerCartasAdmin()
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

            return cartas.Select(c => mapper.Map<CartaCompromisoListaAdminDTO>(c)).ToList();
        }

        private string? GetHeaderCartaCompromiso()
        {
            var dir = Path.Combine(env.WebRootPath, "encabezados", "CartaCompromiso");
            if (!Directory.Exists(dir)) return null;

            return Directory.GetFiles(dir, $"*-CartaCompromiso-encabezado*.png")
                .OrderByDescending(File.GetLastWriteTime)
                .FirstOrDefault();
        }
        public void ValidarDescargaCartaCompromiso(int idAlumno, int? idTramite = null)
        {
            var tramite = tramiteRepo.Query().FirstOrDefault(t => t.IdAlumno == idAlumno
                && (idTramite.HasValue ? t.Id == idTramite.Value
                    : t.IdEstado != (int)EstadosEnum.Estados.Cancelado && t.IdEstado != (int)EstadosEnum.Estados.Liberado));
            if (tramite == null)
                throw new UnauthorizedAccessException("No tienes permiso para descargar esta carta compromiso.");
            ObtenerSolicitudAprobada(tramite.Id);
        }

        private Solicitudserviciosocial ObtenerSolicitudAprobada(int idTramite)
        {
            var solicitud = solicitudRepo.Query().FirstOrDefault(s => s.IdTramite == idTramite);
            if (solicitud?.IdEstado != (int)EstadosEnum.Estados.Aprobado)
                throw new UnauthorizedAccessException("La solicitud de servicio social debe estar aprobada para acceder a la carta compromiso.");
            return solicitud;
        }

        public byte[] GenerarPdfCartaCompromiso(int idAlumno, int? idTramite = null)
        {
            var tramite = tramiteRepo.Query()
                .Include(t => t.IdAlumnoNavigation)
                .ThenInclude(a => a.IdCarreraNavigation)
                .OrderBy(t => t.IdEstado == (int)EstadosEnum.Estados.Liberado)
                .ThenByDescending(t => t.FechaCierre)
                .ThenByDescending(t => t.Id)
                .FirstOrDefault(t => t.IdAlumno == idAlumno
                    && (idTramite.HasValue ? t.Id == idTramite.Value
                        : t.IdEstado != (int)EstadosEnum.Estados.Cancelado));

            if (tramite == null)
                throw new UnauthorizedAccessException("No tienes acceso al trámite solicitado para generar la carta compromiso.");

            var solicitud = ObtenerSolicitudAprobada(tramite.Id);

            using var ms = new MemoryStream();
            using var writer = new PdfWriter(ms);
            using var pdf = new PdfDocument(writer);
            using var document = new Document(pdf, iText.Kernel.Geom.PageSize.LETTER);

            const float PAGE_WIDTH = 522f; // Carta 612 - márgenes (45+45)
            document.SetMargins(30, 45, 48, 45);
            document.SetFontSize(CartaFontSize);



            // ── Header imagen ──────────────────────────────────────────

            string? file = GetHeaderCartaCompromiso();
            if (file == null)
                throw new Exception("No se encontró el encabezado de CartaCompromiso.");

            var headerImage = new Image(ImageDataFactory.Create(file));
            headerImage.SetWidth(UnitValue.CreatePercentValue(100));
            headerImage.SetMaxHeight(82);
            document.Add(headerImage);

            var fontTitle = PdfFontFactory.CreateFont(StandardFonts.HELVETICA);
            var fontBold = PdfFontFactory.CreateFont(StandardFonts.HELVETICA_BOLD);

            // ── Párrafo introductorio ───────────────────────────────────
            document.Add(new Paragraph(
                "Con el fin de dar cumplimiento con lo establecido en la Ley Reglamentaria del " +
                "Artículo 5° Constitucional relativo al ejercicio de profesiones, el suscrito:")
                .SetFont(fontTitle)
                .SetMarginTop(20).SetMarginBottom(12)
                .SetTextAlignment(TextAlignment.JUSTIFIED));

            // ── Nombre ─────────────────────────────────────────────────
            document.Add(CreateFieldRow(
                "Nombre del prestante del Servicio Social:  ",
                tramite.IdAlumnoNavigation.NombreCompleto,
                fontBold, fontTitle, PAGE_WIDTH));

            // ── Número de control | Carrera | Semestre ─────────────────
            document.Add(CreateMultiFieldRow(fontBold, fontTitle,
                new[]
                {
            ("Número de control:  ", tramite.IdAlumnoNavigation.NumeroControl, 1.2f),
            ("Carrera:  ", tramite.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera, 4f),
            ("Semestre:  ", solicitud.Semestre?.ToString() ?? "", .6f),
                }, PAGE_WIDTH));

            // ── Teléfono | Domicilio ───────────────────────────────────
            document.Add(CreateMultiFieldRow(fontBold, fontTitle,
                new[]
                {
            ("Teléfono:  ", solicitud.Telefono ?? "", .7f),
            ("Domicilio:  ", solicitud.Domicilio ?? "", 3f),
                }, PAGE_WIDTH));

            // ── Dependencia (con subtexto centrado) ────────────────────
            document.Add(CreateFieldRowWithSubtext(
                "Dependencia u organismo:  ",
                solicitud.NombreDependencia ?? "",
                "Lugar donde se realiza el Servicio Social",
                fontBold, fontTitle, PAGE_WIDTH));

            // ── Domicilio de la dependencia ────────────────────────────
            document.Add(CreateFieldRow(
                "Domicilio de la dependencia:  ",
                solicitud.LugarDireccion ?? "",
                fontBold, fontTitle, PAGE_WIDTH));

            // ── Responsable del programa ───────────────────────────────
            document.Add(CreateFieldRow(
                "Responsable del programa:  ",
                solicitud.TitularDependencia ?? "",
                fontBold, fontTitle, PAGE_WIDTH));

            // ── Fecha inicio | Fecha terminación ───────────────────────
            document.Add(CreateMultiFieldRow(fontBold, fontTitle,
                new[]
                {
            ("Fecha de inicio:  ",
             solicitud.FechaInicioPrograma?.ToString("dd/MM/yyyy") ?? "", 1f),
            ("Fecha de terminación:  ",
             solicitud.FechaFinPrograma?.ToString("dd/MM/yyyy") ?? "", 1f),
                }, PAGE_WIDTH));

            // ── Cuerpo del compromiso ───────────────────────────────────
            document.Add(new Paragraph(
                "Me comprometo a realizar el Servicio Social acatando el reglamento emitido por el " +
                "Tecnológico Nacional de México y llevarlo a cabo en el lugar y periodos manifestados, " +
                "así como, a participar con mis conocimientos e iniciativa en las actividades que " +
                "desempeñe, procurando dar una imagen positiva del Instituto en el Organismo o " +
                "Dependencia oficial, de no hacerlo así, quedo enterado(a) de la cancelación respectiva, " +
                "la cual procederá automáticamente.")
                .SetFont(fontTitle)
                .SetMarginTop(16).SetMarginBottom(16)
                .SetTextAlignment(TextAlignment.JUSTIFIED));

            // ── Ciudad y fecha ─────────────────────────────────────────
            var culture = new CultureInfo("es-MX");
            document.Add(new Paragraph(
                $"En la Ciudad de Agujita, Coahuila del día {DateTime.Now.Day} " +
                $"del mes {DateTime.Now.ToString("MMMM", culture)} de {DateTime.Now.Year}")
                .SetFont(fontTitle)
                .SetMarginBottom(40));

            // ── Firma ───────────────────────────────────────────────────
            document.Add(new Paragraph()
                .Add(new Text("CONFORMIDAD\n\n\n").SetFont(fontBold))
                .Add(new Text("___________________________________\n").SetFont(fontTitle))
                .Add(new Text("Firma del prestante del Servicio Social").SetFont(fontBold))
                .SetTextAlignment(TextAlignment.CENTER)
                .SetMarginBottom(20));

            // ── Pie de página fijo ─────────────────────────────────

            // En vez de tabs, usa una tabla de 2 columnas para el footer:
            var footerTable = new Table(new float[] { 1, 1 })
                .SetWidth(PAGE_WIDTH)
                .SetBorder(Border.NO_BORDER)
                .SetFixedPosition(45, 20, PAGE_WIDTH);  // X=margen izq, Y=20 desde abajo

            var footer = piePaginaRepo.GetAll().FirstOrDefault(x => x.NombreDocumento == "CartaCompromiso");
            if (footer == null)
                throw new Exception("No se encontró el pie de página de CartaCompromiso.");

            footerTable.AddCell(new Cell()
                .SetBorder(Border.NO_BORDER)
                .Add(new Paragraph(footer.Clave)
                    .SetFont(fontBold).SetFontSize(CartaFooterFontSize).SetMargin(0)));

            var revisionStr = footer.Revision.ToString("MMMM yyyy", culture);
            var fechaEnEspanol = char.ToUpper(revisionStr[0]) + revisionStr.Substring(1);
            footerTable.AddCell(new Cell()
                .SetBorder(Border.NO_BORDER)
                .Add(new Paragraph($"Rev. {fechaEnEspanol}")
                    .SetFont(fontBold).SetFontSize(CartaFooterFontSize)
                    .SetTextAlignment(TextAlignment.RIGHT)
                    .SetMargin(0)));

            document.Add(footerTable);

            document.Close();
            return ms.ToArray();
        }

        // ── Helpers del pdf─────────────────────────────────────────────────────────────────

        private Table CreateFieldRow(string label, string value,
            PdfFont fontBold, PdfFont fontTitle, float pageWidth)
        {
            // Mide el ancho real de la etiqueta en puntos
            float labelWidth = fontBold.GetWidth(label, CartaFontSize);

            var table = new Table(new float[] { labelWidth, pageWidth - labelWidth })
                .SetWidth(pageWidth)
                .SetMarginBottom(5)
                .SetBorder(Border.NO_BORDER)
                .SetFixedLayout();

            // Celda etiqueta — SIN borde inferior
            table.AddCell(new Cell()
                .SetBorder(Border.NO_BORDER)
                .SetPaddingBottom(2f).SetPaddingLeft(0f).SetPaddingRight(0f)
                .Add(new Paragraph()
                    .Add(new Text(label).SetFont(fontBold).SetFontSize(CartaFontSize))
                    .SetMargin(0)));

            // Celda valor — CON borde inferior
            table.AddCell(new Cell()
                .SetBorder(Border.NO_BORDER)
                .SetBorderBottom(new SolidBorder(1f))
                .SetPaddingBottom(2f).SetPaddingLeft(2f).SetPaddingRight(0f)
                .Add(new Paragraph()
                    .Add(new Text(value).SetFont(fontTitle).SetFontSize(CartaFontSize))
                    .SetMargin(0)));

            return table;
        }

        private Table CreateFieldRowWithSubtext(string label, string value, string subtext,
            PdfFont fontBold, PdfFont fontTitle, float pageWidth)
        {
            float labelWidth = fontBold.GetWidth(label, CartaFontSize);

            var table = new Table(new float[] { labelWidth, pageWidth - labelWidth })
                .SetWidth(pageWidth)
                .SetMarginBottom(0)
                .SetBorder(Border.NO_BORDER)
                .SetFixedLayout();

            table.AddCell(new Cell()
                .SetBorder(Border.NO_BORDER)
                .SetPaddingBottom(2f).SetPaddingLeft(0f).SetPaddingRight(0f)
                .Add(new Paragraph()
                    .Add(new Text(label).SetFont(fontBold).SetFontSize(CartaFontSize))
                    .SetMargin(0)));

            table.AddCell(new Cell()
                .SetBorder(Border.NO_BORDER)
                .SetBorderBottom(new SolidBorder(1f))
                .SetPaddingBottom(2f).SetPaddingLeft(2f).SetPaddingRight(0f)
                .Add(new Paragraph()
                    .Add(new Text(value).SetFont(fontTitle).SetFontSize(CartaFontSize))
                    .SetMargin(0)));

            // Fila completa para el subtexto centrado
            if (!string.IsNullOrEmpty(subtext))
            {
                table.AddCell(new Cell(1, 2)  // colspan=2
                    .SetBorder(Border.NO_BORDER)
                    .SetPaddingTop(1f).SetPaddingBottom(4f)
                    .Add(new Paragraph(subtext)
                        .SetFont(fontBold).SetFontSize(CartaSubtextFontSize)
                        .SetTextAlignment(TextAlignment.CENTER)
                        .SetMargin(0)));
            }

            return table;
        }

        private Table CreateMultiFieldRow(PdfFont fontBold, PdfFont fontTitle,
            (string label, string value, float weight)[] fields, float pageWidth)
        {
            // Construye columnas: [etiqueta fija, valor flexible] por cada campo
            float fontSize = CartaFontSize;
            var colWidths = new List<float>();
            var totalValueWeight = fields.Sum(f => f.weight);

            foreach (var (label, _, weight) in fields)
            {
                float labelW = fontBold.GetWidth(label, fontSize);
                // Espacio disponible para valores, proporcional al weight
                float valueW = (pageWidth - fields.Sum(f => fontBold.GetWidth(f.label, fontSize)))
                               * (weight / totalValueWeight);
                colWidths.Add(labelW);
                colWidths.Add(valueW);
            }

            var table = new Table(colWidths.ToArray())
                .SetWidth(pageWidth)
                .SetMarginBottom(5)
                .SetBorder(Border.NO_BORDER)
                .SetFixedLayout();

            foreach (var (label, value, _) in fields)
            {
                // Etiqueta sin borde
                table.AddCell(new Cell()
                    .SetBorder(Border.NO_BORDER)
                    .SetPaddingBottom(2f).SetPaddingLeft(0f).SetPaddingRight(0f)
                    .Add(new Paragraph()
                        .Add(new Text(label).SetFont(fontBold).SetFontSize(fontSize))
                        .SetMargin(0)));

                // Valor con borde inferior
                table.AddCell(new Cell()
                    .SetBorder(Border.NO_BORDER)
                    .SetBorderBottom(new SolidBorder(1f))
                    .SetPaddingBottom(2f).SetPaddingLeft(2f).SetPaddingRight(8f)
                    .Add(new Paragraph()
                        .Add(new Text(value).SetFont(fontTitle).SetFontSize(fontSize))
                        .SetMargin(0)));
            }

            return table;
        }


    }
}
