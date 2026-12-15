const ICONO_ESTADO_VACIO_ADMIN = '<svg class="ui-empty-icon" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>';

// Formato exclusivo de lectura: no modifica el objeto recibido ni valores del formulario.
function formatearNombreVisible(nombre) {
    const particulas=new Set(['de','del','la','las','los','y','e','da','das','do','dos','van','von']);
    return String(nombre??'').trim().replace(/\s+/g,' ').toLocaleLowerCase('es-MX').replace(/\p{L}[\p{L}\p{M}]*/gu,(palabra,posicion)=>posicion>0&&particulas.has(palabra)?palabra:palabra.charAt(0).toLocaleUpperCase('es-MX')+palabra.slice(1));
}
// La concordancia es de presentación; los estados enviados a la API no cambian.
function etiquetaEstadoDocumento(estado, tipo) {
    const texto=String(estado??'');
    if(!/solicitud|carta|reporte/i.test(String(tipo)))return texto;
    const femenino=!/reporte/i.test(String(tipo));
    return texto.replace(/^(rechazad|aprobad|aceptad)[oa]$/i,(_,base)=>base.charAt(0).toUpperCase()+base.slice(1).toLowerCase()+(femenino?'a':'o'));
}
// Avisos de la aplicación; no bloquean la navegación con cuadros del navegador.
function mostrarAvisoAdmin(mensaje) {
    window.mostrarAviso(mensaje);
}
document.addEventListener('DOMContentLoaded', function() {

    //Constantes de navegacion y modales
    const label_nav = document.getElementById('label-navigation');
    const nav = document.querySelector('nav');


    //Cambiar visibilidad del panel de navegacion
    window.addEventListener('click', function(e) {
        if (label_nav.contains(e.target)) {
            nav.classList.toggle('invisible');
        }
        else if (!nav.classList.contains('invisible')) {
            const clicEnOpcion = e.target.closest('button') || e.target.closest('a');
            const clicFueraDelNav = !nav.contains(e.target);

            if (clicEnOpcion || clicFueraDelNav) {
                nav.classList.add('invisible');
            }
        }
    });
    
    
    const botonesAbrir = [...document.querySelectorAll('.abrir-modal')]
        .filter(boton => !boton.closest('#firma_Digital, #header_footer'));
    const botonesCerrar = [...document.querySelectorAll('.cancel')]
        .filter(boton => !boton.closest('#firma_Digital, #header_footer'));

    // Abrir modal
    botonesAbrir.forEach(boton => {
        boton.addEventListener('click', function(e) {
            e.preventDefault();
            const idModal = this.getAttribute('data-modal');
            const modal = document.getElementById(idModal);
            if (modal) {
                modal.classList.toggle('invisible');
            }
        });
    });
    
    // Cerrar modal
    botonesCerrar.forEach(boton => {
        boton.addEventListener('click', function(e) {
            e.preventDefault();
            const modalActivo = this.closest('.overlay');
            if (modalActivo) {
                modalActivo.classList.toggle('invisible');
            }
        });
    });

    //Todo esto es la lógica de cambiar de vistas y guardar la vista actual en el ss, 
    // cargarlo y eliminarlo
    const btnCerrarSesion = document.querySelector('.cerrar-sesion');
    const vistaGuardada = window.VistasSPA.inicial();
    if (vistaGuardada){
        CambiarVista(vistaGuardada);
    }
    
    document.querySelectorAll('[data-target]').forEach(btn => {
        btn.addEventListener('click', (event) => {
            if (btn.tagName === 'A') event.preventDefault();
            const esAccionRevision = btn.closest('[id^="revision_"]')
                && (btn.matches('button[type="submit"]') || btn.classList.contains('reject'));
            if (esAccionRevision) return;

            const idDestino = btn.getAttribute('data-target');
            const idExtra = btn.getAttribute('data-id');
            if(btn.closest('header'))reiniciarListadoAdmin(idDestino);

            if (btn.classList.contains('tab-button')) {
                document.querySelectorAll('.tabs .tab-button').forEach(tab => tab.classList.toggle('active', tab === btn));
            }

            if (idDestino === 'creacion_constancias' && !idExtra) {
                sessionStorage.removeItem('idConstancia');
            }

            CambiarVista(idDestino, idExtra);
        });
    });
    
    btnCerrarSesion.addEventListener('click', function(e) {
        sessionStorage.removeItem('idVistaAdmin');
        sessionStorage.removeItem('idConstancia');
        sessionStorage.removeItem('idReporteRevision');
        sessionStorage.removeItem(CLAVE_TRAMITE_REVISION_EXPEDIENTE);
        limpiarContextoReporteAdmin();
        limpiarTodosLosContextosRevisionCarta();
        window.location.href = '/api/auth/logout';
    });

    function CambiarVista(idVista, extraData = null){
        if (idVista === "dashboard") idVista = "validacion_solicitud";
        const vistaAnterior = sessionStorage.getItem('idVistaAdmin');
        if (vistaAnterior && vistaAnterior !== idVista) {
            limpiarContextoRevisionCartaPorVista(vistaAnterior);

            if (vistaAnterior === 'revision_reporte') {
                const contextoReporte = obtenerContextoReporteAdmin();
                if (!contextoReporte || contextoReporte.vistaRegreso !== idVista) {
                    limpiarContextoReporteAdmin();
                }
            }

            if (vistaAnterior === 'creacion_constancias') {
                sessionStorage.removeItem('idConstancia');
            }

            if (vistaAnterior.startsWith('revision_') && idVista !== 'expediente_alumno') {
                sessionStorage.removeItem(CLAVE_TRAMITE_REVISION_EXPEDIENTE);
            }
        }

        const VistaDestino = document.getElementById(idVista);
        if (VistaDestino) {
            // 1. Ocultar todas las secciones
            document.querySelectorAll('main > section').forEach(s => s.hidden = true);

            const cabeceraAdministrativa = document.getElementById('gestion-admin-chrome');
            if (cabeceraAdministrativa) {
                cabeceraAdministrativa.hidden = !['firma_Digital', 'header_footer', 'Gestion_Carreras'].includes(idVista);
            }

            // 2. Mostrar y guardar la sección con IdVista
            VistaDestino.hidden = false;
            window.VistasSPA.guardar(idVista);
            document.querySelectorAll('.tabs .tab-button').forEach(tab => tab.classList.toggle('active', tab.dataset.target === idVista));
            if(restaurarListadoAdmin(idVista))return;

            if (idVista === 'dashboard') {
                cargarMetricasDashboard();
            } else if (idVista === 'validacion_solicitud') {
                cargarSolicitudes();
            } else if (idVista === 'validacion_carta_presentacion') {
                cargarCartasPresentacion();
            } else if (idVista === 'validacion_carta_compromiso') {
                cargarCartasCompromiso();
            } else if (idVista === 'validacion_carta_terminacion') {
                cargarCartasTerminacion();
            } else if (idVista === 'validacion_reportes') {
                cargarReportesAdmin();
            } else if (idVista === 'alumnos_constancia') {
                const terminarCarga = iniciarCargaVistaAdmin('alumnos_constancia');
                cargarConstanciasAdmin().then(()=>mostrarAlumnosConstancia(sessionStorage.getItem('idConstanciaAlumnos'))).finally(terminarCarga);
            } else if (idVista === 'gestion_constancias') {
                cargarConstanciasAdmin();
            } else if (idVista === 'creacion_constancias') {
                const idConstancia = extraData || sessionStorage.getItem('idConstancia');
                if (idConstancia) {
                    cargarConstanciaAdmin(idConstancia);
                } else {
                    limpiarFormularioConstancia();
                }
            } else if (idVista === 'expediente') {
                sessionStorage.removeItem("idTramiteExpediente");
                cargarExpedientes();
            }
        }
    }




    //Esto es la lógica para extraer y comprimir las tablas mediante su icono. 
    const botonestgl = document.querySelectorAll('.btn-toggle');
    botonestgl.forEach(boton => {
        boton.addEventListener('click', (e) => {
            const icon = e.target;
            
            const contenedorTitulo = icon.parentElement;
            const divTabla = contenedorTitulo.nextElementSibling;

            if (divTabla && divTabla.classList.contains('div-table-wrap')) {

                if (divTabla.querySelector('table')) {
                
                    divTabla.classList.toggle('oculto');

                    if(icon.style.transform != "rotate(180deg)") {
                        icon.style.transform = "rotate(180deg)";
                    }
                    else {
                        icon.style.transform = "rotate(0deg)";
                    }
                }
            }
        });


        
    });

    checkAccess();

    //FORM AGREGAR ALUMNOS ESPECIALES

    document.getElementById("formAgregarAlumnos").addEventListener("submit", async function (e) {
        e.preventDefault();

        const textarea = document.getElementById("txtAlumnos");
        const numeros = textarea.value.trim();

        if (!numeros) {
            mostrarErrorModal("Debe ingresar al menos un número de control");
            return;
        }

        try {
            const response = await fetch("/api/AdminAlumno/carga", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    numeros: numeros
                })
            });

            const data = await response.json();

            if (!response.ok) {
                mostrarErrorModal("Error al procesar la solicitud");
                return;
            }

            mostrarResultado(data);
            if (data.agregados?.length) {
                document.getElementById('añadirAlumno')?.classList.add('invisible');
                textarea.value = '';
                textarea.dispatchEvent(new Event('input'));
                document.querySelector('#expediente .ui-clear')?.click();
                await cargarExpedientes();
            }

        } catch (error) {
            console.error(error);
            mostrarErrorModal("Error de conexión");
        }
    });

    document.addEventListener("click", function (e) {
        const btn = e.target.closest("button[data-id]");

        if (btn) {
            if(btn.dataset.target?.startsWith('revision_')||btn.dataset.target==='creacion_constancias')guardarPosicionListadoAdmin(btn);
            const id = btn.getAttribute("data-id");

            // 🔹 Cambiar vista
            const target = btn.getAttribute("data-target");
            if (target) {
                const seccion = document.getElementById(target);
                if (seccion) {
                    document.querySelectorAll("main > section").forEach(s => s.hidden = true);
                    seccion.hidden = false;
                    window.VistasSPA.guardar(target);
                }
            }

            if (target?.startsWith("revision_")) {
                configurarOrigenRevisionExpediente(btn);
            }

            if (target === 'revision_solicitud') {
                cargarSolicitudAdmin(
                    id,
                    btn.hasAttribute("data-origen-expediente"),
                    btn.getAttribute("data-regreso-expediente") || "expediente_alumno",
                    btn.hasAttribute("data-validar-desde-expediente")
                );
            } else if (target === 'revision_carta_presentacion') {
                cargarCartaPresentacionAdmin(btn);
            } else if (target === 'revision_carta_compromiso') {
                cargarCartaCompromisoAdmin(btn);
            } else if (target === 'revision_carta_terminacion') {
                cargarCartaTerminacionAdmin(btn);
            } else if (target === 'revision_reporte') {
                configurarContextoReporteAdmin(btn);
                cargarReporteAdmin(btn);
            } else if (target === 'creacion_constancias') {
                CambiarVista(target, id);
            }
        }
    });

    document.addEventListener("click", async function (e) {
        const btnRegresar = e.target.closest(
            "#revision_solicitud .cancel, #revision_carta_presentacion .cancel, "
            + "#revision_carta_compromiso .cancel, #revision_reporte .cancel, "
            + "#revision_carta_terminacion .cancel"
        );
        const idTramite = obtenerIdTramiteRevisionExpediente();
        const carta=btnRegresar?.closest('[id^="revision_carta_"]');
        const tipoCarta=carta?.id.replace('revision_','');
        const configCarta=CONFIGURACION_REVISION_CARTAS[tipoCarta];
        let contextoCarta;
        try {contextoCarta=JSON.parse(sessionStorage.getItem(configCarta?.claveId+'Contexto')||'null');}catch{}
        if(contextoCarta?.origenExpediente!==undefined&&['expediente_alumno','expediente_cancelado'].includes(btnRegresar?.dataset.target)){
            if(btnRegresar.dataset.target==='expediente_cancelado')await cargarExpedienteCancelado(contextoCarta.tramite);
            else await cargarExpedienteAlumno(contextoCarta.tramite);
            return;
        }

        if (btnRegresar?.closest("#revision_reporte")) {
            const contextoReporte = obtenerContextoReporteAdmin();
            if (contextoReporte
                && btnRegresar.getAttribute("data-target") === contextoReporte.vistaRegreso) {
                limpiarContextoReporteAdmin();
                sessionStorage.removeItem("idReporteRevision");

                if (contextoReporte.vistaRegreso === "expediente_cancelado") {
                    await cargarExpedienteCancelado(contextoReporte.idTramite);
                } else {
                    await cargarExpedienteAlumno(contextoReporte.idTramite);
                }
                return;
            }
        }

        if (!btnRegresar || btnRegresar.getAttribute("data-target") !== "expediente_alumno" || !idTramite) {
            return;
        }

        sessionStorage.removeItem(CLAVE_TRAMITE_REVISION_EXPEDIENTE);
        await cargarExpedienteAlumno(idTramite);
    });

    const formRevision = document.querySelector("#revision_solicitud form");
    const btnRechazar = document.querySelector("#revision_solicitud .reject");

    //-----------------SOLICITUD-----------------------
    //----------------APROBAR---RECHAZAR---SOLICITUD-----------
    formRevision.addEventListener("submit", async function (e) {
        e.preventDefault();
        await enviarEdicion(6); // 6 = Aprobado 
    });

   
    btnRechazar.addEventListener("click", async function () {
        await enviarEdicion(2); // 2 = Rechazado
        
    });


    if (vistaGuardada == "revision_solicitud") {
        let idSoli = sessionStorage.getItem("idSolicitud");
        const desdeExpediente = Boolean(obtenerIdTramiteRevisionExpediente());
        cargarSolicitudAdmin(idSoli, desdeExpediente, "expediente_alumno", desdeExpediente);
    }
    
    // Listeners and loaders for Carta Presentacion
    const btnValidarCartaPresentacion = document.querySelector('button[data-target="validacion_carta_presentacion"]');


    const formRevisionCartaPresentacion = document.querySelector("#revision_carta_presentacion form");
    const btnRechazarCartaPresentacion = document.querySelector("#revision_carta_presentacion .reject");

    if (formRevisionCartaPresentacion) {
        formRevisionCartaPresentacion.addEventListener("submit", async function (e) {
            e.preventDefault();
            await enviarEdicionCartaPresentacion(6); // 6 = Aprobado 
        });
    }

    if (btnRechazarCartaPresentacion) {
        btnRechazarCartaPresentacion.addEventListener("click", async function (e) {
            e.preventDefault();
            await enviarEdicionCartaPresentacion(2); // 2 = Rechazado
        });
    }

    // Listeners and loaders for Carta Compromiso
    const btnValidarCartaCompromiso = document.querySelector('button[data-target="validacion_carta_compromiso"]');


    // Listeners and loaders for Carta Terminacion
    const btnValidarCartaTerminacion = document.querySelector('button[data-target="validacion_carta_terminacion"]');


    const btnValidarReportes = document.querySelector('button[data-target="validacion_reportes"]');



    if (vistaGuardada == "revision_reporte") {
        const idReporte = sessionStorage.getItem("idReporteRevision");
        if (idReporte) {
            cargarReporteAdminPorId(idReporte);
        } else {
            limpiarContextoReporteAdmin();
            mostrarSeccionAdmin("validacion_reportes");
            cargarReportesAdmin();
        }
    }

    if (vistaGuardada == "revision_carta_presentacion") {
        restaurarRevisionCartaAdmin("carta_presentacion");
    } else if (vistaGuardada == "revision_carta_compromiso") {
        restaurarRevisionCartaAdmin("carta_compromiso");
    } else if (vistaGuardada == "revision_carta_terminacion") {
        restaurarRevisionCartaAdmin("carta_terminacion");
    }

    const btnBuscarExpedientes = document.getElementById("btnBuscar");
    if (btnBuscarExpedientes) {
        btnBuscarExpedientes.addEventListener("click", function () {
            paginaExpedientes = 1;
            cargarExpedientes(true);
        });
    }

    const inputAlumnoExpediente = document.getElementById("inptAlumno");
    if (inputAlumnoExpediente) {
        inputAlumnoExpediente.addEventListener("keydown", function (e) {
            if (e.key === "Enter") {
                e.preventDefault();
                paginaExpedientes = 1;
                cargarExpedientes(true);
            }
        });
    }

    const btnExpedienteAnterior = document.getElementById("btnExpedienteAnterior");
    if (btnExpedienteAnterior) {
        btnExpedienteAnterior.addEventListener("click", function () {
            if (paginaExpedientes > 1) {
                paginaExpedientes--;
                renderExpedientes();
            }
        });
    }

    const btnExpedienteSiguiente = document.getElementById("btnExpedienteSiguiente");
    if (btnExpedienteSiguiente) {
        btnExpedienteSiguiente.addEventListener("click", function () {
            const totalPaginas = Math.max(1, Math.ceil(expedientesAdmin.length / tamanioPaginaExpedientes()));
            if (paginaExpedientes < totalPaginas) {
                paginaExpedientes++;
                renderExpedientes();
            }
        });
    }

    document.addEventListener("click", function (e) {
        const fila = e.target.closest("tr[data-expediente-id],tr[data-alumno-sin-tramite]");
        if (!fila) return;
        if(fila.hasAttribute('data-alumno-sin-tramite')){mostrarAlumnoSinTramite(fila.dataset.alumnoSinTramite,fila.querySelector('button'));return;}
        const idTramite = Number(fila.getAttribute("data-expediente-id"));
        if(Number.isInteger(idTramite)&&idTramite>0){guardarPosicionListadoAdmin(fila);cargarExpedienteAlumno(idTramite);}
    });

    const btnAbrirCancelarTramite = document.getElementById("btn-abrir-cancelar-tramite");
    if (btnAbrirCancelarTramite) {
        btnAbrirCancelarTramite.addEventListener("click", function () {
            const error = document.getElementById("error-cancelar-tramite");
            if (error) error.textContent = "";
            document.getElementById("modal-cancelar-tramite")?.classList.remove("invisible");
        });
    }

    const formCancelarTramite = document.getElementById("form-cancelar-tramite");
    if (formCancelarTramite) {
        formCancelarTramite.addEventListener("submit", async function (e) {
            e.preventDefault();
            await cancelarTramiteExpediente();
        });
    }

    document.addEventListener("click", function (e) {
        const btn = e.target.closest("button[data-deshacer-aprobacion]");
        if (!btn) return;
        abrirModalDeshacerAprobacion(btn);
    });

    document.getElementById("btn-confirmar-deshacer-aprobacion")?.addEventListener("click", async function () {
        await deshacerAprobacionDocumentoExpediente();
    });

    document.getElementById("btn-cancelar-deshacer-aprobacion")?.addEventListener("click", function () {
        documentoARevertirExpediente = null;
    });

    document.getElementById("btn-historial-cancelados")?.addEventListener("click", cargarHistorialCancelados);
    document.getElementById("btn-regresar-expediente-alumno")?.addEventListener("click", function () {
        mostrarSeccionAdmin("expediente_alumno");
    });
    document.getElementById("btn-regresar-historial-cancelados")?.addEventListener("click", cargarHistorialCancelados);

    document.addEventListener("click", function (e) {
        const btn = e.target.closest("button[data-tramite-cancelado-id]");
        if (!btn) return;
        cargarExpedienteCancelado(btn.getAttribute("data-tramite-cancelado-id"));
    });


    if (vistaGuardada == "expediente_alumno") {
        const idTramiteExpediente = sessionStorage.getItem("idTramiteExpediente");
        if (idTramiteExpediente) {
            cargarExpedienteAlumno(idTramiteExpediente);
        }
    }

    if (vistaGuardada == "historial_tramites_cancelados") {
        cargarHistorialCancelados();
    }

    if (vistaGuardada == "expediente_cancelado") {
        const idTramiteCancelado = sessionStorage.getItem("idTramiteCancelado");
        if (idTramiteCancelado) cargarExpedienteCancelado(idTramiteCancelado);
    }

    const formRevisionCartaCompromiso = document.querySelector("#revision_carta_compromiso form");
    const btnRechazarCartaCompromiso = document.querySelector("#revision_carta_compromiso .reject");

    if (formRevisionCartaCompromiso) {
        formRevisionCartaCompromiso.addEventListener("submit", async function (e) {
            e.preventDefault();
            await enviarEdicionCartaCompromiso(6); // 6 = Aprobado
        });
    }

    if (btnRechazarCartaCompromiso) {
        btnRechazarCartaCompromiso.addEventListener("click", async function (e) {
            e.preventDefault();
            await enviarEdicionCartaCompromiso(2); // 2 = Rechazado
        });
    }

    const formRevisionCartaTerminacion = document.querySelector("#revision_carta_terminacion form");
    const btnRechazarCartaTerminacion = document.querySelector("#revision_carta_terminacion .reject");

    if (formRevisionCartaTerminacion) {
        formRevisionCartaTerminacion.addEventListener("submit", async function (e) {
            e.preventDefault();
            await enviarEdicionCartaTerminacion(6); // 6 = Aprobado
        });
    }

    if (btnRechazarCartaTerminacion) {
        btnRechazarCartaTerminacion.addEventListener("click", async function (e) {
            e.preventDefault();
            await enviarEdicionCartaTerminacion(2); // 2 = Rechazado
        });
    }

    const formsRevisionReporte = document.querySelectorAll("#revision_reporte form");
    const formRevisionReporte = formsRevisionReporte.length > 1 ? formsRevisionReporte[1] : null;
    const btnRechazarReporte = document.querySelector("#revision_reporte .reject");

    if (formRevisionReporte) {
        formRevisionReporte.addEventListener("submit", async function(e) {
            e.preventDefault();
            await enviarEdicionReporte(6);
        });
    }

    if (btnRechazarReporte) {
        btnRechazarReporte.addEventListener("click", async function(e) {
            e.preventDefault();
            await enviarEdicionReporte(2);
        });
    }

    const formConstancia = document.getElementById("formConstancia");
    if (formConstancia) {
        formConstancia.addEventListener("submit", async function (e) {
            e.preventDefault();
            await guardarConstanciaAdmin();
        });
    }

    document.getElementById("formFiltrosConstancias")?.addEventListener("submit", function (e) {
        e.preventDefault();
        paginaConstancias = 1;
        aplicarFiltrosConstancias(true);
    });

    document.getElementById("btnBuscarConstancias")?.addEventListener("click", function () {
        paginaConstancias = 1;
        aplicarFiltrosConstancias(true);
    });

    document.getElementById("btnConstanciaAnterior")?.addEventListener("click", function () {
        if (paginaConstancias > 1) {
            paginaConstancias--;
            renderConstanciasAdmin();
        }
    });

    document.getElementById("btnConstanciaSiguiente")?.addEventListener("click", function () {
        const totalPaginas = Math.max(1, Math.ceil(constanciasAdminFiltradas.length / tamanioPaginaConstancias()));
        if (paginaConstancias < totalPaginas) {
            paginaConstancias++;
            renderConstanciasAdmin();
        }
    });

    document.addEventListener("click", function (e) {
        const btnOrden = e.target.closest("[data-orden-constancia]");
        if (btnOrden) {
            const campo = btnOrden.getAttribute("data-orden-constancia");
            if (ordenConstanciasCampo === campo) ordenConstanciasAscendente = !ordenConstanciasAscendente;
            else {
                ordenConstanciasCampo = campo;
                ordenConstanciasAscendente = true;
            }
            paginaConstancias = 1;
            aplicarFiltrosConstancias();
            return;
        }

        const btnEditarConstancia = e.target.closest('[data-target="creacion_constancias"][data-id]');
        if (btnEditarConstancia && btnEditarConstancia.closest("#tbody-constancias")) {
            e.preventDefault();
            sessionStorage.setItem("idConstancia", btnEditarConstancia.dataset.id);
            CambiarVista("creacion_constancias", btnEditarConstancia.dataset.id);
            return;
        }

        const btnAlumnos = e.target.closest("[data-ver-alumnos-constancia]");
        if (btnAlumnos) {
            e.preventDefault();
            guardarPosicionListadoAdmin(btnAlumnos);
            mostrarAlumnosConstancia(btnAlumnos.getAttribute("data-ver-alumnos-constancia"));
            return;
        }

        const btnReactivar = e.target.closest("button[data-reactivar-constancia-id]");
        if (btnReactivar) {
            constanciaIdAReactivar = btnReactivar.getAttribute("data-reactivar-constancia-id");
            const constancia = constanciasAdmin.find(item => String(item.id) === String(constanciaIdAReactivar));
            const tramitesActivos = constancia?.tramitesActivos ?? (constancia?.alumnos || []).filter(alumno => alumno.tieneTramiteActivo).length;
            const nombre = document.getElementById("nombreConstanciaReactivar");
            const impacto = document.getElementById("impactoConstanciaReactivar");
            if (nombre) nombre.textContent = constancia?.nombreDocumento || "Constancia";
            if (impacto) impacto.textContent = `${constancia?.horas ?? 0} horas · ${constancia?.cantidadAlumnos ?? 0} alumno(s) · ${tramitesActivos} trámite(s) activo(s) afectados.`;
            document.getElementById("modalReactivarConstancia")?.classList.remove("invisible");
            return;
        }

        const btnExpedienteConstancia = e.target.closest("button[data-expediente-constancia]");
        if (btnExpedienteConstancia) {
            document.getElementById("modalAlumnosConstancia")?.classList.add("invisible");
            cargarExpedienteAlumno(btnExpedienteConstancia.getAttribute("data-expediente-constancia"));
        }
    });

    const inputArchivoConstancia = document.getElementById("constancia");
    if (inputArchivoConstancia) {
        inputArchivoConstancia.addEventListener("change", function () {
            mostrarVistaPreviaConstancia(this.files?.[0] ?? null);
        });
    }

    const modalEliminarConstancia = document.getElementById("modalEliminarConstancia");
    const btnConfirmarEliminarConstancia = document.getElementById("btnConfirmarEliminarConstancia");
    const btnConfirmarReactivarConstancia = document.getElementById("btnConfirmarReactivarConstancia");

    document.addEventListener("click", function (e) {
        const btnEliminar = e.target.closest("button[data-eliminar-constancia-id]");
        if (!btnEliminar || !modalEliminarConstancia) return;

        constanciaIdAEliminar = btnEliminar.getAttribute("data-eliminar-constancia-id");
        const constancia = constanciasAdmin.find(item => String(item.id) === String(constanciaIdAEliminar));
        const tramitesActivos = constancia?.tramitesActivos ?? (constancia?.alumnos || []).filter(alumno => alumno.tieneTramiteActivo).length;
        const nombre = document.getElementById("nombreConstanciaDesactivar");
        const impacto = document.getElementById("impactoConstanciaDesactivar");
        if (nombre) nombre.textContent = constancia?.nombreDocumento || "Constancia";
        if (impacto) impacto.textContent = `${constancia?.horas ?? 0} horas · ${constancia?.cantidadAlumnos ?? 0} alumno(s) · ${tramitesActivos} trámite(s) activo(s) afectados.`;
        modalEliminarConstancia.classList.remove("invisible");
    });

    if (btnConfirmarEliminarConstancia) {
        btnConfirmarEliminarConstancia.addEventListener("click", async function () {
            if (!constanciaIdAEliminar) return;

            try {
                const response = await fetch(`/api/admin/Constancias/${constanciaIdAEliminar}`, {
                    method: "DELETE",
                    credentials: "include"
                });

                const data = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(data.message || "No se pudo desactivar la constancia.");

                modalEliminarConstancia?.classList.add("invisible");
                constanciaIdAEliminar = null;
                await cargarConstanciasAdmin();
                mostrarAvisoAdmin(data.mensaje || "Constancia desactivada correctamente.");
            } catch (error) {
                console.error(error);
                mostrarAvisoAdmin(error.message || "No se pudo desactivar la constancia.");
            }
        });
    }

    if (btnConfirmarReactivarConstancia) {
        btnConfirmarReactivarConstancia.addEventListener("click", async function () {
            if (!constanciaIdAReactivar) return;
            await reactivarConstanciaAdmin(constanciaIdAReactivar);
        });
    }

});

const CLAVE_TRAMITE_REVISION_EXPEDIENTE = "idTramiteRevisionExpediente";
const CLAVE_REPORTE_SOLO_LECTURA = "reporteAdminSoloLectura";
const CLAVE_VISTA_REGRESO_REPORTE = "vistaRegresoReporteAdmin";
const CLAVE_TRAMITE_REPORTE = "idTramiteReporteAdmin";

function configurarContextoReporteAdmin(btn) {
    limpiarContextoReporteAdmin();
    if (!btn?.hasAttribute("data-reporte-solo-lectura")) return;

    const idTramite = Number(btn.getAttribute("data-tramite"));
    const vistaRegreso = btn.getAttribute("data-regreso-expediente");
    if (!Number.isInteger(idTramite)
        || idTramite <= 0
        || !["expediente_alumno", "expediente_cancelado"].includes(vistaRegreso)) {
        return;
    }

    sessionStorage.setItem(CLAVE_REPORTE_SOLO_LECTURA, "true");
    sessionStorage.setItem(CLAVE_VISTA_REGRESO_REPORTE, vistaRegreso);
    sessionStorage.setItem(CLAVE_TRAMITE_REPORTE, String(idTramite));
}

function obtenerContextoReporteAdmin() {
    if (sessionStorage.getItem(CLAVE_REPORTE_SOLO_LECTURA) !== "true") return null;

    const idTramite = Number(sessionStorage.getItem(CLAVE_TRAMITE_REPORTE));
    const vistaRegreso = sessionStorage.getItem(CLAVE_VISTA_REGRESO_REPORTE);
    if (!Number.isInteger(idTramite)
        || idTramite <= 0
        || !["expediente_alumno", "expediente_cancelado"].includes(vistaRegreso)) {
        limpiarContextoReporteAdmin();
        return null;
    }

    return { idTramite, vistaRegreso };
}

function limpiarContextoReporteAdmin() {
    sessionStorage.removeItem(CLAVE_REPORTE_SOLO_LECTURA);
    sessionStorage.removeItem(CLAVE_VISTA_REGRESO_REPORTE);
    sessionStorage.removeItem(CLAVE_TRAMITE_REPORTE);
}

