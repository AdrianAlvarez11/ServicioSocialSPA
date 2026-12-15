using System;
using System.Collections.Generic;

namespace ServicioSocialITESRC.Models.Entities;

public partial class Estados
{
    public int Id { get; set; }

    public string Nombre { get; set; } = null!;

    public virtual ICollection<Cartacompromiso> Cartacompromiso { get; set; } = new List<Cartacompromiso>();

    public virtual ICollection<Cartapresentacion> Cartapresentacion { get; set; } = new List<Cartapresentacion>();

    public virtual ICollection<Cartaterminacion> Cartaterminacion { get; set; } = new List<Cartaterminacion>();

    public virtual ICollection<Reporte> Reporte { get; set; } = new List<Reporte>();

    public virtual ICollection<Solicitudserviciosocial> Solicitudserviciosocial { get; set; } = new List<Solicitudserviciosocial>();

    public virtual ICollection<Tramite> Tramite { get; set; } = new List<Tramite>();
}
