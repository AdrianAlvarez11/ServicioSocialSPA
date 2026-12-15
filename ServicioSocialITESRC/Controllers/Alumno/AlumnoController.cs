using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using ServicioSocialITESRC.Services;

namespace ServicioSocialITESRC.Controllers.Alumno
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Policy = "AlumnoPolicy")]
    public class AlumnoController : ControllerBase
    {
        private readonly AlumnoService _alumnoService;
        private readonly ConstanciasService _constanciasService;

        public AlumnoController(AlumnoService alumnoService, ConstanciasService constanciasService)
        {
            _alumnoService = alumnoService;
            _constanciasService = constanciasService;
        }

        [HttpGet]
        public IActionResult Dashboard()
        {
            var userIdClaim = User.FindFirst("UserId");
            if (userIdClaim == null) return Unauthorized();

            var idAlumno = int.Parse(userIdClaim.Value);
            var dashboard = _alumnoService.GetDashboard(idAlumno);
            return Ok(dashboard);
        }

        [HttpGet("constancias/{idConstancia:int}/archivo")]
        public async Task<IActionResult> ObtenerArchivoConstancia(int idConstancia)
        {
            var userIdClaim = User.FindFirst("UserId");
            if (userIdClaim == null || !int.TryParse(userIdClaim.Value, out var idAlumno))
                return Unauthorized();

            try
            {
                var archivo = await _constanciasService.ObtenerArchivoConstanciaAlumnoAsync(idConstancia, idAlumno);
                return PhysicalFile(archivo, "application/pdf", fileDownloadName: Path.GetFileName(archivo), enableRangeProcessing: true);
            }
            catch (UnauthorizedAccessException)
            {
                return Forbid();
            }
            catch (Exception ex)
            {
                return NotFound(new { mensaje = ex.Message });
            }
        }
    }
}
