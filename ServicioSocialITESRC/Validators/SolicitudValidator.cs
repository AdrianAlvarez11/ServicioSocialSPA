using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using FluentValidation;
using ServicioSocialITESRC.Common.Constants;
using ServicioSocialITESRC.Models.DTOs;

namespace ServicioSocialITESRC.Validators
{
    public class SolicitudValidator : AbstractValidator<SolicitudDTO>
    {
        public SolicitudValidator()
        {
            RuleFor(x => x.FechaInicioPrograma)
                .Must(FechasCaptura.EsValida).WithErrorCode(FechasCaptura.CodigoError)
                .WithMessage(_ => MensajesError.Crear("VAL-010", "La fecha de inicio " + FechasCaptura.Mensaje));
            RuleFor(x => x.FechaFinPrograma)
                .Must(FechasCaptura.EsValida).WithErrorCode(FechasCaptura.CodigoError)
                .WithMessage(_ => MensajesError.Crear("VAL-010", "La fecha de terminación " + FechasCaptura.Mensaje));

            When(x => x.IdEstado == (int)EstadosEnum.Estados.EnRevision, () =>
            {
                RuleFor(x => x.Telefono).Matches(@"^\d{10}$")
                    .When(x => !string.IsNullOrEmpty(x.Telefono))
                    .WithErrorCode("VAL-006").WithMessage(MensajesError.Crear("VAL-006"));
                RuleFor(x => x.FechaInicioPrograma).LessThan(x => x.FechaFinPrograma)
                    .When(x => x.FechaInicioPrograma != default && x.FechaFinPrograma != default)
                    .WithErrorCode("VAL-011").WithMessage(MensajesError.Crear("VAL-011"));
                RuleFor(x => x.Sexo).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Sexo"));
                RuleFor(x => x.Domicilio).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Domicilio"))
                    .MaximumLength(250).WithErrorCode("VAL-003").WithMessage(MensajesError.Longitud("Domicilio", 250));
                RuleFor(x => x.Telefono).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Teléfono"));
                RuleFor(x => x.Periodo).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Periodo"));
                RuleFor(x => x.Semestre).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Semestre"));
                RuleFor(x => x.LugarDireccion).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Lugar"));
                RuleFor(x => x.Dependencia).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Dependencia"))
                    .MaximumLength(250).WithErrorCode("VAL-003").WithMessage(MensajesError.Longitud("Dependencia", 250));
                RuleFor(x => x.TitularDependencia).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Titular de la dependencia"));
                RuleFor(x => x.NombrePrograma).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Nombre del programa"))
                    .MaximumLength(200).WithErrorCode("VAL-003").WithMessage(MensajesError.Longitud("Nombre del programa", 200));
                RuleFor(x => x.FechaInicioPrograma).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Fecha de inicio"));
                RuleFor(x => x.FechaFinPrograma).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Fecha de terminación"));
                RuleFor(x => x.ProgramaActividades).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Programa de actividades"));
                RuleFor(x => x.TipoPrograma).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Tipo de programa"))
                    .MaximumLength(250).WithErrorCode("VAL-003").WithMessage(MensajesError.Longitud("Tipo de programa", 250));
            });
        }
    }

    // El rango se calcula al validar; Gestión administrativa mantiene sus fechas sin este límite.
    public static class FechasCaptura
    {
        public const string CodigoError = "VAL-010";
        public static string Mensaje => $"debe estar entre los años {DateTime.Today.Year - 5} y {DateTime.Today.Year + 5}.";
        public static bool EsValida(DateOnly? fecha) => !fecha.HasValue
            || fecha.Value.Year >= DateTime.Today.Year - 5 && fecha.Value.Year <= DateTime.Today.Year + 5;
        public static bool EsValida(string? fecha) => string.IsNullOrWhiteSpace(fecha)
            || DateOnly.TryParseExact(fecha, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture,
                System.Globalization.DateTimeStyles.None, out var valor) && EsValida(valor);
    }
}

