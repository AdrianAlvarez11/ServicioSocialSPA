using Azure.Core;
using Azure.Identity;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Graph;
using Microsoft.Graph.Models;
using Microsoft.Identity.Client;
using Microsoft.IdentityModel.Tokens;
using ServicioSocialITESRC.Common.Constants;
using ServicioSocialITESRC.Models.DTOs;
using ServicioSocialITESRC.Services;
using System.IdentityModel.Tokens.Jwt;
using System.Net.Http.Headers;
using System.Runtime.Intrinsics.X86;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using static System.Net.WebRequestMethods;

namespace ServicioSocialITESRC.Controllers
{
    [Route("api/[controller]")]
    [ApiController]

    public class AuthController : ControllerBase
    {
        private readonly IConfiguration configuration;
        private readonly AdminService adminService;
        private readonly AlumnoService alumnoService;
        private readonly AuthService authService;

        public AuthController(IConfiguration configuration, AdminService adminService, AlumnoService alumnoService, AuthService authService)
        {
            this.configuration = configuration;
            this.adminService = adminService;
            this.alumnoService = alumnoService;
            this.authService = authService;
        }


        [HttpGet("login-microsoft")]
        [AllowAnonymous]
        public IActionResult loginMicrosoft()
        {
            // Redirige a Microsoft
            return Challenge(new AuthenticationProperties { RedirectUri = "/html/login.html" }, OpenIdConnectDefaults.AuthenticationScheme);
        }

        [HttpGet("login-sistema")]
        [AllowAnonymous]
        public async Task<IActionResult> loginSistema()
        {
            try
            {
                if (User.Identity == null || !User.Identity.IsAuthenticated)
                    return Unauthorized();

                var res = authService.IniciarSesion(User.FindFirst("name")?.Value ?? "", User.Identity.Name ?? "");

                if (res.Error != null)
                {
                    return Unauthorized(res);
                }
                else
                {
                    var identity = (ClaimsIdentity?)User.Identity;
                    if (identity != null)
                    {
                        if (!identity.HasClaim(ClaimTypes.Role, res.Rol ?? ""))
                        {
                            identity.AddClaim(new Claim(ClaimTypes.Role, res.Rol ?? ""));
                        }

                        if (!identity.HasClaim("UserId", res.Id.ToString()))
                        {
                            identity.AddClaim(new Claim("UserId", res.Id.ToString()));
                        }

                        if (res.Rol == "Alumno" && !string.IsNullOrEmpty(User.Identity.Name) && User.Identity.Name.Length >= 8)
                        {
                            var numeroControl = User.Identity.Name.Substring(0, 8);
                            if (!identity.HasClaim("NumeroControl", numeroControl))
                            {
                                identity.AddClaim(new Claim("NumeroControl", numeroControl));
                            }
                        }

                        if (!identity.HasClaim(claim => claim.Type == AuthSessionConstants.SessionStartedClaim))
                        {
                            identity.AddClaim(new Claim(
                                AuthSessionConstants.SessionStartedClaim,
                                DateTimeOffset.UtcNow.ToString("O", System.Globalization.CultureInfo.InvariantCulture)));
                        }

                        await HttpContext.SignInAsync(
                            CookieAuthenticationDefaults.AuthenticationScheme,
                            new ClaimsPrincipal(identity),
                            new AuthenticationProperties
                            {
                                IsPersistent = true,
                                ExpiresUtc = DateTimeOffset.UtcNow.AddDays(AuthSessionConstants.IdleTimeoutDays)
                            });
                    }

                    return Ok(res);
                }
            }
            catch
            {
                return StatusCode(500, "No se pudo acceder a la información de la cuenta. Intenta nuevamente más tarde.");
            }
        }

        [HttpGet("logout")]
        [AllowAnonymous]
        public IActionResult Logout()
        {
            return SignOut(new AuthenticationProperties { RedirectUri = "/html/login.html" },
                CookieAuthenticationDefaults.AuthenticationScheme,
                OpenIdConnectDefaults.AuthenticationScheme);
        }
    }
}
