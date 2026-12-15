using FluentValidation;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.Identity.Web;
using ServicioSocialITESRC.Common.Constants;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;
using ServicioSocialITESRC.Repositories;
using ServicioSocialITESRC.Services;
using ServicioSocialITESRC.Validators;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

var devTunnelHost = builder.Configuration["DevTunnel:AllowedHost"];
var useDevTunnel = builder.Environment.IsDevelopment() && !string.IsNullOrWhiteSpace(devTunnelHost);
if (useDevTunnel)
{
    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        // El agente local del túnel conserva el dominio y protocolo originales.
        // Se mantienen los proxies de loopback de confianza y el límite de un salto.
        options.ForwardedHeaders = ForwardedHeaders.XForwardedHost | ForwardedHeaders.XForwardedProto;
        options.AllowedHosts.Add(devTunnelHost!);
    });
}

// Límite de 10 MB para Kestrel
builder.WebHost.ConfigureKestrel(serverOptions =>
{
    serverOptions.Limits.MaxRequestBodySize = 10 * 1024 * 1024;
});

// Límite de 10 MB para peticiones Multipart (como carga de archivos en forms)
builder.Services.Configure<Microsoft.AspNetCore.Http.Features.FormOptions>(options =>
{
    options.MultipartBodyLengthLimit = 10 * 1024 * 1024;
});

builder.Services.AddAuthentication(options =>
{
    options.DefaultScheme = CookieAuthenticationDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = OpenIdConnectDefaults.AuthenticationScheme;
})
.AddCookie(options=>
{
    // Cookie persistente; el inicio de sesión se renueva con actividad,
    // pero la validación de abajo impone un límite total de 90 días.
    options.ExpireTimeSpan = TimeSpan.FromDays(AuthSessionConstants.IdleTimeoutDays);

    options.SlidingExpiration = true;
    options.Cookie.HttpOnly = true;
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
        ? CookieSecurePolicy.SameAsRequest
        : CookieSecurePolicy.Always;
    options.Cookie.SameSite = SameSiteMode.Lax;
    options.Events.OnRedirectToAccessDenied = context =>
    {
        if (context.Request.Path.StartsWithSegments("/api"))
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
        else
            context.Response.Redirect(context.RedirectUri);
        return Task.CompletedTask;
    };
    options.Events.OnValidatePrincipal = async context =>
    {
        var now = DateTimeOffset.UtcNow;
        var identity = context.Principal?.Identity as System.Security.Claims.ClaimsIdentity;
        var startedAtValue = context.Principal?.FindFirst(AuthSessionConstants.SessionStartedClaim)?.Value;

        // Establece el inicio de sesión a las sesiones existentes que aún no
        // tenían este claim, y lo conserva durante las renovaciones posteriores.
        if (identity != null && string.IsNullOrWhiteSpace(startedAtValue))
        {
            identity.AddClaim(new System.Security.Claims.Claim(
                AuthSessionConstants.SessionStartedClaim,
                now.ToString("O", System.Globalization.CultureInfo.InvariantCulture)));
            context.Properties.IsPersistent = true;
            context.Properties.ExpiresUtc = now.AddDays(AuthSessionConstants.IdleTimeoutDays);
            context.ShouldRenew = true;
            return;
        }

        var validStart = DateTimeOffset.TryParse(
            startedAtValue,
            System.Globalization.CultureInfo.InvariantCulture,
            System.Globalization.DateTimeStyles.RoundtripKind,
            out var startedAt);

        if (!validStart || startedAt > now || now - startedAt >= TimeSpan.FromDays(AuthSessionConstants.AbsoluteTimeoutDays))
        {
            context.RejectPrincipal();
            await context.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        }
    };
})
.AddOpenIdConnect(options =>
{
    options.ClientId = builder.Configuration["AzureAd:ClientId"];
    options.ClientSecret = builder.Configuration["AzureAd:ClientSecret"];
    options.Authority = $"https://login.microsoftonline.com/{builder.Configuration["AzureAd:TenantId"]}";
    options.ResponseType = "code";  // Authorization Code Flow
    options.SaveTokens = true;      // Guarda access + id tokens
    options.Scope.Add("User.Read");  // Lo mínimo para leer info del usuario
    options.CallbackPath = builder.Configuration["AzureAd:CallbackPath"]; // MS redirige aquí  // Redirige aquí después del login
    options.Events.OnRedirectToIdentityProvider = context =>
    {
        // Una consulta de la SPA recibe 401; solo el acceso explícito inicia OAuth.
        var request = context.HttpContext.Request;
        var interactiveLogin = string.Equals(request.Path.Value,
            "/api/auth/login-microsoft", StringComparison.OrdinalIgnoreCase);
        if (request.Path.StartsWithSegments("/api") && !interactiveLogin)
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            context.HandleResponse();
        }
        return Task.CompletedTask;
    };
});

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("AdminPolicy", policy => policy.RequireRole("Admin"));
    options.AddPolicy("AlumnoPolicy", policy => policy.RequireRole("Alumno"));
});

