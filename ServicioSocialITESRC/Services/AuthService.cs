using Microsoft.AspNetCore.Http.HttpResults;
using ServicioSocialITESRC.Models.DTOs;
using System.IdentityModel.Tokens.Jwt;
using System.Text.Json;

namespace ServicioSocialITESRC.Services
{
    public class AuthService
    {
        private readonly AdminService adminService;
        private readonly AlumnoService alumnoService;

        public AuthService(AdminService adminService, AlumnoService alumnoService)
        {
            this.adminService = adminService;
            this.alumnoService = alumnoService;
        }

        public ResultadoLoginDTO IniciarSesion(string nombre, string correo)
        {
            if (string.IsNullOrWhiteSpace(nombre) || string.IsNullOrWhiteSpace(correo))
            {
                throw new ArgumentException();
            }
            var admin = adminService.ExisteAdmin(correo);
            if (admin.res)
            {
                return new ResultadoLoginDTO { Id = admin.id, Rol = "Admin" };
            }

            var numcontrol = correo.Substring(0, 8);

            var alumno = alumnoService.ExisteAlumno(numcontrol, nombre);

            if (alumno.res)
            {
                return new ResultadoLoginDTO { Id = alumno.id, Rol = "Alumno" };
            }
            else
            {
                try
                {
                    var id = alumnoService.RegistrarAlumno(numcontrol, nombre);

                    return new ResultadoLoginDTO { Id = id, Rol = "Alumno" };
                }
                catch (Exception ex)
                {
                    return new ResultadoLoginDTO { Error = ex.Message };
                }
            }
        }
    }
}
