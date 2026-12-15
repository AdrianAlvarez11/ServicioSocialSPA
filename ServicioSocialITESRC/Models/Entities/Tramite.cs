using System;
using System.Collections.Generic;

namespace ServicioSocialITESRC.Models.Entities;

public partial class Tramite
{
    public int Id { get; set; }

    public int IdAlumno { get; set; }

    public DateTime? FechaInicio { get; set; }

    public DateTime? FechaCierre { get; set; }

    public int IdEstado { get; set; }

    public int? TotalHoras { get; set; }

    public int? CalificacionTotal { get; set; }

    public virtual Cartacompromiso? Cartacompromiso { get; set; }

    public virtual Cartapresentacion? Cartapresentacion { get; set; }

    public virtual Cartaterminacion? Cartaterminacion { get; set; }

    public virtual Alumno IdAlumnoNavigation { get; set; } = null!;

    public virtual Estados IdEstadoNavigation { get; set; } = null!;

    public virtual ICollection<Reporte> Reporte { get; set; } = new List<Reporte>();

    public virtual Solicitudserviciosocial? Solicitudserviciosocial { get; set; }
}