const CONFIGURACION_REVISION_CARTAS = {
    carta_presentacion: {
        vistaRevision: "revision_carta_presentacion",
        vistaLista: "validacion_carta_presentacion",
        claveId: "idCartaPresentacion",
        claveTramite: "idTramiteCartaPresentacion",
        claveEstado: "estadoCartaPresentacion",
        claveMotivo: "motivoCartaPresentacion",
        cargarDocumento: cargarCartaPresentacionAdmin,
        cargarLista: cargarCartasPresentacion
    },
    carta_compromiso: {
        vistaRevision: "revision_carta_compromiso",
        vistaLista: "validacion_carta_compromiso",
        claveId: "idCartaCompromiso",
        claveTramite: "idTramiteCartaCompromiso",
        claveEstado: "estadoCartaCompromiso",
        claveMotivo: "motivoCartaCompromiso",
        cargarDocumento: cargarCartaCompromisoAdmin,
        cargarLista: cargarCartasCompromiso
    },
    carta_terminacion: {
        vistaRevision: "revision_carta_terminacion",
        vistaLista: "validacion_carta_terminacion",
        claveId: "idCartaTerminacion",
        claveTramite: "idTramiteCartaTerminacion",
        claveEstado: "estadoCartaTerminacion",
        claveMotivo: "motivoCartaTerminacion",
        cargarDocumento: cargarCartaTerminacionAdmin,
        cargarLista: cargarCartasTerminacion
    }
};

function guardarContextoRevisionCarta(tipo, idDocumento, idTramite, estado, motivo, referencia = null) {
    const configuracion = CONFIGURACION_REVISION_CARTAS[tipo];
    if (!configuracion) return;

    sessionStorage.setItem(configuracion.claveId, String(idDocumento));
    sessionStorage.setItem(configuracion.claveTramite, String(idTramite));
    sessionStorage.setItem(configuracion.claveEstado, String(estado || ""));
    sessionStorage.setItem(configuracion.claveMotivo, String(motivo || ""));
    if(referencia)sessionStorage.setItem(configuracion.claveId+"Contexto",JSON.stringify({...referencia.dataset}));
    else sessionStorage.removeItem(configuracion.claveId+"Contexto");
}

function limpiarContextoRevisionCarta(tipo) {
    const configuracion = CONFIGURACION_REVISION_CARTAS[tipo];
    if (!configuracion) return;

    sessionStorage.removeItem(configuracion.claveId);
    sessionStorage.removeItem(configuracion.claveId+"Contexto");
    sessionStorage.removeItem(configuracion.claveTramite);
    sessionStorage.removeItem(configuracion.claveEstado);
    sessionStorage.removeItem(configuracion.claveMotivo);
}

function limpiarTodosLosContextosRevisionCarta() {
    Object.keys(CONFIGURACION_REVISION_CARTAS).forEach(limpiarContextoRevisionCarta);
}

function limpiarContextoRevisionCartaPorVista(idVista) {
    const tipo = Object.keys(CONFIGURACION_REVISION_CARTAS).find(
        clave => CONFIGURACION_REVISION_CARTAS[clave].vistaRevision === idVista
    );
    if (tipo) limpiarContextoRevisionCarta(tipo);
}

async function restaurarRevisionCartaAdmin(tipo) {
    const configuracion = CONFIGURACION_REVISION_CARTAS[tipo];
    if (!configuracion) return;

    const idTramiteGuardado = sessionStorage.getItem(configuracion.claveTramite);
    const idTramiteOrigen = obtenerIdTramiteRevisionExpediente();
    const vieneDelMismoExpediente = Boolean(idTramiteOrigen && idTramiteGuardado)
        && Number(idTramiteOrigen) === Number(idTramiteGuardado);

    if (idTramiteOrigen && !vieneDelMismoExpediente) {
        sessionStorage.removeItem(CLAVE_TRAMITE_REVISION_EXPEDIENTE);
    }

    const estadoGuardado = sessionStorage.getItem(configuracion.claveEstado)
        || (vieneDelMismoExpediente ? "EnRevision" : "");
    const referencia = crearReferenciaRevisionRestaurada(
        sessionStorage.getItem(configuracion.claveId),
        idTramiteGuardado,
        estadoGuardado,
        sessionStorage.getItem(configuracion.claveMotivo) || ""
    );

    let contexto;
    try {contexto=JSON.parse(sessionStorage.getItem(configuracion.claveId+'Contexto')||'null');}catch{}
    if(contexto&&Number(contexto.id)===Number(sessionStorage.getItem(configuracion.claveId))&&Number(contexto.tramite)===Number(idTramiteGuardado)){
        const restaurada=document.createElement('button');Object.assign(restaurada.dataset,contexto);
        await configuracion.cargarDocumento(restaurada);return;
    }
    if (referencia) {
        await configuracion.cargarDocumento(referencia);
        return;
    }

    limpiarContextoRevisionCarta(tipo);
    sessionStorage.removeItem(CLAVE_TRAMITE_REVISION_EXPEDIENTE);
    mostrarSeccionAdmin(configuracion.vistaLista);
    await configuracion.cargarLista();
}

function configurarOrigenRevisionExpediente(btn) {
    if (btn?.hasAttribute("data-validar-desde-expediente")) {
        const idTramite = btn.getAttribute("data-tramite")
            || sessionStorage.getItem("idTramiteExpediente");

        if (idTramite) {
            sessionStorage.setItem(CLAVE_TRAMITE_REVISION_EXPEDIENTE, idTramite);
            return;
        }
    }

    sessionStorage.removeItem(CLAVE_TRAMITE_REVISION_EXPEDIENTE);
}

function guardarOrigenRevisionExpediente(idTramite) {
    if (idTramite) {
        sessionStorage.setItem(CLAVE_TRAMITE_REVISION_EXPEDIENTE, idTramite);
    }
}

function obtenerIdTramiteRevisionExpediente() {
    return sessionStorage.getItem(CLAVE_TRAMITE_REVISION_EXPEDIENTE);
}

function configurarRegresoRevision(idSeccion, vistaPredeterminada) {
    const btnCancelar = document.querySelector(`#${idSeccion} .cancel`);
    if (!btnCancelar) return;
    btnCancelar.classList.add('ui-footer-back');

    const vistaRegreso = obtenerIdTramiteRevisionExpediente()
        ? "expediente_alumno"
        : vistaPredeterminada;
    btnCancelar.setAttribute("data-target", vistaRegreso);

    const section = document.getElementById(idSeccion);
    if (section && !section.querySelector(":scope > .ui-back")) {
        const btnVolver = document.createElement("button");
        btnVolver.type = "button";
        btnVolver.className = "detail-back ui-back";
        btnVolver.textContent = "← Volver";
        btnVolver.addEventListener("click", () => btnCancelar.click());
        section.querySelector(":scope > h2")?.before(btnVolver);
    }
}

function crearReferenciaRevisionRestaurada(
    idDocumento,
    idTramite,
    estado = "EnRevision",
    motivo = "") {
    const idDocumentoValido = Number(idDocumento);
    const idTramiteValido = Number(idTramite);
    const estadoValido = String(estado || "").trim();
    const estadoNormalizado = estadoValido
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s/g, "");

    if (!Number.isInteger(idDocumentoValido)
        || idDocumentoValido <= 0
        || !Number.isInteger(idTramiteValido)
        || idTramiteValido <= 0
        || !["enrevision", "rechazado"].includes(estadoNormalizado)) {
        return null;
    }

    const referencia = document.createElement("button");
    referencia.setAttribute("data-id", String(idDocumentoValido));
    referencia.setAttribute("data-tramite", String(idTramiteValido));
    referencia.setAttribute("data-estado", estadoValido);
    referencia.setAttribute("data-motivo", String(motivo || ""));
    return referencia;
}

async function regresarAlExpedienteDespuesDeEvaluar(
    idTramite = obtenerIdTramiteRevisionExpediente()) {
    if (!idTramite) return false;

    sessionStorage.removeItem(CLAVE_TRAMITE_REVISION_EXPEDIENTE);
    await cargarExpedientes();
    await cargarExpedienteAlumno(idTramite);
    return true;
}

async function cargarMetricasDashboard() {
    const metricas = [
        'total-alumnos-registrados',
        'total-alumnos-tramite-proceso',
        'total-alumnos-tramite-liberado',
        'total-reportes-pendientes',
        'total-solicitudes-pendientes'
    ];

    try {
        const respuesta = await fetch('/api/admin/metricas', { credentials: 'include' });
        if (!respuesta.ok) {
            throw new Error(`No fue posible obtener las métricas (${respuesta.status}).`);
        }

        const datos = await respuesta.json();
        document.getElementById('total-alumnos-registrados').textContent = datos.totalAlumnosRegistrados;
        document.getElementById('total-alumnos-tramite-proceso').textContent = datos.totalAlumnosConTramiteEnProceso;
        document.getElementById('total-alumnos-tramite-liberado').textContent = datos.totalAlumnosConTramiteLiberado;
        document.getElementById('total-reportes-pendientes').textContent = datos.totalReportesPendientesRevision;
        document.getElementById('total-solicitudes-pendientes').textContent = datos.totalSolicitudesPendientesRevision;
    } catch (error) {
        console.error('Error al cargar las métricas del dashboard:', error);
        metricas.forEach(id => {
            const elemento = document.getElementById(id);
            if (elemento) elemento.textContent = '—';
        });
    }
}

function mostrarErrorModal(msg) {
    const div = document.querySelector(".validation-summary-errors");
    div.innerText = msg;
}

function mostrarResultado(data) {
    let mensaje = "";

    if (data.agregados.length > 0) {
        mensaje += "Agregados:\n" + data.agregados.join(", ") + "\n\n";
    }

    if (data.yaExistian.length > 0) {
        mensaje += "Ya existían:\n" + data.yaExistian.join(", ") + "\n\n";
    }

    if (data.invalidos.length > 0) {
        mensaje += "Inválidos:\n" + data.invalidos.join(", ") + "\n\n";
    }

    if (!mensaje) {
        mensaje = "No hubo cambios.";
    }

    mostrarAvisoAdmin(mensaje);
}

async function checkAccess() {

    try {
        const res = await fetch("/api/admin", {
            credentials: "include"
        });
        if (res == null || res.status != 200) {
            // Si la respuesta no es exitosa, redirigimos al login
            window.location.href = "/html/login.html";
            console.log(res.status);
        }
    } catch (error) {
        // Si ocurre un error en la solicitud, redirigimos al login
        window.location.href = "/html/login.html";
        console.log(error);
    }
}

//-------------------EXPEDIENTES ADMIN----------------

const posicionesListadosAdmin=new Map();
function guardarPosicionListadoAdmin(element){
    const section=element.closest('main>section');
    if(!section||!['expediente','gestion_constancias','validacion_solicitud','validacion_carta_compromiso','validacion_carta_presentacion','validacion_carta_terminacion','validacion_reportes'].includes(section.id))return;
    posicionesListadosAdmin.set(section.id,{page:window.scrollY,tables:[...section.querySelectorAll('.ui-table-scroll')].map(table=>table.scrollTop)});
}
function reiniciarListadoAdmin(id){
    posicionesListadosAdmin.delete(id);
    if(id==='expediente'){
        const form=document.querySelector('#expediente .filters-line');form?.reset();
        form?.querySelectorAll('.is-filtered').forEach(filter=>filter.classList.remove('is-filtered'));
        limpiarBusquedaExpedientes();
    }else if(id==='gestion_constancias'){
        constanciasPage.controller?.abort();constanciasPage.generation++;
        Object.assign(constanciasPage,{query:'',loading:true,error:false,total:0,hasMore:false,cursor:null});
        ordenConstanciasCampo='fechaRegistro';ordenConstanciasAscendente=false;paginaConstancias=1;constanciasAdmin=[];constanciasAdminFiltradas=[];
        document.getElementById('formFiltrosConstancias')?.reset();const input=document.getElementById('filtro_constancia_busqueda');if(input)input.value='';
        document.getElementById('gestion_constancias')?.classList.remove('filters-visible');
        document.querySelectorAll('#gestion_constancias .is-filtered').forEach(filter=>filter.classList.remove('is-filtered'));
    }else window.ServicioUI?.reiniciarValidacion(id);
    document.querySelectorAll('#'+id+' .ui-table-scroll').forEach(table=>table.scrollTop=0);
}
function restaurarListadoAdmin(id){
    const saved=posicionesListadosAdmin.get(id);if(!saved)return false;
    const available=id==='expediente'?busquedaExpedientes.searched&&!busquedaExpedientes.loading&&!busquedaExpedientes.error
        :id==='gestion_constancias'?!constanciasPage.loading&&!constanciasPage.error:window.ServicioUI?.puedeRestaurarValidacion(id);
    if(!available)return false;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(document.getElementById(id)?.hidden)return;
        document.querySelectorAll('#'+id+' .ui-table-scroll').forEach((table,index)=>table.scrollTop=saved.tables[index]||0);
        window.scrollTo(0,saved.page);
    }));
    return true;
}

let expedientesAdmin = [];
const busquedaExpedientes={query:'',searched:false,loading:false,error:false,generation:0};
window.obtenerInformacionExpedientes = () => ["Alumno\tNo. de control\tCarrera\tEstado", ...expedientesAdmin.map(expediente => (expediente.tieneTramite===false||!Number(expediente.idTramite)?["—",expediente.numeroControl,"—","—"]:[expediente.nombreCompleto, expediente.numeroControl, expediente.carrera, expediente.estado]).join("\t"))].join("\n");
let paginaExpedientes = 1;
const tamanioPaginaExpedientes = () => window.matchMedia("(max-width: 999px)").matches ? 12 : 16;
let catalogosExpedienteCargados = false;
let constanciasAdmin = [];
const constanciasPage={query:'',loading:false,error:false,total:0,hasMore:false,cursor:null,generation:0,careers:[],years:[]};
const alumnosConstanciaPage={id:0,items:[],loading:false,error:false,total:0,hasMore:false,cursor:null,generation:0};
let constanciasAdminFiltradas = [];
let paginaConstancias = 1;
const tamanioPaginaConstancias = () => innerWidth < 1000 ? 6 : Number.MAX_SAFE_INTEGER;
let ordenConstanciasCampo = "fechaRegistro";
let ordenConstanciasAscendente = false;
let constanciaPreviewObjectUrl = null;
let constanciaIdAEliminar = null;
let constanciaIdAReactivar = null;

async function cargarCatalogosExpediente() {
    if (catalogosExpedienteCargados) return;

    try {
        const response = await fetch("/api/AdminTramites/expedientes/catalogos", { credentials: "include" });
        if (!response.ok) throw new Error("No se pudieron cargar los filtros");

        const data = await response.json();
        llenarSelectExpediente("filtro_carrera", data.carreras, "Todas");
        llenarSelectExpediente("filtro_estado", data.estados, "Todos");
        llenarSelectSimple("filtro_anio_ingreso", data.aniosIngreso, "Todos");
        llenarSelectSimple("filtro_anio_fin", data.aniosFinalizacion, "Todos");
        catalogosExpedienteCargados = true;
    } catch (error) {
        console.error("Error al cargar catalogos de expediente:", error);
    }
}

function llenarSelectExpediente(id, items, textoDefault) {
    const select = document.getElementById(id);
    if (!select) return;

    select.innerHTML = `<option value="">${textoDefault}</option>`;
    (items || []).forEach(item => {
        const option = document.createElement("option");
        option.value = item.id;
        option.textContent = item.nombre;
        select.appendChild(option);
    });
}

function llenarSelectSimple(id, items, textoDefault) {
    const select = document.getElementById(id);
    if (!select) return;

    select.innerHTML = `<option value="">${textoDefault}</option>`;
    (items || []).forEach(item => {
        const option = document.createElement("option");
        option.value = item;
        option.textContent = item;
        select.appendChild(option);
    });
}

function actualizarBusquedaExpedientesUI(){
    const section=document.getElementById('expediente');if(!section)return;
    const state=busquedaExpedientes,toolbar=section.querySelector('.management-toolbar'),filters=section.querySelector('.filters-line'),table=section.querySelector('.section-tabla'),counter=section.querySelector('.expediente-count');
    if(filters)filters.hidden=!state.searched;
    const noResults=state.searched&&!state.loading&&!state.error&&!expedientesAdmin.length;
    if(table)table.hidden=!state.searched||noResults;
    if(counter)counter.hidden=!state.searched||state.loading||state.error||!expedientesAdmin.length;
    const copy=section.querySelector('#copy-students');if(copy)copy.disabled=!state.searched||state.loading||state.error||!expedientesAdmin.length;
    const toggle=section.querySelector('.mobile-filter-toggle');if(toggle)toggle.hidden=!state.searched||innerWidth>=1000;
    let prompt=section.querySelector('.expediente-search-prompt');
    if(!prompt&&toolbar){prompt=document.createElement('div');prompt.className='empty expediente-search-prompt';prompt.setAttribute('role','status');prompt.innerHTML=ICONO_ESTADO_VACIO_ADMIN+'<h3>Haz una búsqueda</h3><p>Escribe el nombre o número de control para consultar expedientes.</p>';(filters||toolbar).after(prompt);}
    if(prompt){
        if(filters&&filters.nextElementSibling!==prompt)filters.after(prompt);
        prompt.hidden=state.searched&&!noResults;
        const title=noResults?'No encontramos expedientes':'Haz una búsqueda';
        const description=noResults?'Prueba con otro nombre, número de control o cambia los filtros.':'Escribe el nombre o número de control para consultar expedientes.';
        if(prompt.querySelector('h3').textContent!==title)prompt.querySelector('h3').textContent=title;
        if(prompt.querySelector('p').textContent!==description)prompt.querySelector('p').textContent=description;
    }
    section.classList.toggle('expediente-search-ready',state.searched);
    section.setAttribute('aria-busy',String(state.loading));
}
function errorBusquedaExpedientes(message=''){
    const section=document.getElementById('expediente'),input=document.getElementById('inptAlumno');if(!section||!input)return;
    let error=section.querySelector('#expediente-search-error');
    if(!error){error=document.createElement('p');error.id='expediente-search-error';error.className='field-error';error.setAttribute('role','alert');section.querySelector('.management-toolbar')?.after(error);}
    error.textContent=message;error.hidden=!message;input.setAttribute('aria-invalid',String(!!message));input.setAttribute('aria-describedby',error.id);
    if(message)input.focus();
}
function limpiarBusquedaExpedientes(){
    const state=busquedaExpedientes;state.controller?.abort();state.generation++;Object.assign(state,{query:'',searched:false,loading:false,error:false});
    expedientesAdmin=[];paginaExpedientes=1;document.getElementById('inptAlumno').value='';
    document.getElementById('expediente')?.parentElement.classList.remove('filters-visible');
    errorBusquedaExpedientes();renderExpedientes();actualizarBusquedaExpedientesUI();
}
async function cargarExpedientes(buscar=false) {
    const state=busquedaExpedientes,input=document.getElementById('inptAlumno');
    if(buscar){
        const query=input?.value.trim()||'';
        if(!query){errorBusquedaExpedientes();return;}
        if(query.length>200){errorBusquedaExpedientes('La búsqueda admite hasta 200 caracteres.');return;}
        errorBusquedaExpedientes();
        if(!state.searched){document.getElementById('expediente')?.parentElement.classList.add('filters-visible');const toggle=document.querySelector('#expediente .mobile-filter-toggle');toggle?.setAttribute('aria-expanded','true');}
        state.query=query;state.searched=true;
    }
    if(!state.searched){actualizarBusquedaExpedientesUI();return;}
    state.controller?.abort();const controller=new AbortController();state.controller=controller;const generation=++state.generation;
    state.loading=true;state.error=false;actualizarBusquedaExpedientesUI();
    const tbody=document.getElementById('tbody-expedientes');if(tbody)tbody.innerHTML='<tr><td colspan="4" class="ui-loading-lines" role="status" aria-label="Cargando expedientes"></td></tr>';
    const params=new URLSearchParams({alumno:state.query});
    agregarParametroFiltro(params,'idCarrera',document.getElementById('filtro_carrera')?.value);
    agregarParametroFiltro(params,'idEstado',document.getElementById('filtro_estado')?.value);
    agregarParametroFiltro(params,'anioIngreso',document.getElementById('filtro_anio_ingreso')?.value);
    agregarParametroFiltro(params,'anioFinalizacion',document.getElementById('filtro_anio_fin')?.value);
    try{
        await cargarCatalogosExpediente();
        if(generation!==state.generation)return;
        const response=await fetch('/api/AdminTramites/expedientes?'+params,{credentials:'include',cache:'no-store',signal:controller.signal});
        if(!response.ok)throw Error('No se pudieron cargar los expedientes.');const data=await response.json();
        if(!Array.isArray(data))throw Error('Respuesta inválida');if(generation!==state.generation)return;
        expedientesAdmin=data;paginaExpedientes=1;renderExpedientes();
    }catch(error){if(error.name==='AbortError'||generation!==state.generation)return;state.error=true;expedientesAdmin=[];
        if(tbody)tbody.innerHTML='<tr><td colspan="4">No se pudieron cargar los expedientes. Inténtalo de nuevo.</td></tr>';
    }finally{if(generation===state.generation){state.loading=false;actualizarBusquedaExpedientesUI();}}
}

function agregarParametroFiltro(params, nombre, valor) {
    if (valor !== undefined && valor !== null && valor !== "") {
        params.append(nombre, valor);
    }
}

function renderExpedientes() {
    if(!busquedaExpedientes.searched){const body=document.getElementById('tbody-expedientes');if(body)body.replaceChildren();actualizarBusquedaExpedientesUI();return;}
    const tbody = document.getElementById("tbody-expedientes");
    if (!tbody) return;

    if (!expedientesAdmin.length) {
        tbody.replaceChildren();
        const contador = document.querySelector('.expediente-count');
        if (contador) contador.textContent = '0 de 0 expedientes cargados';
        actualizarPaginacionExpedientes();
        return;
    }

    const inicio = 0;
    const pagina = expedientesAdmin.slice(inicio, paginaExpedientes * tamanioPaginaExpedientes());

    tbody.innerHTML = pagina.map(expediente => expediente.tieneTramite===false||!Number(expediente.idTramite)?`
        <tr class="expediente-no-tramite" data-alumno-sin-tramite="${escapeHtml(expediente.numeroControl)}">
            <td><button type="button" class="student-link" aria-label="Ver alumno ${escapeHtml(expediente.numeroControl)}"><span class="student-name-placeholder">—</span><span class="student-control-mobile">${escapeHtml(expediente.numeroControl)}</span></button></td>
            <td class="desktop-control">${escapeHtml(expediente.numeroControl)}</td>
            <td><span class="career-full">—</span><span class="career-short">—</span></td><td>—</td>
        </tr>`:`
        <tr data-expediente-id="${expediente.idTramite}">
            <td><button type="button" class="student-link">${escapeHtml(formatearNombreVisible(expediente.nombreCompleto))}</button><span class="mobile-control">${escapeHtml(expediente.numeroControl)}</span></td>
            <td class="desktop-control">${escapeHtml(expediente.numeroControl)}</td>
            <td><span class="career-full">${escapeHtml(expediente.carrera)}</span><span class="career-short" title="${escapeHtml(expediente.carrera)}">${escapeHtml((expediente.numeroControl.match(/[A-Z]/) || [""])[0])}</span></td>
            <td>${escapeHtml(expediente.estado)}</td>
        </tr>
    `).join("");

    const contador = document.querySelector(".expediente-count");
    if (contador) contador.textContent = `${pagina.length} de ${expedientesAdmin.length} expedientes cargados`;
    actualizarPaginacionExpedientes();
}

let modalAlumnoSinTramite=null,focoAlumnoSinTramite=null;
function mostrarAlumnoSinTramite(numeroControl,foco){
    if(!modalAlumnoSinTramite){
        const modal=document.createElement('dialog');modal.className='expediente-no-process-dialog';modal.setAttribute('aria-labelledby','no-process-title');modal.setAttribute('aria-describedby','no-process-description');
        modal.innerHTML='<h2 id="no-process-title">Sin trámite registrado</h2><p id="no-process-description">El alumno con número de control <strong></strong> todavía no tiene ningún trámite registrado.</p><div class="dialog-actions"><button type="button" class="button primary">Entendido</button></div>';
        modal.querySelector('button').onclick=()=>modal.close();modal.addEventListener('close',()=>{if(focoAlumnoSinTramite?.isConnected)focoAlumnoSinTramite.focus();});document.body.append(modal);modalAlumnoSinTramite=modal;
    }
    modalAlumnoSinTramite.querySelector('strong').textContent=numeroControl;focoAlumnoSinTramite=foco||document.activeElement;
    if(!modalAlumnoSinTramite.open)modalAlumnoSinTramite.showModal();
}

function actualizarPaginacionExpedientes() {
    const totalPaginas = Math.max(1, Math.ceil(expedientesAdmin.length / tamanioPaginaExpedientes()));
    const lblPagina = document.getElementById("lblPaginaExpedientes");
    const btnAnterior = document.getElementById("btnExpedienteAnterior");
    const btnSiguiente = document.getElementById("btnExpedienteSiguiente");

    if (lblPagina) lblPagina.textContent = `${paginaExpedientes} / ${totalPaginas}`;
    if (btnAnterior) btnAnterior.disabled = paginaExpedientes <= 1;
    if (btnSiguiente) {
        btnSiguiente.disabled = paginaExpedientes >= totalPaginas;
        btnSiguiente.hidden = paginaExpedientes >= totalPaginas;
        btnSiguiente.textContent = "Cargar más";
    }
}

async function cargarConstanciasAdmin(reset=true) {
    const state=constanciasPage;
    if(!reset&&(state.loading||!state.hasMore))return;
    if(reset){state.controller?.abort();state.generation++;state.cursor=null;state.hasMore=false;constanciasAdmin=[];}
    const generation=state.generation,controller=new AbortController();state.controller=controller;state.loading=true;state.error=false;
    constanciasAdminFiltradas=constanciasAdmin;renderConstanciasAdmin();
    const value=id=>document.getElementById(id)?.value||'';
    const params=new URLSearchParams({busqueda:state.query,carrera:value('filtro_constancia_carrera'),estado:document.getElementById('filtro_constancia_estado')?.value??'true',horas:value('filtro_constancia_horas'),orden:ordenConstanciasCampo,ascendente:String(ordenConstanciasAscendente),limite:'20'});
    if(value('filtro_constancia_fecha'))params.set('anio',value('filtro_constancia_fecha'));
    if(!reset&&state.cursor)params.set('cursor',state.cursor);
    try{
        const response=await fetch('/api/admin/Constancias/pagina?'+params,{credentials:'include',cache:'no-store',signal:controller.signal});
        if(!response.ok)throw Error('No se pudieron cargar las constancias.');
        const result=await response.json();
        if(!Array.isArray(result.items)||!Number.isInteger(result.total)||!Array.isArray(result.carreras)||!Array.isArray(result.anios)||(result.hasMore&&!result.nextCursor))throw Error('Respuesta inválida');
        if(generation!==state.generation||controller!==state.controller)return;
        const ids=new Set(constanciasAdmin.map(c=>c.id));constanciasAdmin.push(...result.items.filter(c=>!ids.has(c.id)));
        Object.assign(state,{total:result.total,hasMore:!!result.hasMore,cursor:result.nextCursor||null,careers:result.carreras,years:result.anios});
        llenarCarrerasConstancias();llenarFechasConstancias();
    }catch(error){if(error.name==='AbortError'||generation!==state.generation)return;state.error=true;}
    finally{if(generation===state.generation&&controller===state.controller){state.loading=false;constanciasAdminFiltradas=constanciasAdmin;renderConstanciasAdmin();}}
}
function aplicarFiltrosConstancias(buscar=false){if(buscar)constanciasPage.query=document.getElementById('filtro_constancia_busqueda')?.value.trim()||'';void cargarConstanciasAdmin();}

function renderConstanciasAdmin() {
    const tbody = document.getElementById("tbody-constancias");
    if (!tbody) return;

    const total = document.getElementById('constancias-count');
    const pagina=constanciasAdmin;
    const filtered=!!(constanciasPage.query||document.getElementById('filtro_constancia_carrera')?.value||document.getElementById('filtro_constancia_horas')?.value||document.getElementById('filtro_constancia_fecha')?.value);
    const state=document.getElementById('filtro_constancia_estado')?.value;
    const noRecords=!constanciasPage.years.length&&!filtered&&state!=='false';
    const panel=tbody.closest('.section-tabla');panel?.classList.toggle('constancias-empty',!pagina.length);
    let empty=panel?.querySelector('.constancias-empty-state');if(panel&&!empty){empty=document.createElement('div');empty.className='empty constancias-empty-state';empty.setAttribute('role','status');empty.innerHTML=ICONO_ESTADO_VACIO_ADMIN+'<h3></h3><p></p><button type="button" class="button secondary" hidden>Reintentar</button>';empty.querySelector('button').onclick=()=>void cargarConstanciasAdmin();panel.append(empty);}if(empty)empty.hidden=pagina.length>0;

    if(total){total.hidden=!pagina.length;total.textContent=pagina.length+' de '+constanciasPage.total+' '+(constanciasPage.total===1?'constancia':'constancias');}
    if(empty){
        const title=constanciasPage.error?'No se pudieron cargar las constancias':noRecords?'No hay constancias':filtered?'No encontramos constancias':state==='false'?'No hay constancias desactivadas':state==='true'?'No hay constancias activas':'No hay constancias';
        const description=constanciasPage.error?'Inténtalo de nuevo.':noRecords?'Añade una constancia para comenzar.':filtered?'Prueba con otra búsqueda o cambia los filtros.':state==='false'?'Las constancias desactivadas aparecerán aquí.':'Las constancias aparecerán aquí.';
        empty.classList.toggle('ui-loading-lines',constanciasPage.loading);
        empty.querySelector('h3').textContent=title;empty.querySelector('p').textContent=description;
        empty.querySelectorAll('svg,h3,p').forEach(element=>element.hidden=constanciasPage.loading);
        empty.querySelector('button').hidden=constanciasPage.loading||!constanciasPage.error;
    }
    tbody.innerHTML=pagina.length?pagina.map(c=>{
        const date=formatearFechaConstancia(c.fechaRegistro);
        return `<tr data-constancia-id="${c.id}">
            <td><a class="certificate-pdf-link" href="${escapeHtml(c.archivoUrl||'#')}" target="_blank" rel="noopener" aria-label="Descargar PDF de ${escapeHtml(c.nombreDocumento)}">${escapeHtml(c.nombreDocumento)}</a></td>
            <td>${escapeHtml(c.horas)}</td><td><span class="date-full">${escapeHtml(date)}</span><span class="date-short">${escapeHtml(date.slice(0,6)+date.slice(-2))}</span></td>
            <td><span class="assigned-count">${escapeHtml(c.cantidadAlumnos)}<span class="long-label"> ${Number(c.cantidadAlumnos)===1?'alumno':'alumnos'}</span></span></td>
            <td><details class="row-menu"><summary aria-label="Opciones de constancia"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></svg></summary><div class="action-menu">
                <button type="button" class="menu-action" data-ver-alumnos-constancia="${c.id}">Ver alumnos asignados</button>
                ${c.activa?`<button type="button" class="menu-action" data-target="creacion_constancias" data-id="${c.id}">Editar constancia</button><button type="button" class="menu-action danger" data-eliminar-constancia-id="${c.id}">Desactivar</button>`:`<button type="button" class="menu-action" data-reactivar-constancia-id="${c.id}">Activar</button>`}
            </div></details></td></tr>`;
    }).join(''):'';
    if(empty)panel?.append(empty);
    const more=document.getElementById('cert-more');if(more){more.parentElement.hidden=!constanciasPage.hasMore&&!constanciasPage.error&&!(constanciasPage.loading&&pagina.length);more.disabled=constanciasPage.loading;more.hidden=constanciasPage.loading;more.textContent=constanciasPage.error?'Reintentar':'Cargar más';more.onclick=()=>void cargarConstanciasAdmin(!pagina.length);let skeleton=more.parentElement.querySelector('.ui-loading-lines');if(!skeleton){skeleton=document.createElement('div');skeleton.className='ui-loading-lines';skeleton.setAttribute('role','status');skeleton.setAttribute('aria-label','Cargando constancias');more.after(skeleton);}skeleton.hidden=!constanciasPage.loading;}

    tbody.querySelectorAll(".row-menu").forEach(menu => menu.addEventListener("click", e => {
        if (e.target.closest(".menu-action")) menu.open = false;
    }));

    actualizarPaginacionConstancias();
}

