using System;
using System.Collections.Generic;

namespace ServicioSocialITESRC.Models.Entities;

public partial class Administrador
{
    public int Id { get; set; }

    public string Correo { get; set; } = null!;
}
