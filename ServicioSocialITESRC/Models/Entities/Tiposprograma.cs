using System;
using System.Collections.Generic;

namespace ServicioSocialITESRC.Models.Entities;

public partial class Tiposprograma
{
    public int Id { get; set; }

    public string? Nombre { get; set; }

    public virtual ICollection<Solicitudserviciosocial> Solicitudserviciosocial { get; set; } = new List<Solicitudserviciosocial>();
}
