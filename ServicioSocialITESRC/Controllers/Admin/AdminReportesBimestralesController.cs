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
    public class AdminReportesBimestralesController : ControllerBase
    {
        private readonly ReportesBimestralesService reportesService;

        public AdminReportesBimestralesController(ReportesBimestralesService reportesService)
        {
            this.reportesService = reportesService;
        }

        [HttpGet("recuperarreportes")]
        public IActionResult ObtenerReportes()
        {
            try
            {
                var reportes = reportesService.ObtenerReportesAdmin();
                return Ok(reportes);
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpGet("{idReporte}")]
        public IActionResult ObtenerReporte(int idReporte)
        {
            try
            {
                var reporte = reportesService.ObtenerReporteAdmin(idReporte);
                return Ok(reporte);
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpPut]
        public IActionResult ActualizarReporte([FromBody] ReporteBimestralDTO dto)
        {
            try
            {
                reportesService.ActualizarReporteAdmin(dto);
                return Ok("Reporte actualizado con éxito.");
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpPost("evaluar")]
        public IActionResult EvaluarReporte([FromBody] EvaluarReporteBimestralDTO dto)
        {
            try
            {
                reportesService.EvaluarReporte(dto);
                return Ok("Reporte evaluado con éxito.");
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }
    }
}