// Mensajes de validación en español, incluso para errores automáticos de binding.
ValidatorOptions.Global.LanguageManager.Culture = System.Globalization.CultureInfo.GetCultureInfo("es");
builder.Services.AddControllers(options =>
{
    options.Filters.Add<MensajesErrorFiltro>();
    var mensajes=options.ModelBindingMessageProvider;
    mensajes.SetAttemptedValueIsInvalidAccessor((valor,campo) => MensajesError.Crear("VAL-002", $"El campo «{MensajesError.NombreCampo(campo)}» no tiene un formato válido."));
    mensajes.SetUnknownValueIsInvalidAccessor(campo => MensajesError.Crear("VAL-002", $"El campo «{MensajesError.NombreCampo(campo)}» no tiene un formato válido."));
    mensajes.SetNonPropertyAttemptedValueIsInvalidAccessor(valor => MensajesError.Crear("VAL-002"));
    mensajes.SetNonPropertyUnknownValueIsInvalidAccessor(() => MensajesError.Crear("VAL-002"));
    mensajes.SetValueIsInvalidAccessor(valor => MensajesError.Crear("VAL-002"));
    mensajes.SetValueMustNotBeNullAccessor(valor => MensajesError.Crear("VAL-001"));
    mensajes.SetValueMustBeANumberAccessor(campo => MensajesError.Crear("VAL-002", $"El campo «{MensajesError.NombreCampo(campo)}» debe contener un número.", "Introduce solo el valor numérico solicitado."));
    mensajes.SetNonPropertyValueMustBeANumberAccessor(() => MensajesError.Crear("VAL-002", "Se esperaba un número.", "Introduce solo el valor numérico solicitado."));
    mensajes.SetMissingBindRequiredValueAccessor(campo => MensajesError.Obligatorio(MensajesError.NombreCampo(campo)));
    mensajes.SetMissingKeyOrValueAccessor(() => MensajesError.Crear("VAL-001"));
    mensajes.SetMissingRequestBodyRequiredValueAccessor(() => MensajesError.Crear("VAL-001", "No se recibieron los datos del formulario.", "Completa el formulario y vuelve a enviarlo."));
}).ConfigureApiBehaviorOptions(options => options.InvalidModelStateResponseFactory = MensajesError.ModeloInvalido);

var cs = builder.Configuration.GetConnectionString("LocalConnection");
builder.Services.AddDbContext<ServicioSocialContext>(x =>
{
    x.UseMySql(cs, ServerVersion.AutoDetect(cs));
});

builder.Services.AddScoped(typeof(Repository<>), typeof(Repository<>));
builder.Services.AddScoped<AlumnoService>();
builder.Services.AddScoped<AdminService>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<ConfiguracionAdminService>();
builder.Services.AddScoped<TramiteService>();
builder.Services.AddScoped<ConstanciasService>();
builder.Services.AddScoped<CartaPresentacionService>();
builder.Services.AddScoped<CartaCompromisoService>();
builder.Services.AddScoped<CartaTerminacionService>();
builder.Services.AddScoped<ConstanciaTerminacionService>();
builder.Services.AddScoped<ReportesBimestralesService>();
builder.Services.AddScoped<NotificacionService>();
builder.Services.AddScoped<NotificacionPushService>();
builder.Services.AddSingleton<NotificacionPushQueue>();
builder.Services.AddSingleton<INotificacionPushQueue>(services =>
    services.GetRequiredService<NotificacionPushQueue>());
