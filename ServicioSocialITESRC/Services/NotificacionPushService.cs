using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;
using ServicioSocialITESRC.Repositories;
using WebPush;

namespace ServicioSocialITESRC.Services;

public sealed class NotificacionPushService
{
    private readonly Repository<DispositivoNotificacion> dispositivoRepo;
    private readonly ILogger<NotificacionPushService> logger;
    private readonly IConfiguration configuration;

    public NotificacionPushService(
        Repository<DispositivoNotificacion> dispositivoRepo,
        ILogger<NotificacionPushService> logger,
        IConfiguration configuration)
    {
        this.dispositivoRepo = dispositivoRepo;
        this.logger = logger;
        this.configuration = configuration;
    }

    public string ObtenerClavePublica() => configuration["WEBPUSH_VAPID_PUBLIC_KEY"] ?? "";

    public void RegistrarSuscripcion(int idAlumno, WebPushSubscriptionDTO dto)
    {
        if (!Uri.TryCreate(dto.Endpoint, UriKind.Absolute, out var endpoint)
            || endpoint.Scheme != Uri.UriSchemeHttps)
        {
            throw new ArgumentException("El endpoint de Web Push debe ser una URL HTTPS válida.", nameof(dto));
        }

        var ahora = DateTime.UtcNow;
        var endpointHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(dto.Endpoint)));
        var dispositivo = dispositivoRepo.Query().FirstOrDefault(d => d.EndpointHash == endpointHash);
        if (dispositivo == null)
        {
            dispositivoRepo.Insert(new DispositivoNotificacion
            {
                IdAlumno = idAlumno,
                Endpoint = dto.Endpoint,
                EndpointHash = endpointHash,
                P256dh = dto.P256dh,
                Auth = dto.Auth,
                Plataforma = "web",
                Activo = true,
                FechaRegistro = ahora,
                FechaUltimaActividad = ahora
            });
            return;
        }

        // Una suscripción del navegador se asocia a la cuenta que acaba de autenticarse.
        dispositivo.IdAlumno = idAlumno;
        dispositivo.Endpoint = dto.Endpoint;
        dispositivo.EndpointHash = endpointHash;
        dispositivo.P256dh = dto.P256dh;
        dispositivo.Auth = dto.Auth;
        dispositivo.Activo = true;
        dispositivo.FechaUltimaActividad = ahora;
        dispositivoRepo.Update(dispositivo);
    }

    public void DesactivarSuscripcion(int idAlumno, string endpoint)
    {
        var dispositivo = dispositivoRepo.Query()
            .FirstOrDefault(d => d.IdAlumno == idAlumno && d.Endpoint == endpoint);
        if (dispositivo == null) return;

        dispositivoRepo.Delete(dispositivo.Id);
    }

    public async Task<ResultadoPruebaPushDTO> EnviarPruebaAsync(
        int idAlumno,
        CancellationToken cancellationToken)
    {
        var resultado = new ResultadoPruebaPushDTO();
        if (!IntentarObtenerVapid(out var vapid))
        {
            resultado.Mensaje = "Faltan las variables WEBPUSH_VAPID_PUBLIC_KEY, WEBPUSH_VAPID_PRIVATE_KEY o WEBPUSH_VAPID_SUBJECT en el entorno del servidor.";
            return resultado;
        }

        resultado.Configurado = true;
        var dispositivos = dispositivoRepo.Query()
            .Where(d => d.IdAlumno == idAlumno && d.Activo)
            .ToList();
        resultado.DispositivosActivos = dispositivos.Count;
        if (dispositivos.Count == 0)
        {
            resultado.Mensaje = "No hay suscripciones activas. Activa las notificaciones en este dispositivo e inténtalo de nuevo.";
            return resultado;
        }

        foreach (var dispositivo in dispositivos)
        {
            cancellationToken.ThrowIfCancellationRequested();
            try
            {
                await EnviarAlDispositivoAsync(
                    dispositivo,
                    "Notificación de prueba",
                    "La aplicación pudo enviar una notificación Web Push a este dispositivo.",
                    "/html/Alumno.html?destino=expediente",
                    vapid,
                    cancellationToken);
                resultado.Enviados++;
            }
            catch (Exception ex)
            {
                resultado.Fallidos++;
                logger.LogWarning(ex, "Falló la prueba Web Push para el alumno {IdAlumno}.", idAlumno);
            }
        }

        resultado.Mensaje = resultado.Enviados > 0
            ? $"El servidor envió {resultado.Enviados} notificación(es) al servicio push del navegador."
            : "No se pudo entregar la prueba. Revisa el log del servidor y la configuración VAPID.";
        return resultado;
    }

    public async Task EnviarAsync(NotificacionPushPendiente pendiente, CancellationToken cancellationToken)
    {
        if (!IntentarObtenerVapid(out var vapid))
        {
            logger.LogWarning("Web Push no está configurado; se omitió el envío al alumno {IdAlumno}.", pendiente.IdAlumno);
            return;
        }

        var dispositivos = dispositivoRepo.Query()
            .Where(d => d.IdAlumno == pendiente.IdAlumno && d.Activo)
            .ToList();

        foreach (var dispositivo in dispositivos)
        {
            cancellationToken.ThrowIfCancellationRequested();
            try
            {
                await EnviarAlDispositivoAsync(
                    dispositivo,
                    pendiente.Titulo,
                    pendiente.Contenido,
                    pendiente.UrlDestino,
                    vapid,
                    cancellationToken);
            }
            catch (WebPushException ex) when (ex.StatusCode is HttpStatusCode.Gone or HttpStatusCode.NotFound)
            {
                logger.LogInformation("Se elimina una suscripción Web Push vencida para el dispositivo {IdDispositivo}.", dispositivo.Id);
                dispositivoRepo.Delete(dispositivo.Id);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Falló Web Push para el dispositivo {IdDispositivo} del alumno {IdAlumno}.", dispositivo.Id, pendiente.IdAlumno);
            }
        }
    }

    private async Task EnviarAlDispositivoAsync(
        DispositivoNotificacion dispositivo,
        string titulo,
        string contenido,
        string url,
        VapidDetails vapid,
        CancellationToken cancellationToken)
    {
        var subscription = new PushSubscription(dispositivo.Endpoint, dispositivo.P256dh, dispositivo.Auth);
        var payload = JsonSerializer.Serialize(new { title = titulo, body = contenido, url });
        var client = new WebPushClient();
        await client.SendNotificationAsync(subscription, payload, vapid, cancellationToken);
        dispositivo.FechaUltimaActividad = DateTime.UtcNow;
        dispositivoRepo.Update(dispositivo);
    }

    private bool IntentarObtenerVapid(out VapidDetails vapid)
    {
        var publicKey = configuration["WEBPUSH_VAPID_PUBLIC_KEY"];
        var privateKey = configuration["WEBPUSH_VAPID_PRIVATE_KEY"];
        var subject = configuration["WEBPUSH_VAPID_SUBJECT"];
        if (string.IsNullOrWhiteSpace(publicKey)
            || string.IsNullOrWhiteSpace(privateKey)
            || string.IsNullOrWhiteSpace(subject))
        {
            vapid = null!;
            return false;
        }

        vapid = new VapidDetails(subject, publicKey, privateKey);
        return true;
    }
}
