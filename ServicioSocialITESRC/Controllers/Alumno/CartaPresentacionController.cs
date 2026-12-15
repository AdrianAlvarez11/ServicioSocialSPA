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
    public class CartaPresentacionController : ControllerBase
    {
        private readonly CartaPresentacionService cartaService;

        public CartaPresentacionController(CartaPresentacionService cartaService)
        {
            this.cartaService = cartaService;
        }

        [HttpGet]
        public IActionResult GetCartaPresentacion([FromQuery] int? idDocumento = null, [FromQuery] int? idTramite = null)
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
        public async Task<IActionResult> SubirCarta([FromForm] UploadCartaPresentacionDTO dto)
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
    }
}