namespace ServicioSocialITESRC.Validators
{
    // Catálogo compartido de errores. Los códigos no forman parte de las reglas de negocio.
    public static class MensajesError
    {
        public static bool MostrarCodigos { get; set; } = true;
        public static readonly IReadOnlyDictionary<string, (string Motivo, string Accion)> Catalogo =
            new Dictionary<string, (string, string)>
            {
                ["VAL-001"] = ("Falta un dato obligatorio.", "Completa el campo indicado."),
                ["VAL-002"] = ("El dato no tiene un formato válido.", "Revisa el formato e introdúcelo de nuevo."),
                ["VAL-003"] = ("El texto no tiene la longitud permitida.", "Ajusta la cantidad de caracteres indicada."),
                ["VAL-004"] = ("El valor está fuera del rango permitido.", "Introduce un valor dentro del rango indicado."),
                ["VAL-005"] = ("El número no tiene el incremento permitido.", "Introduce un número entero o respeta el incremento indicado."),
                ["VAL-006"] = ("El teléfono debe tener 10 dígitos.", "Escribe solo números, sin espacios ni guiones."),
                ["VAL-007"] = ("El correo electrónico no tiene un formato válido.", "Escribe una dirección como nombre@dominio.com."),
                ["VAL-008"] = ("El número de control no es válido.", "Usa 8 caracteres, como 221G0321, con una letra de carrera registrada."),
                ["VAL-009"] = ("La fecha no es válida.", "Selecciona una fecha completa en el calendario."),
                ["VAL-010"] = ("La fecha está fuera del periodo permitido.", "Selecciona una fecha dentro de los años indicados."),
                ["VAL-011"] = ("La fecha de inicio debe ser anterior a la fecha de terminación.", "Ajusta una de las fechas; no pueden ser iguales ni estar invertidas."),
                ["VAL-012"] = ("Falta seleccionar una opción.", "Selecciona una de las opciones disponibles."),
                ["ARC-001"] = ("No se seleccionó un archivo o el archivo está vacío.", "Selecciona un archivo con contenido e inténtalo de nuevo."),
                ["ARC-002"] = ("El archivo debe estar en formato PDF.", "Selecciona un archivo con extensión .pdf."),
                ["ARC-003"] = ("La imagen debe estar en formato PNG o JPG.", "Selecciona una imagen .png, .jpg o .jpeg."),
                ["ARC-004"] = ("El archivo supera el tamaño permitido.", "Selecciona un archivo de hasta 10 MB."),
                ["ARC-005"] = ("No se pudo leer o procesar el archivo.", "Vuelve a seleccionarlo; si el problema continúa, utiliza otro archivo."),
                ["DOC-001"] = ("El documento o registro no está disponible.", "Vuelve al listado o expediente y abre un registro disponible."),
                ["DOC-002"] = ("El estado actual no permite realizar esta acción.", "Actualiza la vista y consulta las acciones disponibles."),
                ["DOC-003"] = ("Todavía no se cumplen los requisitos para continuar.", "Completa los requisitos indicados antes de volver a intentarlo."),
                ["DOC-004"] = ("Los datos ya no corresponden al documento seleccionado.", "Vuelve a abrirlo desde el expediente o listado antes de continuar."),
                ["ADM-001"] = ("Ya existe un registro con esos datos.", "Utiliza datos distintos o edita el registro existente."),
                ["SES-001"] = ("La sesión terminó o no se ha iniciado.", "Inicia sesión de nuevo para continuar."),
                ["SES-002"] = ("No tienes permiso para realizar esta acción.", "Accede con la cuenta autorizada para ese trámite."),
                ["RED-001"] = ("No se pudo conectar con el servidor.", "Comprueba tu conexión y vuelve a intentarlo."),
                ["SIS-001"] = ("No fue posible completar la operación.", "Inténtalo de nuevo; si el problema continúa, comunícate con Servicio Social."),
                ["SIS-002"] = ("Falta una configuración necesaria para generar el documento.", "Solicita al administrador que revise el encabezado, el pie de página y la firma.")
            };

