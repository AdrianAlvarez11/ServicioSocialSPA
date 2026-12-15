using AutoMapper;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;

namespace ServicioSocialITESRC.Mappers
{
    public class CartaTerminacionProfile : Profile
    {
        public CartaTerminacionProfile()
        {
            CreateMap<Cartaterminacion, CartaTerminacionDTO>()
                .ForMember(dest => dest.Estado, opt => opt.MapFrom(src => src.IdEstadoNavigation.Nombre));

            CreateMap<Cartaterminacion, CartaTerminacionListaAdminDTO>()
                .ForMember(dest => dest.NombreCompleto, opt => opt.MapFrom(src => src.IdTramiteNavigation.IdAlumnoNavigation.NombreCompleto))
                .ForMember(dest => dest.NumeroControl, opt => opt.MapFrom(src => src.IdTramiteNavigation.IdAlumnoNavigation.NumeroControl))
                .ForMember(dest => dest.Carrera, opt => opt.MapFrom(src => src.IdTramiteNavigation.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera))
                .ForMember(dest => dest.Estado, opt => opt.MapFrom(src => src.IdEstadoNavigation.Nombre))
                .ForMember(dest => dest.MotivoRechazo, opt => opt.MapFrom(src => src.MotivoRechazo));
        }
    }
}
