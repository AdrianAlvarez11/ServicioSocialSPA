using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Services;
using System;
using System.Threading.Tasks;

namespace ServicioSocialITESRC.Controllers.Alumno
{
    [Authorize(Policy = "AlumnoPolicy")]
    [Route("api/alumno/[controller]")]
    [ApiController]
    public class CartaCompromisoController : ControllerBase
    {
        private readonly CartaCompromisoService cartaService;

        public CartaCompromisoController(CartaCompromisoService cartaService)
        {
            this.cartaService = cartaService;
        }

        [HttpGet]
        public IActionResult GetCartaCompromiso([FromQuery] int? idDocumento = null, [FromQuery] int? idTramite = null)
        {
            try
            {
                var idAlumno = int.Parse(User.FindFirst("UserId")?.Value ?? "0");
                var carta = cartaService.ObtenerCarta(idAlumno, idDocumento, idTramite);
                if (carta == null) return NotFound("Carta no encontrada.");
                return Ok(carta);
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpPost("subir")]
        public async Task<IActionResult> SubirCarta([FromForm] UploadCartaCompromisoDTO dto)
        {
            try
            {
                var idAlumno = int.Parse(User.FindFirst("UserId")?.Value ?? "0");
                await cartaService.SubirCartaAsync(dto, idAlumno);
                return Ok("Carta subida con éxito.");
            }
            catch (UnauthorizedAccessException ex)
            {
                return StatusCode(403, ex.Message);
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }
            [HttpGet("generar")]
            [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
            public IActionResult GenerarCartaCompromiso([FromQuery] int? idTramite = null)
            {
                try
                {
                    var idAlumno = int.Parse(User.FindFirst("UserId")?.Value ?? "0");
                    var numeroControl = User.FindFirst("NumeroControl")?.Value ?? "Desconocido";

                    var pdfBytes = cartaService.GenerarPdfCartaCompromiso(idAlumno, idTramite);
                    return File(pdfBytes, "application/pdf", $"Carta_Compromiso_{numeroControl}.pdf");
                }
                catch (UnauthorizedAccessException ex)
                {
                    return StatusCode(403, ex.Message);
                }
                catch (Exception ex) when (
                    ex.Message.StartsWith("No se encontró el encabezado", StringComparison.Ordinal)
                    || ex.Message.StartsWith("No se encontró el pie de página", StringComparison.Ordinal))
                {
                    return StatusCode(
                        503,
                        "No fue posible generar la carta compromiso en este momento. Comunícate con el área de Servicio Social.");
                }
                catch (Exception ex)
                {
                    return BadRequest(ex.Message);
                }
            }
        }
    }
