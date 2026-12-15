using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Services;

namespace ServicioSocialITESRC.Controllers.Alumno;

[Route("api/notificaciones")]
[ApiController]
public class NotificacionesController : ControllerBase
{
    private readonly NotificacionPushService pushService;

    public NotificacionesController(NotificacionPushService pushService)
    {
        this.pushService = pushService;
    }

    [HttpGet("configuracion")]
    [AllowAnonymous]
    public IActionResult ObtenerConfiguracion() =>
        Ok(new { publicKey = pushService.ObtenerClavePublica() });

    [HttpPost("dispositivos")]
    [Authorize(Policy = "AlumnoPolicy")]
    public IActionResult RegistrarSuscripcion([FromBody] WebPushSubscriptionDTO dto)
    {
        if (!int.TryParse(User.FindFirst("UserId")?.Value, out var idAlumno))
            return Unauthorized();

        pushService.RegistrarSuscripcion(idAlumno, dto);
        return NoContent();
    }

    [HttpDelete("dispositivos")]
    [Authorize(Policy = "AlumnoPolicy")]
    public IActionResult DesactivarSuscripcion([FromBody] DesactivarWebPushDTO dto)
    {
        if (!int.TryParse(User.FindFirst("UserId")?.Value, out var idAlumno))
            return Unauthorized();

        pushService.DesactivarSuscripcion(idAlumno, dto.Endpoint);
        return NoContent();
    }

    [HttpPost("dispositivos/prueba")]
    [Authorize(Policy = "AlumnoPolicy")]
    public async Task<IActionResult> EnviarPruebaPush(CancellationToken cancellationToken)
    {
        if (!int.TryParse(User.FindFirst("UserId")?.Value, out var idAlumno))
            return Unauthorized();

        return Ok(await pushService.EnviarPruebaAsync(idAlumno, cancellationToken));
    }
}
