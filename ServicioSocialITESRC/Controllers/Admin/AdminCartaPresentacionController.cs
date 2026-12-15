using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Services;
using System;

namespace ServicioSocialITESRC.Controllers.Admin
{
    [Authorize(Policy = "AdminPolicy")]
    [Route("api/admin/[controller]")]
    [ApiController]
    public class AdminCartaPresentacionController : ControllerBase
    {
        private readonly CartaPresentacionService cartaService;

        public AdminCartaPresentacionController(CartaPresentacionService cartaService)
        {
            this.cartaService = cartaService;
        }

        [HttpPost("evaluar")]
        public IActionResult EvaluarCarta([FromBody] EvaluarCartaPresentacionDTO dto)
        {
            try
            {
                cartaService.EvaluarCarta(dto);
                return Ok("Carta evaluada con éxito.");
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpGet("recuperarcartas")]
        public IActionResult ObtenerCartas()
        {
            try
            {
                var cartas = cartaService.ObtenerCartasAdmin();
                return Ok(cartas);
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }
    }
}
