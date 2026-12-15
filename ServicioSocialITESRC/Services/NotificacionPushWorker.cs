namespace ServicioSocialITESRC.Services;

public sealed class NotificacionPushWorker : BackgroundService
{
    private readonly INotificacionPushQueue queue;
    private readonly IServiceScopeFactory scopeFactory;
    private readonly ILogger<NotificacionPushWorker> logger;

    public NotificacionPushWorker(
        INotificacionPushQueue queue,
        IServiceScopeFactory scopeFactory,
        ILogger<NotificacionPushWorker> logger)
    {
        this.queue = queue;
        this.scopeFactory = scopeFactory;
        this.logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var pendiente in queue.LeerTodasAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                var pushService = scope.ServiceProvider.GetRequiredService<NotificacionPushService>();
                await pushService.EnviarAsync(pendiente, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex,
                    "No se pudo enviar la notificación push al alumno {IdAlumno}.",
                    pendiente.IdAlumno);
            }
        }
    }
}
