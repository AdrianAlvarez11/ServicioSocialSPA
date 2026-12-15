using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Services;

namespace ServicioSocialITESRC.Controllers.Admin
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Policy = "AdminPolicy")]
    public class AdminAlumnoController : ControllerBase
    {
        private readonly AlumnoService alumnoService;

        public AdminAlumnoController(AlumnoService alumnoService) 
        {
            this.alumnoService = alumnoService;
        }

        [HttpGet]
        public IActionResult BuscarAlumnos([FromQuery] string? busqueda, [FromQuery] string? seleccionados)
        {
            return Ok(alumnoService.BuscarAlumnosParaConstancia(busqueda, seleccionados));
        }

        [HttpGet("constancias/pagina")]
        public async Task<IActionResult> BuscarAlumnosPagina([FromQuery]string? busqueda,[FromQuery]string? seleccionados,[FromQuery]int limite=20,[FromQuery]string? cursor=null,CancellationToken cancellationToken=default)
        {
            try{return Ok(await alumnoService.BuscarAlumnosParaConstanciaPagina(busqueda,seleccionados,limite,cursor,cancellationToken));}
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested) { return StatusCode(StatusCodes.Status499ClientClosedRequest); }
            catch(ArgumentException ex){return BadRequest(new{message=ex.Message});}
        }

        [HttpPost("carga")]
        public IActionResult CrearAlumnosEspeciales(AgregarAlumnosEspecialesDTO dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Numeros))
                return BadRequest("Debe enviar al menos un número de control");

            var resultado = alumnoService.CrearAlumnosEspeciales(dto.Numeros);

            return Ok(resultado);
        }


    }
}
