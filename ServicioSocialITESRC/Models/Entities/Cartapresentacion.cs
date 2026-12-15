using System;
using System.Collections.Generic;

namespace ServicioSocialITESRC.Models.Entities;

public partial class Cartapresentacion
{
    public int Id { get; set; }

    public int IdTramite { get; set; }

    public int IdEstado { get; set; }

    public DateTime? FechaEnvioUtc { get; set; }

    public DateTime? FechaRevisionUtc { get; set; }

    public string? MotivoRechazo { get; set; }

    public virtual Estados IdEstadoNavigation { get; set; } = null!;

    public virtual Tramite IdTramiteNavigation { get; set; } = null!;
}
