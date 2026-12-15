using AutoMapper;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;

namespace ServicioSocialITESRC.Mappers
{
    public class ConfiguracionProfile : Profile
    {
        public ConfiguracionProfile()
        {
            CreateMap<PiePaginaDto, ConfiguracionPiePagina>()
                .ForMember(dest => dest.Id, opt => opt.Ignore())
                .ForMember(dest => dest.Revision, opt => opt.MapFrom(src => src.Revision.Date));

            CreateMap<ConfiguracionPiePagina, PiePaginaDto>();
        }
    }
}
