using System;
using System.Collections.Generic;
using Microsoft.AspNetCore.Http;

namespace ServicioSocialITESRC.Models.DTOs
{
    public class ReporteBimestralDTO
    {
        public int IdAlumno { get; set; }
        public string? VersionBorrador { get; set; }
        public int Id { get; set; }
        public int IdTramite { get; set; }
        public int NumeroReporte { get; set; }
        public DateOnly? FechaInicioPeriodo { get; set; }
        public DateOnly? FechaFinPeriodo { get; set; }
        public int? HorasReportadas { get; set; }
        public int? Calificacion { get; set; }
        public int IdEstado { get; set; }
        public string? MotivoRechazo { get; set; }
        public bool EsSoloLectura { get; set; }
        public DateTime? FechaEnvioUtc { get; set; }
        public DateTime? FechaRevisionUtc { get; set; }

        public EvaluacionesReporteDTO? Evaluaciones { get; set; }
    }

    public class EvaluarReporteBimestralDTO
    {
        public int Id { get; set; }
        public int IdEstado { get; set; }
        public string? MotivoRechazo { get; set; }
    }

    public class UploadReporteBimestralDTO
    {
        public string? Datos { get; set; }
        public IFormFile Archivo { get; set; } = null!;
    }

    public class ReporteBimestralListaAdminDTO
    {
        public int Id { get; set; }
        public int IdTramite { get; set; }
        public int NumeroReporte { get; set; }
        public string NombreCompleto { get; set; } = "";
        public string NumeroControl { get; set; } = "";
        public string Carrera { get; set; } = "";
        public string Estado { get; set; } = "";
        public string? MotivoRechazo { get; set; }
        public string Url { get; set; } = "";
        public DateTime? FechaEnvioUtc { get; set; }
        public DateTime? FechaRevisionUtc { get; set; }
    }

    public class ReporteBimestralAdminDTO : ReporteBimestralDTO
    {
        public string NombreCompleto { get; set; } = "";
        public string NumeroControl { get; set; } = "";
        public string Carrera { get; set; } = "";
        public string Estado { get; set; } = "";
        public string Url { get; set; } = "";
    }

    public class EvaluacionesReporteDTO
    {
        public EvaluacionCualitativaDTO Cualitativa { get; set; } = new();
        public EvaluacionCuantitativaDTO Cuantitativa { get; set; } = new();
    }

    public class EvaluacionCualitativaDTO
    {
        public Dictionary<string, string> Respuestas { get; set; } = new();
    }

    public class EvaluacionCuantitativaDTO
    {
        public Dictionary<string, int> Puntuaciones { get; set; } = new();
    }
}