        public static string Crear(string codigo, string? motivo = null, string? accion = null)
        {
            var entrada = Catalogo.TryGetValue(codigo, out var dato) ? dato : Catalogo["SIS-001"];
            static string Frase(string valor) => valor.Trim().TrimEnd('.', ' ', ';') + ".";
            var texto=Frase(motivo ?? entrada.Motivo);
            var yaExplicaAccion=accion == null && Regex.IsMatch(texto,
                @"\. (Completa|Escribe|Selecciona|Introduce|Reduce|Ajusta|Vuelve|Actualiza|Abre|Usa|Utiliza|Revisa|Inicia|Accede|Comprueba|Solicita|Corrige|Inténtalo|Comunícate)\b");
            return (MostrarCodigos ? "[" + codigo + "] " : string.Empty)
                + texto + (yaExplicaAccion ? string.Empty : " " + Frase(accion ?? entrada.Accion));
        }
        public static string Obligatorio(string campo) => Crear("VAL-001", $"El campo «{campo}» es obligatorio.");
        public static string Longitud(string campo, int maximo) => Crear("VAL-003",
            $"El campo «{campo}» admite hasta {maximo} caracteres.", $"Reduce el texto a {maximo} caracteres o menos.");

        public static string NombreCampo(string? campo)
        {
            var clave = Regex.Replace(campo ?? "", "[^a-zA-Z]", "").ToLowerInvariant();
            var nombres = new Dictionary<string, string>
            {
                ["nombrecompleto"]="Nombre completo", ["numerocontrol"]="Número de control", ["correo"]="Correo institucional",
                ["sexo"]="Sexo", ["telefono"]="Teléfono", ["domicilio"]="Domicilio", ["idcarrera"]="Carrera", ["carrera"]="Carrera",
                ["periodo"]="Periodo", ["semestre"]="Semestre", ["dependencia"]="Dependencia", ["titulardependencia"]="Titular de la dependencia",
                ["puestotitulardependencia"]="Puesto del titular", ["lugardireccion"]="Lugar", ["nombreprograma"]="Nombre del programa",
                ["programaactividades"]="Programa de actividades", ["tipoprograma"]="Tipo de programa", ["fechainicioprograma"]="Fecha de inicio",
                ["fechafinprograma"]="Fecha de terminación", ["fechainicioperiodo"]="Fecha de inicio del periodo", ["fechafinperiodo"]="Fecha de fin del periodo",
                ["horasreportadas"]="Horas reportadas", ["horas"]="Horas", ["calificacion"]="Calificación", ["numeroreporte"]="Número de reporte",
                ["evaluaciones"]="Evaluaciones", ["archivo"]="Archivo", ["nombrecarrera"]="Nombre de la carrera", ["letracarrera"]="Letra de la carrera",
                ["nombreconstancia"]="Nombre de la constancia", ["nombredocumento"]="Documento", ["clave"]="Clave", ["revision"]="Fecha de revisión"
            };
            return nombres.OrderByDescending(par => par.Key.Length).FirstOrDefault(par => clave.EndsWith(par.Key, StringComparison.Ordinal)).Value ?? "Dato";
        }

