using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Models.Entities;
using ServicioSocialITESRC.Repositories;

namespace ServicioSocialITESRC.Controllers.Admin;

[Route("api/[controller]")]
[ApiController]
[Authorize(Policy = "AdminPolicy")]
public class AdminCarrerasController : ControllerBase
{
    private readonly Repository<Carrera> carreras;

    public AdminCarrerasController(Repository<Carrera> carreras)
    {
        this.carreras = carreras;
    }

    [HttpGet]
    public IActionResult ObtenerCarreras()
    {
        var resultado = carreras.Query()
            .AsNoTracking()
            .Where(carrera => carrera.Activa)
            .OrderBy(carrera => carrera.NombreCarrera)
            .Select(carrera => new CarreraAdminDTO
            {
                Id = carrera.Id,
                NombreCarrera = carrera.NombreCarrera,
                LetraCarrera = carrera.LetraCarrera.Trim()
            })
            .ToList();

        return Ok(resultado);
    }

    [HttpPost]
    public IActionResult CrearCarrera([FromBody] CarreraAdminEdicionDTO dto)
    {
        if (!TryNormalize(dto, out var nombre, out var letra, out var error))
            return BadRequest(new { mensaje = error });

        if (carreras.Query().Any(carrera => carrera.NombreCarrera.ToLower() == nombre.ToLower()))
            return Conflict(new { mensaje = "Ya existe una carrera con ese nombre." });
        if (carreras.Query().Any(carrera => carrera.LetraCarrera == letra))
            return Conflict(new { mensaje = "Esa letra de control ya está asignada." });

        var carrera = new Carrera { NombreCarrera = nombre, LetraCarrera = letra, Activa = true };
        carreras.Insert(carrera);
        return Created($"/api/AdminCarreras/{carrera.Id}", ToDTO(carrera));
    }

    [HttpPut("{id:int}")]
    public IActionResult EditarCarrera(int id, [FromBody] CarreraAdminEdicionDTO dto)
    {
        var carrera = carreras.Query().FirstOrDefault(item => item.Id == id && item.Activa);
        if (carrera is null)
            return NotFound(new { mensaje = "No se encontró la carrera." });

        if (!TryNormalize(dto, out var nombre, out var letra, out var error))
            return BadRequest(new { mensaje = error });

        if (carreras.Query().Any(item => item.Id != id && item.NombreCarrera.ToLower() == nombre.ToLower()))
            return Conflict(new { mensaje = "Ya existe una carrera con ese nombre." });
        if (carreras.Query().Any(item => item.Id != id && item.LetraCarrera == letra))
            return Conflict(new { mensaje = "Esa letra de control ya está asignada." });

        carrera.NombreCarrera = nombre;
        carrera.LetraCarrera = letra;
        carreras.Update(carrera);
        return Ok(ToDTO(carrera));
    }

    [HttpDelete("{id:int}")]
    public IActionResult DesactivarCarrera(int id)
    {
        var carrera = carreras.Query().FirstOrDefault(item => item.Id == id && item.Activa);
        if (carrera is null)
            return NotFound(new { mensaje = "No se encontró la carrera." });

        carrera.Activa = false;
        carreras.Update(carrera);
        return NoContent();
    }

    private static bool TryNormalize(
        CarreraAdminEdicionDTO dto,
        out string nombre,
        out string letra,
        out string error)
    {
        nombre = (dto.NombreCarrera ?? string.Empty).Trim();
        letra = (dto.LetraCarrera ?? string.Empty).Trim().ToUpperInvariant();
        error = string.Empty;

        if (nombre.Length is < 1 or > 100)
            error = "El nombre debe tener entre 1 y 100 caracteres.";
        else if (letra.Length != 1 || !char.IsLetter(letra[0]))
            error = "La letra de control debe ser una sola letra.";

        return error.Length == 0;
    }

    private static CarreraAdminDTO ToDTO(Carrera carrera) => new()
    {
        Id = carrera.Id,
        NombreCarrera = carrera.NombreCarrera,
        LetraCarrera = carrera.LetraCarrera.Trim()
    };
}
