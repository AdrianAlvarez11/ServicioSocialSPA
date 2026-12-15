using System;
using System.Collections.Generic;

namespace ServicioSocialITESRC.Models.Entities;

public partial class Solicitudserviciosocial
{
    public int Id { get; set; }

    public int IdTramite { get; set; }

    public string? Sexo { get; set; }

    public string? Domicilio { get; set; }

    public string? Telefono { get; set; }

    public string? Periodo { get; set; }

    public int? Semestre { get; set; }

    public int? IdDependencia { get; set; }
    public string? NombreDependencia { get; set; }


    public string? LugarDireccion { get; set; }

    public string? TitularDependencia { get; set; }
    public string? PuestoTitularDependencia { get; set; }

    public string? NombrePrograma { get; set; }
    public bool Externo { get; set; } = false;

    public DateOnly? FechaInicioPrograma { get; set; }

    public DateOnly? FechaFinPrograma { get; set; }

    public string? ProgramaActividades { get; set; }

    public int? IdTipoPrograma { get; set; }

    public int IdEstado { get; set; }

    public DateTime? FechaEnvioUtc { get; set; }

    public DateTime? FechaRevisionUtc { get; set; }

    public string? MotivoRechazo { get; set; }

    public virtual Dependencia? IdDependenciaNavigation { get; set; }

    public virtual Estados IdEstadoNavigation { get; set; } = null!;

    public virtual Tiposprograma? IdTipoProgramaNavigation { get; set; }

    public virtual Tramite IdTramiteNavigation { get; set; } = null!;
}