        public static string Normalizar(string? original, string? campo = null, int? estado = null)
        {
            var mensaje = (original ?? "").Trim();
            if (mensaje.Length == 0) return Crear(estado switch
            {
                400 => "VAL-002", 401 => "SES-001", 403 => "SES-002", 404 => "DOC-001", 409 => "DOC-004", 413 => "ARC-004", _ => "SIS-001"
            });
            if (!MostrarCodigos && Regex.IsMatch(mensaje, @"\. (Completa|Escribe|Selecciona|Introduce|Reduce|Ajusta|Vuelve|Actualiza|Abre|Usa|Utiliza|Revisa|Inicia|Accede|Comprueba|Solicita|Corrige|Inténtalo|Comunícate)\b"))
                return Regex.Replace(mensaje, @"^\[[A-Z]{3}-\d{3}\]\s*", "");
            if (mensaje.Contains('|')) return string.Join(" | ", mensaje.Split('|', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Select(x => Normalizar(x, campo, estado)));
            var prefijo = Regex.Match(mensaje, @"^\[([A-Z]{3}-\d{3})\]\s*");
            if (prefijo.Success && Catalogo.ContainsKey(prefijo.Groups[1].Value))
                return MostrarCodigos ? mensaje : mensaje[prefijo.Length..];
            var texto = mensaje.ToLowerInvariant().Normalize(System.Text.NormalizationForm.FormD);
            texto = Regex.Replace(texto, @"\p{Mn}", "");
            bool Contiene(params string[] partes) => partes.Any(texto.Contains);
            string? codigo = null;
            var conservar = true;
            if (estado == 401 && (mensaje.Length == 0 || Contiene("unauthorized", "sesion", "session"))) { codigo="SES-001"; conservar=false; }
            else if (Contiene("failed to fetch", "networkerror", "network error", "error de red", "error al conectar", "conectar con el servidor")) { codigo="RED-001"; conservar=false; }
            else if (Contiene("system.", "microsoft.", "exception", "stack trace", "sql", "data too long", "duplicate entry", "unauthorizedaccessexception", "<html", "<!doctype")) { codigo="SIS-001"; conservar=false; }
            else if (Contiene("encabezado", "pie de pagina", "firma digital") && Contiene("no se", "falta", "no tiene", "no fue")) codigo="SIS-002";
            else if ((estado == 403 && string.IsNullOrWhiteSpace(mensaje)) || Contiene("no tienes permiso", "no tienes acceso", "no pertenece al alumno")) { codigo="SES-002"; conservar=false; }
            else if (Contiene("letra de control debe ser una sola letra"))
                return Crear("VAL-002", mensaje, "Introduce una sola letra, como G.");
            else if (Contiene("las correcciones", "se guardan solo en este dispositivo"))
                return Crear("DOC-002", mensaje, "Realiza la corrección en este dispositivo y envía el documento cuando esté listo.");
            else if (Contiene("fechas incoherentes", "fecha de inicio es posterior", "fecha de inicio debe ser anterior", "no pueden ser iguales")) { codigo="VAL-011"; conservar=false; }
            else if (Contiene("fecha") && Contiene("entre los anos", "fuera del rango", "fuera del periodo")) codigo="VAL-010";
            else if (Contiene("10 digitos", "telefono debe")) { codigo="VAL-006"; conservar=false; }
            else if (Contiene("numero de control") && Contiene("valido", "formato", "usa un", "8 caracteres")) codigo="VAL-008";
            else if ((Contiene("correo", "email") && Contiene("valido", "formato")) || Contiene("email address", "e-mail address")) { codigo="VAL-007"; conservar=false; }
            else if (Contiene("hasta 10 mb", "excede", "tamano maximo", "supera el tamano", "request body too large", "multipart body length")) { codigo="ARC-004"; conservar=false; }
            else if (Contiene("png", "jpg", "jpeg")) { codigo="ARC-003"; conservar=false; }
            else if (Contiene("archivo debe ser un pdf", "archivo pdf valido", "selecciona un pdf", "pdf valido")) { codigo="ARC-002"; conservar=false; }
            else if (Contiene("ningun archivo", "selecciona un archivo", "archivo es invalido", "selecciona el archivo")) { codigo="ARC-001"; conservar=false; }
            else if (Contiene("procesar la imagen", "leer el archivo", "el servidor no devolvio un archivo pdf")) { codigo="ARC-005"; conservar=false; }
            else if (Contiene("must not be empty", "is required", "no debe estar vacio", "es obligatorio", "es requerida", "es requerido", "ingresa el motivo", "observaciones para rechazar", "no se recibieron los datos", "faltan datos para generar"))
            {
                if (string.IsNullOrWhiteSpace(campo))
                {
                    var propiedad = Regex.Match(mensaje, "['\"]([^'\"]+)['\"]");
                    if (propiedad.Success) campo = propiedad.Groups[1].Value;
                }
                return campo != null ? Obligatorio(NombreCampo(campo)) : Crear("VAL-001", Contiene("must not", "is required") ? null : mensaje);
            }
            else if (Contiene("must be between"))
            {
                var limites=Regex.Match(mensaje, @"between (.+?) and ([^.]+)", RegexOptions.IgnoreCase);
                return Crear("VAL-004", $"El valor de «{NombreCampo(campo)}» está fuera del rango permitido.",
                    limites.Success ? $"Introduce un valor entre {limites.Groups[1].Value} y {limites.Groups[2].Value}." : null);
            }
            else if (Contiene("caracteres", "length of", "maximum length", "minimum length")) { codigo="VAL-003"; conservar=!Contiene("length"); }
            else if (Contiene("entero", "incremento")) codigo="VAL-005";
            else if (Contiene("entre 0 y 4", "mayores a cero", "mayores que cero", "mayor a 500", "mayores a 500", "rango permitido", "entre 1 y 500", "de 0 a 4", "maximo 500")) codigo="VAL-004";
            else if (Contiene("the value", "not valid", "could not be converted", "json", "formato", "no es valido", "no son validos", "no se envio correctamente", "reporte invalido")) { codigo="VAL-002"; conservar=!Contiene("the value", "not valid", "json", "converted"); }
            else if (Contiene("fecha") && Contiene("valida", "selecciona")) codigo="VAL-009";
            else if (Contiene("selecciona una", "valoracion", "evaluaciones son requeridas")) codigo="VAL-012";
            else if (Contiene("ya existe", "ya esta asignada", "ya esta activa", "ya se encuentra registrado")) codigo="ADM-001";
            else if (Contiene("no encontrado", "no encontrada", "no existe", "no se encontro", "no disponible", "no pudimos recuperar")) codigo="DOC-001";
            else if (Contiene("cambio", "no corresponde", "vuelve a abrir", "otra sesion", "continuacion")) codigo="DOC-004";
            else if (Contiene("no puede ser modificad", "no permite", "solo se pueden", "solo se puede", "no se pueden", "ya tienes una carta", "ya esta cancelado", "solo puede guardarse", "no puede cancelarse")) codigo="DOC-002";
            else if (Contiene("debes", "deben", "debe estar aprobada", "no tienes un tramite", "no tienes permitido", "todavia", "antes de", "al menos", "requisito", "aun no", "solo esta disponible para tramites liberados")) codigo="DOC-003";
            if (codigo == null) return Crear("SIS-001");
            return Crear(codigo, conservar && mensaje.Length > 0 ? mensaje : null);
        }

        public static IActionResult ModeloInvalido(ActionContext context)
        {
            var errores = context.ModelState.Where(x => x.Value?.Errors.Count > 0)
                .ToDictionary(x => x.Key, x => x.Value!.Errors.Select(error =>
                    Normalizar(string.IsNullOrWhiteSpace(error.ErrorMessage) ? "El dato no tiene un formato válido." : error.ErrorMessage, x.Key)).Distinct().ToArray());
            return new BadRequestObjectResult(new ValidationProblemDetails(errores)
            {
                Status=400, Title=Crear("VAL-002", "No se pudieron validar los datos enviados.", "Corrige los campos indicados y vuelve a intentarlo.")
            });
        }

        public static JsonNode? PrepararRespuesta(JsonNode? nodo, int estado, bool esMensaje = false)
        {
            if (nodo is JsonObject objeto)
            {
                foreach (var par in objeto.ToList())
                {
                    var clave = par.Key.ToLowerInvariant();
                    if (clave is "traceid" or "type" or "instance" or "campo" or "propertyname" or "errorcode" or "codigo") continue;
                    objeto[par.Key] = PrepararRespuesta(par.Value?.DeepClone(), estado,
                        esMensaje || clave is "message" or "mensaje" or "error" or "errores" or "errors" or "detail" or "title" or "errormessage");
                }
            }
            else if (nodo is JsonArray lista)
            {
                for (var i=0; i<lista.Count; i++) lista[i]=PrepararRespuesta(lista[i]?.DeepClone(), estado, esMensaje);
            }
            else if (esMensaje && nodo is JsonValue valor && valor.TryGetValue<string>(out var mensaje))
                return JsonValue.Create(Normalizar(mensaje, estado:estado));
            return nodo;
        }
    }

    // Conserva la estructura de las respuestas existentes; solo normaliza textos de error.
    public sealed class MensajesErrorFiltro : IAlwaysRunResultFilter
    {
        public void OnResultExecuting(ResultExecutingContext context)
        {
            if (context.Result is not ObjectResult resultado || resultado.StatusCode is not >= 400) return;
            if (resultado.Value is string mensaje)
                resultado.Value=MensajesError.Normalizar(mensaje, estado:resultado.StatusCode);
            else if (resultado.Value != null)
            {
                var nodo=JsonSerializer.SerializeToNode(resultado.Value, new JsonSerializerOptions(JsonSerializerDefaults.Web));
                resultado.Value=MensajesError.PrepararRespuesta(nodo, resultado.StatusCode.Value, nodo is JsonArray);
                resultado.DeclaredType=null;
            }
        }
        public void OnResultExecuted(ResultExecutedContext context) { }
    }
}
