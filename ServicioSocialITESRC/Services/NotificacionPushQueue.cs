using System.Threading.Channels;

namespace ServicioSocialITESRC.Services;

public sealed record NotificacionPushPendiente(
    int IdAlumno,
    string Titulo,
    string Contenido,
    string UrlDestino);

public interface INotificacionPushQueue
{
    void Encolar(NotificacionPushPendiente notificacion);
    IAsyncEnumerable<NotificacionPushPendiente> LeerTodasAsync(CancellationToken cancellationToken);
}

public sealed class NotificacionPushQueue : INotificacionPushQueue
{
    private readonly Channel<NotificacionPushPendiente> channel =
        Channel.CreateUnbounded<NotificacionPushPendiente>(new UnboundedChannelOptions
        {
            SingleReader = true,
            SingleWriter = false
        });

    public void Encolar(NotificacionPushPendiente notificacion)
    {
        if (!channel.Writer.TryWrite(notificacion))
            throw new InvalidOperationException("No se pudo encolar la notificación push.");
    }

    public IAsyncEnumerable<NotificacionPushPendiente> LeerTodasAsync(CancellationToken cancellationToken) =>
        channel.Reader.ReadAllAsync(cancellationToken);
}
