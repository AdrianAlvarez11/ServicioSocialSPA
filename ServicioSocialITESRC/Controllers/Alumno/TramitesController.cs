using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Services;
using System.Security.Claims;

namespace ServicioSocialITESRC.Controllers.Alumno { 
    [Authorize(Policy = "AlumnoPolicy")]
    [Route("api/[controller]")]
    [ApiController]
    public class TramitesController : ControllerBase
    {
        

        public TramitesController(TramiteService tramitesService)
        {
            TramitesService = tramitesService;
        }

        public TramiteService TramitesService { get; }

        [HttpGet]
        public IActionResult ObtenerSolicitud([FromQuery] int? idDocumento = null, [FromQuery] int? idTramite = null)
        {
            var idAlumno = int.Parse(User.FindFirst("UserId").Value);
            var correo = User.Identity.Name;


            try
            {
                var solicitud = TramitesService.ObtenerSolicitud(idAlumno, idDocumento, idTramite);
                solicitud.Correo = correo;
                return Ok(solicitud);
            }
            catch (Exception ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }

        [HttpGet("borrador")]
        public IActionResult ContextoBorrador() => Ok(TramitesService.ObtenerSolicitud(int.Parse(User.FindFirst("UserId")!.Value), incluirCatalogos:false));

        [HttpPut("borrador")]
        public IActionResult GuardarBorradorAutomatico(SolicitudDTO dto)
        {
            try
            {
                var datos = TramitesService.GuardarBorradorAutomatico(dto, int.Parse(User.FindFirst("UserId")!.Value));
                return Ok(new {datos.IdAlumno, datos.IdTramite, id=datos.Solicitud?.Id, estado=datos.Solicitud?.IdEstado, versionBorrador=datos.VersionBorrador});
            }
            catch (InvalidOperationException ex) { return Conflict(new {message=ex.Message}); }
            catch (Exception ex) { return BadRequest(new {message=ex.Message}); }
        }

        [HttpPost]
        public IActionResult CrearSolicitud(SolicitudDTO dto)
        {
            var idAlumno = int.Parse(User.FindFirst("UserId").Value);
            dto.IdAlumno = idAlumno;

            try
            {
                TramitesService.CrearSolicitud(dto);
                return Ok(new
                {
                    mensaje = dto.IdEstado == 2 ? "Solicitud enviada" : "Borrador guardado"
                });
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

        [HttpGet("historial-cancelados")]
        public IActionResult ObtenerHistorialCancelados()
        {
            try
            {
                var idAlumno = int.Parse(User.FindFirst("UserId")!.Value);
                return Ok(TramitesService.ObtenerHistorialCanceladosAlumno(idAlumno));
            }
            catch (Exception ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }

        [HttpGet("historial-cancelados/{idTramite}")]
        public IActionResult ObtenerTramiteCancelado(int idTramite)
        {
            try
            {
                var idAlumno = int.Parse(User.FindFirst("UserId")!.Value);
                return Ok(TramitesService.ObtenerExpedienteCanceladoAlumno(idAlumno, idTramite));
            }
            catch (Exception ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }
    }
}
