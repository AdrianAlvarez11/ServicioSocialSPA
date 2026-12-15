using System;
using System.Collections.Generic;

namespace ServicioSocialITESRC.Models.Entities;

public partial class Alumno
{
    public int Id { get; set; }

    public string NumeroControl { get; set; } = null!;

    public string NombreCompleto { get; set; } = null!;

    public int IdCarrera { get; set; }

    public DateTime FechaRegistroSistema { get; set; }

    public int TotalHoras { get; set; }

    public virtual ICollection<Alumnoconstancia> Alumnoconstancia { get; set; } = new List<Alumnoconstancia>();

    public virtual Carrera IdCarreraNavigation { get; set; } = null!;

    public virtual ICollection<DispositivoNotificacion> DispositivoNotificacion { get; set; } = new List<DispositivoNotificacion>();

    public virtual ICollection<Tramite> Tramite { get; set; } = new List<Tramite>();
}