builder.Services.AddHostedService<NotificacionPushWorker>();
builder.Services.AddScoped<IValidator<SolicitudDTO>, SolicitudValidator>();
builder.Services.AddScoped<IValidator<ReporteBimestralDTO>, ReporteBimestralValidator>();
builder.Services.AddScoped<IValidator<PiePaginaDto>, PiePaginaValidator>();
builder.Services.AddAutoMapper(x => { }, typeof(Program).Assembly);

//builder.Services.AddValidatorsFromAssemblyContaining(typeof(Program));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ServicioSocialContext>();
    var pendientes = db.Database.GetPendingMigrations().Any();

    if (pendientes)
    {
        db.Database.Migrate();
    }
    var servicePreparador = scope.ServiceProvider.GetRequiredService<AlumnoService>();
  
    servicePreparador.PrepararTablaCarreras();
    servicePreparador.PrepararTablaEstados();
    servicePreparador.PrepararTablaTiposPrograma();
}



if (useDevTunnel)
{
    app.UseForwardedHeaders();
}

app.UseHttpsRedirection();
app.UseDefaultFiles();

app.UseRouting();

app.UseAuthentication();

// Las páginas de cada rol se validan antes de servir su HTML estático.
app.Use(async (context, next) =>
{
    var path = context.Request.Path.Value;
    var alumnoPage = string.Equals(path, "/html/alumno.html", StringComparison.OrdinalIgnoreCase);
    var adminPage = string.Equals(path, "/html/admin.html", StringComparison.OrdinalIgnoreCase);
    if (alumnoPage || adminPage)
    {
        var expectedRole = alumnoPage ? "Alumno" : "Admin";
        if (context.User.Identity?.IsAuthenticated != true || !context.User.IsInRole(expectedRole))
        {
            var destination = context.User.Identity?.IsAuthenticated == true && context.User.IsInRole("Admin")
                ? "/html/Admin.html"
                : context.User.Identity?.IsAuthenticated == true && context.User.IsInRole("Alumno")
                    ? "/html/Alumno.html" : "/html/Login.html";
            context.Response.Headers.CacheControl = "no-store";
            context.Response.Redirect(destination);
            return;
        }
    }
    await next();
});

app.UseAuthorization();

// La carpeta de cartas no debe permitir saltarse la autorizacion usando una URL directa.
app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/CartaCompromiso", StringComparison.OrdinalIgnoreCase, out var remaining))
    {
        context.Response.Headers.CacheControl = "no-store";
        if (context.User.Identity?.IsAuthenticated != true)
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            await context.Response.WriteAsync("Inicia sesión para descargar la carta compromiso.");
            return;
        }
        if (!context.User.IsInRole("Admin"))
        {
            if (!context.User.IsInRole("Alumno")
                || !int.TryParse(context.User.FindFirst("UserId")?.Value, out var idAlumno) || idAlumno <= 0)
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                return;
            }
            var file = Path.GetFileName(remaining.Value ?? string.Empty);
            var example = string.Equals(file, "CartaCompromisoEjemplo.pdf", StringComparison.OrdinalIgnoreCase);
            var signed = file.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase)
                && int.TryParse(Path.GetFileNameWithoutExtension(file), out var parsedId) && parsedId > 0;
            if ((!example && !signed) || !string.Equals(remaining.Value, "/" + file, StringComparison.Ordinal))
            {
                context.Response.StatusCode = StatusCodes.Status404NotFound;
                return;
            }
            int? idTramite = example ? null : int.Parse(Path.GetFileNameWithoutExtension(file));
            try
            {
                context.RequestServices.GetRequiredService<CartaCompromisoService>()
                    .ValidarDescargaCartaCompromiso(idAlumno, idTramite);
            }
            catch (UnauthorizedAccessException ex)
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                await context.Response.WriteAsync(ex.Message);
                return;
            }
        }
    }
    await next();
});

