using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Services;
using System;
using System.Security.Claims;
using System.Threading.Tasks;

namespace ServicioSocialITESRC.Controllers.Alumno
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Policy = "AlumnoPolicy")]
    public class ReporteBimestralController : ControllerBase
    {
        private readonly ReportesBimestralesService reportesService;

        public ReporteBimestralController(ReportesBimestralesService reportesService)
        {
            this.reportesService = reportesService;
        }

        [HttpGet]
        public IActionResult GetReportes()
        {
            try
            {
                int idAlumno = int.Parse(User.FindFirst("UserId").Value);
                var reportes = reportesService.ObtenerReportesDeTramite(idAlumno);
                return Ok(reportes);
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpGet("por-id/{idReporte:int}")]
        public IActionResult GetReportePorId(int idReporte)
        {
            int idAlumno = int.Parse(User.FindFirst("UserId")!.Value);
            var reporte = reportesService.ObtenerReportePorId(idReporte, idAlumno);
            return reporte == null ? NotFound("Reporte no encontrado.") : Ok(reporte);
        }

        [HttpGet("{numeroReporte}")]
        public IActionResult GetReporte(int numeroReporte, [FromQuery] int? idTramite = null)
        {
            try
            {
                int idAlumno = int.Parse(User.FindFirst("UserId").Value);
                var reporte = reportesService.ObtenerReporte(numeroReporte, idAlumno, idTramite);
                if (reporte == null)
                    return NotFound("Reporte no encontrado.");
                return Ok(reporte);
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }

        [HttpGet("{numeroReporte:int}/borrador")]
        public IActionResult ContextoBorrador(int numeroReporte)
        {
            try { return Ok(reportesService.ObtenerBorrador(numeroReporte, int.Parse(User.FindFirst("UserId")!.Value))); }
            catch (Exception ex) { return Conflict(new {message=ex.Message}); }
        }

        [HttpPut("borrador")]
        public IActionResult GuardarBorradorAutomatico(ReporteBimestralDTO dto)
        {
            try
            {
                var datos = reportesService.GuardarBorradorAutomatico(dto, int.Parse(User.FindFirst("UserId")!.Value));
                return Ok(new {datos.IdAlumno, datos.IdTramite, datos.Id, estado=datos.IdEstado, datos.VersionBorrador});
            }
            catch (InvalidOperationException ex) { return Conflict(new {message=ex.Message}); }
            catch (Exception ex) { return BadRequest(new {message=ex.Message}); }
        }

        [HttpPost]
        public IActionResult GuardarReporte([FromBody] ReporteBimestralDTO dto)
        {
            try
            {
                int idAlumno = int.Parse(User.FindFirst("UserId").Value);
                reportesService.GuardarReporte(dto, idAlumno);
                return Ok(new { message = "Reporte guardado correctamente." });
            }
            catch (Exception ex)
            {
                var errores = ex.Message.Split('|');
                return BadRequest(new { errores = errores });
            }
        }

        [HttpPost("{numeroReporte}/subir")]
        public async Task<IActionResult> SubirReporteFirmado(int numeroReporte, [FromForm] UploadReporteBimestralDTO dto)
        {
            try
            {
                int idAlumno = int.Parse(User.FindFirst("UserId").Value);
                await reportesService.SubirReporteFirmadoAsync(numeroReporte, dto, idAlumno);
                return Ok(new { message = "Reporte enviado a revisión correctamente." });
            }
            catch (Exception ex)
            {
                var errores = ex.Message.Split('|');
                return BadRequest(new { errores = errores });
            }
        }

        [HttpPost("{numeroReporte:int}/generar")]
        public IActionResult GenerarReporteConBorrador(int numeroReporte, ReporteBimestralDTO dto)
        {
            try
            {
                if (dto.NumeroReporte != numeroReporte) return BadRequest("El reporte no corresponde al seleccionado.");
                var idAlumno = int.Parse(User.FindFirst("UserId")!.Value);
                var bytes = reportesService.GenerarPdfReporteBimestral(numeroReporte, idAlumno, dto);
                return File(bytes, "application/pdf", $"Reporte_Bimestral_{numeroReporte}.pdf");
            }
            catch (Exception ex) { return BadRequest(new {message=ex.Message}); }
        }

        [HttpGet("{numeroReporte}/generar")]
        public IActionResult GenerarReporte(int numeroReporte)
        {
            try
            {
                int idAlumno = int.Parse(User.FindFirst("UserId").Value);
                var numeroControl = User.FindFirst("NumeroControl")?.Value ?? "Desconocido";
                var pdfBytes = reportesService.GenerarPdfReporteBimestral(numeroReporte, idAlumno);

                return File(pdfBytes, "application/pdf", $"Reporte_Bimestral_{numeroControl}_{numeroReporte}.pdf");
            }
            catch (Exception ex) when (
                ex.Message.StartsWith("No se encontró el encabezado", StringComparison.Ordinal)
                || ex.Message.StartsWith("No se encontró el pie de página", StringComparison.Ordinal))
            {
                return StatusCode(
                    StatusCodes.Status503ServiceUnavailable,
                    "No fue posible generar el reporte en este momento. Comunícate con el área de Servicio Social.");
            }
            catch (Exception ex)
            {
                return BadRequest(ex.Message);
            }
        }
    }
}
