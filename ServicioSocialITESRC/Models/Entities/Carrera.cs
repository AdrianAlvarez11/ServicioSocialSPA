using System;
using System.Collections.Generic;

namespace ServicioSocialITESRC.Models.Entities;

public partial class Carrera
{
    public int Id { get; set; }

    public string NombreCarrera { get; set; } = null!;

    public string LetraCarrera { get; set; } = null!;

    public bool Activa { get; set; }

    public virtual ICollection<Alumno> Alumno { get; set; } = new List<Alumno>();
}
