using System;

namespace ServicioSocialITESRC.Models.Entities;

public partial class DispositivoNotificacion
{
    public int Id { get; set; }

    public int IdAlumno { get; set; }

    public string Endpoint { get; set; } = null!;

    public string EndpointHash { get; set; } = null!;

    public string P256dh { get; set; } = null!;

    public string Auth { get; set; } = null!;

    public string Plataforma { get; set; } = null!;

    public bool Activo { get; set; }

    public DateTime FechaRegistro { get; set; }

    public DateTime? FechaUltimaActividad { get; set; }

    public virtual Alumno IdAlumnoNavigation { get; set; } = null!;
}
