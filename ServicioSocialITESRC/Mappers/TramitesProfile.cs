using AutoMapper;
using ServicioSocialITESRC.Common.Constants;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;

namespace ServicioSocialITESRC.Mappers
{
    public class TramitesProfile : Profile
    {
        public TramitesProfile() 
        {
            CreateMap<SolicitudDTO, Solicitudserviciosocial>()
                 .ForMember(dest => dest.Id, opt => opt.Ignore())
                 .ForMember(dest => dest.IdTramite, opt => opt.Ignore())
                 .ForMember(dest => dest.Sexo, opt => opt.Ignore())
                 .ForMember(dest => dest.MotivoRechazo, opt => opt.MapFrom(src => src.Observaciones))

                 //.ForMember(dest => dest.IdEstado,
                 //    opt => opt.MapFrom(src =>
                 //        src.Enviar
                 //            ? EstadosEnum.Estados.EnRevision
                 //            : EstadosEnum.Estados.Borrador))

                 .ForMember(dest => dest.FechaInicioPrograma,
                     opt => opt.MapFrom(src =>
                         src.FechaInicioPrograma.HasValue? src.FechaInicioPrograma
                             : (DateOnly?)null))

                 .ForMember(dest => dest.FechaFinPrograma,
                     opt => opt.MapFrom(src =>
                         src.FechaFinPrograma.HasValue
                             ? src.FechaFinPrograma.Value
                             : (DateOnly?)null));


            // 🔥 ENTITY → DTO (SIN conversiones)
            CreateMap<Solicitudserviciosocial, SolicitudDTO>()
                .ForMember(dest => dest.Observaciones, opt => opt.MapFrom(src => src.MotivoRechazo));


            // 🔥 Alumno → ViewDTO
            CreateMap<Alumno, SolicitudViewDTO>()
                .ForMember(dest => dest.Correo,
                    opt => opt.Ignore())
                .ForMember(dest => dest.Solicitud,
                    opt => opt.Ignore())
                .ForMember(dest => dest.Carreras,
                    opt => opt.Ignore());

            CreateMap<Solicitudserviciosocial, SolicitudesListaAdminDTO>()
          .ForMember(dest => dest.Id,
              opt => opt.MapFrom(src => src.Id))

          .ForMember(dest => dest.NombreCompleto,
              opt => opt.MapFrom(src => src.IdTramiteNavigation.IdAlumnoNavigation.NombreCompleto))

          .ForMember(dest => dest.NumeroControl,
              opt => opt.MapFrom(src => src.IdTramiteNavigation.IdAlumnoNavigation.NumeroControl))

          .ForMember(dest => dest.Carrera,
              opt => opt.MapFrom(src => src.IdTramiteNavigation.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera))

           .ForMember(dest => dest.Estado,
              opt => opt.MapFrom(src => src.IdEstadoNavigation.Nombre));


     CreateMap<Solicitudserviciosocial, SolicitudAdminDTO>()

    // 🔹 ID
    .ForMember(dest => dest.Id,
        opt => opt.MapFrom(src => src.Id))

    // 🔹 Alumno
    .ForMember(dest => dest.NombreCompleto,
        opt => opt.MapFrom(src => src.IdTramiteNavigation.IdAlumnoNavigation.NombreCompleto))

    .ForMember(dest => dest.NumeroControl,
        opt => opt.MapFrom(src => src.IdTramiteNavigation.IdAlumnoNavigation.NumeroControl))
     .ForMember(dest => dest.idCarrera,
        opt => opt.MapFrom(src => src.IdTramiteNavigation.IdAlumnoNavigation.IdCarrera))
    .ForMember(dest => dest.Correo,
    opt => opt.MapFrom(src =>
        src.IdTramiteNavigation.IdAlumnoNavigation.NumeroControl + "@rcarbonifera.tecnm.mx"))
    .ForMember(dest => dest.Carrera,
        opt => opt.MapFrom(src => src.IdTramiteNavigation.IdAlumnoNavigation.IdCarreraNavigation.NombreCarrera))

    // 🔹 Datos personales y escolares (automáticos si coinciden nombres)
    .ForMember(dest => dest.Sexo,
        opt => opt.MapFrom(src => src.Sexo))

    .ForMember(dest => dest.Domicilio,
        opt => opt.MapFrom(src => src.Domicilio))

    .ForMember(dest => dest.Telefono,
        opt => opt.MapFrom(src => src.Telefono))

    .ForMember(dest => dest.Periodo,
        opt => opt.MapFrom(src => src.Periodo))

    .ForMember(dest => dest.Semestre,
        opt => opt.MapFrom(src => src.Semestre ?? 0))

    // 🔹 Programa
    .ForMember(dest => dest.LugarDireccion,
        opt => opt.MapFrom(src => src.LugarDireccion))

    .ForMember(dest => dest.Dependencia,
        opt => opt.MapFrom(src =>
            src.IdDependenciaNavigation != null
                ? src.IdDependenciaNavigation.Nombre
                : src.NombreDependencia))

    .ForMember(dest => dest.TitularDependencia,
        opt => opt.MapFrom(src => src.TitularDependencia))

    .ForMember(dest => dest.NombrePrograma,
        opt => opt.MapFrom(src => src.NombrePrograma))

    .ForMember(dest => dest.ProgramaActividades,
        opt => opt.MapFrom(src => src.ProgramaActividades))

    .ForMember(dest => dest.FechaInicioPrograma,
        opt => opt.MapFrom(src => src.FechaInicioPrograma ?? DateOnly.MinValue))

    .ForMember(dest => dest.FechaFinPrograma,
        opt => opt.MapFrom(src => src.FechaFinPrograma ?? DateOnly.MinValue))

    // 🔹 Tipo programa (ID)
    .ForMember(dest => dest.IdTipoPrograma,
        opt => opt.MapFrom(src => src.IdTipoPrograma ?? 0))
    .ForMember(dest => dest.Observaciones,
        opt => opt.MapFrom(src => src.MotivoRechazo))

    // 🔥 Ignorar listas (se llenan manualmente)
    .ForMember(dest => dest.Carreras, opt => opt.Ignore())
    .ForMember(dest => dest.DependenciasExistentes, opt => opt.Ignore())
    .ForMember(dest => dest.TiposPrograma, opt => opt.Ignore());
        }
    }
}
