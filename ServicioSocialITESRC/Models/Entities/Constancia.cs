using System;
using System.Collections.Generic;

namespace ServicioSocialITESRC.Models.Entities;

public partial class Constancia
{
    public int Id { get; set; }

    public int Horas { get; set; }

    public DateTime FechaRegistro { get; set; }

    public string NombreDocumento { get; set; } = string.Empty;

    public bool Activa { get; set; } = true;

    public virtual ICollection<Alumnoconstancia> Alumnoconstancia { get; set; } = new List<Alumnoconstancia>();
}
