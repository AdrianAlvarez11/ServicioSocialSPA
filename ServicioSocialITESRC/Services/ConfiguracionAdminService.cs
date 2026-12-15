using AutoMapper;
using FluentValidation;
using iText.IO.Image;
using iText.Kernel.Pdf;
using iText.Layout;
using iText.Layout.Element;
using iText.Layout.Properties;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;

namespace ServicioSocialITESRC.Services
{
    public class ConfiguracionAdminService
    {
        private readonly ServicioSocialContext context;
        private readonly IMapper mapper;
        private readonly IValidator<PiePaginaDto> piePaginaValidator;

        public ConfiguracionAdminService(
            ServicioSocialContext context,
            IMapper mapper,
            IValidator<PiePaginaDto> piePaginaValidator)
        {
            this.context = context;
            this.mapper = mapper;
            this.piePaginaValidator = piePaginaValidator;
        }

        public void AddOrReplace(ImagenDto dto)
        {
            var nombreFinal = dto.Carpeta == "firma"
                ? $"{DateTime.Now:yyyyMMdd}-firma-{DateTime.Now:HHmmss}.png"
                : dto.NombreArchivo;

            ImagenesHelper.GuardarImagen(dto.Base64, dto.Carpeta, nombreFinal);
        }

        public ImagenResponseDto GetFirma()
        {
            return ImagenesHelper.ObtenerInfoFirma();
        }

        public ImagenResponseDto GetEncabezado(string documento)
        {
            return ImagenesHelper.ObtenerInfoEncabezado(documento);
        }

        public byte[] GenerarPdfPruebaEncabezado(string base64, string nombreDocumento)
        {
            if (string.IsNullOrWhiteSpace(base64))
                throw new ArgumentException("Selecciona una imagen para generar la prueba.");

            var esEncabezadoReporte = nombreDocumento is "Reporte"
                or "AutoevaluacionPrestador"
                or "EvaluacionPrestador"
                or "EvaluacionActividades";
            var esCartaCompromiso = nombreDocumento == "CartaCompromiso";
            var esConstanciaTerminacion = nombreDocumento == "ConstanciaTerminacion";

            if (!esEncabezadoReporte && !esCartaCompromiso && !esConstanciaTerminacion)
                throw new ArgumentException("El documento seleccionado no tiene una configuración de encabezado válida.");

            var contenidoBase64 = base64.Contains(',')
                ? base64[(base64.IndexOf(',') + 1)..]
                : base64;
            var imagen = Convert.FromBase64String(contenidoBase64);

            using var memoria = new MemoryStream();
            using var writer = new PdfWriter(memoria);
            using var pdf = new PdfDocument(writer);
            using var documento = new Document(pdf, iText.Kernel.Geom.PageSize.LETTER);

            documento.SetMargins(30, 45, 48, 45);

            var encabezado = new Image(ImageDataFactory.Create(imagen));
            encabezado.SetWidth(UnitValue.CreatePercentValue(100));
            encabezado.SetMaxHeight(82);
            documento.Add(encabezado);

            var mensaje = new Paragraph("Vista previa del encabezado. Así aparecerá en los documentos que generen las y los estudiantes.");
            mensaje.SetMarginTop(8);
            documento.Add(mensaje);
            documento.Close();

            return memoria.ToArray();
        }

        public void AddPie(PiePaginaDto dto)
        {
            ValidarPie(dto);

            var existe = context.ConfiguracionPiePagina
                .Any(p => p.NombreDocumento == dto.NombreDocumento);

            if (existe)
                throw new InvalidOperationException("Ya existe un pie de página guardado para este documento.");

            var pie = mapper.Map<ConfiguracionPiePagina>(dto);
            context.ConfiguracionPiePagina.Add(pie);
            context.SaveChanges();
        }

        public void EditPie(PiePaginaDto dto)
        {
            ValidarPie(dto);

            var pie = context.ConfiguracionPiePagina
                .FirstOrDefault(p => p.NombreDocumento == dto.NombreDocumento);

            if (pie == null)
                throw new InvalidOperationException("No se encontró ningún pie de página guardado.");

            mapper.Map(dto, pie);
            context.SaveChanges();
        }

        public PiePaginaDto GetPie(string documento)
        {
            var pie = context.ConfiguracionPiePagina
                .FirstOrDefault(p => p.NombreDocumento == documento);

            if (pie == null)
                throw new InvalidOperationException("No se encontró ningún pie de página guardado.");

            return mapper.Map<PiePaginaDto>(pie);
        }

        public ConfiguracionFirmanteDto GetFirmante()
        {
            var firmante = context.ConfiguracionFirmante.FirstOrDefault(f => f.Id == 1)
                ?? throw new InvalidOperationException("No se encontró la configuración del firmante.");

            return new ConfiguracionFirmanteDto { Nombre = firmante.Nombre, Puesto = firmante.Puesto };
        }

        public void EditFirmante(ConfiguracionFirmanteDto dto)
        {
            var nombre = dto.Nombre?.Trim();
            var puesto = dto.Puesto?.Trim();
            if (string.IsNullOrWhiteSpace(nombre) || nombre.Length > 150)
                throw new ArgumentException("El nombre es obligatorio y debe tener máximo 150 caracteres.");
            if (string.IsNullOrWhiteSpace(puesto) || puesto.Length > 150)
                throw new ArgumentException("El puesto es obligatorio y debe tener máximo 150 caracteres.");

            var firmante = context.ConfiguracionFirmante.FirstOrDefault(f => f.Id == 1)
                ?? throw new InvalidOperationException("No se encontró la configuración del firmante.");
            firmante.Nombre = nombre;
            firmante.Puesto = puesto;
            context.SaveChanges();
        }

        private void ValidarPie(PiePaginaDto dto)
        {
            var resultado = piePaginaValidator.Validate(dto);

            if (!resultado.IsValid)
            {
                var errores = resultado.Errors
                    .Select(e => e.ErrorMessage)
                    .ToList();

                throw new Exception(string.Join(" | ", errores));
            }
        }
    }
}