function formatearFechaConstancia(valor) {
    const fecha = String(valor ?? "");
    const iso = fecha.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
    const parsed = new Date(fecha);
    return Number.isNaN(parsed.getTime()) ? fecha : parsed.toLocaleDateString("es-MX");
}

function actualizarPaginacionConstancias() {
    const totalPaginas = Math.max(1, Math.ceil(constanciasAdminFiltradas.length / tamanioPaginaConstancias()));
    const anterior = document.getElementById("btnConstanciaAnterior");
    const siguiente = document.getElementById("btnConstanciaSiguiente");
    const etiqueta = document.getElementById("lblPaginaConstancias");
    if (etiqueta) etiqueta.textContent = `${paginaConstancias} / ${totalPaginas}`;
    if (anterior) anterior.disabled = paginaConstancias <= 1;
    if (siguiente) siguiente.disabled = paginaConstancias >= totalPaginas;
}

async function mostrarAlumnosConstancia(idConstancia,reset=true){
    const state=alumnosConstanciaPage,id=Number(idConstancia);if(!Number.isInteger(id)||id<=0)return;
    if(!reset&&(state.loading||!state.hasMore))return;
    if(reset){state.controller?.abort();state.generation++;state.id=id;state.items=[];state.cursor=null;state.hasMore=false;}
    const generation=state.generation,controller=new AbortController();state.controller=controller;state.loading=true;state.error=false;
    sessionStorage.setItem('idConstanciaAlumnos',String(id));mostrarSeccionAdmin('alumnos_constancia');renderAlumnosConstanciaPagina();
    const params=new URLSearchParams({limite:'20'});if(!reset&&state.cursor)params.set('cursor',state.cursor);
    try{
        const response=await fetch(`/api/admin/Constancias/${id}/alumnos?`+params,{credentials:'include',cache:'no-store',signal:controller.signal});
        if(!response.ok)throw Error('No se pudieron cargar los alumnos.');const data=await response.json();
        if(Number(data.id)!==id||!Array.isArray(data.items)||!Number.isInteger(data.total)||(data.hasMore&&!data.nextCursor))throw Error('Respuesta inválida');
        if(generation!==state.generation||controller!==state.controller)return;
        const ids=new Set(state.items.map(a=>a.idAlumno));state.items.push(...data.items.filter(a=>!ids.has(a.idAlumno)));
        Object.assign(state,{total:data.total,cursor:data.nextCursor||null,hasMore:!!data.hasMore});
        document.getElementById('subtituloAlumnosConstancia').textContent=data.nombreDocumento+' · '+data.horas+' horas';
    }catch(error){if(error.name==='AbortError'||generation!==state.generation)return;state.error=true;}
    finally{if(generation===state.generation&&controller===state.controller){state.loading=false;renderAlumnosConstanciaPagina();}}
}
function renderAlumnosConstanciaPagina(){
    const state=alumnosConstanciaPage,section=document.getElementById('alumnos_constancia'),body=document.getElementById('tbodyAlumnosConstancia');if(!section||!body)return;
    document.getElementById('tituloAlumnosConstancia').textContent='Alumnos asignados';
    const count=document.getElementById('resumenAlumnosConstancia');count.hidden=state.loading&&!state.items.length;count.textContent=state.items.length+' de '+state.total+' alumnos asignados';
    section.setAttribute('aria-busy',String(state.loading));
    body.innerHTML=state.items.length?state.items.map(a=>`<tr><td><strong>${escapeHtml(formatearNombreVisible(a.nombreCompleto))}</strong><small class="mobile-control">${escapeHtml(a.numeroControl)}</small></td><td class="student-control">${escapeHtml(a.numeroControl)}</td><td>${escapeHtml(a.carrera)}</td></tr>`).join('')
        :state.loading?'<tr><td colspan="3" class="ui-loading-lines" role="status" aria-label="Cargando alumnos"></td></tr>':`<tr><td colspan="3">${state.error?'No se pudieron cargar los alumnos.':'No hay alumnos asignados.'}</td></tr>`;
    let more=section.querySelector('.assigned-load-more');if(!more){more=document.createElement('div');more.className='load-row assigned-load-more';body.closest('.ui-table-scroll')?.append(more);if(!more.isConnected)body.closest('table').after(more);}
    more.hidden=!state.hasMore&&!state.error&&!(state.loading&&state.items.length);more.replaceChildren();
    if(state.loading&&state.items.length){const skeleton=document.createElement('div');skeleton.className='ui-loading-lines';skeleton.setAttribute('role','status');skeleton.setAttribute('aria-label','Cargando alumnos');more.append(skeleton);}
    else if(!state.loading&&(state.hasMore||state.error)){const button=document.createElement('button');button.type='button';button.className='load-button';button.textContent=state.error?'Reintentar':'Cargar más';button.onclick=()=>void mostrarAlumnosConstancia(state.id,!state.items.length);more.append(button);}
}
function llenarFechasConstancias(){
    const select=document.getElementById('filtro_constancia_fecha');if(!select)return;const current=select.value,years=constanciasPage.years.map(String);
    const html='<option value="">Todas las fechas</option>'+years.map(y=>'<option>'+escapeHtml(y)+'</option>').join('');if(select.innerHTML!==html)select.innerHTML=html;select.value=years.includes(current)?current:'';
}

async function reactivarConstanciaAdmin(idConstancia) {
    try {
        const response = await fetch(`/api/admin/Constancias/${idConstancia}/reactivar`, {
            method: "PUT",
            credentials: "include"
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || "No se pudo reactivar la constancia.");
        document.getElementById("modalReactivarConstancia")?.classList.add("invisible");
        constanciaIdAReactivar = null;
        await cargarConstanciasAdmin();
        mostrarAvisoAdmin(data.mensaje || "Constancia reactivada correctamente.");
    } catch (error) {
        console.error(error);
        mostrarAvisoAdmin(error.message || "No se pudo reactivar la constancia.");
    }
}

function llenarCarrerasConstancias(){
    const select=document.getElementById('filtro_constancia_carrera');if(!select)return;const current=select.value,careers=constanciasPage.careers;
    const html='<option value="">Todas</option>'+careers.map(c=>'<option value="'+escapeHtml(c)+'">'+escapeHtml(c)+'</option>').join('');if(select.innerHTML!==html)select.innerHTML=html;select.value=careers.includes(current)?current:'';
}

function constanciaCoincideRangoHoras(horas, rango) {
    if (!rango) return true;
    const [minimo, maximo] = rango.split("-");
    return horas >= Number(minimo) && (!maximo || horas <= Number(maximo));
}

function normalizarTextoConstancia(valor) {
    return String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

async function cargarConstanciaAdmin(idConstancia) {
    const terminarCarga = iniciarCargaVistaAdmin('creacion_constancias', false);
    try {
    const errores = document.getElementById("erroresConstancia");
    const idConstanciaValido = Number(idConstancia);

    try {
        if (!Number.isInteger(idConstanciaValido) || idConstanciaValido <= 0) {
            throw new Error("El identificador de la constancia no es válido.");
        }

        const response = await fetch(`/api/admin/Constancias/${idConstanciaValido}`, { credentials: "include" });
        if (!response.ok) throw new Error("No se pudo cargar la constancia");

        const data = await response.json();
        validarIdentidadDocumentoAdmin(data, idConstanciaValido);
        document.getElementById("id_constancia").value = data.id ?? "";
        document.getElementById("nombre_constancia").value = data.nombreDocumento ?? "";
        document.getElementById("horas_constancia").value = data.horas ?? "";
        document.getElementById("alumnos").value = data.numeroControles ?? "";
        document.getElementById("constancia").required = false;
        document.querySelector("#formConstancia button[type='submit']").textContent = "Guardar cambios";
        sessionStorage.setItem("idConstancia", data.id);

        window.ServicioUI?.constancia?.loaded(data);

        if (errores) errores.innerHTML = "";
    } catch (error) {
        console.error(error);
        limpiarFormularioConstancia();
        mostrarSeccionAdmin("gestion_constancias");
        await cargarConstanciasAdmin();
        mostrarAvisoAdmin("No se pudo restaurar la constancia seleccionada. Regresaste a la lista de constancias.");
    }

    } finally { terminarCarga(); }
}

function limpiarFormularioConstancia() {
    const form = document.getElementById("formConstancia");
    const errores = document.getElementById("erroresConstancia");
    const fileInput = document.getElementById("constancia");
    const btnGuardar = document.querySelector("#formConstancia button[type='submit']");

    if (form) form.reset();
    const idConstancia = document.getElementById("id_constancia");
    if (idConstancia) idConstancia.value = "";
    window.ServicioUI?.constancia?.reset();
    if (errores) errores.innerHTML = "";
    if (fileInput) fileInput.required = true;
    if (btnGuardar) btnGuardar.textContent = "Asignar";
    if (constanciaPreviewObjectUrl) {
        URL.revokeObjectURL(constanciaPreviewObjectUrl);
        constanciaPreviewObjectUrl = null;
    }
    sessionStorage.removeItem("idConstancia");
}

function mostrarVistaPreviaConstancia(file) {
    window.ServicioUI?.constancia?.file(file);
}

async function guardarConstanciaAdmin() {
    const form = document.getElementById("formConstancia");
    const errores = document.getElementById("erroresConstancia");
    const fileInput = document.getElementById("constancia");

    if (errores) errores.innerHTML = "";

    if (!form || !form.reportValidity()) {
        return;
    }

    const esEdicion = Boolean(document.getElementById("id_constancia")?.value);
    if (!esEdicion && (!fileInput.files || fileInput.files.length === 0)) {
        if (errores) errores.textContent = "Selecciona un archivo PDF antes de guardar.";
        return;
    }

    const file = fileInput.files[0];
    if (file && file.size > 10 * 1024 * 1024) {
        if (errores) errores.textContent = "El archivo excede el tamaño máximo permitido de 10 MB.";
        return;
    }

    const formData = new FormData(form);

    try {
        const response = await fetch("/api/admin/Constancias", {
            method: "POST",
            body: formData,
            credentials: "include"
        });

        const texto = await response.text();
        let resultado = {};
        if (texto) {
            try {
                resultado = JSON.parse(texto);
            } catch {
                resultado = { message: texto };
            }
        }

        if (!response.ok) {
            const mensaje = resultado?.message || resultado?.title || texto || "No se pudo guardar la constancia.";
            if (errores) errores.textContent = mensaje;
            return;
        }

        mostrarAvisoAdmin(esEdicion ? "Constancia actualizada." : "Constancia añadida.");
        limpiarFormularioConstancia();
        await cargarConstanciasAdmin();
        document.querySelectorAll("main > section").forEach(seccion => seccion.hidden = true);
        document.getElementById("gestion_constancias").hidden = false;
        window.VistasSPA.guardar("gestion_constancias");
    } catch (error) {
        console.error(error);
        if (errores) errores.textContent = "Error de conexión al guardar la constancia.";
    }
}

async function cargarExpedienteAlumno(idTramite) {
    const terminarCarga = iniciarCargaVistaAdmin('expediente_alumno', true);
    try {
    try {
        const response = await fetch(`/api/AdminTramites/expedientes/${idTramite}`, { credentials: "include" });
        if (!response.ok) throw new Error("No se pudo cargar el expediente");

        const data = await response.json();
        renderExpedienteAlumno(data);

        document.querySelectorAll("main > section").forEach(s => s.hidden = true);
        document.getElementById("expediente_alumno").hidden = false;
        window.VistasSPA.guardar("expediente_alumno");
        sessionStorage.setItem("idTramiteExpediente", idTramite);
    } catch (error) {
        console.error("Error al cargar expediente:", error);
        mostrarAvisoAdmin("No se pudo cargar el expediente del alumno");
    }

    } finally { terminarCarga(); }
}

function renderExpedienteAlumno(expediente) {
    const perfil = document.getElementById("perfil-expediente-alumno");
    const documentos = document.getElementById("documentos-expediente-alumno");
    if (!perfil || !documentos) return;
    const btnCancelar = document.getElementById("btn-abrir-cancelar-tramite");
    if (btnCancelar) {
        const puedeCancelarTramite = Number(expediente.idEstado) === 3;
        btnCancelar.hidden = !puedeCancelarTramite;
        btnCancelar.style.display = puedeCancelarTramite ? "" : "none";
    }

    const permitirCorrecciones = expediente.esUltimoTramite && expediente.idEstado !== 4;
    renderDetalleExpediente(expediente, perfil, documentos, "expediente_alumno", permitirCorrecciones);
}

function renderDetalleExpediente(expediente, perfil, documentos, vistaRegresoSolicitud, permitirCorrecciones = false) {
    const horas = expediente.horas ?? 0;
    const fechaInicio = formatearFechaExpediente(expediente.fechaInicio) || "No registrada";

    const cartaTerminacionEnRevision = expediente.documentos?.some(documento =>
        documento.tipo === "carta_terminacion" && Number(documento.idEstado) === 1) ?? false;

    const cancelado = Number(expediente.idEstado) === 4;
    perfil.className = 'student-summary';
    perfil.innerHTML = `<div class="student-identity"><h2>${escapeHtml(formatearNombreVisible(expediente.nombreCompleto))}</h2><p class="student-control-number">${escapeHtml(expediente.numeroControl)}</p><p class="student-career-name">${escapeHtml(expediente.carrera)}</p></div>
        <span class="badge student-process-status ${cancelado ? 'rejected' : 'in-progress'}">${escapeHtml(expediente.estado)}</span>
        <div class="progress-summary"><p class="progress-caption">Avance del servicio social</p><strong>${horas} de 480 horas</strong><progress value="${Math.max(0, Math.min(horas,480))}" max="480" aria-label="Avance del servicio social"></progress></div>
        <p class="student-start-date record-dates"><span>Inicio: ${escapeHtml(fechaInicio)}</span>${expediente.fechaCierre ? `<span>${cancelado ? 'Cancelación' : 'Liberación'}: ${escapeHtml(formatearFechaExpediente(expediente.fechaCierre))}</span>` : ''}</p>`;
    perfil.closest('section').classList.toggle('expediente-cancelled',cancelado);
    documentos.className = 'student-documents';
    documentos.innerHTML = '';
    if (!expediente.documentos?.length) {
        documentos.innerHTML = '<div class="empty">Este trámite aún no tiene documentos enviados.</div>';
        return;
    }
    for (const documento of ordenarDocumentosExpediente(expediente.documentos)) {
        const card = document.createElement('article');
        const status = estadoDocumentoVisual(documento.estado, documento.idEstado);
        card.className = 'student-document ' + status;
        const actions = document.createElement('template');
        actions.innerHTML = accionDocumentoExpediente(documento,vistaRegresoSolicitud,permitirCorrecciones,expediente.idEstado,expediente.idTramite,cartaTerminacionEnRevision);
        const primary = actions.content.querySelector('button[data-target],a.btn');
        if (primary) {
            primary.className = 'document-open';
            primary.innerHTML = `<strong>${escapeHtml(documento.nombre)}</strong><span class="badge ${status}">${escapeHtml(etiquetaEstadoDocumento(documento.estado,documento.tipo))}</span>`;
            card.append(primary);
        } else {
            const label = document.createElement('div');label.className='document-open';
            label.innerHTML=`<strong>${escapeHtml(documento.nombre)}</strong><span class="badge ${status}">${escapeHtml(etiquetaEstadoDocumento(documento.estado,documento.tipo))}</span><small>Sin archivo disponible</small>`;
            card.append(label);
        }
        const undo = actions.content.querySelector('[data-deshacer-aprobacion]');
        if (undo) {
            const menu = document.createElement('details');menu.className='row-menu';
            menu.innerHTML='<summary aria-label="Opciones del documento">⋮</summary><div class="action-menu"></div>';
            undo.className='menu-action';menu.querySelector('.action-menu').append(undo);
            menu.addEventListener('click',event=>{if(event.target.closest('button'))menu.open=false;});card.append(menu);
        }
        documentos.append(card);
    }
}

async function cargarHistorialCancelados() {
    const idTramite = sessionStorage.getItem("idTramiteExpediente");
    const perfil = document.getElementById("perfil-historial-cancelados");
    const lista = document.getElementById("lista-historial-cancelados");
    if (!idTramite || !perfil || !lista) return;

    lista.innerHTML = '<li class="ui-loading-lines" role="status" aria-label="Cargando historial"></li>';
    mostrarSeccionAdmin("historial_tramites_cancelados");

    try {
        const response = await fetch(`/api/AdminTramites/expedientes/${idTramite}/historial-cancelados`, { credentials: "include" });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || "No se pudo cargar el historial.");

        perfil.innerHTML = `
            <h2>${escapeHtml(formatearNombreVisible(data.nombreCompleto))}</h2>
            <p>${escapeHtml(data.numeroControl)}</p>
        `;

        if (!data.tramites?.length) {
            lista.innerHTML = '<li class="history-state" role="status">Este alumno no tiene trámites cancelados.</li>';
            return;
        }

        lista.innerHTML = [...data.tramites].sort((a,b)=>new Date(b.fechaInicio)-new Date(a.fechaInicio)).map(tramite => `
            <li class="history-card"><button class="history-open" type="button" data-tramite-cancelado-id="${tramite.idTramite}">
                <h2>Trámite cancelado</h2><p class="history-period">Periodo: ${escapeHtml(formatearPeriodoTramite(tramite.fechaInicio,tramite.fechaCierre))}</p>
            </button></li>`).join('');
    } catch (error) {
        lista.innerHTML = `<li><span>No se pudo cargar el historial. Inténtalo de nuevo.</span></li>`;
    }
}

async function cargarExpedienteCancelado(idTramite) {
    const terminarCarga = iniciarCargaVistaAdmin('expediente_cancelado', true);
    try {
    try {
        const response = await fetch(`/api/AdminTramites/expedientes/${idTramite}`, { credentials: "include" });
        if (!response.ok) throw new Error("No se pudo cargar el trámite cancelado.");

        const expediente = await response.json();
        if (expediente.idEstado !== 4) throw new Error("El trámite seleccionado no está cancelado.");

        const perfil = document.getElementById("perfil-expediente-cancelado");
        const documentos = document.getElementById("documentos-expediente-cancelado");
        renderDetalleExpediente(expediente, perfil, documentos, "expediente_cancelado");
        sessionStorage.setItem("idTramiteCancelado", idTramite);
        mostrarSeccionAdmin("expediente_cancelado");
    } catch (error) {
        mostrarAvisoAdmin("No se pudo cargar el trámite cancelado. Inténtalo de nuevo.");
    }

    } finally { terminarCarga(); }
}

function mostrarSeccionAdmin(idSeccion) {
    if (idSeccion === "dashboard") idSeccion = "validacion_solicitud";
    document.querySelectorAll("main > section").forEach(s => s.hidden = true);
    const seccion = document.getElementById(idSeccion);
    if (seccion) seccion.hidden = false;
    window.VistasSPA.guardar(idSeccion);
}

function formatearPeriodoTramite(fechaInicio, fechaCierre) {
    const inicio = formatearFechaExpediente(fechaInicio) || "Sin fecha de inicio";
    const cierre = formatearFechaExpediente(fechaCierre) || "Sin fecha de cancelación";
    return `${inicio} - ${cierre}`;
}

async function cancelarTramiteExpediente() {
    const idTramite = sessionStorage.getItem("idTramiteExpediente");
    const error = document.getElementById("error-cancelar-tramite");
    const submit = document.querySelector("#form-cancelar-tramite button[type='submit']");
    if (!idTramite) {
        if (error) error.textContent = "No se encontró el trámite seleccionado.";
        return;
    }

    if (submit) submit.disabled = true;
    if (error) error.textContent = "";

    try {
        const response = await fetch(`/api/AdminTramites/expedientes/${idTramite}/cancelar`, {
            method: "PUT",
            credentials: "include"
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data.message || "No se pudo cancelar el trámite.");
        }

        document.getElementById("modal-cancelar-tramite")?.classList.add("invisible");
        await cargarExpedienteAlumno(idTramite);
        await cargarExpedientes();
        mostrarAvisoAdmin(data.message || "El trámite fue cancelado correctamente.");
    } catch (ex) {
        if (error) error.textContent = ex.message || "No se pudo cancelar el trámite.";
    } finally {
        if (submit) submit.disabled = false;
    }
}

function formatearFechaExpediente(valor) {
    if (!valor) return "";
    // Las fechas de calendario no deben retroceder un día por el huso horario.
    const calendario = String(valor).match(/^(\d{4})-(\d{2})-(\d{2})/);
    const fecha = calendario ? new Date(+calendario[1], +calendario[2] - 1, +calendario[3]) : new Date(valor);
    if (Number.isNaN(fecha.getTime())) return valor;
    return fecha.toLocaleDateString("es-MX");
}

function textoDocumentoExpediente(documento) {
    const partes = [];
    if (documento.fecha) partes.push(documento.fecha);
    if (documento.horas !== null && documento.horas !== undefined) partes.push(`${documento.horas} horas`);
    if (documento.calificacion !== null && documento.calificacion !== undefined) partes.push(`Calificacion ${documento.calificacion}`);
    return partes.length ? partes.map(escapeHtml).join(" - ") : "Documento registrado";
}

function accionDocumentoExpediente(
    documento,
    vistaRegresoSolicitud = "expediente_alumno",
    permitirCorrecciones = false,
    idEstadoTramite = null,
    idTramite = null,
    cartaTerminacionEnRevision = false) {
    let accionPrincipal;

    const vistasRevision = {
        solicitud: "revision_solicitud",
        carta_presentacion: "revision_carta_presentacion",
        carta_compromiso: "revision_carta_compromiso",
        reporte: "revision_reporte",
        carta_terminacion: "revision_carta_terminacion"
    };
    const vistaRevision = vistasRevision[documento.tipo];
    const puedeRevisar = permitirCorrecciones
        && documento.idDocumento
        && Number(documento.idEstado) === 1
        && Number(idEstadoTramite) === 3
        && vistaRevision
        && idTramite;

    if (vistaRevision && documento.idDocumento && idTramite) {
        accionPrincipal = `<button class="btn" type="button"
            data-id="${Number(documento.idDocumento)}" data-tramite="${Number(idTramite)}"
            data-estado="${escapeHtml(documento.estado)}" data-motivo="${escapeHtml(documento.motivoRechazo || '')}"
            data-fecha="${escapeHtml(documento.fechaEnvioUtc || '')}" data-revision="${escapeHtml(documento.fechaRevisionUtc || '')}"
            data-target="${vistaRevision}" data-origen-expediente
            ${puedeRevisar ? 'data-validar-desde-expediente' : 'data-documento-solo-lectura data-reporte-solo-lectura'}
            data-regreso-expediente="${escapeHtml(vistaRegresoSolicitud)}">Ver documento</button>`;
    } else {
        accionPrincipal = '<span>Documento no disponible</span>';
    }

    const puedeDeshacer = permitirCorrecciones
        && documento.idDocumento
        && documento.idEstado === 6
        && !cartaTerminacionEnRevision
        && (idEstadoTramite !== 5 || documento.tipo === "carta_terminacion");

    if (!puedeDeshacer) return accionPrincipal;

    return `<div class="acciones">
        ${accionPrincipal}
        <button class="btn reject" type="button"
            data-deshacer-aprobacion
            data-documento-id="${documento.idDocumento}"
            data-documento-tipo="${escapeHtml(documento.tipo)}"
            data-documento-nombre="${escapeHtml(documento.nombre)}"
            data-documento-horas="${documento.horas ?? 0}">
            <i class="fa-solid fa-rotate-left"></i> Deshacer aprobación
        </button>
    </div>`;
}

let documentoARevertirExpediente = null;

function abrirModalDeshacerAprobacion(btn) {
    documentoARevertirExpediente = {
        id: btn.getAttribute("data-documento-id"),
        tipo: btn.getAttribute("data-documento-tipo"),
        nombre: btn.getAttribute("data-documento-nombre"),
        horas: Number(btn.getAttribute("data-documento-horas") || 0)
    };

    const mensaje = document.getElementById("mensaje-deshacer-aprobacion");
    const efecto = document.getElementById("efecto-deshacer-aprobacion");
    const error = document.getElementById("error-deshacer-aprobacion");

    if (mensaje) {
        mensaje.textContent = `${documentoARevertirExpediente.nombre} volverá al estado En revisión y se abrirá para validarlo nuevamente.`;
    }

    if (efecto) {
        if (documentoARevertirExpediente.tipo === "reporte") {
            efecto.textContent = `Se restarán ${documentoARevertirExpediente.horas} horas del trámite y del total del alumno.`;
        } else if (documentoARevertirExpediente.tipo === "carta_terminacion") {
            efecto.textContent = "El trámite se reabrirá y volverá a En proceso. Se eliminará su fecha de cierre y sus horas se actualizarán con el total actual del alumno, incluyendo cualquier cambio realizado en sus constancias después de la liberación.";
        } else {
            efecto.textContent = "El alumno no podrá modificarlo mientras permanezca En revisión.";
        }
    }

    if (error) error.textContent = "";
    document.getElementById("modal-deshacer-aprobacion")?.classList.remove("invisible");
}

async function deshacerAprobacionDocumentoExpediente() {
    const idTramite = sessionStorage.getItem("idTramiteExpediente");
    const error = document.getElementById("error-deshacer-aprobacion");
    const btnConfirmar = document.getElementById("btn-confirmar-deshacer-aprobacion");

    if (!idTramite || !documentoARevertirExpediente) {
        if (error) error.textContent = "No se encontró el documento seleccionado.";
        return;
    }

    if (btnConfirmar) btnConfirmar.disabled = true;
    if (error) error.textContent = "";

    try {
        const documentoRevertido = { ...documentoARevertirExpediente };
        const tipo = encodeURIComponent(documentoARevertirExpediente.tipo);
        const idDocumento = encodeURIComponent(documentoARevertirExpediente.id);
        const response = await fetch(
            `/api/AdminTramites/expedientes/${idTramite}/documentos/${tipo}/${idDocumento}/deshacer-aprobacion`,
            {
                method: "PUT",
                credentials: "include"
            });
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.message || "No se pudo deshacer la aprobación.");
        }

        document.getElementById("modal-deshacer-aprobacion")?.classList.add("invisible");
        documentoARevertirExpediente = null;
        await cargarExpedientes();
        await abrirRevisionDocumentoRevertido(documentoRevertido, idTramite);
        mostrarAvisoAdmin(`${data.message || "La aprobación se deshizo correctamente."} Ahora puedes validarlo nuevamente.`);
    } catch (ex) {
        if (error) error.textContent = ex.message || "No se pudo deshacer la aprobación.";
    } finally {
        if (btnConfirmar) btnConfirmar.disabled = false;
    }
}

async function abrirRevisionDocumentoRevertido(documento, idTramite) {
    const vistasRevision = {
        solicitud: "revision_solicitud",
        carta_presentacion: "revision_carta_presentacion",
        carta_compromiso: "revision_carta_compromiso",
        reporte: "revision_reporte",
        carta_terminacion: "revision_carta_terminacion"
    };
    const idVista = vistasRevision[documento.tipo];

    if (!idVista) {
        await cargarExpedienteAlumno(idTramite);
        return;
    }

    document.querySelectorAll("main > section").forEach(seccion => seccion.hidden = true);
    document.getElementById(idVista).hidden = false;
    window.VistasSPA.guardar(idVista);
    guardarOrigenRevisionExpediente(idTramite);

    if (documento.tipo === "solicitud") {
        await cargarSolicitudAdmin(documento.id, true, "expediente_alumno", true);
        return;
    }

    if (documento.tipo === "reporte") {
        limpiarContextoReporteAdmin();
        await cargarReporteAdminPorId(documento.id);
        return;
    }

    const referenciaDocumento = crearReferenciaRevisionRestaurada(documento.id, idTramite);
    if (!referenciaDocumento) {
        await cargarExpedienteAlumno(idTramite);
        return;
    }

    if (documento.tipo === "carta_presentacion") {
        await cargarCartaPresentacionAdmin(referenciaDocumento);
    } else if (documento.tipo === "carta_compromiso") {
        await cargarCartaCompromisoAdmin(referenciaDocumento);
    } else if (documento.tipo === "carta_terminacion") {
        await cargarCartaTerminacionAdmin(referenciaDocumento);
    }
}

function claseBadgeEstado(estado) {
    const estadoNormalizado = (estado || "").toLowerCase();
    if (estadoNormalizado.includes("liberado") || estadoNormalizado.includes("aprobado")) return "g";
    if (estadoNormalizado.includes("cancelado") || estadoNormalizado.includes("rechazado")) return "r";
    return "y";
}

function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

//-------------------SOLICITUDADMIN----------------


let solicitudActualId = null;

async function cargarSolicitudes() {
    await window.ServicioUI?.solicitudes();
}


