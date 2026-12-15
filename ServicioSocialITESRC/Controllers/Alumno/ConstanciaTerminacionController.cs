using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ServicioSocialITESRC.Services;

namespace ServicioSocialITESRC.Controllers.Alumno;

[Authorize(Policy = "AlumnoPolicy")]
[Route("api/alumno/[controller]")]
[ApiController]
public class ConstanciaTerminacionController : ControllerBase
{
    private readonly ConstanciaTerminacionService service;

    public ConstanciaTerminacionController(ConstanciaTerminacionService service) => this.service = service;

    [HttpGet("generar")]
    public IActionResult Generar()
    {
        try
        {
            var idAlumno = int.Parse(User.FindFirst("UserId")?.Value ?? "0");
            var pdf = service.GenerarPdf(idAlumno);
            return File(pdf, "application/pdf", "Constancia_de_Terminacion.pdf");
        }
        catch (Exception ex)
        {
            return BadRequest(new { mensaje = ex.Message });
        }
    }
}
