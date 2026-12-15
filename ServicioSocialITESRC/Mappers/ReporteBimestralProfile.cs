using AutoMapper;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;

namespace ServicioSocialITESRC.Mappers
{
    public class ReporteBimestralProfile : Profile
    {
        public ReporteBimestralProfile()
        {
            CreateMap<Reporte, ReporteBimestralDTO>()
                .ForMember(dest => dest.Evaluaciones, opt => opt.Ignore());

            CreateMap<ReporteBimestralDTO, Reporte>()
                .ForMember(dest => dest.EvaluacionesJson, opt => opt.Ignore());
        }
    }
}