async function cargarSolicitudAdmin(
    id,
    desdeExpediente = false,
    vistaRegreso = "expediente_alumno",
    validarDesdeExpediente = false) {
    const terminarCarga = iniciarCargaVistaAdmin('revision_solicitud', true);
    try {
    try {
        const response = await fetch(`/api/AdminTramites/admin/${id}`);
        if (!response.ok) throw new Error("No se pudo obtener la solicitud");

        const data = await response.json();
        validarIdentidadDocumentoAdmin(data, id, desdeExpediente ? obtenerIdTramiteRevisionExpediente() : null);
        window.ServicioUI?.documento("revision_solicitud", data);

        const dataList = document.getElementById("lista-dependencias");
        let dependencias = [];
        if (dataList && data.dependenciasExistentes) {
            dependencias = data.dependenciasExistentes;
            dataList.innerHTML = "";
        }

        const depInput = document.getElementById("dependencia");
        if (depInput && dataList) {
            const newDepInput = depInput.cloneNode(true);
            depInput.parentNode.replaceChild(newDepInput, depInput);

            newDepInput.addEventListener("input", function() {
                const val = this.value;
                dataList.innerHTML = "";
                if (val.length >= 3) {
                    const coincidencias = dependencias.filter(d => d.toLowerCase().includes(val.toLowerCase()));
                    coincidencias.forEach(dep => {
                        const option = document.createElement("option");
                        option.value = dep;
                        dataList.appendChild(option);
                    });
                }
            });

            newDepInput.addEventListener("keydown", function(e) {
                if (e.key === "Tab") {
                    const val = this.value;
                    if (val.length >= 3) {
                        const sugerenciaLocal = dependencias.find(d => d.toLowerCase().startsWith(val.toLowerCase()));
                        if (sugerenciaLocal) {
                            e.preventDefault(); 
                            this.value = sugerenciaLocal;
                            dataList.innerHTML = "";
                        }
                    }
                }
            });
        }

        sessionStorage.setItem("idSolicitud",data.id)
        solicitudActualId = data.id;
        // 🔥 Mostrar sección
        document.getElementById("revision_solicitud").hidden = false;

        // 🔹 Datos personales
        document.getElementById("nombre_completo").value = data.nombreCompleto;
        document.getElementById("sexo").value = data.sexo;
        document.getElementById("telefono").value = data.telefono;
        document.getElementById("domicilio").value = data.domicilio;

        // 🔹 Datos escolares
        document.getElementById("num_control").value = data.numeroControl;
        document.getElementById("correo").value = data.correo;
        document.getElementById("correo").value = data.correo;

        llenarSelectCarreras(data.carreras, data.idCarrera);

        document.getElementById("periodo").value = data.periodo;
        document.getElementById("semestre").value = data.semestre;

        // 🔹 Programa
        document.getElementById("dependencia").value = data.dependencia;
        document.getElementById("titular").value = data.titularDependencia;
        
        const inptPuesto = document.getElementById("puesto");
        if(inptPuesto) inptPuesto.value = data.puestoTitularDependencia || "";
        
        const inptModalidad = document.getElementById("modalidad");
        if(inptModalidad) inptModalidad.value = data.externo ? "Externo" : "Interno";
        
        document.getElementById("lugar").value = data.lugarDireccion;

        document.getElementById("programa").value = data.nombrePrograma;
        document.getElementById("programa_actividades").value = data.programaActividades;

        document.getElementById("fecha_inicio").value = data.fechaInicioPrograma
            ? data.fechaInicioPrograma.split("T")[0]
            : "";

        document.getElementById("fecha_terminacion").value = data.fechaFinPrograma
            ? data.fechaFinPrograma.split("T")[0]
            : "";

        const observacionesEl = document.getElementById("observaciones");
        if (observacionesEl) {
            observacionesEl.value = data.observaciones || "";
        }

        llenarSelectTiposPrograma(data.tiposPrograma, data.tipoPrograma); // Usar el nombre del string

        const btnRechazarSoli = document.querySelector("#revision_solicitud .reject");
        const btnAprobarSoli = document.querySelector("#revision_solicitud button[type='submit']");
        const btnCancelarSoli = document.querySelector("#revision_solicitud .cancel");

        if (btnCancelarSoli) {
            btnCancelarSoli.setAttribute("data-target", desdeExpediente ? vistaRegreso : "validacion_solicitud");
        }

        if (desdeExpediente && !validarDesdeExpediente) {
            if (btnRechazarSoli) btnRechazarSoli.style.display = "none";
            if (btnAprobarSoli) btnAprobarSoli.style.display = "none";
            document.querySelectorAll("#revision_solicitud form input, #revision_solicitud form select, #revision_solicitud form textarea").forEach(el => el.disabled = true);
        }
        else if (data.idEstado == 2) {
            if (btnRechazarSoli) btnRechazarSoli.style.display = "none";
            if (btnAprobarSoli) btnAprobarSoli.style.display = "none";
            document.querySelectorAll("#revision_solicitud form input, #revision_solicitud form select, #revision_solicitud form textarea").forEach(el => el.disabled = true);
        }
        else
        {
            if (btnRechazarSoli) btnRechazarSoli.style.display = "";
            if (btnAprobarSoli) btnAprobarSoli.style.display = "";
            document.querySelectorAll("#revision_solicitud form input, #revision_solicitud form select, #revision_solicitud form textarea").forEach(el => el.disabled = false);
        }
        

        window.ServicioUI?.observaciones('revision_solicitud',Number(data.idEstado)===2,data.observaciones||data.motivoRechazo||'');
    } catch (error) {
        if (error.documentoIncorrecto) {
            mostrarSeccionAdmin('validacion_solicitud');
            mostrarAvisoAdmin(error.message);
            return;
        }
        console.error(error);
        mostrarAvisoAdmin("Error al cargar la solicitud");
    }

    } finally { terminarCarga(); }
}

function llenarSelectCarreras(carreras, idSeleccionado) {
    const select = document.getElementById("carrera");
    select.innerHTML = '<option disabled hidden>Carrera</option>';

    carreras.forEach(c => {
        const option = document.createElement("option");
        option.value = c.id;
        option.textContent = c.nombre;

        if (c.id === idSeleccionado)
            option.selected = true;

        select.appendChild(option);
    });
}

function llenarSelectTiposPrograma(tipos, tipoSeleccionado) {
    const select = document.getElementById("tipo_programa");

    if (!select) return; // por si no lo agregaste aún

    select.innerHTML = '<option disabled hidden>Tipo de programa</option>';

    tipos.forEach((t) => {
        const option = document.createElement("option");
        option.value = t; // Enviamos el nombre del programa
        option.textContent = t;

        if (t === tipoSeleccionado) {
            option.selected = true;
        }

        select.appendChild(option);
    });
}

async function enviarEdicion(estado) {

    if (!solicitudActualId) {
        mostrarErrorModal("No hay solicitud seleccionada");
        return;
    }

    const campoObservaciones = document.getElementById("observaciones");
    const observaciones = campoObservaciones?.value.trim() ?? "";

    if (estado === 2 && !observaciones) {
        mostrarErrorModal("Ingresa las observaciones para rechazar la solicitud.");
        campoObservaciones?.focus();
        return;
    }

    const idTramiteOrigenExpediente = obtenerIdTramiteRevisionExpediente();

    const dto = {
        id: solicitudActualId,

        sexo: document.getElementById("sexo").value,
        domicilio: document.getElementById("domicilio").value,
        telefono: document.getElementById("telefono").value,

        idCarrera: parseInt(document.getElementById("carrera").value),

        periodo: document.getElementById("periodo").value,
        semestre: parseInt(document.getElementById("semestre").value),

        dependencia: document.getElementById("dependencia").value,
        titularDependencia: document.getElementById("titular").value,
        puestoTitularDependencia: document.getElementById("puesto")?.value,
        externo: document.getElementById("modalidad")?.value === "Externo",
        lugarDireccion: document.getElementById("lugar").value,

        nombrePrograma: document.getElementById("programa").value,
        programaActividades: document.getElementById("programa_actividades").value,

        fechaInicioPrograma: document.getElementById("fecha_inicio").value,
        fechaFinPrograma: document.getElementById("fecha_terminacion").value,

        observaciones,

        tipoPrograma: document.getElementById("tipo_programa")?.value,

        idEstado: estado

        
    };

    try {
        const response = await fetch("/api/AdminTramites/", {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(dto)
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(error);
        }

      

       
        sessionStorage.removeItem("idSolicitud");

        if (await regresarAlExpedienteDespuesDeEvaluar(idTramiteOrigenExpediente)) {
            return;
        }

        await cargarSolicitudes();
        mostrarSeccionAdmin("validacion_solicitud");

    } catch (err) {
        mostrarErrorModal(err.message);
    }
}

//-------------------REPORTES BIMESTRALES ADMIN----------------

async function cargarReportesAdmin() {
    await window.ServicioUI?.validacionesPaginadas('validacion_reportes');
}


async function cargarReporteAdmin(btn) {
    const idReporte = btn.getAttribute("data-id");
    await cargarReporteAdminPorId(idReporte);
}

function normalizarEstadoReporte(estado) {
    return (estado || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s/g, "");
}

async function cargarReporteAdminPorId(idReporte) {
    const terminarCarga = iniciarCargaVistaAdmin('revision_reporte', true);
    try {
    configurarRegresoRevision("revision_reporte", "validacion_reportes");

    try {
        const response = await fetch(`/api/admin/AdminReportesBimestrales/${idReporte}`, { credentials: 'include' });
        if (!response.ok) throw new Error(await response.text());

        const data = await response.json();
        validarIdentidadDocumentoAdmin(data, idReporte, obtenerContextoReporteAdmin()?.idTramite || obtenerIdTramiteRevisionExpediente());
        window.ServicioUI?.documento("revision_reporte", data);
        sessionStorage.setItem("idReporteRevision", data.id);

        const contextoReporte = obtenerContextoReporteAdmin();
        const idTramiteOrigenExpediente = obtenerIdTramiteRevisionExpediente();
        const enRevision = normalizarEstadoReporte(data.estado) === "enrevision";
        const soloLectura = Boolean(contextoReporte) || Boolean(data.esSoloLectura) || !enRevision;
        const btnCancelar = document.querySelector("#revision_reporte .cancel");

        if (btnCancelar) {
            btnCancelar.textContent = contextoReporte || idTramiteOrigenExpediente
                ? "Regresar"
                : "Cancelar";
            btnCancelar.setAttribute(
                "data-target",
                contextoReporte?.vistaRegreso
                    || (idTramiteOrigenExpediente ? "expediente_alumno" : "validacion_reportes")
            );
        }

        llenarReporteAdmin(data, soloLectura);

        const section = document.getElementById('revision_reporte');
        const btnAceptar = section.querySelector("button[type='submit']");
        const btnRechazar = section.querySelector('.reject');
        const textarea = document.getElementById('motivo_rechazo_reporte');
        const source = data.url ? new URL(data.url,location.origin) : null;
        if(source)source.searchParams.set('t',Date.now());
        const url = source?.origin === location.origin ? source.href : null;
        const preview = section.querySelector('.cc-preview-link'),open = section.querySelector('.cc-open-pdf');
        for(const link of [preview,open])if(link){link.href=url||'#';link.setAttribute('aria-disabled',String(!url));}
        const filename=section.querySelector('.cc-file-meta strong');if(filename)filename.textContent='Reporte bimestral '+data.numeroReporte+' firmado';
        window.ServicioUI?.miniatura('revision_reporte');
        let disponible=false,bytes=0;
        try{if(url){const pdf=await fetch(url,{method:'HEAD',credentials:'include'});disponible=pdf.ok;bytes=Number(pdf.headers.get('Content-Length'))||0;}}catch{}
        if(sessionStorage.getItem('idReporteRevision')!==String(data.id))return;
        if(btnAceptar)btnAceptar.disabled=!disponible;
        window.ServicioUI?.miniatura('revision_reporte',disponible?url:null,bytes);

        const rechazado = normalizarEstadoReporte(data.estado) === "rechazado";
        if (textarea) {
            textarea.value = rechazado ? (data.motivoRechazo || "") : "";
            textarea.disabled = soloLectura;
        }
        window.ServicioUI?.observaciones('revision_reporte',rechazado,data.motivoRechazo||'');

        if (btnAceptar) {
            btnAceptar.style.display = soloLectura ? "none" : "";
            btnAceptar.disabled = soloLectura || btnAceptar.disabled;
        }
        if (btnRechazar) {
            btnRechazar.style.display = soloLectura ? "none" : "";
            btnRechazar.disabled = soloLectura;
        }
    } catch (error) {
        if (error.documentoIncorrecto) {
            mostrarSeccionAdmin('validacion_reportes');
            mostrarAvisoAdmin(error.message);
            return;
        }
        console.error(error);
        mostrarAvisoAdmin("Error al cargar el reporte.");
    }

    } finally { terminarCarga(); }
}

function llenarReporteAdmin(data, soloLectura = false) {
    document.getElementById("no_reporte").value = data.numeroReporte || "";
    document.getElementById("inicio_periodo").value = data.fechaInicioPeriodo || "";
    document.getElementById("fin_periodo").value = data.fechaFinPeriodo || "";
    document.getElementById("horas").value = data.horasReportadas || "";
    document.getElementById("calificacion_reporte").value = data.calificacion ?? "";

    const respuestas = data.evaluaciones?.cualitativa?.respuestas || {};
    const puntuaciones = data.evaluaciones?.cuantitativa?.puntuaciones || {};

    document.getElementById("descripcion_act").value = respuestas["DescripciÃ³n de actividades"] || respuestas["Descripción de actividades"] || "";
    document.getElementById("evaluacion_actividades_observaciones").value = respuestas["Observaciones evaluacion actividades"] || "";
    document.getElementById("autoevaluacion_observaciones").value = respuestas["Observaciones autoevaluacion"] || "";
    document.getElementById("nombre_evaluador").value = respuestas["Nombre del evaluador"] || "";
    document.getElementById("cargo_evaluador").value = respuestas["Cargo del evaluador"] || "";
    document.getElementById("fecha_evaluacion").value = respuestas["Fecha de evaluaciÃ³n"] || respuestas["Fecha de evaluación"] || "";
    document.getElementById("observaciones_evaluador").value = respuestas["Observaciones del evaluador"] || "";

    for (let i = 1; i <= 8; i++) {
        seleccionarPuntuacion(`evaluacion_actividades_${i}`, puntuaciones[`EvaluacionActividades${i}`]);
    }
    for (let i = 1; i <= 7; i++) {
        seleccionarPuntuacion(`autoevaluacion_${i}`, puntuaciones[`Autoevaluacion${i}`]);
    }

    document.querySelectorAll("#revision_reporte input, #revision_reporte select, #revision_reporte textarea")
        .forEach(el => {
            if (el.id === "motivo_rechazo_reporte") return;
            el.disabled = soloLectura || el.id === "no_reporte";
        });
}

function seleccionarPuntuacion(id, valor) {
    const select = document.getElementById(id);
    if (!select) return;
    select.selectedIndex = 0;
    if (valor !== 0 && !valor) return;

    const texto = ["Insuficiente", "Suficiente", "Bueno", "Notable", "Excelente"][valor];
    if (!texto) return;

    Array.from(select.options).forEach(option => {
        option.selected = option.textContent.trim() === texto;
    });
}

function obtenerPuntuacionAdmin(id) {
    const select = document.getElementById(id);
    if (!select) return null;

    const texto = select.options[select.selectedIndex]?.textContent.trim().toLowerCase();
    const mapa = {
        "insuficiente": 0,
        "suficiente": 1,
        "bueno": 2,
        "notable": 3,
        "excelente": 4
    };

    return Object.prototype.hasOwnProperty.call(mapa, texto) ? mapa[texto] : null;
}

function obtenerReporteAdminDto() {
    const idReporte = sessionStorage.getItem("idReporteRevision");
    const calificacion = document.getElementById("calificacion_reporte").value;

    const puntuaciones = {};
    for (let i = 1; i <= 8; i++) {
        puntuaciones[`EvaluacionActividades${i}`] = obtenerPuntuacionAdmin(`evaluacion_actividades_${i}`);
    }
    for (let i = 1; i <= 7; i++) {
        puntuaciones[`Autoevaluacion${i}`] = obtenerPuntuacionAdmin(`autoevaluacion_${i}`);
    }

    return {
        id: parseInt(idReporte),
        numeroReporte: parseInt(document.getElementById("no_reporte").value),
        fechaInicioPeriodo: document.getElementById("inicio_periodo").value || null,
        fechaFinPeriodo: document.getElementById("fin_periodo").value || null,
        horasReportadas: parseInt(document.getElementById("horas").value),
        calificacion: calificacion === "" ? null : parseInt(calificacion),
        evaluaciones: {
            cualitativa: {
                respuestas: {
                    "Descripción de actividades": document.getElementById("descripcion_act").value,
                    "Observaciones evaluacion actividades": document.getElementById("evaluacion_actividades_observaciones").value,
                    "Observaciones autoevaluacion": document.getElementById("autoevaluacion_observaciones").value,
                    "Nombre del evaluador": document.getElementById("nombre_evaluador").value,
                    "Cargo del evaluador": document.getElementById("cargo_evaluador").value,
                    "Observaciones del evaluador": document.getElementById("observaciones_evaluador").value,
                    "Fecha de evaluación": document.getElementById("fecha_evaluacion").value
                }
            },
            cuantitativa: {
                puntuaciones: puntuaciones
            }
        }
    };
}

async function actualizarReporteAdmin() {
    const formDatos = document.querySelector("#revision_reporte form");
    if (formDatos && !formDatos.reportValidity()) {
        return false;
    }

    const calificacionInput = document.getElementById("calificacion_reporte");
    if (calificacionInput && !calificacionInput.reportValidity()) {
        calificacionInput.focus();
        mostrarAvisoAdmin("Asigna una calificación de 0 a 4 antes de aceptar el reporte.");
        return false;
    }

    const dto = obtenerReporteAdminDto();
    if (dto.calificacion === null || Number.isNaN(dto.calificacion) || dto.calificacion < 0 || dto.calificacion > 4) {
        mostrarAvisoAdmin("La calificación debe ser un número de 0 a 4.");
        return false;
    }

    const response = await fetch("/api/admin/AdminReportesBimestrales", {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        credentials: "include",
        body: JSON.stringify(dto)
    });

    if (!response.ok) {
        throw new Error(await response.text());
    }

    return true;
}

async function enviarEdicionReporte(estado) {
    const idReporte = sessionStorage.getItem("idReporteRevision");
    if (!idReporte) {
        mostrarAvisoAdmin("No hay reporte seleccionado");
        return;
    }

    const idTramiteOrigenExpediente = obtenerIdTramiteRevisionExpediente();

    let motivoRechazo = null;
    if (estado === 2) {
        const textarea = document.getElementById("motivo_rechazo_reporte");
        motivoRechazo = textarea ? textarea.value.trim() : "";

        if (!motivoRechazo) {
            mostrarAvisoAdmin("Por favor ingrese el motivo de rechazo.");
            return;
        }
    }

    const dto = {
        id: parseInt(idReporte),
        idEstado: estado,
        motivoRechazo: motivoRechazo
    };

    try {
        if (estado === 6) {
            const actualizado = await actualizarReporteAdmin();
            if (!actualizado) return;
        }

        const response = await fetch("/api/admin/AdminReportesBimestrales/evaluar", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(dto)
        });

        if (!response.ok) {
            throw new Error(await response.text());
        }

        limpiarContextoReporteAdmin();
        sessionStorage.removeItem("idReporteRevision");
        mostrarAvisoAdmin("Reporte evaluado con éxito");
        if (await regresarAlExpedienteDespuesDeEvaluar(idTramiteOrigenExpediente)) {
            return;
        }

        await cargarReportesAdmin();
        const VistaDestino = document.getElementById("validacion_reportes");
        if (VistaDestino) {
            document.querySelectorAll('main > section').forEach(s => s.hidden = true);
            VistaDestino.hidden = false;
            window.VistasSPA.guardar("validacion_reportes");
        }
    } catch (err) {
        mostrarAvisoAdmin(err.message);
    }
}

//-------------------CARTAS DE PRESENTACION ADMIN----------------

async function cargarCartasPresentacion() {
    await window.ServicioUI?.validacionesPaginadas('validacion_carta_presentacion');
}


async function cargarCartaPresentacionAdmin(btn) {
    const terminarCarga = iniciarCargaVistaAdmin('revision_carta_presentacion', true);
    try {
    document.querySelector('#revision_carta_presentacion .expediente-document-error')?.remove();
    btn=await prepararCartaExpedienteAdmin(btn,'carta_presentacion','revision_carta_presentacion');
    if(!btn)return;
    window.ServicioUI?.documento("revision_carta_presentacion", { ...btn.dataset, nombreCompleto: btn.dataset.nombre, numeroControl: btn.dataset.control, fechaEnvioUtc: btn.dataset.fecha, fechaRevisionUtc: btn.dataset.revision });
    configurarRegresoRevision("revision_carta_presentacion", btn.dataset.regresoExpediente || "validacion_carta_presentacion");

    const idTramite = btn.getAttribute("data-tramite");
    const idCarta = btn.getAttribute("data-id");
    const estado = (btn.getAttribute("data-estado") || "").toLowerCase();
    const soloLectura = btn.hasAttribute('data-documento-solo-lectura') || /rechaz|aprob|acept/.test(estado);
    let archivoDisponible = false;
    const motivo = btn.getAttribute("data-motivo");

    const pdfLink = document.querySelector("#revision_carta_presentacion .cc-open-pdf");
    const previewLink = document.querySelector("#revision_carta_presentacion .cc-preview-link");
    const studentCard = document.querySelector("#revision_carta_presentacion .ui-document-student");
    const btnAceptar = document.querySelector("#revision_carta_presentacion button[type='submit']");
    const btnRechazar = document.querySelector("#revision_carta_presentacion .reject");
    const url = `/CartaPresentacion/${encodeURIComponent(idTramite)}.pdf`;

    if (studentCard) {
        const name = btn.getAttribute("data-nombre") || "";
        const control = btn.getAttribute("data-control") || "";
        const career = btn.getAttribute("data-carrera") || "";
        studentCard.querySelector("h2").textContent = formatearNombreVisible(name);
        studentCard.querySelector("p").textContent = [control, career].filter(Boolean).join(" \u00a0·\u00a0 ");
        studentCard.hidden = !name && !control && !career;
    }
    if (pdfLink) { pdfLink.href = url; pdfLink.removeAttribute("aria-disabled"); }
    if (previewLink) { previewLink.href = url; previewLink.removeAttribute("aria-disabled"); }

    window.ServicioUI?.miniatura("revision_carta_presentacion");
    let archivoBytes = 0;
    try {
        const res = await fetch(url, { method: "HEAD" });
        archivoDisponible = res.ok;
        archivoBytes = Number(res.headers.get('Content-Length')) || 0;
    } catch { archivoDisponible = false; }
    if (previewLink?.getAttribute("href") !== url) return;
    window.ServicioUI?.miniatura("revision_carta_presentacion", archivoDisponible ? url : null, archivoBytes);

    const textarea = document.getElementById("motivo_rechazo_cp");
    if (textarea) {
        if (soloLectura) {
            textarea.value = motivo || "";
            textarea.disabled = true;
        } else {
            textarea.value = "";
            textarea.disabled = false;
        }
    }

    if (soloLectura) {
        if (btnAceptar) {
            btnAceptar.style.display = "none";
            btnAceptar.disabled = true;
        }
        if (btnRechazar) {
            btnRechazar.style.display = "none";
            btnRechazar.disabled = true;
        }
    } else {
        if (btnAceptar) {
            btnAceptar.style.display = "";
            btnAceptar.disabled = !archivoDisponible;
        }
        if (btnRechazar) {
            btnRechazar.style.display = "";
            btnRechazar.disabled = false;
        }
    }

    window.ServicioUI?.observaciones('revision_carta_presentacion',/rechaz/.test(estado),motivo||'');
    guardarContextoRevisionCarta("carta_presentacion", idCarta, idTramite, estado, motivo, btn);

    } finally { terminarCarga(); }
}

async function enviarEdicionCartaPresentacion(estado) {
    const idTramite = sessionStorage.getItem("idTramiteCartaPresentacion");
    if (!idTramite) {
        mostrarAvisoAdmin("No hay carta seleccionada");
        return;
    }

    const idTramiteOrigenExpediente = obtenerIdTramiteRevisionExpediente();

    let motivoRechazo = null;
    if (estado === 2) {
        const textarea = document.getElementById("motivo_rechazo_cp");
        if (textarea) {
            motivoRechazo = textarea.value.trim();
        }
        if (!motivoRechazo) {
            mostrarAvisoAdmin("Por favor ingrese el motivo de rechazo.");
            return;
        }
    }

    const dto = {
        idTramite: parseInt(idTramite),
        idEstado: estado,
        motivoRechazo: motivoRechazo
    };

    try {
        const response = await fetch("/api/admin/AdminCartaPresentacion/evaluar", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(dto)
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(error);
        }

        limpiarContextoRevisionCarta("carta_presentacion");
        mostrarAvisoAdmin("Carta evaluada con éxito");
        if (await regresarAlExpedienteDespuesDeEvaluar(idTramiteOrigenExpediente)) {
            return;
        }

        await cargarCartasPresentacion();
        const VistaDestino = document.getElementById("validacion_carta_presentacion");
        if (VistaDestino) {
            document.querySelectorAll('main > section').forEach(s => s.hidden = true);
            VistaDestino.hidden = false;
            window.VistasSPA.guardar("validacion_carta_presentacion");
        }
        
    } catch (err) {
        mostrarAvisoAdmin(err.message);
    }
}

//-------------------CARTAS COMPROMISO ADMIN----------------

async function cargarCartasCompromiso() {
    await window.ServicioUI?.validacionesPaginadas('validacion_carta_compromiso');
}


async function prepararCartaExpedienteAdmin(btn, tipo, sectionId) {
    const desdeExpediente = btn.hasAttribute('data-origen-expediente');
    // Una recarga antigua puede conservar solo los IDs: recuperar tambien el perfil del alumno.
    if (!desdeExpediente && btn.dataset.nombre && btn.dataset.control && btn.dataset.carrera) return btn;
    const section=document.getElementById(sectionId),id=Number(btn.dataset.id),tramite=Number(btn.dataset.tramite);
    try {
        if (!Number.isInteger(id)||id<=0||!Number.isInteger(tramite)||tramite<=0) throw Error('Referencia inválida');
        const response=await fetch(`/api/AdminTramites/expedientes/${tramite}`,{credentials:'include',cache:'no-store'});
        if(!response.ok)throw Error('Expediente no disponible');
        const expediente=await response.json();
        const documento=expediente.documentos?.find(d=>d.tipo===tipo&&Number(d.idDocumento)===id);
        if(Number(expediente.idTramite)!==tramite||!documento)throw Error('Documento no disponible');
        const referencia=btn.cloneNode(false);
        if (desdeExpediente) {
            const revision=btn.hasAttribute('data-validar-desde-expediente')&&Number(expediente.idEstado)===3&&Number(documento.idEstado)===1;
            referencia.toggleAttribute('data-documento-solo-lectura',!revision);
        }
        Object.assign(referencia.dataset,{estado:documento.estado||'',motivo:documento.motivoRechazo||'',nombre:expediente.nombreCompleto||'',control:expediente.numeroControl||'',carrera:expediente.carrera||'',fecha:documento.fechaEnvioUtc||'',revision:documento.fechaRevisionUtc||''});
        return referencia;
    } catch {
        section.querySelectorAll('button[type=submit],button.reject').forEach(b=>{b.disabled=true;b.style.display='none';});
        section.querySelectorAll('.cc-open-pdf,.cc-preview-link').forEach(a=>{a.removeAttribute('href');a.setAttribute('aria-disabled','true');});
        let error=section.querySelector('.expediente-document-error');
        if(!error){error=document.createElement('p');error.className='empty expediente-document-error';section.append(error);}
        error.textContent='Documento no disponible. Vuelve al expediente e inténtalo de nuevo.';
        return null;
    }
}

async function cargarCartaCompromisoAdmin(btn) {
    const terminarCarga = iniciarCargaVistaAdmin('revision_carta_compromiso', true);
    try {
    document.querySelector('#revision_carta_compromiso .expediente-document-error')?.remove();
    btn=await prepararCartaExpedienteAdmin(btn,'carta_compromiso','revision_carta_compromiso');
    if(!btn)return;
    window.ServicioUI?.documento("revision_carta_compromiso", { ...btn.dataset, nombreCompleto: btn.dataset.nombre, numeroControl: btn.dataset.control, fechaEnvioUtc: btn.dataset.fecha, fechaRevisionUtc: btn.dataset.revision });
    configurarRegresoRevision("revision_carta_compromiso", btn.dataset.regresoExpediente || "validacion_carta_compromiso");

    const idTramite = btn.getAttribute("data-tramite");
    const idCarta = btn.getAttribute("data-id");
    const estado = (btn.getAttribute("data-estado") || "").toLowerCase();
    const soloLectura = btn.hasAttribute('data-documento-solo-lectura') || /rechaz|aprob|acept/.test(estado);
    let archivoDisponible = false;
    const motivo = btn.getAttribute("data-motivo");

    const pdfLink = document.querySelector("#revision_carta_compromiso .cc-open-pdf");
    const previewLink = document.querySelector("#revision_carta_compromiso .cc-preview-link");
    const studentCard = document.querySelector("#revision_carta_compromiso .ui-document-student");
    const btnAceptar = document.querySelector("#revision_carta_compromiso button[type='submit']");
    const btnRechazar = document.querySelector("#revision_carta_compromiso .reject");
    const url = `/CartaCompromiso/${encodeURIComponent(idTramite)}.pdf`;

    if (studentCard) {
        const name = btn.getAttribute("data-nombre") || "";
        const control = btn.getAttribute("data-control") || "";
        const career = btn.getAttribute("data-carrera") || "";
        studentCard.querySelector("h2").textContent = formatearNombreVisible(name);
        studentCard.querySelector("p").textContent = [control, career].filter(Boolean).join(" \u00a0·\u00a0 ");
        studentCard.hidden = !name && !control && !career;
    }
    if (pdfLink) { pdfLink.href = url; pdfLink.removeAttribute("aria-disabled"); }
    if (previewLink) { previewLink.href = url; previewLink.removeAttribute("aria-disabled"); }

    window.ServicioUI?.miniatura("revision_carta_compromiso");
    let archivoBytes = 0;
    try {
        const res = await fetch(url, { method: "HEAD" });
        archivoDisponible = res.ok;
        archivoBytes = Number(res.headers.get('Content-Length')) || 0;
    } catch { archivoDisponible = false; }
    if (previewLink?.getAttribute("href") !== url) return;
    window.ServicioUI?.miniatura("revision_carta_compromiso", archivoDisponible ? url : null, archivoBytes);

    const textarea = document.getElementById("motivo_rechazo_cc");
    if (textarea) {
        if (soloLectura) {
            textarea.value = motivo || "";
            textarea.disabled = true;
        } else {
            textarea.value = "";
            textarea.disabled = false;
        }
    }

    if (soloLectura) {
        if (btnAceptar) {
            btnAceptar.style.display = "none";
            btnAceptar.disabled = true;
        }
        if (btnRechazar) {
            btnRechazar.style.display = "none";
            btnRechazar.disabled = true;
        }
    } else {
        if (btnAceptar) {
            btnAceptar.style.display = "";
            btnAceptar.disabled = !archivoDisponible;
        }
        if (btnRechazar) {
            btnRechazar.style.display = "";
            btnRechazar.disabled = false;
        }
    }

    window.ServicioUI?.observaciones('revision_carta_compromiso',/rechaz/.test(estado),motivo||'');
    guardarContextoRevisionCarta("carta_compromiso", idCarta, idTramite, estado, motivo, btn);

    } finally { terminarCarga(); }
}

