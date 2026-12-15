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
    public class AdminTramitesController : ControllerBase
    {
        public AdminTramitesController(TramiteService tramitesService)
        {
            TramitesService = tramitesService;
        }

        public TramiteService TramitesService { get; }

        [HttpGet("admin/{id}")]
        public IActionResult ObtenerSolicitudAdminById(int id)
        {
            try
            {
                var result = TramitesService.ObtenerSolicitudAdminById(id);
                return Ok(result);
            }
            catch (Exception ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }


        [HttpGet("recuperarsolicitudes")]
        public IActionResult ObtenerSolicitudesPendientes()
        {
            var solicitudes = TramitesService.ObtenerSolicitudesAdmin();
            return Ok(solicitudes);
        }

        [HttpGet("solicitudes")]
        public async Task<IActionResult> ObtenerSolicitudesPagina(
            [FromQuery] string? busqueda, [FromQuery] string? carrera,
            [FromQuery] string estado = "enrevision", [FromQuery] string orden = "newest",
            [FromQuery] int limite = 20, [FromQuery] string? cursor = null, CancellationToken cancellationToken = default)
        {
            try {
                return Ok(await TramitesService.ObtenerSolicitudesPaginaAdmin(busqueda, carrera, estado, orden, limite, cursor, cancellationToken));
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested) { return StatusCode(StatusCodes.Status499ClientClosedRequest); }
            catch (ArgumentException ex) { return BadRequest(new {message=ex.Message}); }
        }

        [HttpGet("validaciones/{modulo}")]
        public async Task<IActionResult> ObtenerValidacionesPagina(string modulo,
            [FromQuery] string? busqueda, [FromQuery] string? carrera,
            [FromQuery] string estado="enrevision", [FromQuery] string orden="newest",
            [FromQuery] int limite=20, [FromQuery] string? cursor=null, CancellationToken cancellationToken=default)
        {
            try {return Ok(await TramitesService.ObtenerValidacionesPaginaAdmin(modulo,busqueda,carrera,estado,orden,limite,cursor,cancellationToken));}
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested) { return StatusCode(StatusCodes.Status499ClientClosedRequest); }
            catch(ArgumentException ex){return BadRequest(new {message=ex.Message});}
        }

        [HttpGet("expedientes/catalogos")]
        public IActionResult ObtenerCatalogosExpediente()
        {
            var catalogos = TramitesService.ObtenerCatalogosExpediente();
            return Ok(catalogos);
        }

        [HttpGet("expedientes")]
        public IActionResult ObtenerExpedientes([FromQuery] ExpedienteFiltroDTO filtro)
        {
            try { return Ok(TramitesService.ObtenerExpedientesAdmin(filtro)); }
            catch(ArgumentException ex){return BadRequest(new {message=ex.Message});}
        }

        [HttpGet("expedientes/{idTramite}")]
        public IActionResult ObtenerExpediente(int idTramite)
        {
            try
            {
                var expediente = TramitesService.ObtenerExpedienteAdminByTramite(idTramite);
                return Ok(expediente);
            }
            catch (Exception ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }

        [HttpGet("expedientes/{idTramite}/historial-cancelados")]
        public IActionResult ObtenerHistorialCancelados(int idTramite)
        {
            try
            {
                return Ok(TramitesService.ObtenerHistorialCanceladosAdmin(idTramite));
            }
            catch (Exception ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }

        [HttpPut("expedientes/{idTramite}/cancelar")]
        public IActionResult CancelarExpediente(int idTramite)
        {
            try
            {
                TramitesService.CancelarTramiteAdmin(idTramite);
                return Ok(new { message = "El trámite fue cancelado correctamente." });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }

        [HttpPut("expedientes/{idTramite}/documentos/{tipoDocumento}/{idDocumento}/deshacer-aprobacion")]
        public IActionResult DeshacerAprobacionDocumento(
            int idTramite,
            string tipoDocumento,
            int idDocumento)
        {
            try
            {
                TramitesService.DeshacerAprobacionDocumentoAdmin(idTramite, tipoDocumento, idDocumento);
                return Ok(new { message = "La aprobación se deshizo correctamente. El documento volvió a revisión." });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }


        [HttpPut]
        public IActionResult EditarSolicitud(SolicitudDTO dto)
        {
            
            try
            {
                TramitesService.EditarSolicitud(dto);
                return Ok();
                
            }
            catch (Exception ex)
            {

                var errores = ex.Message.Split('|');

                return BadRequest(new
                {
                    errores = errores
                });
            }

        }
    }
}