// Los documentos almacenados también comprueban el rol y el propietario del trámite.
app.Use(async (context, next) =>
{
    string? carpeta = null;
    PathString archivo = default;
    foreach (var nombre in new[] { "CartaPresentacion", "CartaTerminacion", "ReporteBimestral" })
    {
        if (context.Request.Path.StartsWithSegments("/" + nombre, StringComparison.OrdinalIgnoreCase, out archivo))
        {
            carpeta = nombre;
            break;
        }
    }
    if (carpeta != null)
    {
        context.Response.Headers.CacheControl = "no-store";
        if (context.User.Identity?.IsAuthenticated != true)
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            await context.Response.WriteAsync("Inicia sesión para descargar el documento.");
            return;
        }
        if (!context.User.IsInRole("Admin"))
        {
            if (!context.User.IsInRole("Alumno")
                || !int.TryParse(context.User.FindFirst("UserId")?.Value, out var idAlumno) || idAlumno <= 0)
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                return;
            }
            // El ejemplo es una plantilla sin datos personales, disponible con sesión de alumno.
            var esEjemplo = carpeta == "CartaTerminacion"
                && string.Equals(archivo.Value, "/CartaTerminacionEjemplo.pdf", StringComparison.OrdinalIgnoreCase);
            if (!esEjemplo)
            {
                var partes = (archivo.Value ?? string.Empty).Split('/');
                var esReporte = carpeta == "ReporteBimestral";
                var nombrePdf = partes.LastOrDefault() ?? string.Empty;
                var idTexto = esReporte && partes.Length == 3 ? partes[1] : Path.GetFileNameWithoutExtension(nombrePdf);
                var numeroReporte = 0;
                var idTramite = 0;
                var rutaValida = partes.Length == (esReporte ? 3 : 2) && partes[0] == string.Empty
                    && nombrePdf.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase)
                    && int.TryParse(idTexto, out idTramite) && idTramite > 0;
                if (esReporte)
                    rutaValida = rutaValida && int.TryParse(Path.GetFileNameWithoutExtension(nombrePdf), out numeroReporte) && numeroReporte > 0;
                if (!rutaValida)
                {
                    context.Response.StatusCode = StatusCodes.Status404NotFound;
                    return;
                }
                // No se excluyen los trámites históricos: el alumno conserva acceso a sus documentos.
                var tramites = context.RequestServices.GetRequiredService<Repository<Tramite>>();
                var perteneceAlAlumno = tramites.Query().Any(t => t.Id == idTramite && t.IdAlumno == idAlumno);
                if (!perteneceAlAlumno)
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    return;
                }
                var existeDocumento = carpeta switch
                {
                    "CartaPresentacion" => context.RequestServices.GetRequiredService<Repository<Cartapresentacion>>()
                        .Query().Any(c => c.IdTramite == idTramite),
                    "CartaTerminacion" => context.RequestServices.GetRequiredService<Repository<Cartaterminacion>>()
                        .Query().Any(c => c.IdTramite == idTramite),
                    _ => context.RequestServices.GetRequiredService<Repository<Reporte>>()
                        .Query().Any(r => r.IdTramite == idTramite && r.NumeroReporte == numeroReporte)
                };
                if (!existeDocumento)
                {
                    context.Response.StatusCode = StatusCodes.Status404NotFound;
                    return;
                }
            }
        }
    }
    await next();
});

app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = context =>
    {
        if (context.File.Name.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
        {
            context.Context.Response.Headers.ContentDisposition =
                new Microsoft.Net.Http.Headers.ContentDispositionHeaderValue("attachment")
                { FileNameStar = context.File.Name }.ToString();
        }
    }
});

app.MapControllers();

// La raíz sirve como punto de entrada para abrir la aplicación y para el PWA.
app.MapGet("/", () => Results.Redirect("/html/Login.html"));

app.Run();
