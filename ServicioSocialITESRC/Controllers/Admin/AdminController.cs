using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ServicioSocialITESRC.Services;

namespace ServicioSocialITESRC.Controllers.Admin
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Policy = "AdminPolicy")]
    public class AdminController : ControllerBase
    {
        private readonly AdminService adminService;

        public AdminController(AdminService adminService)
        {
            this.adminService = adminService;
        }

        [HttpGet]
        public IActionResult Dashboard()
        {
            return Ok("Este es un contenido solo para administradores.");
        }

        [HttpGet("metricas")]
        public IActionResult ObtenerMetricasDashboard()
        {
            return Ok(adminService.ObtenerMetricasDashboard());
        }
    }
}
