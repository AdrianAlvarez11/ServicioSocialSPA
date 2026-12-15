/*import { jwtDecode } from "https://cdn.jsdelivr.net/npm/jwt-decode/+esm";*/

let loginEjecutado = false;

document.addEventListener("DOMContentLoaded", () => {

    const btn = document.getElementById("btnLogin");

    if (!loginEjecutado) {
        loginEjecutado = true;
        loginSistema();       
    }

    async function loginSistema() {
        try {
            const res = await fetch("/api/auth/login-sistema");

            // La pantalla de login consulta este endpoint sin sesión; 401 es esperado.
            if (res.status === 401) {
                return;
            }

            const data = await res.json();
            if (res.status == 200) {
                if (data.rol == "Alumno") {
                    window.location.href = "/html/alumno.html"
                }
                else if (data.rol == "Admin") {
                    window.location.href = "/html/admin.html"
                }
            }
            else {
                if (data.error) {
                    window.mostrarAviso(data.error);
                    try { sessionStorage.setItem('avisoInicioSesion', String(data.error)); } catch {}
                    window.location.href = "/api/auth/logout"; // quitar la cuenta si no es válida.
                }
                else { 

                }
            }
        }
        catch {
            window.mostrarAviso("No se pudo iniciar sesión. Inténtalo de nuevo.");
        }
    }

    btn.addEventListener("click", () => {

        window.location.href = "/api/auth/login-microsoft";
    })
})

