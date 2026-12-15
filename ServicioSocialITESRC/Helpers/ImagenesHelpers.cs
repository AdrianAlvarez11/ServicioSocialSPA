
using ServicioSocialITESRC.Models.DTOs;

public static class ImagenesHelper
{
    private static readonly byte[] FirmaPng = { 137, 80, 78, 71, 13, 10, 26, 10 };

    public static void GuardarImagen(string base64, string carpeta, string nombreArchivo)
    {
        var partes = base64.Split(',');
        var mime = partes[0].Replace("data:", "").Split(';')[0].Trim().ToLower();
        var datoPuro = partes.Length > 1 ? partes[1] : base64;

        if (mime != "image/png")
            throw new InvalidOperationException("Solo se permiten imágenes PNG.");

        var bytes = Convert.FromBase64String(datoPuro);

        if (!bytes.Take(8).SequenceEqual(FirmaPng))
            throw new InvalidOperationException("El archivo no es un PNG válido.");

        var directorio = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", carpeta);
        Directory.CreateDirectory(directorio);

        if (carpeta == "firma" || carpeta.StartsWith("pies"))
        {
            foreach (var archivoAnterior in Directory.GetFiles(directorio, "*.png"))
                File.Delete(archivoAnterior);
        }

        if (carpeta.StartsWith("encabezados"))
        {
            var partesNombre = Path.GetFileNameWithoutExtension(nombreArchivo).Split('-');

            if (partesNombre.Length >= 3)
            {
                var documento = partesNombre[1];
                var tipo = partesNombre[2];

                foreach (var archivoAnterior in Directory.GetFiles(directorio, $"*-{documento}-{tipo}*.png"))
                    File.Delete(archivoAnterior);
            }
        }

        File.WriteAllBytes(Path.Combine(directorio, nombreArchivo), bytes);
    }

    // Devuelve ImagenResponseDto directamente con url y fecha formateada
    public static ImagenResponseDto ObtenerInfoFirma()
    {
        var directorio = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "firma");
        if (!Directory.Exists(directorio))
            throw new InvalidOperationException("No se encontró ninguna firma guardada.");

        var archivo = Directory.GetFiles(directorio, "*-firma*.png")
            .OrderByDescending(File.GetLastWriteTime)
            .FirstOrDefault();

        if (archivo == null)
            throw new InvalidOperationException("No se encontró ninguna firma guardada.");

        var nombreArchivo = Path.GetFileName(archivo);
        var fechaParte = Path.GetFileNameWithoutExtension(archivo).Split('-')[0];
        var fecha = DateTime.ParseExact(fechaParte, "yyyyMMdd", null);

        return new ImagenResponseDto
        {
            Url = $"/firma/{nombreArchivo}",
            Fecha = fecha.ToString("dd 'de' MMMM yyyy", new System.Globalization.CultureInfo("es-MX"))
        };
    }

    public static ImagenResponseDto ObtenerInfoEncabezado(string documento)
    {
        return ObtenerInfoDocumento("encabezados", documento, "encabezado", "No se encontró ningún encabezado guardado.");
    }

    public static ImagenResponseDto ObtenerInfoPie(string documento)
    {
        return ObtenerInfoDocumento("pies", documento, "pie", "No se encontró ningún pie de página guardado.");
    }

    private static ImagenResponseDto ObtenerInfoDocumento(string carpeta, string documento, string tipo, string mensajeError)
    {
        var directorio = ObtenerDirectorioDocumento(carpeta, documento);

        if (!Directory.Exists(directorio))
            throw new InvalidOperationException(mensajeError);

        var archivo = Directory.GetFiles(directorio, $"*-{documento}-{tipo}*.png")
            .OrderByDescending(File.GetLastWriteTime)
            .FirstOrDefault();

        if (archivo == null)
            throw new InvalidOperationException(mensajeError);

        var nombreArchivo = Path.GetFileName(archivo);
        var fechaParte = Path.GetFileNameWithoutExtension(archivo).Split('-')[0];
        var fecha = DateTime.ParseExact(fechaParte, "yyyyMMdd", null);

        return new ImagenResponseDto
        {
            Url = $"/{carpeta}/{ObtenerCarpetaDocumento(carpeta, documento)}/{nombreArchivo}",
            Fecha = fecha.ToString("dd 'de' MMMM yyyy", new System.Globalization.CultureInfo("es-MX"))
        };
    }

    private static string ObtenerDirectorioDocumento(string carpeta, string documento)
    {
        return Path.Combine(
            Directory.GetCurrentDirectory(),
            "wwwroot",
            carpeta,
            ObtenerCarpetaDocumento(carpeta, documento));
    }

    private static string ObtenerCarpetaDocumento(string carpeta, string documento)
    {
        if (carpeta == "encabezados" && EsParteReporte(documento))
            return "Reporte";

        return documento;
    }

    private static bool EsParteReporte(string documento)
    {
        return documento == "Reporte"
            || documento == "AutoevaluacionPrestador"
            || documento == "EvaluacionPrestador"
            || documento == "EvaluacionActividades";
    }
}
//    /// <summary>
//    /// Guarda una imagen PNG en wwwroot/{carpeta}/imagen.png
//    /// - base64  : string base64 de la imagen (con o sin encabezado data URI)
//    /// - carpeta : subcarpeta destino dentro de wwwroot  ej. "firma"
//    /// Crea la carpeta si no existe, reemplaza el archivo si ya hay uno.
//    /// Devuelve la ruta relativa  ej. /firma/imagen.png
//    /// </summary>
//    private static readonly byte[] FirmaPng = { 137, 80, 78, 71, 13, 10, 26, 10 };

//    public static void GuardarImagen(string base64, string carpeta, string nombreArchivo)
//    {
//        var partes = base64.Split(',');
//        var mime = partes[0].Replace("data:", "").Split(';')[0].Trim().ToLower();
//        var datoPuro = partes.Length > 1 ? partes[1] : base64;

//        if (mime != "image/png")
//            throw new InvalidOperationException("Solo se permiten imágenes PNG.");

//        var bytes = Convert.FromBase64String(datoPuro);

//        if (!bytes.Take(8).SequenceEqual(FirmaPng))
//            throw new InvalidOperationException("El archivo no es un PNG válido.");

//        var directorio = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", carpeta);
//        Directory.CreateDirectory(directorio);

//        File.WriteAllBytes(Path.Combine(directorio, nombreArchivo), bytes);
//    }
//}
//    //// wwwroot siempre está junto al directorio de ejecución
//    //var wwwroot = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");

//    //// Quitar encabezado data URI si viene  "data:image/png;base64,..."
//    //var datoPuro = base64.Contains(",") ? base64.Split(',')[1] : base64;

//    //// Crear carpeta si no existe
//    //var directorio = Path.Combine(wwwroot, carpeta);
//    //if (!Directory.Exists(directorio))
//    //    Directory.CreateDirectory(directorio);

//    //// Escribir archivo — sobreescribe si ya existe
//    //var rutaAbsoluta = Path.Combine(directorio, $"{nombre}.png");
//    //File.WriteAllBytes(rutaAbsoluta, Convert.FromBase64String(datoPuro));

//    //return $"/{carpeta}/{nombre}.png";

