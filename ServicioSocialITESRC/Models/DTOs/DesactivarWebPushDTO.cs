using System.ComponentModel.DataAnnotations;

namespace ServicioSocialITESRC.Models.DTOs;

public sealed class DesactivarWebPushDTO
{
    [Required, Url, StringLength(2048, MinimumLength = 10)]
    public string Endpoint { get; set; } = "";
}
