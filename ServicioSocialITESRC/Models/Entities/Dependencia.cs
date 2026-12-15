using System;
using System.Collections.Generic;

namespace ServicioSocialITESRC.Models.Entities;

public partial class Dependencia
{
    public int Id { get; set; }

    public string Nombre { get; set; } = null!;

    public virtual ICollection<Solicitudserviciosocial> Solicitudserviciosocial { get; set; } = new List<Solicitudserviciosocial>();
}