async function enviarEdicionCartaCompromiso(estado) {
    const idTramite = sessionStorage.getItem("idTramiteCartaCompromiso");
    if (!idTramite) {
        mostrarAvisoAdmin("No hay carta seleccionada");
        return;
    }

    const idTramiteOrigenExpediente = obtenerIdTramiteRevisionExpediente();

    let motivoRechazo = null;
    if (estado === 2) {
        const textarea = document.getElementById("motivo_rechazo_cc");
        if (textarea) {
            motivoRechazo = textarea.value.trim();
        }
        if (!motivoRechazo) {
            mostrarAvisoAdmin("Por favor ingrese el motivo de rechazo.");
            return;
        }
    }

    const dto = {
        idTramite: parseInt(idTramite),
        idEstado: estado,
        motivoRechazo: motivoRechazo
    };

    try {
        const response = await fetch("/api/admin/AdminCartaCompromiso/evaluar", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(dto)
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(error);
        }

        limpiarContextoRevisionCarta("carta_compromiso");
        mostrarAvisoAdmin("Carta evaluada con éxito");
        if (await regresarAlExpedienteDespuesDeEvaluar(idTramiteOrigenExpediente)) {
            return;
        }

        await cargarCartasCompromiso();
        const VistaDestino = document.getElementById("validacion_carta_compromiso");
        if (VistaDestino) {
            document.querySelectorAll('main > section').forEach(s => s.hidden = true);
            VistaDestino.hidden = false;
            window.VistasSPA.guardar("validacion_carta_compromiso");
        }
        
    } catch (err) {
        mostrarAvisoAdmin(err.message);
    }
}

//-------------------CARTAS TERMINACION ADMIN----------------

async function cargarCartasTerminacion() {
    await window.ServicioUI?.validacionesPaginadas('validacion_carta_terminacion');
}


async function cargarCartaTerminacionAdmin(btn) {
    const terminarCarga = iniciarCargaVistaAdmin('revision_carta_terminacion', true);
    try {
    document.querySelector('#revision_carta_terminacion .expediente-document-error')?.remove();
    btn=await prepararCartaExpedienteAdmin(btn,'carta_terminacion','revision_carta_terminacion');
    if(!btn)return;
    window.ServicioUI?.documento("revision_carta_terminacion", { ...btn.dataset, nombreCompleto: btn.dataset.nombre, numeroControl: btn.dataset.control, fechaEnvioUtc: btn.dataset.fecha, fechaRevisionUtc: btn.dataset.revision });
    configurarRegresoRevision("revision_carta_terminacion", btn.dataset.regresoExpediente || "validacion_carta_terminacion");

    const idTramite = btn.getAttribute("data-tramite");
    const idCarta = btn.getAttribute("data-id");
    const estado = (btn.getAttribute("data-estado") || "").toLowerCase();
    const soloLectura = btn.hasAttribute('data-documento-solo-lectura') || /rechaz|aprob|acept/.test(estado);
    let archivoDisponible = false;
    const motivo = btn.getAttribute("data-motivo");

    const pdfLink = document.querySelector("#revision_carta_terminacion .cc-open-pdf");
    const previewLink = document.querySelector("#revision_carta_terminacion .cc-preview-link");
    const studentCard = document.querySelector("#revision_carta_terminacion .ui-document-student");
    const btnAceptar = document.querySelector("#revision_carta_terminacion button[type='submit']");
    const btnRechazar = document.querySelector("#revision_carta_terminacion .reject");
    const url = `/CartaTerminacion/${encodeURIComponent(idTramite)}.pdf`;

    if (studentCard) {
        const name = btn.getAttribute("data-nombre") || "";
        const control = btn.getAttribute("data-control") || "";
        const career = btn.getAttribute("data-carrera") || "";
        studentCard.querySelector("h2").textContent = formatearNombreVisible(name);
        studentCard.querySelector("p").textContent = [control, career].filter(Boolean).join(" \u00a0·\u00a0 ");
        studentCard.hidden = !name && !control && !career;
    }
    if (pdfLink) { pdfLink.href = url; pdfLink.removeAttribute("aria-disabled"); }
    if (previewLink) { previewLink.href = url; previewLink.removeAttribute("aria-disabled"); }

    window.ServicioUI?.miniatura("revision_carta_terminacion");
    let archivoBytes = 0;
    try {
        const res = await fetch(url, { method: "HEAD" });
        archivoDisponible = res.ok;
        archivoBytes = Number(res.headers.get('Content-Length')) || 0;
    } catch { archivoDisponible = false; }
    if (previewLink?.getAttribute("href") !== url) return;
    window.ServicioUI?.miniatura("revision_carta_terminacion", archivoDisponible ? url : null, archivoBytes);

    const textarea = document.getElementById("motivo_rechazo_ct");
    if (textarea) {
        if (soloLectura) {
            textarea.value = motivo || "";
            textarea.disabled = true;
        } else {
            textarea.value = "";
            textarea.disabled = false;
        }
    }

    if (soloLectura) {
        if (btnAceptar) {
            btnAceptar.style.display = "none";
            btnAceptar.disabled = true;
        }
        if (btnRechazar) {
            btnRechazar.style.display = "none";
            btnRechazar.disabled = true;
        }
    } else {
        if (btnAceptar) {
            btnAceptar.style.display = "";
            btnAceptar.disabled = !archivoDisponible;
        }
        if (btnRechazar) {
            btnRechazar.style.display = "";
            btnRechazar.disabled = false;
        }
    }

    window.ServicioUI?.observaciones('revision_carta_terminacion',/rechaz/.test(estado),motivo||'');
    guardarContextoRevisionCarta("carta_terminacion", idCarta, idTramite, estado, motivo, btn);

    } finally { terminarCarga(); }
}

async function enviarEdicionCartaTerminacion(estado) {
    const idTramite = sessionStorage.getItem("idTramiteCartaTerminacion");
    if (!idTramite) {
        mostrarAvisoAdmin("No hay carta seleccionada");
        return;
    }

    const idTramiteOrigenExpediente = obtenerIdTramiteRevisionExpediente();

    let motivoRechazo = null;
    if (estado === 2) {
        const textarea = document.getElementById("motivo_rechazo_ct");
        if (textarea) {
            motivoRechazo = textarea.value.trim();
        }
        if (!motivoRechazo) {
            mostrarAvisoAdmin("Por favor ingrese el motivo de rechazo.");
            return;
        }
    }

    const dto = {
        idTramite: parseInt(idTramite),
        idEstado: estado,
        motivoRechazo: motivoRechazo
    };

    try {
        const response = await fetch("/api/admin/AdminCartaTerminacion/evaluar", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(dto)
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(error);
        }

        limpiarContextoRevisionCarta("carta_terminacion");
        mostrarAvisoAdmin("Carta evaluada con éxito");
        if (await regresarAlExpedienteDespuesDeEvaluar(idTramiteOrigenExpediente)) {
            return;
        }

        await cargarCartasTerminacion();
        const VistaDestino = document.getElementById("validacion_carta_terminacion");
        if (VistaDestino) {
            document.querySelectorAll('main > section').forEach(s => s.hidden = true);
            VistaDestino.hidden = false;
            window.VistasSPA.guardar("validacion_carta_terminacion");
        }

    } catch (err) {
        mostrarAvisoAdmin(err.message);
    }
}


