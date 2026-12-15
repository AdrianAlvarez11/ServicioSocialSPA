using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Services;

namespace ServicioSocialITESRC.Controllers.Admin
{
    [Authorize(Policy = "AdminPolicy")]
    [Route("api/admin/[controller]")]
    [ApiController]
    public class ConstanciasController : ControllerBase
    {
        private readonly ConstanciasService constanciasService;

        public ConstanciasController(ConstanciasService constanciasService)
        {
            this.constanciasService = constanciasService;
        }

        [HttpGet]
        public IActionResult ObtenerConstancias()
        {
            try
            {
                var constancias = constanciasService.ObtenerConstanciasAdmin();
                return Ok(constancias);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpGet("pagina")]
        public async Task<IActionResult> ObtenerPagina([FromQuery]string? busqueda,[FromQuery]string? carrera,[FromQuery]string estado="true",
            [FromQuery]string? horas=null,[FromQuery]int? anio=null,[FromQuery]string orden="fechaRegistro",[FromQuery]bool ascendente=false,
            [FromQuery]int limite=20,[FromQuery]string? cursor=null,CancellationToken cancellationToken=default)
        {
            try{return Ok(await constanciasService.ObtenerConstanciasPaginaAdmin(busqueda,carrera,estado,horas,anio,orden,ascendente,limite,cursor,cancellationToken));}
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested) { return StatusCode(StatusCodes.Status499ClientClosedRequest); }
            catch(ArgumentException ex){return BadRequest(new{message=ex.Message});}
        }
        [HttpGet("{idConstancia}/alumnos")]
        public async Task<IActionResult> ObtenerAlumnosPagina(int idConstancia,[FromQuery]int limite=20,[FromQuery]string? cursor=null,CancellationToken cancellationToken=default)
        {
            try{return Ok(await constanciasService.ObtenerAlumnosConstanciaPagina(idConstancia,limite,cursor,cancellationToken));}
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested) { return StatusCode(StatusCodes.Status499ClientClosedRequest); }
            catch(ArgumentException ex){return BadRequest(new{message=ex.Message});}
            catch(KeyNotFoundException ex){return NotFound(new{message=ex.Message});}
        }

        [HttpGet("{idConstancia}")]
        public IActionResult ObtenerConstancia(int idConstancia)
        {
            try
            {
                var constancia = constanciasService.ObtenerConstanciaAdmin(idConstancia);
                return Ok(constancia);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpGet("{idConstancia}/archivo")]
        public async Task<IActionResult> ObtenerArchivo(int idConstancia)
        {
            try
            {
                var archivo = await constanciasService.ObtenerArchivoConstanciaAsync(idConstancia);
                return PhysicalFile(archivo, "application/pdf", Path.GetFileName(archivo));
            }
            catch (Exception ex)
            {
                return NotFound(ex.Message);
            }
        }

        [HttpPost]
        public async Task<IActionResult> GuardarConstancia([FromForm] GuardarConstanciaDTO dto)
        {
            try
            {
                var resultado = await constanciasService.GuardarConstanciaAsync(dto);
                return Ok(resultado);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpDelete("{idConstancia}")]
        public IActionResult EliminarConstancia(int idConstancia)
        {
            try
            {
                constanciasService.DesactivarConstancia(idConstancia);
                return Ok(new { mensaje = "Constancia desactivada." });
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpPut("{idConstancia}/reactivar")]
        public IActionResult ReactivarConstancia(int idConstancia)
        {
            try
            {
                constanciasService.ReactivarConstancia(idConstancia);
                return Ok(new { mensaje = "Constancia reactivada." });
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }
    }
}
