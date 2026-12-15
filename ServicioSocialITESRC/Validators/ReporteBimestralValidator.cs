using FluentValidation;
using ServicioSocialITESRC.Models.DTOs;

namespace ServicioSocialITESRC.Validators
{
    public class ReporteBimestralValidator : AbstractValidator<ReporteBimestralDTO>
    {
        public ReporteBimestralValidator()
        {
            RuleFor(x => x.FechaInicioPeriodo).Must(FechasCaptura.EsValida).WithErrorCode(FechasCaptura.CodigoError)
                .WithMessage(_ => MensajesError.Crear("VAL-010", "La fecha de inicio del periodo " + FechasCaptura.Mensaje));
            RuleFor(x => x.FechaFinPeriodo).Must(FechasCaptura.EsValida).WithErrorCode(FechasCaptura.CodigoError)
                .WithMessage(_ => MensajesError.Crear("VAL-010", "La fecha de fin del periodo " + FechasCaptura.Mensaje));
            RuleFor(x => x.Evaluaciones)
                .Must(e => FechasCaptura.EsValida(e?.Cualitativa?.Respuestas?.GetValueOrDefault("Fecha de evaluación")))
                .WithErrorCode(FechasCaptura.CodigoError)
                .WithMessage(_ => MensajesError.Crear("VAL-010", "La fecha de evaluación " + FechasCaptura.Mensaje));
            RuleFor(x => x.Calificacion).InclusiveBetween(0, 4).When(x => x.Calificacion.HasValue)
                .WithErrorCode("VAL-004").WithMessage(MensajesError.Crear("VAL-004", "La calificación debe estar entre 0 y 4.", "Introduce una calificación de 0 a 4."));
            RuleFor(x => x.FechaInicioPeriodo).LessThan(x => x.FechaFinPeriodo)
                .When(x => x.FechaInicioPeriodo.HasValue && x.FechaFinPeriodo.HasValue)
                .WithErrorCode("VAL-011").WithMessage(MensajesError.Crear("VAL-011"));
            When(x => x.IdEstado == 1, () =>
            {
                RuleFor(x => x.NumeroReporte).GreaterThan(0).WithErrorCode("VAL-004")
                    .WithMessage(MensajesError.Crear("VAL-004", "El número de reporte debe ser mayor que cero.", "Abre el reporte que corresponde desde tu expediente."));
                RuleFor(x => x.FechaInicioPeriodo).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Fecha de inicio del periodo"));
                RuleFor(x => x.FechaFinPeriodo).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Fecha de fin del periodo"));
                RuleFor(x => x.HorasReportadas).GreaterThan(0).WithErrorCode("VAL-004")
                    .WithMessage(MensajesError.Crear("VAL-004", "Las horas reportadas deben ser mayores que cero.", "Introduce las horas realizadas durante este periodo."));
                RuleFor(x => x.Evaluaciones).NotNull().WithErrorCode("VAL-012").WithMessage(MensajesError.Crear("VAL-012", "Faltan las evaluaciones del reporte.", "Completa las valoraciones de ambas evaluaciones."));
            });
        }
    }
}