// Presentación de la SPA integrada en el script existente.
;/* Presentación compartida de la SPA. Conserva IDs, formularios y acciones de la aplicación. */
(() => {
 'use strict';
 const q=(s,n=document)=>n.querySelector(s), qa=(s,n=document)=>[...n.querySelectorAll(s)];
 const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const svg=path=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
 const arrow=svg('<path d="m10 5-7 7 7 7M3 12h18"/>'),searchIcon=svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>');
 const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s/g,'');
 const stateClass=estadoDocumentoVisual;
 const stamp=value=>{if(!value)return '—';const text=String(value);const date=new Date(/Z$|[+-]\d\d:\d\d$/.test(text)||!text.includes('T')?text:text+'Z');return Number.isNaN(+date)?'—':date.toLocaleDateString('es-MX',{day:'2-digit',month:'2-digit',year:'numeric'})+' · '+date.toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit',hour12:false})+' h';};
 const records=new Map(),metadata=new Map();let dashboard=null,ready=false;
 const careerState={loaded:false,loading:false,deleteId:null,editId:null};
 const text=(el,value)=>{if(el.textContent!==value)el.textContent=value};
 const hide=(el,value)=>{if(el.hidden!==!!value)el.hidden=!!value};
 const node=(tag,cl,html='')=>{const el=document.createElement(tag);if(cl)el.className=cl;el.innerHTML=html;return el};
 function enhanceFilterSelect(select,wrap){
  if(!select||!wrap)return;
  if(wrap.closest('.ui-validation-toolbar'))wrap.classList.add(select.getAttribute('aria-label')==='Carrera'?'career-filter':'sort-filter');
  let trigger=q('.filter-trigger',wrap),options=q('.filter-options',wrap);
  if(!trigger){
   trigger=node('button','filter-trigger');trigger.type='button';trigger.setAttribute('role','combobox');trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
   options=node('div','filter-options');options.id='filter-options-'+Math.random().toString(36).slice(2);options.setAttribute('role','listbox');options.hidden=true;
   trigger.setAttribute('aria-controls',options.id);select.classList.add('filter-native-select');select.tabIndex=-1;select.setAttribute('aria-hidden','true');wrap.append(trigger,options);
   const close=restoreFocus=>{hide(options,true);wrap.classList.remove('menu-expanded');trigger.setAttribute('aria-expanded','false');if(restoreFocus)trigger.focus()};
   const open=focusSelected=>{qa('.select-filter.menu-expanded').forEach(other=>{if(other!==wrap){other.classList.remove('menu-expanded');hide(q('.filter-options',other),true);q('.filter-trigger',other)?.setAttribute('aria-expanded','false')}});hide(options,false);wrap.classList.add('menu-expanded');trigger.setAttribute('aria-expanded','true');if(select.closest('#expediente,#gestion_constancias')){if(innerWidth<1000){const rect=wrap.getBoundingClientRect(),width=Math.min(276,innerWidth-32);Object.assign(options.style,{position:'fixed',left:Math.max(16,Math.min(rect.left,innerWidth-width-16))+'px',right:'auto',top:(rect.bottom+4)+'px',width:width+'px',minWidth:'0',zIndex:'40'});}else options.removeAttribute('style');}if(focusSelected)(qa('[role="option"]',options).find(option=>option.getAttribute('aria-selected')==='true')||q('[role="option"]',options))?.focus()};
   trigger.onclick=()=>options.hidden?open(false):close(false);
   if(select.closest('#expediente')){select.form?.addEventListener('scroll',()=>close(false));window.addEventListener('resize',()=>close(false));}
   trigger.onkeydown=event=>{if(['ArrowDown','ArrowUp','Enter',' '].includes(event.key)){event.preventDefault();open(true)}else if(event.key==='Escape')close(false)};
   options.onkeydown=event=>{const items=qa('[role="option"]',options),index=items.indexOf(document.activeElement);let target=null;if(event.key==='ArrowDown')target=items[Math.min(index+1,items.length-1)];else if(event.key==='ArrowUp')target=items[Math.max(index-1,0)];else if(event.key==='Home')target=items[0];else if(event.key==='End')target=items.at(-1);else if(event.key==='Escape'){event.preventDefault();close(true)}else if(event.key==='Enter'||event.key===' '){event.preventDefault();document.activeElement?.click();return}if(target){event.preventDefault();target.focus()}};
   document.addEventListener('pointerdown',event=>{if(!wrap.contains(event.target)&&!options.hidden)close(false)});
   select.addEventListener('change',()=>sync());
   select.form?.addEventListener('reset',()=>setTimeout(sync,0));
  }
  const sync=()=>{const selected=select.selectedOptions[0];text(trigger,selected?.textContent?.trim()||'Selecciona una opción');trigger.setAttribute('aria-label',(select.getAttribute('aria-label')||'Filtro')+': '+trigger.textContent);options.replaceChildren();[...select.options].forEach(option=>{const item=node('button','filter-option');item.type='button';item.setAttribute('role','option');item.setAttribute('aria-selected',String(option===select.selectedOptions[0]));item.disabled=option.disabled;item.textContent=option.textContent.trim();item.onclick=()=>{select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));hide(options,true);wrap.classList.remove('menu-expanded');trigger.setAttribute('aria-expanded','false');trigger.focus()};options.append(item)});};
  sync();
 }
 if(document.body?.dataset.role==='admin'){
  const enhanceIn=roots=>{const selects=new Set();roots.forEach(root=>{if(root.nodeType!==1)return;if(root.matches?.('.select-filter select'))selects.add(root);root.querySelectorAll?.('.select-filter select').forEach(select=>selects.add(select));});selects.forEach(select=>enhanceFilterSelect(select,select.closest('.select-filter')))};
  const filterObserver=new MutationObserver(changes=>enhanceIn(changes.flatMap(change=>[change.target,...change.addedNodes])));
  filterObserver.observe(document.body,{childList:true,subtree:true});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>enhanceIn([document]));else enhanceIn([document]);
 }
 const notify=message=>window.mostrarAviso(message);
 function navigate(id){if(typeof window.CambiarVista==='function')window.CambiarVista(id);else{qa('main>section').forEach(s=>s.hidden=s.id!==id);window.VistasSPA.guardar(id)}sync();}
 const validationListTitles={validacion_solicitud:'Solicitudes',validacion_carta_compromiso:'Carta compromiso',validacion_carta_presentacion:'Carta presentación',validacion_reportes:'Reportes bimestrales',validacion_carta_terminacion:'Carta terminación'};
 const validationListNouns={validacion_solicitud:'solicitudes',validacion_carta_compromiso:'cartas compromiso',validacion_carta_presentacion:'cartas de presentación',validacion_reportes:'reportes',validacion_carta_terminacion:'cartas de terminación'};
 const validationListIds=new Set(Object.keys(validationListTitles));
 function validations(sectionId,data,target){if(!Array.isArray(data)){validationFailure(sectionId);return}const previous=records.get(sectionId);records.set(sectionId,{data,target,status:previous?.status||'enrevision',query:previous?.query||'',career:previous?.career||'',sort:previous?.sort||'oldest',limit:validationListIds.has(sectionId)&&innerWidth<1000?12:16});if(ready)validationView(sectionId)}
 function validationFailure(id){const store=records.get(id);if(!store)return;store.loading=false;store.error=true;if(ready)validationView(id);}
 function validationView(id){if(validationListIds.has(id)){renderSolicitudesPaginadas(id);return;}const section=document.getElementById(id),store=records.get(id);if(!section||!store)return;let toolbar=q('.ui-validation-toolbar',section);if(toolbar){toolbar.remove();toolbar=null;}if(!toolbar){toolbar=node('div','ui-validation-toolbar');toolbar.innerHTML='<div class="search"><input type="search" aria-label="Nombre o número de control" placeholder="Nombre o número de control"><button type="button" aria-label="Buscar">'+searchIcon+'</button></div><label class="select-filter"><span>Carrera:</span><select aria-label="Carrera"></select></label><label class="select-filter"><span>Ordenar:</span><select aria-label="Ordenar"><option value="oldest">Más antiguas primero</option><option value="newest">Más nuevas primero</option></select></label><div class="status-tabs"><button type="button" class="status-tab" data-status="enrevision"></button><button type="button" class="status-tab" data-status="rechazado"></button></div>';q('h2',section).after(toolbar);q('input',toolbar).oninput=e=>{store.query=e.target.value;store.limit=validationListIds.has(id)&&innerWidth<1000?12:16;draw()};q('.search button',toolbar).onclick=draw;const selects=qa('select',toolbar);selects[0].onchange=e=>{store.career=e.target.value;store.limit=validationListIds.has(id)&&innerWidth<1000?12:16;draw()};selects[1].onchange=e=>{store.sort=e.target.value;store.limit=validationListIds.has(id)&&innerWidth<1000?12:16;draw()};qa('[data-status]',toolbar).forEach(b=>b.onclick=()=>{store.status=b.dataset.status;store.limit=validationListIds.has(id)&&innerWidth<1000?12:16;draw()})}
 const career=q('select',toolbar);career.innerHTML='<option value="">Todas las carreras</option>'+[...new Set(store.data.map(r=>r.carrera).filter(Boolean))].sort().map(v=>'<option value="'+escape(v)+'">'+escape(v)+'</option>').join('');career.value=store.career;if(validationListIds.has(id)){toolbar.classList.add('toolbar');q('h2',section).textContent=validationListTitles[id];const search=q('.search',toolbar);search.setAttribute('role','search');q('input',search).type='text';q('input',search).autocomplete='off';q('button',search).classList.add('icon-button');q('button',search).innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';updateValidationFilterLabels(id);}q('input',toolbar).value=store.query;qa('select',toolbar)[1].value=store.sort;draw();
 function draw(){const bodies=qa('tbody',section);qa('.status-tab',toolbar).forEach((b,i)=>{b.textContent=(i?(id==='validacion_reportes'?'Rechazados':'Rechazadas'):'Pendientes')+' · '+(store.loading||store.error?'—':store.data.filter(r=>norm(r.estado)===b.dataset.status).length);b.setAttribute('aria-pressed',String(store.status===b.dataset.status))});career.closest('label').classList.toggle('is-filtered',!!store.career);const items=store.data.filter(r=>norm(r.estado)===store.status&&(!store.query||norm(r.nombreCompleto+' '+r.numeroControl).includes(norm(store.query)))&&(!store.career||r.carrera===store.career)).sort((a,b)=>{const diff=(Date.parse(a.fechaEnvioUtc)||0)-(Date.parse(b.fechaEnvioUtc)||0);return store.sort==='newest'?-diff:diff});bodies.forEach((body,i)=>{const container=body.closest('.section-tabla');if(container)container.hidden=(i===0?'enrevision':'rechazado')!==store.status;const table=body.closest('table');q('colgroup',table)?.remove();q('thead',table).innerHTML='<tr><th scope="col">Alumno</th><th scope="col">No. de control</th><th scope="col">Carrera</th><th scope="col">'+(validationListIds.has(id)?'<span class="date-full">Fecha de envío</span><span class="date-short">Fecha</span>':'Fecha de envío')+'</th></tr>';const slice=items.slice(0,store.limit);if(validationListIds.has(id)){table.setAttribute('aria-label',validationListNouns[id]+' '+(store.status==='enrevision'?'pendientes':id==='validacion_reportes'?'rechazados':'rechazadas'));container.classList.toggle('ui-solicitudes-empty',slice.length===0);let empty=q('.ui-request-empty',container);if(!empty){empty=node('div','empty ui-request-empty',ICONO_ESTADO_VACIO_ADMIN+'<strong></strong><p></p>');empty.setAttribute('role','status');table.after(empty)}const filtered=!!(store.query.trim()||store.career);empty.classList.toggle('ui-loading-lines',!!store.loading);text(q('strong',empty),store.loading?'':store.error?'No se pudieron cargar los documentos':filtered?'No hay coincidencias':'No hay registros');text(q('p',empty),store.loading?'':store.error?'Vuelve a entrar a esta sección para intentarlo de nuevo.':filtered?'Prueba con otro nombre, número de control o filtro.':'Los nuevos registros aparecerán aquí.');hide(empty,slice.length>0);}body.innerHTML=slice.length?(validationListIds.has(id)?slice.map(r=>validationListRow(r,store.target)).join(''):slice.map(r=>'<tr><td><button type="button" class="student-link" data-target="'+store.target+'" data-id="'+escape(r.id)+'" data-tramite="'+escape(r.idTramite)+'" data-estado="'+escape(r.estado)+'" data-motivo="'+escape(r.motivoRechazo||'')+'" data-nombre="'+escape(r.nombreCompleto)+'" data-control="'+escape(r.numeroControl)+'" data-carrera="'+escape(r.carrera)+'" data-fecha="'+escape(r.fechaEnvioUtc||'')+'" data-revision="'+escape(r.fechaRevisionUtc||'')+'">'+escape(formatearNombreVisible(r.nombreCompleto))+'</button><span class="mobile-control">'+escape(r.numeroControl)+'</span></td><td>'+escape(r.numeroControl)+'</td><td>'+escape(r.carrera)+'</td><td>'+escape(r.fechaEnvioUtc?stamp(r.fechaEnvioUtc).split(' · ')[0]:'—')+'</td></tr>').join('')):'<tr><td colspan="4">No se encontraron documentos con estos filtros.</td></tr>';let more=q('.ui-load-more',container);if(!more){more=node('div','load-row ui-load-more');table.parentElement.append(more)}hide(more,slice.length>=items.length);more.innerHTML=slice.length<items.length?'<button type="button" class="load-button">Cargar más</button>':'';q('button',more)?.addEventListener('click',()=>{store.limit+=validationListIds.has(id)?8:16;draw()});});let count=q('.ui-count',section);if(!count){count=node('p','counter ui-count');section.append(count)}hide(count,store.loading||store.error);section.setAttribute('aria-busy',String(!!store.loading));count.textContent=Math.min(items.length,store.limit)+' de '+items.length+(validationListIds.has(id)?' '+validationListNouns[id]+' '+(store.status==='enrevision'?'pendientes':id==='validacion_reportes'?'rechazados':'rechazadas'):' documentos cargados');enhanceTables(section);}
 }

 // Validaciones: filtros y paginación se ejecutan en el servidor.
 function estadoSolicitudes(id="validacion_solicitud"){
  let store=records.get(id);
  if(!store){store={data:[],target:id.replace('validacion_','revision_').replace('revision_reportes','revision_reporte'),status:'enrevision',query:'',career:'',sort:'newest',loading:true};records.set(id,store);}
  if(!store.remote){store.remote=true;store.data=[];store.sort='newest';store.careers=[];store.total=0;store.counts={enrevision:0,rechazado:0};store.hasMore=false;store.cursor=null;store.generation=0;}
  return store;
 }
 function reiniciarValidacion(id){
  if(!validationListIds.has(id))return;
  const store=estadoSolicitudes(id);store.controller?.abort();clearTimeout(store.timer);store.generation++;
  Object.assign(store,{data:[],status:'enrevision',query:'',draftQuery:'',career:'',sort:'newest',loading:true,error:false,total:0,hasMore:false,cursor:null,counts:{enrevision:0,rechazado:0}});
  renderSolicitudesPaginadas(id);
 }
 function puedeRestaurarValidacion(id){const store=records.get(id);return validationListIds.has(id)&&!!store&&!store.loading&&!store.error;}
 async function cargarSolicitudesPaginadas(reset=true,id="validacion_solicitud"){
  const store=estadoSolicitudes(id);
  if(!reset&&(!store.hasMore||store.loading))return;
  clearTimeout(store.timer);
  if(reset){store.controller?.abort();store.generation++;store.data=[];store.cursor=null;store.hasMore=false;}
  const generation=store.generation;
  const controller=new AbortController();store.controller=controller;store.loading=true;store.error=false;
  renderSolicitudesPaginadas(id);
  const params=new URLSearchParams({estado:store.status,orden:store.sort,busqueda:store.query.trim(),carrera:store.career,limite:'20'});
  if(!reset&&store.cursor)params.set('cursor',store.cursor);
  try{
   const response=await fetch((id==='validacion_solicitud'?'/api/AdminTramites/solicitudes':'/api/AdminTramites/validaciones/'+({validacion_reportes:'reportes',validacion_carta_compromiso:'carta_compromiso',validacion_carta_presentacion:'carta_presentacion',validacion_carta_terminacion:'carta_terminacion'})[id])+'?'+params,{credentials:'include',cache:'no-store',signal:controller.signal});
   if(!response.ok)throw Error('No se pudieron cargar los documentos.');
   const result=await response.json();
   if(!Array.isArray(result.items)||!Number.isInteger(result.total)||!Number.isInteger(result.pendientes)||!Number.isInteger(result.rechazadas)||!Array.isArray(result.carreras)||(result.hasMore&&!result.nextCursor))throw Error('Respuesta inválida');
   if(generation!==store.generation||controller!==store.controller)return;
   const ids=new Set(store.data.map(row=>row.id));
   store.data.push(...result.items.filter(row=>!ids.has(row.id)));
   store.total=result.total;store.counts={enrevision:result.pendientes,rechazado:result.rechazadas};store.careers=result.carreras;store.hasMore=!!result.hasMore;store.cursor=result.nextCursor||null;
  }catch(error){if(error.name==='AbortError'||generation!==store.generation)return;store.error=true;}
  finally{if(generation===store.generation&&controller===store.controller){store.loading=false;renderSolicitudesPaginadas(id);}}
 }
 function reiniciarSolicitudes(delay=0,id="validacion_solicitud"){
  const store=estadoSolicitudes(id);clearTimeout(store.timer);store.controller?.abort();store.generation++;store.loading=true;store.error=false;store.data=[];store.cursor=null;store.hasMore=false;
  renderSolicitudesPaginadas(id);
  store.timer=setTimeout(()=>void cargarSolicitudesPaginadas(true,id),delay);
 }
 function renderSolicitudesPaginadas(id="validacion_solicitud"){
  const section=document.getElementById(id);if(!section)return;
  const store=estadoSolicitudes(id);let toolbar=q('.ui-validation-toolbar',section);
  if(!toolbar||!toolbar.dataset.serverPaging){
   toolbar?.remove();toolbar=node('div','ui-validation-toolbar toolbar');toolbar.dataset.serverPaging='true';
   toolbar.innerHTML='<div class="search" role="search"><input type="text" aria-label="Nombre o número de control" placeholder="Nombre o número de control" autocomplete="off"><button type="button" class="icon-button" aria-label="Buscar">'+searchIcon+'</button></div><label class="select-filter"><span>Carrera:</span><select aria-label="Carrera"></select></label><label class="select-filter"><span>Ordenar:</span><select aria-label="Ordenar"><option value="oldest">Más antiguas primero</option><option value="newest">Más nuevas primero</option></select></label><div class="status-tabs"><button type="button" class="status-tab" data-status="enrevision"></button><button type="button" class="status-tab" data-status="rechazado"></button></div>';
   q('h2',section).after(toolbar);
   q('input',toolbar).oninput=event=>{store.draftQuery=event.target.value};
   const search=()=>{store.query=q('input',toolbar).value.trim();store.draftQuery=q('input',toolbar).value;reiniciarSolicitudes(0,id)};
   q('input',toolbar).onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();search()}};
   q('.search button',toolbar).onclick=search;
   const selects=qa('select',toolbar);
   selects[0].onchange=event=>{store.career=event.target.value;reiniciarSolicitudes(0,id)};
   selects[1].onchange=event=>{store.sort=event.target.value;reiniciarSolicitudes(0,id)};
   qa('[data-status]',toolbar).forEach(button=>button.onclick=()=>{store.status=button.dataset.status;reiniciarSolicitudes(0,id)});
  }
  q('h2',section).textContent=validationListTitles[id];
  const career=q('select',toolbar),options='<option value="">Todas las carreras</option>'+(store.careers||[]).map(c=>'<option value="'+escape(c)+'">'+escape(c)+'</option>').join('');
  if(career.innerHTML!==options)career.innerHTML=options;
  career.value=store.career;qa('select',toolbar)[1].value=store.sort;career.closest('label').classList.toggle('is-filtered',!!store.career);
  q('input',toolbar).value=store.draftQuery??store.query;
  qa('.status-tab',toolbar).forEach(button=>{const status=button.dataset.status;button.textContent=(status==='enrevision'?'Pendientes':id==='validacion_reportes'?'Rechazados':'Rechazadas')+' · '+(store.loading&&!store.data.length?'—':store.counts[status]);button.setAttribute('aria-pressed',String(store.status===status));});
  qa('tbody',section).forEach((body,index)=>{
   const panel=body.closest('.section-tabla'),table=body.closest('table'),active=(index===0?'enrevision':'rechazado')===store.status;
   panel.hidden=!active;if(!active)return;
   q('colgroup',table)?.remove();q('thead',table).innerHTML='<tr><th scope="col">Alumno</th><th scope="col">No. de control</th><th scope="col">Carrera</th><th scope="col"><span class="date-full">Fecha de envío</span><span class="date-short">Fecha</span></th></tr>';
   table.setAttribute('aria-label',validationListNouns[id]+' '+(store.status==='enrevision'?'pendientes':id==='validacion_reportes'?'rechazados':'rechazadas'));
   body.innerHTML=store.data.map(row=>validationListRow(row,store.target)).join('');
   const emptyState=!store.data.length;panel.classList.toggle('ui-solicitudes-empty',emptyState);
   let empty=q('.ui-request-empty',panel);if(!empty){empty=node('div','empty ui-request-empty',ICONO_ESTADO_VACIO_ADMIN+'<strong></strong><p></p>');empty.setAttribute('role','status');table.after(empty);}
   hide(empty,!emptyState);empty.classList.toggle('ui-loading-lines',store.loading&&emptyState);
   const filtered=!!(store.query.trim()||store.career);
   text(q('strong',empty),store.loading?'':store.error?'No se pudieron cargar los documentos':filtered?'No hay coincidencias':'No hay registros');
   text(q('p',empty),store.loading?'':store.error?'Inténtalo de nuevo.':filtered?'Prueba con otro nombre, número de control o filtro.':'Los nuevos registros aparecerán aquí.');
   let more=q('.ui-load-more',panel);if(!more){more=node('div','load-row ui-load-more');table.parentElement.append(more);}
   hide(more,!store.hasMore&&!store.error&&!(store.loading&&store.data.length));
   more.replaceChildren();
   if(store.loading&&store.data.length){const skeleton=node('div','ui-loading-lines');skeleton.setAttribute('role','status');skeleton.setAttribute('aria-label','Cargando documentos');more.append(skeleton);}
   else if(!store.loading&&(store.hasMore||store.error)){const button=node('button','load-button',store.error?'Reintentar':'Cargar más');button.type='button';button.onclick=()=>void cargarSolicitudesPaginadas(!store.data.length,id);more.append(button);}
  });
  let count=q('.ui-count',section);if(!count){count=node('p','counter ui-count');section.append(count);}
  hide(count,!store.data.length);count.textContent=store.data.length+' de '+store.total+' '+validationListNouns[id]+' '+(store.status==='enrevision'?'pendientes':id==='validacion_reportes'?'rechazados':'rechazadas');
  section.setAttribute('aria-busy',String(store.loading));updateValidationFilterLabels(id);enhanceTables(section);
 }

 // Validation lists reuse the approved standalone markup, preserving the API IDs and SPA actions.
 function validationListRow(record,target){
  const date=record.fechaEnvioUtc?stamp(record.fechaEnvioUtc).split(' · ')[0]:'—';
  const attributes={'data-target':target,'data-id':record.id,'data-tramite':record.idTramite,'data-estado':record.estado,'data-motivo':record.motivoRechazo||'','data-nombre':record.nombreCompleto,'data-control':record.numeroControl,'data-carrera':record.carrera,'data-fecha':record.fechaEnvioUtc||'','data-revision':record.fechaRevisionUtc||''};
  return '<tr><td><button type="button" class="student-link" '+Object.entries(attributes).map(([key,value])=>key+'="'+escape(value)+'"').join(' ')+'>'+escape(formatearNombreVisible(record.nombreCompleto))+'</button><span class="mobile-control">'+escape(record.numeroControl)+'</span></td><td class="desktop-control">'+escape(record.numeroControl)+'</td><td><span class="career-full">'+escape(record.carrera)+'</span><span class="career-short" title="'+escape(record.carrera)+'" aria-label="'+escape(record.carrera)+'">'+escape(String(record.numeroControl).match(/[A-Z]/)?.[0]||'—')+'</span></td><td><span class="date-full">'+escape(date)+'</span><span class="date-short">'+escape(date==='—'?date:date.slice(0,6)+date.slice(-2))+'</span></td></tr>';
 }

 function setupValidationIcons(){
  const icons=["<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M6 2h9l4 4v16H6V2zm9 0v5h4M9 12h7M9 16h5\" fill=\"none\" stroke=\"#173E78\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path></svg>","<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3 8l5-3 4 3 4-3 5 3-3 8-4 3-3-2-2 1-4-4-2-6zM8 11l3-3 5 5\" fill=\"none\" stroke=\"#173E78\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path></svg>","<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\" fill=\"none\" stroke=\"#173E78\" stroke-width=\"1.8\"></rect><circle cx=\"8\" cy=\"11\" r=\"2\" fill=\"none\" stroke=\"#173E78\" stroke-width=\"1.5\"></circle><path d=\"M13 10h5M13 14h5M6 16h4\" stroke=\"#173E78\" stroke-width=\"1.5\" stroke-linecap=\"round\"></path></svg>","<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M5 3h14v18H5V3zm4 5h6M9 12h6M9 16h6\" fill=\"none\" stroke=\"#173E78\" stroke-width=\"1.8\" stroke-linecap=\"round\"></path></svg>","<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M5 3h11l3 3v15H5V3zm11 0v4h3M8 12h8M8 16h5\" fill=\"none\" stroke=\"#173E78\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path></svg>","<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><circle cx=\"12\" cy=\"9\" r=\"5\" fill=\"none\" stroke=\"#173E78\" stroke-width=\"1.8\"></circle><path d=\"M9 14l-1 7 4-2 4 2-1-7\" fill=\"none\" stroke=\"#173E78\" stroke-width=\"1.8\" stroke-linejoin=\"round\"></path></svg>","<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3 6h7l2 2h9v11H3V6z\" fill=\"none\" stroke=\"#173E78\" stroke-width=\"1.9\" stroke-linejoin=\"round\"></path></svg>","<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M4 20l4-1 11-11-3-3L5 16l-1 4zM14 7l3 3\" fill=\"none\" stroke=\"#173E78\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path></svg>","<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M10 4H4v16h6M14 8l4 4-4 4M8 12h10\" fill=\"none\" stroke=\"#E0242D\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path></svg>"];
  const iconTargets=['validacion_solicitud','validacion_carta_compromiso','validacion_carta_presentacion','validacion_reportes','validacion_carta_terminacion','gestion_constancias','expediente','firma_Digital'];
  qa('header>nav>ul>.nav-item,header>nav>.cerrar-sesion').forEach(item=>{const index=item.classList.contains('cerrar-sesion')?8:iconTargets.indexOf(item.dataset.target);if(icons[index]&&!q('.ui-request-nav-icon',item)){const icon=node('span','ui-request-nav-icon',icons[index]);icon.setAttribute('aria-hidden','true');item.append(icon);}});
  const menu=q('#label-navigation');if(menu)menu.append(node('span','ui-request-menu-icon',svg('<path d="M2 4h20M2 12h20M2 20h20"/>').replaceAll('22','26')));
 }
 function updateValidationFilterLabels(id){
  const section=document.getElementById(id),toolbar=section&&q('.ui-validation-toolbar',section);if(!toolbar)return;
  const [career,sort]=qa('select',toolbar),compact=innerWidth<600;
  if(validationListIds.has(id)){const search=q('.search input',toolbar);if(search)search.placeholder=compact?'Nombre o control':'Nombre o número de control';}
  if(career?.options[0])career.options[0].textContent=compact?'Carrera':'Todas las carreras';
  if(sort){sort.options[0].textContent=compact?'Antiguas':'Más antiguas primero';sort.options[1].textContent=compact?'Recientes':'Más recientes primero';}
 }
 window.matchMedia('(min-width:600px)').addEventListener('change',()=>{validationListIds.forEach(id=>{updateValidationFilterLabels(id);qa('#'+id+' .select-filter select').forEach(select=>enhanceFilterSelect(select,select.closest('.select-filter')))});});
 function documento(id,data){if(!data)return;const original=data.solicitud||data;metadata.set(id,{...data,...original,nombreCompleto:data.nombreCompleto||original.nombreCompleto,numeroControl:data.numeroControl||original.numeroControl,fechaEnvioUtc:data.fechaEnvioUtc||original.fechaEnvioUtc,fechaRevisionUtc:data.fechaRevisionUtc||original.fechaRevisionUtc});if(ready)paintMetadata(id)}
 function paintMetadata(id){const section=document.getElementById(id),data=metadata.get(id);if(!section||!data)return;const heading=q(':scope>h2',section)||q('.ui-document-heading>h2',section);if(!heading)return;let line=q('.ui-document-heading',section);if(!line){line=node('div','detail-heading ui-document-heading');heading.before(line);line.append(heading)}let badge=q('.ui-document-state',line);if(!badge){badge=node('span','badge ui-document-state');line.append(badge)}const labels={1:'En revisión',2:'Rechazado',6:'Aprobado',7:'Borrador'};const raw=data.estado||labels[data.idEstado]||'Borrador';const status=({enrevision:'En revisión',rechazado:'Rechazado',aprobado:'Aprobado',borrador:'Borrador'})[norm(raw)]||raw;section.dataset.reviewRejected=String(/^rechazad[oa]$/.test(norm(status)));badge.className='badge ui-document-state '+stateClass(status);badge.textContent=etiquetaEstadoDocumento(status,id);let time=q('.sent-date',line);if(!time){time=node('span','sent-date');line.append(time)}const reviewed=data.fechaRevisionUtc;time.textContent=(reviewed?'Revisado: ':'Enviado: ')+stamp(reviewed||data.fechaEnvioUtc);time.hidden=!(reviewed||data.fechaEnvioUtc);let student=q('.ui-document-student',section);const name=data.nombreCompleto||dashboard?.nombreCompleto,control=data.numeroControl||dashboard?.numeroControl;if(name){if(!student){student=node('div','student-card ui-document-student');line.after(student)}student.innerHTML='<h2>'+escape(formatearNombreVisible(name))+'</h2><p>'+escape(control)+(data.carrera?' &nbsp;·&nbsp; '+escape(data.carrera):'')+'</p>'} }
 function fields(root){qa('label[for]',root).forEach(label=>{if(label.closest('.field,.select-filter,.ui-radio-row')||label.dataset.ui)return;const input=document.getElementById(label.htmlFor);if(!input||!root.contains(input)||input.type==='hidden'||input.type==='checkbox'||input.type==='radio')return;if(input.parentElement!==label.parentElement)return;label.dataset.ui='1';const wrap=node('div','field');label.before(wrap);wrap.append(label,input);label.textContent=label.textContent.replace(/:\s*$/,'');});}

 let certificateUI=null;
 function setupAssignment(){
  const form=q('#formConstancia'),source=q('#alumnos'),assignment=q('.ui-assignment',form),section=q('#creacion_constancias'),selection=q('#seleccionar_alumnos_constancia');if(!form||!source)return;
  let selected=new Set(),students=new Map(),items=[],controller,existingFile='',existingFileUrl='',clean='',discarding=false;
  const controls=()=>source.value.split(/[\s,;]+/).filter(Boolean),snapshot=()=>JSON.stringify([q('#nombre_constancia').value,q('#horas_constancia').value,source.value,q('#constancia').files?.[0]?.name||'',existingFile]);
  const studentTable=(list,selectable=false)=>'<div class="table-card students-table"><div class="ui-table-scroll"><table><colgroup><col class="student-col"><col class="control-col"><col class="career-col"></colgroup><thead><tr><th>Alumno</th><th class="student-control">No. de control</th><th>Carrera</th></tr></thead><tbody>'+list.map(st=>'<tr><td>'+(selectable?'<label class="student-check"><input type="checkbox" value="'+escape(st.numeroControl)+'" '+(selected.has(st.numeroControl)?'checked':'')+'><span>':'')+'<strong>'+escape(st.nombreCompleto?formatearNombreVisible(st.nombreCompleto):st.numeroControl)+'</strong><small class="mobile-control">'+escape(st.numeroControl)+'</small>'+(selectable?'</span></label>':'')+'</td><td class="student-control">'+escape(st.numeroControl)+'</td><td>'+escape(st.carrera||'—')+'</td></tr>').join('')+'</tbody></table></div></div>';
  function ready(){const hours=q('#horas_constancia'),n=Number(hours.value),invalid=hours.value!==''&&(!Number.isInteger(n)||n<1||n>500);hours.classList.toggle('invalid',invalid);hours.setAttribute('aria-invalid',String(invalid));const helper=q('#certificate-hours-help');text(helper,invalid?(n>500?'Máximo 500 horas':'Introduce un número entero de 1 a 500 horas'):'De 1 a 500 horas');helper.classList.toggle('field-error',invalid);q('#save-certificate').disabled=!(q('#nombre_constancia').value.trim()&&hours.value&&!invalid&&(q('#constancia').files?.length||existingFile)&&controls().length);text(q(':scope>h2',section),q('#id_constancia').value?'Editar constancia':'Crear constancia');text(q('#save-certificate'),q('#id_constancia').value?'Guardar cambios':'Asignar');}
  function selectedTable(){const values=controls();q('#selected-students').innerHTML=values.length?studentTable(values.map(c=>students.get(c)||{numeroControl:c})):'<div class="empty empty-students">'+svg('<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2"/>')+'Ningún alumno seleccionado</div>';text(q('#mobile-select-students strong'),values.length+' alumnos seleccionados');assignment.dataset.value=source.value;ready();}
  let selectionCursor=null,selectionHasMore=false,selectionLoading=false,selectionError=false,selectionGeneration=0,selectionQuery='';
  function draw(){
   const query=norm(selectionQuery),chosen=[...selected].map(c=>students.get(c)||{numeroControl:c}),available=items.filter(st=>!selected.has(st.numeroControl)&&(!query||norm(st.nombreCompleto+' '+st.numeroControl).includes(query)));
   const results=q('#selection-results');
   results.innerHTML=chosen.length||available.length?studentTable([...chosen,...available],true):selectionLoading?'<div class="ui-loading-lines" role="status" aria-label="Cargando alumnos"></div>':'<p class="selection-empty">'+(selectionError?'No se pudieron cargar los alumnos.':'No se encontraron alumnos con estos criterios.')+'</p>';
   text(q('#selection-status'),chosen.length+' alumnos seleccionados');
   qa('input[type=checkbox]',selection).forEach(input=>input.onchange=()=>{const c=input.value;if(input.checked)selected.add(c);else selected.delete(c);const top=q('.ui-table-scroll',selection)?.scrollTop||0;draw();qa('input[type=checkbox]',selection).find(e=>e.value===c)?.focus({preventScroll:true});if(q('.ui-table-scroll',selection))q('.ui-table-scroll',selection).scrollTop=top;});
   if(selectionHasMore||selectionError||(selectionLoading&&items.length)){
    const more=node('div','load-row');
    if(selectionLoading)more.append(node('div','ui-loading-lines'));
    else{const button=node('button','load-button',selectionError?'Reintentar':'Cargar más');button.type='button';button.onclick=()=>void load(!items.length);more.append(button);}
    (q('.ui-table-scroll',results)||results).append(more);
   }
  }
  async function load(reset=true){
   clearTimeout(load.timer);
   if(!reset&&(selectionLoading||!selectionHasMore))return;
   if(reset){controller?.abort();selectionGeneration++;items=[];selectionCursor=null;selectionHasMore=false;}
   const generation=selectionGeneration,current=new AbortController();controller=current;selectionLoading=true;selectionError=false;
   const top=q('.ui-table-scroll',selection)?.scrollTop||0;if(!selection.hidden)draw();
   try{
    const params=new URLSearchParams({busqueda:selectionQuery,limite:'20'});
    if(reset)params.set('seleccionados',[...new Set([...selected,...controls()])].join(','));
    else if(selectionCursor)params.set('cursor',selectionCursor);
    const response=await fetch('/api/AdminAlumno/constancias/pagina?'+params,{credentials:'include',cache:'no-store',signal:current.signal});
    if(!response.ok)throw Error('No se pudieron consultar los alumnos.');const data=await response.json();
    if(!Array.isArray(data.items)||!Array.isArray(data.seleccionados)||(data.hasMore&&!data.nextCursor))throw Error('Respuesta inválida');
    if(generation!==selectionGeneration||current!==controller)return;
    const ids=new Set(items.map(st=>st.idAlumno));items.push(...data.items.filter(st=>!ids.has(st.idAlumno)));
    selectionCursor=data.nextCursor||null;selectionHasMore=!!data.hasMore;
    [...data.items,...data.seleccionados].forEach(st=>students.set(st.numeroControl,st));selectedTable();
   }catch(e){if(e.name==='AbortError'||generation!==selectionGeneration)return;selectionError=true;}
   finally{if(generation===selectionGeneration&&current===controller){selectionLoading=false;if(!selection.hidden){draw();if(!reset&&q('.ui-table-scroll',selection))q('.ui-table-scroll',selection).scrollTop=top;}}}
  }
  const open=()=>{selected=new Set(controls());selectionQuery='';q('#selection-search').value='';mostrarSeccionAdmin(selection.id);draw();load();};q('#select-students').onclick=q('#mobile-select-students').onclick=open;
  q('#selection-back').onclick=()=>mostrarSeccionAdmin(section.id);q('#confirm-selection').onclick=()=>{source.value=[...selected].join(',');source.dispatchEvent(new Event('input',{bubbles:true}));source.dispatchEvent(new Event('change',{bubbles:true}));selectedTable();mostrarSeccionAdmin(section.id);};
  const searchStudents=()=>{selectionQuery=q('#selection-search').value.trim();void load()};q('#selection-search').onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();searchStudents()}};q('#selection-search-button').onclick=searchStudents;
  q('#pick-certificate-pdf').onclick=()=>q('#constancia').click();
  // Prueba localizada: miniatura de constancia; el PDF completo abre en otra pestaña.
  const fileSymbol=q('.file-symbol',form),emptySymbol=fileSymbol.innerHTML,previewLink=node('a','file-symbol certificate-pdf-preview');previewLink.id='certificate-pdf-preview';previewLink.target='_blank';previewLink.rel='noopener';previewLink.innerHTML=emptySymbol;previewLink.tabIndex=-1;fileSymbol.replaceWith(previewLink);
  let previewJob=null,previewObjectUrl='';
  function certificateFileInfo(bytes=0,pages=0){
   const parts=['PDF'];
   if(bytes>0){const size=bytes<1024?bytes+' B':bytes<1048576?Math.max(1,Math.round(bytes/1024))+' KB':(bytes/1048576).toLocaleString('es-MX',{maximumFractionDigits:1})+' MB';parts.push(size);}
   if(pages>0)parts.push(pages+' '+(pages===1?'página':'páginas'));
   text(q('#cert-file-info'),parts.join(' · '));
  }
  async function renderCertificatePreview(file){
   if(previewJob){previewJob.cancelled=true;previewJob.render?.cancel();if(previewJob.task)void previewJob.task.destroy().catch(()=>{});}
   if(previewObjectUrl){URL.revokeObjectURL(previewObjectUrl);previewObjectUrl='';}
   const job={cancelled:false};previewJob=job;
   const url=file?(previewObjectUrl=URL.createObjectURL(file)):existingFileUrl;
   previewLink.replaceChildren();previewLink.innerHTML=emptySymbol;previewLink.closest('.file-upload').classList.toggle('has-pdf-thumbnail',!!url);
   previewLink.dataset.preview=url?'loading':'empty';previewLink.setAttribute('aria-busy',String(!!url));
   if(!url){previewLink.removeAttribute('href');previewLink.removeAttribute('aria-label');previewLink.removeAttribute('title');previewLink.tabIndex=-1;return;}
   previewLink.href=url;previewLink.tabIndex=0;previewLink.setAttribute('aria-label','Descargar PDF de '+(file?.name||existingFile)+' en otra pestaña');previewLink.title='Descargar PDF';certificateFileInfo(file?.size||0);
   try{
    const renderer=await loadPdfRenderer();if(job.cancelled)return;
    const source=file?{data:new Uint8Array(await file.arrayBuffer())}:{url:new URL(url,location.href).href,withCredentials:true};
    if(!file&&new URL(url,location.href).origin!==location.origin)throw Error('Origen no permitido');
    if(job.cancelled)return;
    job.task=renderer.getDocument({...source,isEvalSupported:false,cMapUrl:pdfRendererRoot+'cmaps/',cMapPacked:true,standardFontDataUrl:pdfRendererRoot+'standard_fonts/',wasmUrl:pdfRendererRoot+'wasm/'});
    job.task.onPassword=()=>{void job.task.destroy().catch(()=>{});};
    const pdf=await job.task.promise;if(job.cancelled)return;let bytes=file?.size||0;if(!bytes){try{bytes=(await pdf.getDownloadInfo()).length||0;}catch{}}if(job.cancelled)return;certificateFileInfo(bytes,pdf.numPages);const page=await pdf.getPage(1);if(job.cancelled)return;
    const natural=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(96/natural.width,128/natural.height)*Math.min(devicePixelRatio||1,2)}),canvas=node('canvas','certificate-thumbnail-canvas');
    canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Primera página del PDF');
    job.render=page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport,background:'#fff'});await job.render.promise;
    if(!job.cancelled){previewLink.replaceChildren(canvas);previewLink.dataset.preview='ready';}
   }catch(error){if(!job.cancelled){previewLink.dataset.preview='unavailable';previewLink.title='Vista previa no disponible. Pulsa para abrir el PDF.';}}
   finally{if(!job.cancelled)previewLink.setAttribute('aria-busy','false');if(job.task)await job.task.destroy().catch(()=>{});}
  }
  function fileMeta(file){if(file&&(!/\.pdf$/i.test(file.name)||file.size>10*1024*1024)){q('#constancia').value='';text(q('#erroresConstancia'),'Selecciona un PDF de hasta 10 MB.');file=null;}else text(q('#erroresConstancia'),'');const name=file?.name||existingFile; text(q('#cert-file-name'),name||'Seleccionar archivo de constancia');text(q('#cert-file-info'),name?'PDF':'PDF · Máximo 10 MB');text(q('#pick-certificate-pdf'),name?'Reemplazar PDF':'Seleccionar PDF');void renderCertificatePreview(file);ready();}
  form.addEventListener('input',ready);source.addEventListener('change',selectedTable);form.addEventListener('reset',()=>queueMicrotask(()=>{existingFile='';existingFileUrl='';fileMeta(null);selectedTable();clean=snapshot();}));assignment._refresh=selectedTable;
  certificateUI={file:fileMeta,reset(){existingFile='';existingFileUrl='';fileMeta(null);selectedTable();clean=snapshot();},loaded(data){existingFileUrl=data.archivoUrl||'';existingFile=(data.archivoUrl||'').split('/').pop()?.split('?')[0]||'';const known=constanciasAdmin.find(c=>String(c.id)===String(data.id));(data.alumnos||known?.alumnos||[]).forEach(st=>students.set(st.numeroControl,st));fileMeta(null);selectedTable();clean=snapshot();load();}};
  const discard=node('dialog','management-dialog ui-discard-certificate','<h2>¿Salir sin guardar?</h2><p>Se perderán los cambios de la constancia.</p><div class="dialog-actions"><button type="button" class="button secondary">Seguir editando</button><button type="button" class="button primary">Salir sin guardar</button></div>');document.body.append(discard);let pending=null;q('.secondary',discard).onclick=()=>discard.close();q('.primary',discard).onclick=()=>{discard.close();discarding=true;limpiarFormularioConstancia();pending?.click();discarding=false;};document.addEventListener('click',event=>{if(discarding||(!section.hidden&&!clean)||section.hidden&&selection.hidden)return;const target=event.target.closest('[data-target],header>a');if(!target||target.closest('.overlay,dialog'))return;if(['creacion_constancias','seleccionar_alumnos_constancia'].includes(target.dataset.target))return;if(snapshot()!==clean){event.preventDefault();event.stopImmediatePropagation();pending=target;discard.showModal();}},true);
  selectedTable();clean=snapshot();
 }

 function setupTabs(section,report){const group=q('form>.div-formulario',section);if(!group||section.dataset.tabsReady)return;section.dataset.tabsReady='1';const panels=[];let panel=null;for(const child of [...group.children]){if(child.matches('strong')){panel=node('div','ui-tab-panel form-card');const title=child.textContent;panels.push(panel);panel.append(node('h2','',escape(title)));child.remove()}else if(child.matches('hr')){child.remove()}else{if(!panel){panel=node('div','ui-tab-panel form-card');panels.push(panel)}panel.append(child)}}group.classList.add('ui-panel-container');group.append(...panels);if(report){const doc=node('div','ui-tab-panel ui-document-panel');const others=[...section.children].filter(n=>n.matches('form')&&n!==group.closest('form'));others.forEach(n=>doc.append(n));const gen=q('#seccionGenerarReportePdf',section);if(gen)doc.prepend(gen);section.append(doc);panels.push(doc)}const labels=report?['Datos','Actividades','Autoeval.','Evaluador','Documento']:['Personales','Escolares','Programa'];const tabs=node('div','section-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Secciones del documento');panels.forEach((p,i)=>{p.id=section.id+'-panel-'+i;p.setAttribute('role','tabpanel');const b=node('button','section-tab',labels[i]||'Documento');b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-controls',p.id);b.id=p.id+'-tab';p.setAttribute('aria-labelledby',b.id);tabs.append(b);b.onclick=()=>activate(i);b.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const next=(i+(e.key==='ArrowRight'?1:-1)+panels.length)%panels.length;activate(next);tabs.children[next].focus()}}});group.closest('form').before(tabs);function activate(index){panels.forEach((p,i)=>{p.hidden=i!==index;tabs.children[i].setAttribute('aria-selected',String(i===index));tabs.children[i].tabIndex=i===index?0:-1});section.dataset.activeTab=String(index)}activate(0);section.addEventListener('invalid',e=>{const i=panels.findIndex(p=>p.contains(e.target));if(i>=0)activate(i)},true);fields(group);}

 function prepareSolicitudCards(section){
  if(section.dataset.requestCardsReady)return;section.dataset.requestCardsReady='1';
  const titles=['Datos personales','Datos escolares','Datos del programa de servicio'];
  qa('.ui-tab-panel',section).forEach((panel,index)=>{
   const heading=q('h2',panel);if(heading)text(heading,titles[index]||heading.textContent);
   const grid=node('div','field-grid request-panel-fields');
   [...panel.children].filter(child=>child!==heading).forEach(child=>grid.append(child));panel.append(grid);
  });
  const labels={num_control:'Número de control',titular:'Titular de la dependencia',lugar:'Lugar'};
  Object.entries(labels).forEach(([id,label])=>{const element=q('label[for="'+id+'"]',section);if(element)text(element,label)});
 }
 function refreshSolicitudCards(){
  const section=q('#revision_solicitud');if(!section||!section.dataset.requestCardsReady)return;
  qa('.request-panel-fields',section).forEach(grid=>{
   const fields=qa(':scope>.field:not(.ui-reason-field)',grid);
   grid.classList.toggle('readonly',fields.length>0&&fields.every(field=>q('input,select,textarea',field)?.disabled));
   fields.forEach(field=>{const control=q('input,select,textarea',field);if(!control)return;
    field.classList.toggle('request-read-field',control.disabled);
    let value=q('.request-read-value',field);
    if(control.disabled&&!value){value=node('p','request-read-value');field.append(value)}
    if(value){const content=control.tagName==='SELECT'?control.selectedOptions[0]?.textContent:control.type==='date'&&control.value?control.value.split('-').reverse().join('/'):control.value;text(value,(control.id==='nombre_completo'?formatearNombreVisible(content):content)||'—');hide(value,!control.disabled);}
   });
  });
 }

 // PDF.js se carga una sola vez y únicamente al abrir una carta con archivo.
 const pdfRendererRoot='https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.624/';
 let pdfRendererPromise=null;
 const thumbnailJobs=new WeakMap();
 async function loadPdfRenderer(){
  if(!pdfRendererPromise)pdfRendererPromise=import(pdfRendererRoot+'build/pdf.min.mjs').then(lib=>{lib.GlobalWorkerOptions.workerSrc=pdfRendererRoot+'build/pdf.worker.min.mjs';return lib;}).catch(error=>{pdfRendererPromise=null;throw error;});
  return pdfRendererPromise;
 }
 async function renderLetterThumbnail(sectionId,url,bytes=0){
  const section=q('#'+sectionId),thumb=section&&q('.cc-file-thumb',section);if(!thumb)return;
  const previous=thumbnailJobs.get(thumb);if(previous){previous.cancelled=true;previous.render?.cancel();if(previous.document)void previous.document.destroy().catch(()=>{});else if(previous.task)void previous.task.destroy().catch(()=>{});}
  const job={cancelled:false};thumbnailJobs.set(thumb,job);
  thumb.classList.add('pdf-thumbnail-real');thumb.removeAttribute('aria-hidden');thumb.setAttribute('aria-busy','true');thumb.dataset.preview='loading';
  const status=node('span','pdf-thumbnail-status','');status.setAttribute('role','status');status.setAttribute('aria-label','Cargando vista previa');thumb.replaceChildren(status);
  const meta=q('.cc-file-meta',section),description=meta&&q('span',meta),pages=meta&&qa('span',meta)[1];
  if(description)text(description,bytes>0?'PDF · '+(bytes>=1048576?(bytes/1048576).toLocaleString('es-MX',{maximumFractionDigits:1})+' MB':Math.max(1,Math.round(bytes/1024))+' KB'):'PDF · Documento firmado');
  if(pages)text(pages,'');
  if(url===undefined)return;
  try{
   if(!url)throw Error('Archivo no disponible');
   const source=new URL(url,location.href);if(source.origin!==location.origin)throw Error('Origen de PDF no permitido');
   const renderer=await loadPdfRenderer();if(job.cancelled)return;
   job.task=renderer.getDocument({url:source.href,withCredentials:true,isEvalSupported:false,cMapUrl:pdfRendererRoot+'cmaps/',cMapPacked:true,standardFontDataUrl:pdfRendererRoot+'standard_fonts/',wasmUrl:pdfRendererRoot+'wasm/'});
   job.task.onPassword=()=>{void job.task.destroy().catch(()=>{});};
   const pdf=await job.task.promise;job.document=pdf;if(job.cancelled)return;
   const page=await pdf.getPage(1);if(job.cancelled)return;
   const natural=page.getViewport({scale:1}),pixelRatio=Math.min(window.devicePixelRatio||1,2);
   const scale=Math.min(240/natural.width,340/natural.height)*pixelRatio;
   const viewport=page.getViewport({scale}),canvas=node('canvas','pdf-thumbnail-canvas');
   canvas.width=Math.max(1,Math.ceil(viewport.width));canvas.height=Math.max(1,Math.ceil(viewport.height));
   canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Primera página de '+(q('h2',section)?.textContent||'la carta'));
   const context=canvas.getContext('2d',{alpha:false});if(!context)throw Error('Canvas no disponible');
   job.render=page.render({canvasContext:context,viewport,background:'#ffffff'});await job.render.promise;
   if(job.cancelled)return;
   thumb.replaceChildren(canvas);thumb.dataset.preview='ready';if(pages)text(pages,pdf.numPages+' '+(pdf.numPages===1?'página':'páginas'));
  }catch(error){
   if(job.cancelled)return;
   text(status,'Vista previa no disponible');thumb.dataset.preview='unavailable';
   // El enlace al PDF se conserva aunque el archivo no se pueda dibujar.
  }finally{
   if(!job.cancelled)thumb.setAttribute('aria-busy','false');
   if(job.document){await job.document.destroy().catch(()=>{});job.document=null;job.task=null;}
  }
 }
 function prepareReportCards(){
  const section=q('#revision_reporte');if(!section||section.dataset.reportCardsReady)return;section.dataset.reportCardsReady='1';fields(section);
  const panels=qa('.ui-tab-panel',section);const labels={no_reporte:'Número de reporte',inicio_periodo:'Inicio del periodo',fin_periodo:'Fin del periodo',horas:'Horas reportadas',descripcion_act:'Descripción de actividades',nombre_evaluador:'Nombre del evaluador',cargo_evaluador:'Cargo del evaluador',fecha_evaluacion:'Fecha de evaluación',observaciones_evaluador:'Observaciones',calificacion_reporte:'Calificación del reporte'};
  for(const [id,label]of Object.entries(labels)){const control=q('#'+id,section),field=control?.closest('.field');if(field){text(q('label',field),label);if(id==='descripcion_act')control.rows=1;if(id==='calificacion_reporte')control.placeholder='0 a 4';}}
  for(const index of [0,3]){const panel=panels[index];if(!panel)continue;const grid=node('div','field-grid report-panel-fields');qa(':scope>.field',panel).forEach(field=>grid.append(field));panel.append(grid);}
  const criteria=[['Importancia del Servicio Social','Pertinencia de las actividades','Contribución a la formación integral','Beneficio social comunitario','Protección al medio ambiente','Aplicación de competencias escolares','Continuidad del proyecto','Recomendación de la dependencia'],['Cumplimiento de objetivos','Trabajo en equipo y adaptación','Liderazgo','Organización y proactividad','Aportación de soluciones','Sugerencias innovadoras','Iniciativa y espíritu de servicio']];
  for(const [offset,index]of [1,2].entries()){
   const panel=panels[index],prefix=index===1?'evaluacion_actividades_':'autoevaluacion_';if(!panel)continue;panel.classList.add('report-rating-panel','rating-editable');
   const header=node('div','rating-header'),heading=q('h2',panel),scale=node('div','rating-scale ui-rating-legend');scale.setAttribute('aria-label','Escala de evaluación');['Insuficiente','Suficiente','Bueno','Notable','Excelente'].forEach((name,i)=>scale.append(node('div','','<strong>'+(i+1)+'</strong><span>'+name+'</span>')));if(heading)header.append(heading);header.append(scale);panel.prepend(header);
   const list=node('div','rating-list');criteria[offset].forEach((title,i)=>{const field=q('#'+prefix+(i+1),panel)?.closest('.field');if(!field)return;const label=q('label',field);const fullText=label.textContent.trim();label.title=fullText;text(label,fullText);field.classList.add('rating-row');list.append(field);});panel.append(list);
   const notes=q('#'+(index===1?'evaluacion_actividades_observaciones':'autoevaluacion_observaciones'),panel)?.closest('.field');
   if(notes){notes.classList.add('report-evaluation-notes');notes.hidden=false;panel.append(notes);}

  }
  const evaluatorNotes=q('#observaciones_evaluador',section)?.closest('.field');if(evaluatorNotes)hide(evaluatorNotes,true);
  const doc=panels[4];if(doc){doc.classList.add('form-card','report-file-panel');const validation=q('form',doc);if(validation){validation.id='report-review-form';const grade=q('#calificacion_reporte',doc)?.closest('.field');if(grade){const box=node('div','report-grade');grade.before(box);box.append(grade);}const actions=q('.acciones',doc);if(actions){section.append(actions);q('button[type=submit]',actions)?.setAttribute('form',validation.id);}}}
  const open=q('.cc-open-pdf',section);if(open)open.innerHTML=svg('<path d="M12 3v12m-5-5 5 5 5-5M5 15v6h14v-6"/>')+'Descargar PDF';
 }
 function refreshReportCards(){
  const section=q('#revision_reporte');if(!section?.dataset.reportCardsReady)return;
  qa('.report-panel-fields',section).forEach(grid=>{
   const controls=qa('input,textarea,select',grid),readonly=controls.length>0&&controls.every(control=>control.disabled);grid.classList.toggle('readonly',readonly);
   qa(':scope>.field',grid).forEach(field=>{const control=q('input,textarea,select',field);field.classList.toggle('report-read-field',readonly);let value=q('.report-read-value',field);if(!value){value=node('p','report-read-value');field.append(value);}let content=control.value;if(control.type==='date'&&content){const [y,m,d]=content.split('-');content=d+'/'+m+'/'+y;}text(value,content||'—');hide(value,!readonly);});
  });
  qa('.report-rating-panel',section).forEach(panel=>{const controls=qa('select',panel),readonly=controls.every(control=>control.disabled);panel.classList.toggle('report-readonly',readonly);panel.classList.toggle('rating-editable',!readonly);qa('.ui-rating-options',panel).forEach(group=>{group.classList.add('rating-choices');q('label',group.parentElement)?.textContent&&group.setAttribute('aria-label',q('label',group.parentElement).textContent);qa('label>span',group).forEach(number=>number.classList.add('choice-number'));});});
  qa('.report-evaluation-notes',section).forEach(field=>{
   const control=q('textarea',field);if(!control)return;
   let value=q('.report-read-value',field);if(!value){value=node('p','report-read-value');field.append(value);}
   field.classList.toggle('report-read-field',control.disabled);
   text(value,control.value.trim()||'Sin observaciones.');hide(value,!control.disabled);
  });
  const grade=q('#calificacion_reporte',section),field=grade?.closest('.field');if(field){let value=q('.readonly-grade',field);if(!value){value=node('strong','readonly-grade');field.append(value);}text(value,grade.value||'—');hide(value,!grade.disabled);field.classList.toggle('report-read-field',grade.disabled);}
  const observations=q('.ui-read-observations',section),form=q(':scope>form',section);if(observations&&form&&observations.nextElementSibling!==form)form.before(observations);
  const actions=q(':scope>.acciones',section);if(actions)hide(actions,qa('button:not(.cancel)',actions).every(button=>button.style.display==='none'));
 }
 function prepareReviewLetters(){
  for(const id of ['revision_carta_compromiso','revision_carta_presentacion','revision_carta_terminacion']){
   const section=q('#'+id);if(!section)continue;section.classList.add('approved-letter-review');
   const link=q('.cc-open-pdf',section);if(link)link.innerHTML=svg('<path d="M12 3v12m-5-5 5 5 5-5M5 15v6h14v-6"/>')+'Descargar PDF';
   const thumb=q('.cc-file-thumb',section),title=id==='revision_carta_compromiso'?'CARTA COMPROMISO':id==='revision_carta_presentacion'?'CARTA PRESENTACIÓN':'CARTA DE TERMINACIÓN';
   if(thumb)thumb.innerHTML='<span class="thumbnail-band"></span><strong>'+title+'</strong><span class="thumbnail-lines"></span><small>Firma y sello</small>';
  }
 }
 function refreshReviewLetters(){
  for(const id of ['revision_carta_compromiso','revision_carta_presentacion','revision_carta_terminacion']){
   const section=q('#'+id);if(!section)continue;
   const details=q('.ui-read-observations',section),form=q(':scope>form',section);
   if(details&&form&&details.nextElementSibling!==form)form.before(details);
   const actions=q('.acciones',section),buttons=actions&&qa('button:not(.cancel)',actions);if(actions&&buttons.length)hide(actions,buttons.every(button=>button.style.display==='none'));
  }
 }
 function letters(section){if(section.dataset.letterReady)return;const form=q('form',section),middle=q('.medio-contenedor',section),original=q('.div-formulario',middle);if(!middle||!original)return;section.dataset.letterReady='1';middle.classList.add('ui-letter-columns');const instructions=node('div','form-card ui-instructions');const heading=q('strong',original),list=q('ol',original);instructions.append(node('h2','','Instrucciones'));heading?.remove();if(list)instructions.append(list);qa('a',original).filter(a=>a.id.includes('Generar')||a.textContent.includes('Generar')||a.textContent.includes('ejemplo')).forEach(a=>instructions.append(a));middle.prepend(instructions);const file=node('div','form-card ui-file-card');file.append(node('h2','','Archivo firmado'));middle.insertBefore(file,instructions.nextSibling);const iframe=q('iframe',middle);if(iframe)file.append(iframe);file.append(original);const actions=q('.acciones',middle);if(actions)form.append(actions);fields(original)}
 function enhanceTables(root=document){qa('table',root).forEach(table=>{if(table.closest('.ui-table-scroll'))return;let wrap=table.parentElement;if(!wrap.classList.contains('div-table-wrap')){wrap=node('div','ui-table-scroll');table.before(wrap);wrap.append(table)}else wrap.classList.add('ui-table-scroll');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Tabla de registros');});qa('tbody tr',root).forEach(row=>{if(row.dataset.uiRow||!q('button[data-target],button[data-id],a[href]',row))return;row.dataset.uiRow='1';row.classList.add('ui-click-row');row.onclick=e=>{if(e.target.closest('a,button,input,select,details,summary'))return;(row.closest('.table-constancias')?q('a[href]',row):q('button[data-target],button[data-id],a[href]',row))?.click()}})}
 function prepareSearch(section){const form=q('.section-filtros form',section);if(!form)return;fields(form);form.classList.add('ui-filters');const input=q('input[type=text]',form);if(input){const field=input.closest('.field');if(field){field.className='search ui-management-search';q('label',field)?.remove();input.placeholder=section.id==='expediente'?'Nombre o número de control':'Constancia o alumno';const search=node('button','',searchIcon);search.type='button';search.setAttribute('aria-label','Buscar');field.append(search);const submit=q('input[type=button]',form);search.onclick=()=>submit?.click();if(section.id==='expediente'){input.maxLength=200;input.addEventListener('input',()=>errorBusquedaExpedientes());}else input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();submit?.click()}});form.prepend(field)}}qa('select',form).forEach(select=>{const wrap=select.closest('.field');if(wrap){wrap.className='select-filter';const label=q('label',wrap);if(label){const span=node('span','',escape(label.textContent)+':');label.replaceWith(span)}select.addEventListener('change',()=>{wrap.classList.toggle('is-filtered',!!select.value);if(section.id==='gestion_constancias')aplicarFiltrosConstancias();else cargarExpedientes()})}});const clear=node('button','text-button ui-clear','Limpiar');clear.type='button';clear.onclick=()=>{form.reset();if(section.id==='expediente'){qa('.is-filtered',form).forEach(n=>n.classList.remove('is-filtered'));limpiarBusquedaExpedientes();return;}if(section.id==='gestion_constancias'){constanciasPage.query='';input.value='';}qa('.is-filtered',form).forEach(n=>n.classList.remove('is-filtered'));q('input[type=button]',form)?.click()};form.append(clear);}
 function perfil(element,data){if(!element)return;const hours=data.horas??data.horasAcumuladas??0;const status=data.estadoTramite||data.estado||'Sin iniciar';element.classList.add('ui-profile');element.classList.toggle('ui-profile-cancelled',norm(status)==='cancelado');element.innerHTML='<div class="ui-profile-identity"><h2>'+escape(formatearNombreVisible(data.nombreCompleto))+'</h2><p>'+escape(data.numeroControl)+'</p><p>'+escape(data.carrera||'')+'</p><span class="badge '+stateClass(status)+'">'+escape(status)+'</span></div><div class="ui-profile-progress"><p>Avance del servicio social</p><strong>'+escape(hours)+' de 480 horas</strong><progress value="'+Math.max(0,Math.min(480,+hours))+'" max="480" aria-label="Avance del servicio social"></progress>'+(data.fechaInicio?'<p class="record-dates"><span>Inicio: '+escape(formatearFechaExpediente(data.fechaInicio))+'</span>'+(data.fechaCierre?'<span>'+(norm(status)==='cancelado'?'Cancelación':'Liberación')+': '+escape(formatearFechaExpediente(data.fechaCierre))+'</span>':'')+'</p>':'')+'</div>';}
 function decorate(root=document){fields(root);enhanceTables(root);ratings(root);observations(root);qa('.badge',root).forEach(b=>{const cls=stateClass(b.textContent);if(!b.classList.contains(cls)||['g','r','y','review'].some(legacy=>b.classList.contains(legacy))){b.classList.remove('g','r','y','review','pending','rejected','approved','in-progress','draft','available');b.classList.add(cls)}});qa('.lista-documentos>li,.recuadro',root).filter(card=>!card.closest('#firma_Digital,#header_footer')).forEach(card=>{const b=q('.badge',card);const accent=b?stateClass(b.textContent):'draft';if(card.dataset.accent!==accent){card.dataset.accent=accent;card.classList.add('ui-status-card')}const action=q('button[data-target],a.btn,button[data-tramite-cancelado-id],button[data-tramite-id]',card);if(action&&!card.dataset.uiCard&&!card.closest('[data-tipo]')){card.dataset.uiCard='1';action.classList.add('ui-card-open');action.setAttribute('aria-label',q('strong',card)?.textContent||action.textContent);card.addEventListener('click',e=>{if(!e.target.closest('a,button,input,summary,details'))action.click()})}});qa('iframe',root).forEach(frame=>{const card=frame.closest('.ui-file-card,.medio-contenedor');if(!card)return;let link=q('.ui-open-pdf',card);if(!link){link=node('a','button secondary ui-open-pdf','Descargar PDF');link.target='_blank';link.rel='noopener';card.append(link)}const source=frame.getAttribute('src')||'';if(link.getAttribute('href')!==source)link.setAttribute('href',source);const hidden=!source||source.includes('Waiting');if(link.hidden!==hidden)link.hidden=hidden;});qa('.div-perfil',root).forEach(profile=>{if(profile.querySelector('progress')){const cancelled=/cancelado/i.test(profile.textContent)||!!profile.closest('#tramite_cancelado,#expediente_cancelado');profile.classList.toggle('ui-profile-cancelled',cancelled)}});icons(root)}

 function ratings(root){qa('select[id^="evaluacion_actividades_"],select[id^="autoevaluacion_"]',root).forEach(select=>{const field=select.closest('.field');if(!field)return;field.classList.add('ui-rating-row');select.classList.add('ui-rating-select');let group=q('.ui-rating-options',field);const signature=[...select.options].filter(o=>o.value&&!o.disabled).map(o=>o.value+'|'+o.textContent).join(';');if(!group){group=node('div','ui-rating-options');group.setAttribute('role','radiogroup');group.setAttribute('aria-label',q('label',field)?.textContent||'Evaluación');field.append(group)}if(group.dataset.signature!==signature){group.dataset.signature=signature;group.innerHTML=[...select.options].filter(o=>o.value&&!o.disabled).map((o,i)=>'<label title="'+escape(o.textContent)+'"><input type="radio" name="ui-rating-'+select.id+'" value="'+escape(o.value)+'" aria-label="'+escape(o.textContent)+'"><span>'+(i+1)+'</span></label>').join('');qa('input',group).forEach(r=>r.onchange=()=>{select.value=r.value;select.dispatchEvent(new Event('change',{bubbles:true}));select.dispatchEvent(new Event('input',{bubbles:true}))})}qa('input',group).forEach(r=>{r.checked=r.value===select.value;if(r.disabled!==select.disabled)r.disabled=select.disabled});let readonly=q('.ui-rating-value',field);if(!readonly){readonly=node('strong','ui-rating-value');field.append(readonly)}text(readonly,select.selectedOptions[0]?.textContent?.trim()||'—');hide(readonly,!select.disabled);hide(group,select.disabled);const panel=field.closest('.ui-tab-panel');if(panel&&!q('.ui-rating-legend',panel)){const legend=node('p','ui-rating-legend','1 Insuficiente · 2 Suficiente · 3 Bueno · 4 Notable · 5 Excelente');q('h2',panel)?.after(legend)}});}
 function observations(root){qa('textarea#observaciones,textarea[id^="motivo_rechazo_"]',root).forEach(textarea=>{const field=textarea.closest('.field'),section=textarea.closest('main>section');if(!field||!section)return;field.classList.add('ui-reason-field');let details=q('.ui-read-observations',section);if(!details){details=node('details','ui-read-observations','<summary>Observaciones</summary><p></p>');const tabs=q('.section-tabs',section),heading=q('.ui-document-heading',section);(tabs||heading||q('h2',section)).after(details)}const rejected=section.dataset.reviewRejected,reason=textarea.value.trim(),visible=rejected==='true';hide(details,!visible);text(q('p',details),reason||'No se registraron observaciones para este rechazo.');if(section.id==='revision_solicitud'){details.classList.toggle('is-empty-rejection',!reason);let note=q('.ui-empty-rejection-note',section);if(!note){note=node('p','ui-empty-rejection-note','No hay observaciones registradas.');note.setAttribute('role','status');details.after(note);}hide(note,!visible||!!reason);}});}
 function reviewObservations(id,rejected,message){const section=q('#'+id);if(!section)return;section.dataset.reviewRejected=String(rejected);const textarea=q('textarea#observaciones,textarea[id^="motivo_rechazo_"]',section);if(textarea){const changed=textarea.value!==(rejected?String(message||''):'');textarea.value=rejected?String(message||''):'';if(changed){const details=q('.ui-read-observations',section);if(details)details.open=false;}}fields(section);observations(section);refreshReviewLetters();}


 function enhanceAdministration(){
  const main=q('body[data-role="admin"] main'),signature=q('#firma_Digital'),documents=q('#header_footer'),careers=q('#Gestion_Carreras');
  if(!main||!signature||!documents||!careers)return;
  main.classList.add('module-administracion');
  q('#gestion-admin-chrome>h2',main)?.classList.add('admin-page-title');
  q('#gestion-admin-chrome>.tabs',main)?.classList.add('segmented-tabs');q('#gestion-admin-chrome>.tabs',main)?.setAttribute('role','tablist');
  for(const [id,kind] of [['modal-subir-firma','firma'],['modal-subir-header','encabezado']]){
   const modal=q('#'+id),form=q('form',modal),file=q('input[type=file]',modal);if(!form||!file)continue;
   const message=node('p','admin-upload-description',kind==='firma'?'Se utilizará en los documentos generados.':'Selecciona el encabezado del documento.');form.before(message);
   const picker=node('button','image-upload-choice',svg('<path d="M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6"/>')+'<strong>Seleccionar '+kind+'</strong><span>PNG o JPG</span>');picker.type='button';let field=file.closest('.field');if(!field){field=node('div','field');const label=q('label[for="'+file.id+'"]',form);file.before(field);if(label)field.append(label);field.append(file);}field.classList.add('admin-file-field');file.hidden=true;file.before(picker);picker.onclick=()=>file.click();
   const submit=q('button[type=submit]',form);if(submit)submit.disabled=true;let previewUrl='';file.addEventListener('change',()=>{if(submit)submit.disabled=!file.files?.length;if(previewUrl)URL.revokeObjectURL(previewUrl);const selected=file.files?.[0];if(selected){previewUrl=URL.createObjectURL(selected);picker.replaceChildren(Object.assign(document.createElement('img'),{src:previewUrl,alt:'Vista previa de '+kind}),node('span','',selected.name));}});
   modal._resetPicker=()=>{if(submit)submit.disabled=true;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl='';picker.innerHTML=svg('<path d="M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6"/>')+'<strong>Seleccionar '+kind+'</strong><span>PNG o JPG</span>';};
  }
  document.addEventListener('click',event=>{const trigger=event.target.closest('.abrir-modal');const modal=trigger&&q('#'+trigger.dataset.modal);modal?._resetPicker?.();if(trigger?.dataset.modal==='modal-subir-header'){const description=q('.admin-upload-description',modal);if(description)description.textContent=q('.document-setting-title',trigger.closest('.document-setting'))?.textContent||'Selecciona el encabezado del documento.';}});
  const signatureList=q('.lista-documentos[data-tipo="firma"]',signature);
  if(signatureList){
   signatureList.classList.add('settings-grid','signature-settings-grid');
   const title=q('h3',signatureList);if(title){title.textContent='Configuración actual';title.classList.add('admin-section-heading');const heading=node('div','section-heading admin-section-heading');const label=node('h2','',title.textContent);heading.append(label);signatureList.before(heading);title.remove();}
   qa('li[data-accion]',signatureList).forEach(item=>{
    item.classList.add('settings-card','signature-card');
    const oldActions=q('.acciones',item);
    const buttons=oldActions?qa('button',oldActions):qa('button',item);
    installAdminMenu(item,buttons,'Opciones de firma');
    oldActions?.remove();
    q('strong',item)?.remove();
    const view=q('.row-menu button',item);if(view){const link=node('a','menu-action','Descargar firma');link.target='_blank';link.rel='noopener';link.dataset.signatureDownload='true';view.replaceWith(link);}
    const preview=q('.ui-signature-preview',item);if(preview)preview.classList.add('signature-preview');
    if(preview&&!preview.closest('.signature-image-panel')){const panel=node('div','signature-image-panel');item.prepend(panel);panel.append(preview);}
    if(!q('.signature-information',item)){const info=node('div','signature-information');const name=q('strong',item),date=q('span',item);if(name)info.append(name);if(date)info.append(date);item.append(info);}
   });
  }
  signatureList?.after(node('p','signature-mobile-note','Descarga la firma desde el menú de opciones.'));
  qa(':scope>hr',documents).forEach(e=>e.remove());
  for(const tipo of ['encabezado','pie']){
   const lists=qa(`.lista-documentos[data-tipo="${tipo}"]`,documents);
   if(!lists.length)continue;
   const grid=node('div','settings-grid document-settings-grid '+(tipo==='pie'?'footer-settings-grid':''));
   grid.dataset.documentGroup=tipo;
   if(tipo==='pie')grid.hidden=true;
   lists[0].before(grid);
   for(const list of lists){
    list.classList.add('document-setting');
    const title=q('h3',list);if(title){const documentName=title.textContent.replace(/^(Encabezado|Pie de página) de /i,'').trim();title.textContent=documentName?documentName.charAt(0).toLocaleUpperCase('es-MX')+documentName.slice(1):documentName;title.classList.add('document-setting-title');}
    const description=node('p','muted setting-type',tipo==='pie'?'Clave y fecha de revisión':'Encabezado del documento');title?.after(description);
    qa('li[data-accion]',list).forEach(item=>{
     item.classList.add('document-setting-action');
     const actions=q('.acciones',item),buttons=actions?qa('button',actions):qa('button',item);
     installAdminMenu(item,buttons,'Opciones del documento');
     actions?.remove();
     if(tipo==='pie'){const menuButtons=qa('.row-menu button',item);menuButtons.slice(0,-1).forEach(button=>button.remove());const edit=menuButtons.at(-1);if(edit)edit.textContent='Editar pie de página';}
     else qa('.row-menu button',item).forEach(button=>{if(/ver/i.test(button.textContent))button.textContent='Ver encabezado';});
     q('strong',item)?.remove();
     const badge=node('span','badge setting-status');item.append(badge);
    });
    grid.append(list);
   }
  }
  if(!q('.document-subtabs',documents)){
   const tabs=node('div','document-subtabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Documentos');
   const headers=node('button','text-button selected','Encabezados'),footers=node('button','text-button','Pies de página');
   headers.type=footers.type='button';headers.setAttribute('role','tab');footers.setAttribute('role','tab');headers.setAttribute('aria-selected','true');footers.setAttribute('aria-selected','false');
   const heading=node('div','section-heading admin-section-heading document-list-heading');heading.append(node('h2','document-list-title','Encabezados configurados'));
   tabs.append(headers,footers);documents.prepend(heading);heading.before(tabs);
   const switchTo=type=>{qa('.document-settings-grid',documents).forEach(grid=>grid.hidden=grid.dataset.documentGroup!==type);const isHeaders=type==='encabezado';headers.classList.toggle('selected',isHeaders);footers.classList.toggle('selected',!isHeaders);headers.setAttribute('aria-selected',String(isHeaders));footers.setAttribute('aria-selected',String(!isHeaders));q('.document-list-title',documents).textContent=isHeaders?'Encabezados configurados':'Pies configurados';};
   headers.onclick=()=>switchTo('encabezado');footers.onclick=()=>switchTo('pie');
  }
  const careerTable=q('.table-carreras',careers);
  if(careerTable){
   const panel=careerTable.closest('.section-tabla');panel?.classList.add('career-table-card');
   const oldTitle=q('h3',panel),create=q('button.abrir-modal[data-modal="modal-crear-carrera"]',panel);
   const heading=node('div','section-heading admin-section-heading career-section-heading');
   heading.append(node('h2','', 'Carreras registradas'));if(create){create.textContent='+ Crear';create.classList.add('button','primary');heading.append(create);}oldTitle?.remove();
   const grid=node('div','settings-grid career-settings-grid');grid.id='career-settings-grid';
   careerTable.remove();panel?.before(heading);panel?.append(grid);
  }
 }

 async function loadCareers(force=false){
  const grid=q('#career-settings-grid');if(!grid||careerState.loading||(!force&&careerState.loaded))return;
  careerState.loading=true;grid.replaceChildren(crearEstadoCargaVista());
  try{
   const response=await fetch('/api/AdminCarreras',{credentials:'same-origin'});
   const data=await response.json().catch(()=>[]);
   if(!response.ok)throw Error(data?.mensaje||'No se pudieron cargar las carreras.');
   if(!Array.isArray(data))throw Error('La respuesta de carreras no es válida.');
   careerState.loaded=true;grid.replaceChildren();
   if(!data.length){grid.append(node('p','muted','No hay carreras registradas.'));return;}
   data.forEach(carrera=>{
    const card=node('section','settings-card career-setting');
    const info=node('div','');info.append(node('h3','',carrera.nombreCarrera),node('p','muted','Letra de control · '+carrera.letraCarrera));card.append(info);
    const menu=createAdminMenu('Opciones de carrera');
    [['edit','Editar carrera',false],['delete','Eliminar carrera',true]].forEach(([action,label,danger])=>{
     const button=node('button','menu-action'+(danger?' danger':''),label);button.type='button';button.dataset.careerAction=action;button.dataset.id=carrera.id;menu.querySelector('.action-menu').append(button);
    });
    card.append(menu);grid.append(card);
   });
  }catch(error){
   grid.replaceChildren(node('p','error','No se pudieron cargar las carreras. Inténtalo de nuevo.'));
   const retry=node('button','button secondary','Reintentar');retry.type='button';retry.onclick=()=>loadCareers(true);grid.append(retry);
  }finally{careerState.loading=false;}
 }

 function setCareerFormError(form,message=''){
  const error=q('.validation-summary-errors',form);if(error)error.textContent=message;
 }

 async function submitCareerForm(form,method,id=null){
  setCareerFormError(form);
  const name=q('input[id$="_carrera"]',form)?.value.trim()||'';
  const letter=q(':is(input,select)[id$="_letra"]',form)?.value.trim().toUpperCase()||'';
  try{
   const response=await fetch(id?`/api/AdminCarreras/${id}`:'/api/AdminCarreras',{
    method,credentials:'same-origin',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({nombreCarrera:name,letraCarrera:letter})
   });
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(result?.mensaje||'No se pudo guardar la carrera.');
   form.closest('.overlay')?.classList.add('invisible');form.reset();careerState.loaded=false;await loadCareers(true);
  }catch(error){setCareerFormError(form,error.message||'No se pudo guardar la carrera.');}
 }

 function initCareerManagement(){
  const createForm=q('#modal-crear-carrera form'),editForm=q('#modal-editar-carrera form'),deleteForm=q('#modal-eliminar-carrera form');
  const createLetter=q('#crear_letra'),editLetter=q('#editar_letra');
  [createLetter,editLetter].forEach(input=>{if(input)input.addEventListener('input',()=>{input.value=input.value.replace(/[^a-z]/gi,'').slice(0,1).toUpperCase();});});
  if(createForm)createForm.addEventListener('submit',event=>{event.preventDefault();submitCareerForm(createForm,'POST');});
  if(editForm)editForm.addEventListener('submit',event=>{event.preventDefault();submitCareerForm(editForm,'PUT',careerState.editId);});
  if(deleteForm)deleteForm.addEventListener('submit',async event=>{
   event.preventDefault();setCareerFormError(deleteForm);
   try{
    const response=await fetch(`/api/AdminCarreras/${careerState.deleteId}`,{method:'DELETE',credentials:'same-origin'});
    const result=await response.json().catch(()=>({}));if(!response.ok)throw Error(result?.mensaje||'No se pudo eliminar la carrera.');
    deleteForm.closest('.overlay')?.classList.add('invisible');careerState.loaded=false;await loadCareers(true);
   }catch(error){setCareerFormError(deleteForm,error.message||'No se pudo eliminar la carrera.');}
  });
  document.addEventListener('click',event=>{
   const button=event.target.closest('[data-career-action]');if(!button)return;
   const carrera=button.closest('.career-setting'),name=q('h3',carrera)?.textContent||'',letter=q('p',carrera)?.textContent.replace(/^Letra de control\s*·\s*/,'')||'';
   if(button.dataset.careerAction==='edit'){
    careerState.editId=button.dataset.id;q('#editar_carrera').value=name;q('#editar_letra').value=letter;
    setCareerFormError(editForm);q('#modal-editar-carrera').classList.remove('invisible');
   }else{
    careerState.deleteId=button.dataset.id;text(q('#modal-eliminar-carrera .modal>span'),'¿Quieres eliminar '+name+' de las carreras registradas?');q('#eliminar_carrera').value=name;q('#eliminar_letra').value=letter;
    setCareerFormError(deleteForm);q('#modal-eliminar-carrera').classList.remove('invisible');
   }
  });
 }

 function createAdminMenu(label){const menu=node('details','row-menu');const summary=node('summary','',svg('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'));summary.setAttribute('aria-label',label);menu.append(summary,node('div','action-menu'));menu.addEventListener('click',e=>{if(e.target.closest('.menu-action'))menu.open=false;});return menu;}
 function closeRowMenus(except=null){qa('.row-menu[open]').forEach(menu=>{if(menu!==except)menu.open=false;});}
 function positionRowMenu(menu){
  const popup=q('.action-menu',menu),trigger=q('summary',menu);if(!popup||!trigger)return;
  const r=trigger.getBoundingClientRect(),width=Math.min(264,innerWidth-32),gap=2;
  Object.assign(popup.style,{position:'fixed',width:width+'px',minWidth:'0',maxHeight:Math.max(80,innerHeight-96)+'px',overflowY:'auto',left:Math.max(16,Math.min(r.right-width,innerWidth-width-16))+'px',right:'auto',top:'0px',bottom:'auto',zIndex:'40'});
  const height=popup.getBoundingClientRect().height;
  const below=r.bottom+gap,above=r.top-gap-height;
  popup.style.top=Math.max(72,Math.min(below+height<=innerHeight-16?below:above,innerHeight-height-16))+'px';
 }
 function initRowMenus(){
  document.addEventListener('toggle',event=>{const menu=event.target;if(!menu.matches?.('.row-menu')||!menu.open)return;closeRowMenus(menu);positionRowMenu(menu);},true);
  document.addEventListener('pointerdown',event=>{closeRowMenus(event.target.closest('.row-menu'));});
  document.addEventListener('click',event=>{if(event.target.closest('.row-menu .menu-action'))closeRowMenus();});
  document.addEventListener('scroll',event=>{if(!event.target.closest?.('.action-menu'))closeRowMenus();},true);
  window.addEventListener('resize',()=>closeRowMenus());
 }
 function installAdminMenu(container,buttons,label){if(!buttons.length||q(':scope>.row-menu',container))return;const menu=createAdminMenu(label);buttons.forEach(button=>{button.classList.add('menu-action');if(/ver/i.test(button.textContent))button.textContent='Ver';if(/reemplazar/i.test(button.textContent))button.textContent=container.closest('#firma_Digital')?'Reemplazar firma':'Reemplazar';menu.querySelector('.action-menu').append(button);});container.append(menu);}
 function refreshAdministration(){const main=q('.module-administracion');if(!main)return;qa('#header_footer .document-setting').forEach(list=>{const configured=!!q('li[data-accion="reemplazar"]:not([hidden])',list)&&getComputedStyle(q('li[data-accion="reemplazar"]',list)).display!=='none';list.classList.toggle('configured',configured);list.classList.toggle('unconfigured',!configured);qa('.setting-status',list).forEach(b=>{text(b,configured?'Configurado':'Sin configurar');b.classList.toggle('configured',configured);});});qa('#firma_Digital li[data-accion]',main).forEach(item=>{const configured=item.dataset.accion==='reemplazar'&&!item.hidden&&getComputedStyle(item).display!=='none';let badge=q('.signature-status',item);if(!badge){badge=node('span','badge signature-status');q('.signature-information',item)?.prepend(badge);}text(badge,configured?'Configurada':'Sin configurar');badge.classList.toggle('unconfigured',!configured);const date=q('.signature-information>span:not(.badge)',item);if(date){date.classList.add('signature-updated');text(date,'Actualizada el '+date.textContent.replace(/^(?:Ultima fecha de carga:|Actualizada el)\s*/i,''));}const preview=q('.ui-signature-preview',item);if(preview)preview.classList.add('signature-preview');if(preview&&!preview.closest('.signature-image-panel')){const panel=node('div','signature-image-panel');item.prepend(panel);panel.append(preview);}const download=q('[data-signature-download="true"]',item);if(download&&preview?.src){download.href=preview.src;download.download='firma-institucional';}let help=q('.signature-help',item);if(configured&&!help){help=node('p','muted signature-help','Descarga la firma desde el menú de opciones.');q('.signature-information',item)?.append(help);}if(!configured)help?.remove();});}

 function enhanceExpedientes(){
  if(document.body.dataset.role==='alumno')return;
  const section=q('#expediente'),main=section?.parentElement;if(!section||!main)return;
  const filterPanel=q('.section-filtros',section),filterForm=filterPanel&&q('form',filterPanel);if(!filterPanel||!filterForm)return;
  main.classList.add('module-expedientes','list-page');
  const title=q(':scope>h2',section),search=q('.ui-management-search',filterForm),add=q('button.abrir-modal[data-modal="añadirAlumno"]',section);
  if(title){const heading=node('div','page-heading');title.before(heading);heading.append(title);title.classList.add('expediente-title');if(add){add.id='add-student';add.classList.add('button','primary');add.textContent='+ Añadir alumno';heading.append(add);} }
  const toolbar=node('div','management-toolbar');if(title)title.parentElement.after(toolbar);if(search)toolbar.append(search);
  const copy=node('button','button secondary',svg('<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 4H5a2 2 0 0 0-2 2v11"/>')+'<span>Copiar información</span>');copy.type='button';copy.id='copy-students';copy.onclick=async()=>{const rows=qa('#tbody-expedientes tr').filter(row=>row.cells.length===4);const value=window.obtenerInformacionExpedientes?.()||['Alumno\tNo. de control\tCarrera\tEstado',...rows.map(row=>[q('.student-link',row)?.textContent.trim()||'',row.cells[1].textContent.trim(),q('.career-full',row)?.textContent.trim()||row.cells[2].textContent.trim(),row.cells[3].textContent.trim()].join('\t'))].join('\n');try{await navigator.clipboard.writeText(value);notify('Información copiada.');}catch{const temp=node('textarea','');temp.value=value;document.body.append(temp);temp.select();try{document.execCommand('copy');notify('Información copiada.');}catch{notify('No se pudo copiar la información.');}temp.remove();}};toolbar.append(copy);
  if(add&&add.parentElement!==toolbar){/* posicionamiento responsivo mueve el botón al encabezado cuando corresponde */toolbar.append(add);}
  if(filterForm){filterForm.classList.add('filters-line');filterForm.addEventListener('submit',e=>e.preventDefault());}
  if(filterPanel)filterPanel.remove();
  const filters=filterForm;
  if(filters){const toggle=node('button','button secondary mobile-filter-toggle',svg('<path d="M4 6h16M7 12h10M10 18h4"/>'));toggle.type='button';toggle.setAttribute('aria-label','Mostrar filtros');toggle.setAttribute('aria-expanded','false');toggle.onclick=()=>{const open=main.classList.toggle('filters-visible');toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Ocultar filtros':'Mostrar filtros');};toolbar.append(toggle);toolbar.after(filters);}
  const tablePanel=q('.section-tabla',section);q('h3',tablePanel)?.remove();tablePanel?.classList.add('table-card','expediente-table');
  q('.paginacion',section)?.classList.add('expediente-pagination');
  let count=q('.expediente-count',section);if(!count){count=node('p','counter expediente-count');count.setAttribute('role','status');q('.paginacion',section)?.after(count);}
  const pager=q('.paginacion',section);if(pager){const prev=q('#btnExpedienteAnterior',pager),label=q('#lblPaginaExpedientes',pager),next=q('#btnExpedienteSiguiente',pager);if(prev)prev.hidden=true;if(label)label.hidden=true;if(next){next.textContent='Cargar más';next.classList.add('load-button');}}
  enhanceTables(section);const scroll=q('.ui-table-scroll',tablePanel);if(scroll&&pager){pager.classList.add('load-row');scroll.append(pager);}
  setupExpedienteDetails();
  arrangeExpedienteToolbar();actualizarBusquedaExpedientesUI();
 }
 function setupExpedienteDetails(){
  for(const id of ['expediente_alumno','expediente_cancelado','historial_tramites_cancelados']){
   const section=q('#'+id);if(!section)continue;
   const back=q(':scope>.ui-back,:scope>#btn-regresar-historial-cancelados,:scope>.acciones>button',section);if(back){back.className='detail-back ui-back ui-standard-back';back.innerHTML=arrow+'<span>Volver</span>';section.prepend(back);}
   const title=node('h2','page-title',id==='expediente_alumno'?'Expediente':id==='expediente_cancelado'?'Expediente histórico':'Trámites cancelados');
   const oldTitle=q(':scope>h2',section);if(oldTitle)oldTitle.replaceWith(title);else back?.after(title);
   q(':scope>hr',section)?.remove();
   if(id==='historial_tramites_cancelados'){
    q('#perfil-historial-cancelados').className='history-identity';
    q('#lista-historial-cancelados').className='history-list';
    const caption=node('h2','history-title','Historial'),help=node('p','muted history-order','Los trámites más recientes aparecen primero.');
    q('#perfil-historial-cancelados').after(caption,help);
   }else{
    const docs=q('[id^="documentos-expediente"]',section),heading=node('div','section-heading student-documents-heading','<h2>Documentos</h2>');
    if(id==='expediente_alumno'){
     const history=q('#btn-historial-cancelados');history.className='button secondary';history.innerHTML=svg('<path d="M3 4v5h5M3 9a9 9 0 1 1 0 6M12 7v5l3 2"/>')+'Historial de cancelados';heading.append(history);
     const cancel=q('#btn-abrir-cancelar-tramite'),footer=node('div','review-actions');cancel.className='button danger-outline reject';cancel.textContent='Cancelar trámite';footer.append(cancel);docs.after(footer);
    }
    docs.before(heading);
   }
   const actions=q(':scope>.acciones',section);if(actions&&!actions.children.length)actions.remove();
  }
  const form=q('#formAgregarAlumnos'),source=q('#txtAlumnos');if(!form||!source)return;
  source.hidden=true;q('label[for="txtAlumnos"]',form)?.remove();q('small',form)?.remove();
  const hint=node('p','muted','Agrega cada número de control y confirma la lista.'),entry=node('div','student-control-entry');
  entry.innerHTML='<input id="student-control-entry" aria-label="Número de control" placeholder="Ej. 221G0321" autocomplete="off"><button type="button" aria-label="Añadir número de control">+</button>';
  const chips=node('div','queued-students'),summary=node('p','queue-summary');source.before(hint,entry,chips,summary);
  const input=q('input',entry),submit=q('button[type="submit"]',form);
  function draw(){const values=source.value.split(',').map(v=>v.trim()).filter(Boolean);chips.replaceChildren();for(const value of values){const chip=node('span','student-control-chip');chip.append(document.createTextNode(value));const remove=node('button','','×');remove.type='button';remove.setAttribute('aria-label','Quitar '+value);remove.onclick=()=>{source.value=values.filter(v=>v!==value).join(',');draw();};chip.append(remove);chips.append(chip);}text(summary,values.length?values.length+' alumnos por añadir':'Introduce los números de control que quieres añadir.');submit.disabled=!values.length;}
  function add(){const values=input.value.toUpperCase().split(/[\s,;]+/).filter(Boolean);if(!values.length)return;if(values.some(v=>!/^\d{2}1\p{L}[A-Z0-9]\d{3}$/u.test(v))){input.setCustomValidity('Usa un número de control como 221G0321.');input.reportValidity();return;}source.value=[...new Set([...source.value.split(','),...values].filter(Boolean))].join(',');input.value='';draw();}
  q('button',entry).onclick=add;input.oninput=()=>input.setCustomValidity('');input.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();add();}};source.addEventListener('input',draw);draw();
 }
 function enhanceConstancias(){
  const section=q('#gestion_constancias'),main=section?.parentElement;if(!section||!main)return;
  main.classList.add('module-constancias','list-page');
  const title=q(':scope>h2',section),filterPanel=q('.section-filtros',section),filterForm=q('#formFiltrosConstancias',section),search=q('.ui-management-search',filterForm),add=q('button[data-target="creacion_constancias"]',section);
  if(title)title.classList.add('constancias-title');
  const toolbar=node('div','management-toolbar constancias-toolbar');
  if(title)title.after(toolbar);
  if(search)toolbar.append(search);
  if(add){add.id='add-certificate';add.classList.add('button','primary');add.textContent='+ Añadir constancia';toolbar.append(add);}
  if(filterForm){filterForm.classList.add('filters-line','constancias-filters');filterForm.addEventListener('submit',e=>e.preventDefault());toolbar.after(filterForm);}
  filterPanel?.remove();
  const tablePanel=q('.section-tabla',section),table=q('.table-constancias',section);
  tablePanel?.classList.add('table-card','constancias-table-card');
  table?.classList.add('certificate-table');
  const count=q('#constancias-count',section);if(count)count.classList.add('constancias-count');
  if(title){const heading=node('div','page-heading');title.before(heading);heading.append(title);}
  if(add)add.innerHTML='<span class="management-action-full">+ Añadir constancia</span><span class="management-action-short">Agregar</span>';
  const toggle=node('button','button secondary mobile-filter-toggle',svg('<path d="M4 6h16M7 12h10M10 18h4"/>'));toggle.type='button';toggle.setAttribute('aria-label','Mostrar filtros');toggle.setAttribute('aria-expanded','false');toggle.onclick=()=>{const open=section.classList.toggle('filters-visible');toggle.setAttribute('aria-expanded',String(open));};toolbar.append(toggle);
  enhanceTables(section);const scroll=q('.ui-table-scroll',tablePanel),more=node('div','load-row','<button type="button" id="cert-more" class="load-button">Ver más</button>');more.hidden=true;scroll?.append(more);scroll?.addEventListener('scroll',()=>qa('.row-menu[open]',section).forEach(menu=>menu.open=false));
  function arrange(){if(add)(innerWidth<1000?q('.page-heading',section):toolbar).append(add);toggle.hidden=innerWidth>=1000;}arrange();window.matchMedia('(min-width:1000px)').addEventListener('change',arrange);

 }
 function arrangeExpedienteToolbar(){const section=q('#expediente'),main=section?.parentElement,toolbar=q('.management-toolbar',section),heading=q('.page-heading',section),add=q('#add-student');if(!main||!toolbar||!heading)return;const mobile=innerWidth<1000;if(add){text(add,mobile?'+ Alumno':'+ Añadir alumno');(mobile?heading:toolbar).append(add);}const toggle=q('.mobile-filter-toggle',toolbar);if(toggle)toggle.hidden=!mobile||!busquedaExpedientes.searched;}
 window.matchMedia('(min-width:1000px)').addEventListener('change',arrangeExpedienteToolbar);

 function icons(root){qa('i[class*="fa-"]',root).forEach(i=>{if(i.dataset.ui)return;i.dataset.ui='1';const c=i.className;const path=/bars/.test(c)?'<path d="M3 5h18M3 12h18M3 19h18"/>':/sign-out/.test(c)?'<path d="M10 4H4v16h6M14 8l4 4-4 4M8 12h10"/>':/folder/.test(c)?'<path d="M3 6h7l2 2h9v11H3z"/>':/handshake/.test(c)?'<path d="m3 8 5-4 4 2 4-2 5 4-3 8-4 3-3-2-3 1-5-6zM8 9l4-3 5 5-3 3-4-3"/>':/clock|history/.test(c)?'<path d="M3 4v5h5M3 9a9 9 0 1 1 0 6M12 7v5l3 2"/>':/pen/.test(c)?'<path d="m4 16 12-12 4 4L8 20H4zM13 7l4 4"/>':/eye/.test(c)?'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>':'<path d="M6 2h9l4 4v16H6zM15 2v5h4M9 12h7M9 16h5"/>';i.innerHTML=svg(path);});}
 function normalizeBackButtons(){
  qa('main .ui-back,main .detail-back,main [data-ui-back],main button[id^="btn-regresar-"]:not(.cancel)').forEach(button=>{
   if(button.closest('.overlay,dialog,[role=dialog]'))return;
   button.classList.add('ui-back','detail-back','ui-standard-back');button.type='button';button.dataset.uiBack='1';
   if(button.dataset.standardBack!=='1'||!q('svg',button)){
    button.innerHTML=arrow+'<span>Volver</span>';button.dataset.standardBack='1';button.setAttribute('aria-label','Volver');
   }
   if(button.id==='btn-regresar-historial-alumno'&&button.parentElement!==button.closest('section'))button.closest('section')?.prepend(button);
  });
 }
 function sync(){if(!ready)return;const assignment=q('.ui-assignment'),assignmentSource=q('#alumnos');if(assignment&&assignmentSource&&assignment.dataset.value!==assignmentSource.value)assignment._refresh();const active=qa('main>section').find(s=>!s.hidden);const detail=active&&(/^(revision_|solicitud$|carta_|reporte_|creacion_|expediente_alumno|expediente_cancelado|historial_|lista_tramites|tramite_cancelado|alumnos_constancia|seleccionar_alumnos_constancia)/.test(active.id));document.body.classList.toggle('ui-detail',!!detail);const current=active?.id;document.body.classList.toggle('request-list-open',validationListIds.has(current));document.body.classList.toggle('certificate-form-open',current==='creacion_constancias');document.body.classList.toggle('certificate-selection-open',current==='seleccionar_alumnos_constancia');q('main')?.classList.toggle('certificate-form-page',current==='creacion_constancias');q('main')?.classList.toggle('certificate-selection-page',current==='seleccionar_alumnos_constancia');q('main')?.classList.toggle('detail-page',['creacion_constancias','seleccionar_alumnos_constancia'].includes(current));const adminOpen=['firma_Digital','header_footer','Gestion_Carreras'].includes(current);document.body.classList.toggle('administration-open',adminOpen);qa('#gestion-admin-chrome .tab-button').forEach(b=>{b.setAttribute('role','tab');b.setAttribute('aria-selected',String(b.dataset.target===current));});document.body.classList.toggle('certificate-list-open',current==='gestion_constancias');document.body.classList.toggle('certificate-assigned-open',current==='alumnos_constancia');q('main')?.classList.toggle('extra-page',['alumnos_constancia','creacion_constancias','seleccionar_alumnos_constancia'].includes(current));q('main')?.classList.toggle('assigned-students-page',current==='alumnos_constancia');const expDetail=['expediente_alumno','expediente_cancelado','historial_tramites_cancelados'].includes(current);document.body.classList.toggle('expediente-list-open',current==='expediente');document.body.classList.toggle('expediente-detail-open',expDetail);q('main')?.classList.toggle('expediente-student-page',expDetail&&current!=='historial_tramites_cancelados');q('main')?.classList.toggle('expediente-cancelled',!!active?.classList.contains('expediente-cancelled'));document.body.classList.toggle('report-detail-open',current==='revision_reporte');document.body.classList.toggle('letter-detail-open',['revision_carta_compromiso','revision_carta_presentacion','revision_carta_terminacion'].includes(current));document.body.classList.toggle('request-detail-open',current==='revision_solicitud');refreshSolicitudCards();document.body.classList.toggle('validation-list-open',validationListIds.has(current));q('main')?.classList.toggle('validation-list-page',validationListIds.has(current));if(current!==sync.previous){closeRowMenus();sync.previous=current;requestAnimationFrame(()=>window.scrollTo(0,0));if(current==='Gestion_Carreras')loadCareers();}const navigationTarget=['firma_Digital','header_footer','Gestion_Carreras'].includes(current)?'firma_Digital':['alumnos_constancia','creacion_constancias','seleccionar_alumnos_constancia'].includes(current)?'gestion_constancias':expDetail?'expediente':current;qa('header>nav [data-target]').forEach(b=>{const selected=b.dataset.target===navigationTarget;b.classList.toggle('active',selected);if(selected)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});const mobileBack=q('#ui-mobile-back');if(mobileBack)hide(mobileBack,!detail);q('#label-navigation')?.setAttribute('aria-expanded',String(!q('header>nav')?.classList.contains('invisible')));refreshAdministration();decorate();refreshReviewLetters();refreshReportCards();normalizeBackButtons();}
 function init(){ready=true;if(document.body.dataset.role==='login'){const logo=q('.login-head img');if(logo){logo.src='/imgs/logo-itesrc.png';logo.alt='Escudo del ITESRC'}return}document.body.classList.add('ui-ready');const header=q('body>header');header?.classList.add('brand-header');const nav=q('header>nav');if(nav){nav.setAttribute('aria-label','Navegación principal');if(!q('.ui-request-drawer-title',nav))nav.prepend(node('h2','ui-request-drawer-title','Administración'));}const mobileBack=node('button','icon-button ui-detail-mobile-back',arrow);mobileBack.type='button';mobileBack.id='ui-mobile-back';mobileBack.setAttribute('aria-label','Volver');mobileBack.hidden=true;mobileBack.onclick=()=>{const active=qa('main>section').find(s=>!s.hidden);const back=active&&q('.ui-back',active);if(back)back.click();else navigate(document.body.dataset.role==='alumno'?'expediente':'validacion_solicitud')};header?.prepend(mobileBack);qa('nav>ul>button,nav>ul>a,nav>.cerrar-sesion').forEach(n=>n.classList.add('nav-item'));setupValidationIcons();qa('button.cancel').forEach(b=>{if(!b.hasAttribute('type'))b.type='button'});document.addEventListener('pointerdown',e=>{if(!e.target.closest('.row-menu'))qa('.row-menu[open]').forEach(menu=>menu.open=false)});document.addEventListener('keydown',e=>{if(e.key==='Escape')qa('.row-menu[open]').forEach(menu=>{menu.open=false;q('summary',menu)?.focus()})});initRowMenus();enhanceAdministration();initCareerManagement();
 qa('main>section').forEach(section=>{const isRequest=['solicitud','revision_solicitud'].includes(section.id),isReport=['reporte_bimestral','revision_reporte'].includes(section.id);if(isRequest||isReport)setupTabs(section,isReport);if(section.id==='revision_solicitud')prepareSolicitudCards(section);if(section.id==='revision_reporte')prepareReportCards();if(/^carta_/.test(section.id))letters(section);if(section.id.startsWith('revision_carta_')){q('form',section)?.classList.add('ui-review-letter');}const cancel=qa('.acciones .cancel[data-target]',section).find(b=>!b.closest('.overlay,dialog,[role=dialog]'));qa('.acciones .cancel[data-target]',section).filter(button=>!button.closest('.overlay,dialog,[role=dialog]')).forEach(button=>button.classList.add('ui-footer-back'));if(cancel&&!q('.ui-back',section)){const back=node('button','detail-back ui-back',arrow+'Volver');back.type='button';back.onclick=()=>cancel.click();section.prepend(back);}if(['expediente','gestion_constancias'].includes(section.id)&&document.body.dataset.role==='admin')prepareSearch(section);});prepareReviewLetters();enhanceExpedientes();enhanceConstancias();
 setupAssignment();
 const dialog=node('dialog','ui-reject-dialog');dialog.innerHTML='<form method="dialog"><h2>Rechazar documento</h2><p>Indica qué debe corregir el alumno.</p><label class="field">Observaciones<textarea id="ui-reason" rows="5" required maxlength="1500"></textarea></label><div class="dialog-actions"><button type="button" class="button secondary" id="ui-reject-cancel">Cancelar</button><button class="button primary" value="confirm">Rechazar</button></div></form>';document.body.append(dialog);q('#ui-reject-cancel').onclick=()=>dialog.close();let rejectionButton=null,rejectionField=null,confirming=false;document.addEventListener('click',e=>{const b=e.target.closest('button.reject');if(!b||confirming||!b.closest('[id^=revision_]'))return;const section=b.closest('section');const field=q('textarea[id*=rechazo],textarea#observaciones',section);if(!field)return;e.preventDefault();e.stopImmediatePropagation();rejectionButton=b;rejectionField=field;q('#ui-reason').value=field.value;text(q('h2',dialog),section.id.startsWith('revision_carta_')?'Rechazar carta':section.id==='revision_solicitud'?'Rechazar solicitud':'Rechazar reporte');dialog.showModal()},true);q('form',dialog).onsubmit=e=>{e.preventDefault();if(!q('#ui-reason').reportValidity())return;rejectionField.value=q('#ui-reason').value;rejectionField.dispatchEvent(new Event('input',{bubbles:true}));dialog.close();confirming=true;rejectionButton.click();confirming=false};
 document.addEventListener('click',e=>{const b=e.target.closest('[data-target]');if(b&&b.closest('nav'))queueMicrotask(sync)});document.addEventListener('invalid',e=>{e.target.closest('.field')?.classList.add('has-error')},true);
 for(const [id,target]of Object.entries({validacion_solicitud:'revision_solicitud',validacion_carta_compromiso:'revision_carta_compromiso',validacion_carta_presentacion:'revision_carta_presentacion',validacion_reportes:'revision_reporte',validacion_carta_terminacion:'revision_carta_terminacion'})){if(!records.has(id))records.set(id,{data:[],target,status:'enrevision',query:'',career:'',sort:'oldest',limit:innerWidth<1000?12:16,loading:true});}
 for(const id of records.keys())validationView(id);for(const id of metadata.keys())paintMetadata(id);sync();document.body.classList.add('ui-initialized');let scheduled=false;new MutationObserver(()=>{if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;sync()})}).observe(q('main'),{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','src','disabled']});}
 window.ServicioUI={reiniciarValidacion,puedeRestaurarValidacion,solicitudes:cargarSolicitudesPaginadas,validacionesPaginadas:id=>cargarSolicitudesPaginadas(true,id),get constancia(){return certificateUI},validaciones:validations,errorValidaciones:validationFailure,documento,perfil,miniatura:renderLetterThumbnail,observaciones:reviewObservations,alumno(data){dashboard=data;},notify};
 document.addEventListener('DOMContentLoaded',init);window.addEventListener('load',()=>{if(location.hash)requestAnimationFrame(()=>window.scrollTo(0,0));},{once:true});
})();


// Descarga de PDFs compartida por los enlaces estáticos y creados por la SPA.
window.descargarBlobPdf = window.descargarBlobPdf || function(blob, nombre) {
    const enlace=document.createElement('a');
    const url=URL.createObjectURL(blob);
    enlace.href=url;enlace.download=nombre||'documento.pdf';enlace.dataset.pdfDownloadReady='true';
    document.body.append(enlace);enlace.click();enlace.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
};
window.descargarPdfArchivo = window.descargarPdfArchivo || async function(url, nombre='documento.pdf', errorRespuesta=null) {
    const destino=new URL(url,location.href);
    if(destino.origin!==location.origin&&destino.protocol!=='blob:')throw new Error('No se puede descargar este documento.');
    const response=await fetch(destino.href,{credentials:'include'});
    if(!response.ok){
        if(errorRespuesta){await errorRespuesta(response);return false;}
        const raw=await response.text();let data;try{data=JSON.parse(raw);}catch{data=raw;}
        const message=typeof data==='string'?data:data?.errores?.join(' ')||data?.message||data?.mensaje;
        throw new Error(message&&!message.trim().startsWith('<')?message:'No se pudo descargar el PDF.');
    }
    const type=response.headers.get('Content-Type')||'';
    if(type&&!/application\/(pdf|octet-stream)/i.test(type))throw new Error('El servidor no devolvió un archivo PDF.');
    const disposition=response.headers.get('Content-Disposition')||'';
    const encoded=disposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
    const plain=disposition.match(/filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;]+)/i);
    if(encoded){try{nombre=decodeURIComponent(encoded[1].trim());}catch{}}
    else if(plain)nombre=(plain[1]||plain[2]).trim();
    nombre=nombre.replace(/[\\/:*?"<>|]/g,'_');
    if(!/\.pdf$/i.test(nombre))nombre+='.pdf';
    window.descargarBlobPdf(await response.blob(),nombre);
    return true;
};
if(!window.pdfDownloadLinksReady){
    window.pdfDownloadLinksReady=true;
    const pendientes=new Set();
    document.addEventListener('click',async event=>{
        const link=event.target.closest('a[href]');
        if(!link||link.dataset.pdfDownloadReady||link.id==='btnGenerarReportePdf')return;
        const raw=link.getAttribute('href');if(!raw||raw==='#')return;
        const url=new URL(raw,location.href);
        const pdf=link.matches('.cc-open-pdf,.cc-preview-link,.certificate-pdf-link,.certificate-pdf-preview,.student-certificate-card,.pdf-link')
            || /\.pdf$/i.test(url.pathname)
            || (/^\/api\//i.test(url.pathname)&&/\/(generar|archivo)\/?$/i.test(url.pathname));
        if(!pdf)return;
        event.preventDefault();event.stopImmediatePropagation();
        if(link.getAttribute('aria-disabled')==='true'||pendientes.has(url.href))return;
        link.removeAttribute('target');
        let nombre=link.getAttribute('download');
        if(!nombre){try{nombre=decodeURIComponent(url.pathname.split('/').pop()||'');}catch{}}
        if(!nombre||!/\.pdf$/i.test(nombre))nombre='documento.pdf';
        pendientes.add(url.href);link.setAttribute('aria-busy','true');
        try{await window.descargarPdfArchivo(url.href,nombre);}
        catch(error){window.mostrarAviso(error.message);}
        finally{pendientes.delete(url.href);link.removeAttribute('aria-busy');}
    },true);
}

function crearEstadoCargaVista() {
    const estado = document.createElement('div');
    estado.className = 'ui-view-loading-state';
    estado.setAttribute('role', 'status');
    estado.setAttribute('aria-label', 'Cargando contenido');
    estado.innerHTML = '<div class="ui-loading-summary" aria-hidden="true"><span></span><span></span></div><div class="ui-loading-content" aria-hidden="true"><span></span><span></span><span></span></div><span class="ui-loading-accessible">Cargando contenido…</span>';
    return estado;
}

// Cada consulta conserva su propio indicador, incluso si hay dos cargas simultáneas.
function iniciarCargaVistaAdmin(id, mostrar = false) {
    const section = document.getElementById(id);
    if (!section) return () => {};
    if (mostrar) mostrarSeccionAdmin(id);
    const estado = crearEstadoCargaVista();
    section.append(estado);
    section.classList.add('ui-view-loading');
    section.setAttribute('aria-busy', 'true');
    return () => {
        estado.remove();
        if (!section.querySelector(':scope > .ui-view-loading-state')) {
            section.classList.remove('ui-view-loading');
            section.setAttribute('aria-busy', 'false');
        }
    };
}

// Orden del recorrido: los documentos posteriores arriba y la solicitud al final.
function ordenarDocumentosExpediente(documentos) {
    const prioridad = {solicitud:0, carta_compromiso:1, carta_presentacion:2, reporte:3, reporte_bimestral:3, carta_terminacion:4};
    const numero = documento => Number(documento.numeroReporte) || Number(String(documento.nombre || '').match(/(\d+)\s*$/)?.[1]) || 0;
    return [...(documentos || [])].sort((a, b) =>
        (prioridad[b.tipo] ?? -1) - (prioridad[a.tipo] ?? -1)
        || numero(b) - numero(a)
        || (Date.parse(b.fechaEnvioUtc) || 0) - (Date.parse(a.fechaEnvioUtc) || 0));
}

// Dashboard e históricos comparten la misma paleta, sin depender del género del estado.
function estadoDocumentoVisual(estado, idEstado) {
    const valor = String(estado ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s/g, '');
    if (/^(rechazad[oa]|cancelad[oa])$/.test(valor)) return 'rejected';
    if (/^(aprobad[oa]|aceptad[oa]|liberad[oa])$/.test(valor)) return 'approved';
    if (['enproceso', 'encurso'].includes(valor)) return 'in-progress';
    if (valor === 'disponible') return 'available';
    if (['borrador', 'sininiciar', 'nocreado', 'nocreada', 'bloqueado'].includes(valor)) return 'draft';
    return ({0:'draft', 1:'pending', 2:'rejected', 3:'in-progress', 4:'rejected', 5:'approved', 6:'approved', 7:'draft'})[idEstado] || 'pending';
}

function validarIdentidadDocumentoAdmin(data, idEsperado, idTramiteEsperado = null) {
    if (Number(data?.id) !== Number(idEsperado)
        || (Number(idTramiteEsperado)>0 && Number(data?.idTramite)!==Number(idTramiteEsperado))) {
        const error = new Error('El documento recibido no corresponde al seleccionado. Vuelve a abrirlo desde su expediente.');
        error.documentoIncorrecto = true;
        throw error;
    }
}
