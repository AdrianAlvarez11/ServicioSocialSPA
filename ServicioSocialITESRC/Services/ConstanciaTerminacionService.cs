using iText.IO.Font.Constants;
using iText.IO.Font;
using iText.IO.Image;
using iText.Kernel.Font;
using iText.Kernel.Pdf;
using iText.Layout;
using iText.Layout.Element;
using iText.Layout.Properties;
using Microsoft.EntityFrameworkCore;
using ServicioSocialITESRC.Common.Constants;
using ServicioSocialITESRC.Models.Entities;
using ServicioSocialITESRC.Repositories;
using System.Globalization;

namespace ServicioSocialITESRC.Services;

public class ConstanciaTerminacionService
{
    private readonly Repository<Tramite> tramiteRepo;
    private readonly IWebHostEnvironment env;

    public ConstanciaTerminacionService(Repository<Tramite> tramiteRepo, IWebHostEnvironment env)
    {
        this.tramiteRepo = tramiteRepo;
        this.env = env;
    }

    public byte[] GenerarPdf(int idAlumno)
    {
        var tramite = tramiteRepo.Query()
            .Include(t => t.IdAlumnoNavigation).ThenInclude(a => a.IdCarreraNavigation)
            .Include(t => t.Solicitudserviciosocial)
            .OrderByDescending(t => t.FechaCierre)
            .ThenByDescending(t => t.Id)
            .FirstOrDefault(t => t.IdAlumno == idAlumno && t.IdEstado == (int)EstadosEnum.Estados.Liberado);

        if (tramite == null)
            throw new InvalidOperationException("La constancia de terminación solo está disponible para trámites liberados.");

        var solicitud = tramite.Solicitudserviciosocial
            ?? throw new InvalidOperationException("No se encontró la información del servicio social.");
        var firmante = tramiteRepo.Context.ConfiguracionFirmante.AsNoTracking().FirstOrDefault(f => f.Id == 1)
            ?? throw new InvalidOperationException("No se ha configurado el nombre y puesto del firmante.");
        var encabezado = ObtenerImagen("encabezados", "ConstanciaTerminacion", "*-ConstanciaTerminacion-encabezado*.png")
            ?? throw new InvalidOperationException("No se ha configurado el encabezado de la constancia de terminación.");
        var firma = ObtenerImagen("firma", null, "*-firma*.png")
            ?? throw new InvalidOperationException("No se ha configurado la firma digital del sistema.");

        using var memoria = new MemoryStream();
        using var writer = new PdfWriter(memoria);
        using var pdf = new PdfDocument(writer);
        using var documento = new Document(pdf, iText.Kernel.Geom.PageSize.LETTER);

        const float margenSuperior = 25f; // margen original; el encabezado se ve bien asi
        const float margenInferior = 99.36f; // 1.38 in
        const float margenIzquierdo = 64.08f; // 0.89 in
        const float margenDerecho = 84.96f; // 1.18 in estos valores los saque del word que nos mandaron
        const float ancho = 462.96f;
        documento.SetMargins(margenSuperior, margenDerecho, margenInferior, margenIzquierdo);

        var montserrat = PdfFontFactory.CreateFont(
            Path.Combine(env.WebRootPath, "fonts", "Montserrat-SemiBold.ttf"), PdfEncodings.IDENTITY_H);
        var timesCursiva = PdfFontFactory.CreateFont(@"C:\Windows\Fonts\timesi.ttf", PdfEncodings.IDENTITY_H);
        var timesNegrita = PdfFontFactory.CreateFont(@"C:\Windows\Fonts\timesbd.ttf", PdfEncodings.IDENTITY_H);

        documento.Add(new Image(ImageDataFactory.Create(encabezado))
            .SetWidth(UnitValue.CreatePercentValue(100))
            .SetMaxHeight(82));

        documento.Add(new Paragraph("A QUIEN CORRESPONDA")
            .SetFont(montserrat).SetFontSize(11).SetMarginTop(28).SetMarginBottom(16));
        documento.Add(Parrafo("Por medio de la presente se hace constar que:", montserrat));

        documento.Add(ParrafoDinamico(montserrat,
            "Según documentos que obran en los archivos de esta Institución, el(la) C. ", tramite.IdAlumnoNavigation.NombreCompleto,
            ", con número de control ", tramite.IdAlumnoNavigation.NumeroControl,
            ", de la carrera de ", tramite.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera,
            ", realizó su Servicio Social en la Dependencia ", solicitud.NombreDependencia ?? "",
            ", desarrollando las siguientes actividades:"));

        documento.Add(new Paragraph().Add(TextoSubrayado(solicitud.ProgramaActividades ?? solicitud.NombrePrograma ?? ""))
            .SetFont(montserrat).SetFontSize(10).SetTextAlignment(TextAlignment.JUSTIFIED)
            .SetMarginTop(0).SetMarginBottom(10)
            .SetMinHeight(34));

        var inicio = FormatoFecha(solicitud.FechaInicioPrograma);
        var fin = FormatoFecha(solicitud.FechaFinPrograma);
        var nivelDesempeno = NivelDesempeno(tramite.CalificacionTotal);
        documento.Add(ParrafoDinamico(montserrat,
            "cubriendo un mínimo total de 480 horas, durante el periodo comprendido del ", inicio,
            " al ", fin,
            " con un nivel de desempeño ", nivelDesempeno, "."));

        documento.Add(Parrafo(
            "Este Servicio Social fue realizado de acuerdo con lo establecido en la Ley Reglamentaria del Artículo 5o. Constitucional relativo al ejercicio de las Profesiones y los Reglamentos que rigen la normativa emitida por el Tecnológico Nacional de México.",
            montserrat));

        var cultura = new CultureInfo("es-MX");
        documento.Add(ParrafoDinamico(montserrat,
            "Se extiende la presente para los fines legales que al interesado convengan en la ciudad de Agujita, Coahuila a los ", DateTime.Today.Day.ToString(),
            " días del mes de ", DateTime.Today.ToString("MMMM", cultura),
            " del año ", DateTime.Today.Year.ToString(), ".").SetMarginBottom(35));

        documento.Add(new Paragraph("A T E N T A M E N T E\nExcelencia en Educación Tecnológica.")
            .SetFont(timesNegrita).SetFontSize(8).SetMarginBottom(28));
        documento.Add(new Image(ImageDataFactory.Create(firma)).SetWidth(155).SetHeight(36).SetMarginBottom(2));
        documento.Add(new Paragraph($"{firmante.Nombre}\n{firmante.Puesto}")
            .SetFont(timesNegrita).SetFontSize(8).SetMargin(0));

        var footer = new Paragraph("TecNM Campus Región Carbonífera\nCarretera 57 km 120, Agujita Coahuila, C.P. 26950  Tels. (861) 613 4032\ne-mail: tec@rcarbonifera.tecnm.mx   tecnm.mx | rcarbonifera.tecnm.mx")
            .SetFont(montserrat).SetFontSize(8).SetMargin(0);
        footer.SetFixedPosition(margenIzquierdo, 32, ancho);
        documento.Add(footer);

        documento.Close();
        return memoria.ToArray();
    }

