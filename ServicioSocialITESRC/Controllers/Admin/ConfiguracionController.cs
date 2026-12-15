using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Services;

namespace ServicioSocialITESRC.Controllers.Admin
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Policy = "AdminPolicy")]
    public class ConfiguracionController : ControllerBase
    {
        public ConfiguracionController(ConfiguracionAdminService service)
        {
            Service = service;
        }

        public ConfiguracionAdminService Service { get; }

        // POST api/configuracion/imagen
        [HttpPost("imagen")]
        public IActionResult AddOrReplace([FromBody] ImagenDto dto)
        {
            try
            {
                Service.AddOrReplace(dto);
                return Ok(new { mensaje = "Imagen guardada correctamente." });
            }
            catch (Exception ex)
            {
                return BadRequest(new { mensaje = ex.Message });
            }
        }

        // POST api/configuracion/encabezado/prueba
        [HttpPost("encabezado/prueba")]
        public IActionResult GenerarPruebaEncabezado([FromBody] VistaPreviaEncabezadoDto dto)
        {
            try
            {
                var pdf = Service.GenerarPdfPruebaEncabezado(dto.Base64, dto.NombreDocumento);
                return File(pdf, "application/pdf", "prueba-encabezado.pdf");
            }
            catch (Exception ex)
            {
                return BadRequest(new { mensaje = ex.Message });
            }
        }

        // GET api/configuracion/firma
        [HttpGet("firma")]
        public IActionResult GetFirma()
        {
            try
            {
                ImagenResponseDto response = Service.GetFirma();
                return Ok(response);
            }
            catch (Exception ex)
            {
                return NotFound(new { mensaje = ex.Message });
            }
        }

        // GET api/configuracion/encabezado/reporte
        [HttpGet("encabezado/{documento}")]
        public IActionResult GetEncabezado(string documento)
        {
            try
            {
                ImagenResponseDto response = Service.GetEncabezado(documento);
                return Ok(response);
            }
            catch (Exception ex)
            {
                return NotFound(new { mensaje = ex.Message });
            }
        }

        // GET api/configuracion/pie/reporte
        [HttpGet("pie/{documento}")]
        public IActionResult GetPie(string documento)
        {
            try
            {
                PiePaginaDto response = Service.GetPie(documento);
                return Ok(response);
            }
            catch (Exception ex)
            {
                return NotFound(new { mensaje = ex.Message });
            }
        }

        // POST api/configuracion/pie
        [HttpPost("pie")]
        public IActionResult AddPie([FromBody] PiePaginaDto dto)
        {
            try
            {
                Service.AddPie(dto);
                return Ok(new { mensaje = "Pie de página guardado correctamente." });
            }
            catch (Exception ex)
            {
                return BadRequest(new { mensaje = ex.Message });
            }
        }

        // PUT api/configuracion/pie
        [HttpPut("pie")]
        public IActionResult EditPie([FromBody] PiePaginaDto dto)
        {
            try
            {
                Service.EditPie(dto);
                return Ok(new { mensaje = "Pie de página actualizado correctamente." });
            }
            catch (Exception ex)
            {
                return BadRequest(new { mensaje = ex.Message });
            }
        }

        [HttpGet("firmante")]
        public IActionResult GetFirmante()
        {
            try { return Ok(Service.GetFirmante()); }
            catch (Exception ex) { return NotFound(new { mensaje = ex.Message }); }
        }

        [HttpPut("firmante")]
        public IActionResult EditFirmante([FromBody] ConfiguracionFirmanteDto dto)
        {
            try
            {
                Service.EditFirmante(dto);
                return Ok(new { mensaje = "Firmante actualizado correctamente." });
            }
            catch (Exception ex) { return BadRequest(new { mensaje = ex.Message }); }
        }
    }
}
