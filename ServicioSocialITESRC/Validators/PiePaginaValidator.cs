using FluentValidation;
using ServicioSocialITESRC.Models.DTOs;

namespace ServicioSocialITESRC.Validators
{
    public class PiePaginaValidator : AbstractValidator<PiePaginaDto>
    {
        public PiePaginaValidator()
        {
            RuleFor(x => x.NombreDocumento).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Documento"))
                .MaximumLength(100).WithErrorCode("VAL-003").WithMessage(MensajesError.Longitud("Documento", 100));
            RuleFor(x => x.Clave).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Clave"))
                .MaximumLength(100).WithErrorCode("VAL-003").WithMessage(MensajesError.Longitud("Clave", 100));
            RuleFor(x => x.Revision).NotEmpty().WithErrorCode("VAL-001").WithMessage(MensajesError.Obligatorio("Fecha de revisión"));
        }
    }
}