    private string? ObtenerImagen(string carpeta, string? documento, string patron)
    {
        var directorio = documento == null
            ? Path.Combine(env.WebRootPath, carpeta)
            : Path.Combine(env.WebRootPath, carpeta, documento);
        return Directory.Exists(directorio)
            ? Directory.GetFiles(directorio, patron).OrderByDescending(File.GetLastWriteTime).FirstOrDefault()
            : null;
    }

    private static Paragraph Parrafo(string texto, PdfFont fuente) => new Paragraph(texto)
        .SetFont(fuente).SetFontSize(10).SetTextAlignment(TextAlignment.JUSTIFIED)
        .SetMarginTop(0).SetMarginBottom(12).SetMultipliedLeading(1.12f);

    private static Paragraph ParrafoDinamico(PdfFont fuente, params string[] partes)
    {
        var parrafo = new Paragraph().SetFont(fuente).SetFontSize(10).SetTextAlignment(TextAlignment.JUSTIFIED)
            .SetMarginTop(0).SetMarginBottom(12).SetMultipliedLeading(1.12f);

        for (var i = 0; i < partes.Length; i++)
            parrafo.Add(i % 2 == 0 ? new Text(partes[i]) : TextoSubrayado(partes[i]));

        return parrafo;
    }

    private static Text TextoSubrayado(string texto) => new Text(texto).SetUnderline();

    private static string NivelDesempeno(int? calificacionTotal) => calificacionTotal switch
    {
        0 => "insuficiente",
        1 => "suficiente",
        2 => "bueno",
        3 => "notable",
        4 => "excelente",
        _ => throw new InvalidOperationException("No se encontró una calificación total válida para este trámite.")
    };

    private static string FormatoFecha(DateOnly? fecha) => fecha?.ToString("dd 'de' MMMM 'de' yyyy", new CultureInfo("es-MX")) ?? "";
}
