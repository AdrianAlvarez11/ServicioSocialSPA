using ServicioSocialITESRC.Common.Constants;
using ServicioSocialITESRC.Services;

namespace ServicioSocialITESRC.Services;

public class NotificacionService
{
    private readonly INotificacionPushQueue pushQueue;

    public NotificacionService(INotificacionPushQueue pushQueue)
    {
        this.pushQueue = pushQueue;
    }

    public void Crear(
        int idAlumno,
        TipoNotificacion tipo,
        string titulo,
        string contenido,
        string entidadTipo,
        int entidadId,
        int? idTramite = null)
    {
        pushQueue.Encolar(new NotificacionPushPendiente(
            idAlumno,
            titulo,
            contenido,
            CrearUrlDestino(tipo, entidadTipo, entidadId, idTramite)));
    }

    public void CrearResultadoDocumento(
        int idAlumno,
        int idTramite,
        string entidadTipo,
        int entidadId,
        string nombreDocumento,
        TipoNotificacion tipoAprobado,
        TipoNotificacion tipoRechazado,
        bool aprobado,
        string? motivoRechazo = null)
    {
        var contenido = aprobado
            ? $"Tu {nombreDocumento} fue aprobado."
            : $"Tu {nombreDocumento} fue rechazado. Motivo: {motivoRechazo}";

        Crear(
            idAlumno,
            aprobado ? tipoAprobado : tipoRechazado,
            aprobado ? $"{nombreDocumento} aprobado" : $"{nombreDocumento} rechazado",
            contenido,
            entidadTipo,
            entidadId,
            idTramite);
    }

    public void CrearNuevaConstancia(int idAlumno, int idConstancia, string nombreDocumento) =>
        pushQueue.Encolar(new NotificacionPushPendiente(
            idAlumno,
            "Nueva constancia disponible",
            $"Se agregó la constancia «{nombreDocumento}» a tu expediente.",
            $"/html/Alumno.html?destino=constancias_alumno&entidadId={idConstancia}"));

    public void CrearTramiteLiberado(int idAlumno, int idTramite) =>
        pushQueue.Encolar(new NotificacionPushPendiente(
            idAlumno,
            "Trámite liberado",
            "Tu trámite de servicio social fue liberado correctamente.",
            "/html/Alumno.html?destino=expediente"));

    public void CrearTramiteCancelado(int idAlumno, int idTramite) =>
        pushQueue.Encolar(new NotificacionPushPendiente(
            idAlumno,
            "Trámite cancelado",
            "Tu trámite de servicio social fue cancelado.",
            $"/html/Alumno.html?destino=tramite_cancelado&idTramite={idTramite}"));

    private static string CrearUrlDestino(TipoNotificacion tipo, string entidadTipo, int entidadId, int? idTramite)
    {
        var destino = tipo switch
        {
            TipoNotificacion.SolicitudAprobada or TipoNotificacion.SolicitudRechazada => "solicitud",
            TipoNotificacion.CartaCompromisoAprobada or TipoNotificacion.CartaCompromisoRechazada => "carta_compromiso",
            TipoNotificacion.CartaPresentacionAceptada or TipoNotificacion.CartaPresentacionRechazada => "carta_presentacion",
            TipoNotificacion.CartaTerminacionRechazada => "carta_terminacion",
            TipoNotificacion.ReporteAprobado or TipoNotificacion.ReporteRechazado => "reporte_bimestral",
            TipoNotificacion.NuevaConstancia => "constancias_alumno",
            TipoNotificacion.TramiteCancelado => "tramite_cancelado",
            _ => "expediente"
        };

        if (tipo == TipoNotificacion.TramiteCancelado)
            return $"/html/Alumno.html?destino={destino}&idTramite={idTramite ?? entidadId}";

        var query = $"/html/Alumno.html?destino={destino}&entidadId={entidadId}";
        return idTramite.HasValue ? $"{query}&idTramite={idTramite.Value}" : query;
    }
}
