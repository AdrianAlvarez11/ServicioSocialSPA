using System;
using System.Collections.Generic;

namespace ServicioSocialITESRC.Models.Entities;

public partial class Alumnoconstancia
{
    public int Id { get; set; }

    public int IdAlumno { get; set; }

    public int IdConstancia { get; set; }

    public virtual Alumno IdAlumnoNavigation { get; set; } = null!;

    public virtual Constancia IdConstanciaNavigation { get; set; } = null!;
}
