using System.ComponentModel.DataAnnotations;

namespace ServicioSocialITESRC.Models.DTOs;

public sealed class WebPushSubscriptionDTO
{
    [Required, Url, StringLength(2048, MinimumLength = 10)]
    public string Endpoint { get; set; } = "";

    [Required, StringLength(256, MinimumLength = 20)]
    public string P256dh { get; set; } = "";

    [Required, StringLength(128, MinimumLength = 8)]
    public string Auth { get; set; } = "";
}

public sealed class ResultadoPruebaPushDTO
{
    public bool Configurado { get; set; }
    public int DispositivosActivos { get; set; }
    public int Enviados { get; set; }
    public int Fallidos { get; set; }
    public string Mensaje { get; set; } = "";
}
