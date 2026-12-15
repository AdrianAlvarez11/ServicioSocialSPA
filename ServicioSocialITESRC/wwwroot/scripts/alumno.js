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
const CLAVE_NUMERO_REPORTE_VISTA = 'numeroReporteVistaAlumno';
const CLAVE_DOCUMENTO_HISTORICO_VISTA = 'documentoHistoricoVistaAlumno';

document.addEventListener('DOMContentLoaded', function() {

    //Constantes de navegacion y modales
    const label_nav = document.getElementById('label-navigation');
    const nav = document.querySelector('nav');

    //Cambiar visibilidad del panel de navegacionas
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


    const botonesAbrir = document.querySelectorAll('.abrir-modal');
    const botonesCerrar = document.querySelectorAll('.cancel');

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
    let isFetchingDashboard = false;

    const btnCerrarSesion = document.querySelector('.cerrar-sesion');
    const btnActivarPush = document.getElementById('btn-activar-push');
    const btnProbarPush = document.getElementById('btn-probar-push');
    const estadoPush = document.getElementById('estado-push');

    function actualizarControlesPush() {
        const permisoConcedido = 'Notification' in window && Notification.permission === 'granted';
        const activo = permisoConcedido && localStorage.getItem('servicioSocialPushActivo') === 'activado';
        const pushDisponible = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
        if (btnActivarPush) {
            btnActivarPush.dataset.pushActive = activo ? 'true' : 'false';
            btnActivarPush.textContent = activo ? 'Desactivar notificaciones' : 'Activar notificaciones push';
            btnActivarPush.disabled = !pushDisponible || Notification.permission === 'denied';
            if (!permisoConcedido && 'Notification' in window && Notification.permission === 'denied' && estadoPush) {
                estadoPush.textContent = 'El permiso está bloqueado en el navegador. Cámbialo desde la configuración del sitio.';
            }
        }
        if (btnProbarPush) btnProbarPush.hidden = !activo;
    }

    window.addEventListener('servicio-social-push-state', actualizarControlesPush);
    actualizarControlesPush();

    btnActivarPush?.addEventListener('click', async () => {
        btnActivarPush.disabled = true;
        if (estadoPush) estadoPush.textContent = btnActivarPush.dataset.pushActive === 'true'
            ? 'Desactivando notificaciones en este dispositivo...'
            : 'Activando notificaciones...';
        try {
            if (btnActivarPush.dataset.pushActive === 'true') {
                if (typeof window.desactivarNotificacionesPush !== 'function') {
                    throw new Error('No se pudo cargar el servicio Web Push.');
                }
                const mensaje = await window.desactivarNotificacionesPush();
                if (estadoPush) estadoPush.textContent = mensaje;
            } else {
                if (typeof window.activarNotificacionesPush !== 'function') {
                    throw new Error('No se pudo cargar el servicio Web Push.');
                }
                await window.activarNotificacionesPush(mensaje => {
                    if (estadoPush) estadoPush.textContent = mensaje;
                });
                if (estadoPush) estadoPush.textContent = 'Notificaciones activadas en este dispositivo.';
            }
        } catch (error) {
            if (estadoPush) estadoPush.textContent = error.message || 'No se pudieron actualizar las notificaciones.';
        } finally {
            actualizarControlesPush();
            if (btnActivarPush) {
                btnActivarPush.disabled = !('Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window)
                    || Notification.permission === 'denied';
            }
        }
    });

    btnProbarPush?.addEventListener('click', async () => {
        btnProbarPush.disabled = true;
        if (estadoPush) estadoPush.textContent = 'Enviando notificación de prueba desde el backend...';
        try {
            if (typeof window.enviarPushDePrueba !== 'function') {
                throw new Error('No se pudo cargar el servicio Web Push.');
            }
            const resultado = await window.enviarPushDePrueba();
            if (estadoPush) estadoPush.textContent = resultado.mensaje;
        } catch (error) {
            if (estadoPush) estadoPush.textContent = error.message || 'Falló la prueba de notificaciones.';
        } finally {
            btnProbarPush.disabled = false;
        }
    });
    const vistaGuardada = window.VistasSPA.inicial();
    if (vistaGuardada && document.getElementById(vistaGuardada)){
        CambiarVista(vistaGuardada);
    } else {
        CambiarVista('expediente');
    }

    document.querySelectorAll('[data-target]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const currentBtn = e.currentTarget;
            if (currentBtn.tagName === 'A') e.preventDefault();
            const idDestino = currentBtn.getAttribute('data-target');
            const extraData = currentBtn.getAttribute('data-numero');

            CambiarVista(idDestino, extraData);
        });
    });

    btnCerrarSesion.addEventListener('click', function(e) {
        sessionStorage.removeItem('idVistaAlumno');
        sessionStorage.removeItem(CLAVE_DOCUMENTO_HISTORICO_VISTA);
        sessionStorage.removeItem(CLAVE_NUMERO_REPORTE_VISTA);
        window.location.href = '/api/auth/logout';
    });


    function CambiarVista(idVista, extraData = null){
        if (window.ArchivosPendientesAlumno?.confirmarSalida(() => CambiarVista(idVista, extraData))) return;
        window.BorradoresAlumno?.salirVista();
        let historico;
        try { historico = JSON.parse(sessionStorage.getItem(CLAVE_DOCUMENTO_HISTORICO_VISTA) || 'null'); } catch {}
        const vistaHistorica = historico?.tipoDocumento === 'reporte' ? 'reporte_bimestral' : historico?.tipoDocumento;
        if (historico && vistaHistorica === idVista && Number.isInteger(historico.idTramite) && historico.idTramite > 0) {
            void restaurarDocumentoHistoricoAlumno(historico);
            return;
        }
        sessionStorage.removeItem(CLAVE_DOCUMENTO_HISTORICO_VISTA);
        if (idVista?.startsWith('reporte_bimestral')) {
            const numeroReporte = Number.parseInt(
                extraData ?? sessionStorage.getItem(CLAVE_NUMERO_REPORTE_VISTA),
                10
            );

            if (Number.isInteger(numeroReporte) && numeroReporte > 0) {
                extraData = numeroReporte;
                sessionStorage.setItem(CLAVE_NUMERO_REPORTE_VISTA, String(numeroReporte));
            } else {
                idVista = 'expediente';
                extraData = null;
                sessionStorage.removeItem(CLAVE_NUMERO_REPORTE_VISTA);
            }
        } else {
            sessionStorage.removeItem(CLAVE_NUMERO_REPORTE_VISTA);
        }

        const VistaDestino = document.getElementById(idVista);
        if (VistaDestino) {
            // Aplicar el encabezado de detalle antes de mostrar la vista, sin esperar al observador.
            const detail = idVista !== 'lista_tramites_cancelados' && /^(solicitud$|carta_|reporte_|tramite_cancelado$|expediente_cancelado$)/.test(idVista);
            document.body.classList.toggle('ui-detail', detail);
            if (detail) document.querySelector('header>nav')?.classList.add('invisible');
            // 1. Ocultar todas las secciones
            document.querySelectorAll('main > section').forEach(s => s.hidden = true);

            // 2. Mostrar y guardar la sección con IdVista
            VistaDestino.hidden = false;
            window.VistasSPA.guardar(idVista);

            if (idVista === 'solicitud' && typeof cargarSolicitud === 'function') {
                cargarSolicitud();
            } else if (idVista === 'carta_presentacion' && typeof cargarCartaPresentacion === 'function') {
                cargarCartaPresentacion();
            } else if (idVista === 'carta_compromiso' && typeof cargarCartaCompromiso === 'function') {
                cargarCartaCompromiso();
            } else if (idVista === 'carta_terminacion' && typeof cargarCartaTerminacion === 'function') {
                cargarCartaTerminacion();
            } else if (idVista.startsWith('reporte_bimestral') && typeof cargarReporteBimestral === 'function') {
                cargarReporteBimestral(extraData);
            } else if (idVista === 'expediente' && typeof checkAccess === 'function' && !isFetchingDashboard) {
                isFetchingDashboard = true;
                checkAccess().finally(() => {
                    isFetchingDashboard = false;
                });
            } else if (idVista === 'lista_tramites_cancelados') {
                cargarHistorialCanceladosAlumno();
            } else if (idVista === 'tramite_cancelado') {
                const idTramiteCancelado = sessionStorage.getItem('idTramiteCanceladoAlumno');
                if (idTramiteCancelado) cargarTramiteCanceladoAlumno(idTramiteCancelado);
            } else if (idVista === 'constancias_alumno') {
                cargarConstanciasAlumno(extraData);
            }
        }
    }
    window.CambiarVista = CambiarVista; // Expose globally for dynamic buttons

    const pushUrl = new URL(window.location.href);
    const destinoPush = pushUrl.searchParams.get('destino');
    if (destinoPush) {
        const entidadId = pushUrl.searchParams.get('entidadId');
        const idTramitePush = pushUrl.searchParams.get('idTramite');
        window.history.replaceState(null, '', pushUrl.pathname);

        if (destinoPush === 'reporte_bimestral' && entidadId) {
            fetch('/api/ReporteBimestral', { credentials: 'include' })
                .then(response => response.ok ? response.json() : Promise.reject(new Error('No se pudo localizar el reporte.')))
                .then(reportes => {
                    const reporte = reportes.find(item => Number(item.id) === Number(entidadId));
                    if (reporte) CambiarVista('reporte_bimestral', String(reporte.numeroReporte));
                    else CambiarVista('expediente');
                })
                .catch(() => CambiarVista('expediente'));
        } else if (destinoPush === 'tramite_cancelado' && idTramitePush) {
            sessionStorage.setItem('idTramiteCanceladoAlumno', idTramitePush);
            CambiarVista('tramite_cancelado');
        } else if (document.getElementById(destinoPush)) {
            CambiarVista(destinoPush, destinoPush === 'constancias_alumno' ? entidadId : null);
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

    if (sessionStorage.getItem("idVistaAlumno") !== "expediente") checkAccess();

    document.addEventListener('click', function (e) {
        const btnTramite = e.target.closest('button[data-tramite-cancelado-alumno]');
        if (btnTramite) {
            cargarTramiteCanceladoAlumno(btnTramite.getAttribute('data-tramite-cancelado-alumno'));
            return;
        }

        if (e.target.closest('#btn-regresar-historial-alumno')) {
            CambiarVista('lista_tramites_cancelados');
            return;
        }

        const documentoHistorico = e.target.closest('[data-documento-historico]');
        if (documentoHistorico) {
            abrirDocumentoHistoricoAlumno(Number(documentoHistorico.dataset.documentoHistorico), documentoHistorico.dataset.tipoDocumento, Number(documentoHistorico.dataset.tramiteHistorico));
            return;
        }

        if (e.target.closest('[data-ver-solicitud-historica]')) {
            mostrarSolicitudHistoricaAlumno();
        }
    });

});

async function cargarHistorialCanceladosAlumno() {
    const section = document.getElementById('lista_tramites_cancelados');
    const perfil = document.getElementById('perfil-historial-alumno');
    const lista = document.getElementById('lista-historial-alumno');
    if (!perfil || !lista) return;
    section.setAttribute('aria-busy', 'true');
    perfil.hidden = false;
    perfil.innerHTML = '<h2 class="student-loading-placeholder" aria-hidden="true">&nbsp;</h2><p class="student-loading-placeholder student-loading-control" aria-hidden="true">&nbsp;</p>';
    lista.innerHTML = '<li class="history-state ui-loading-lines" role="status" aria-label="Cargando historial"></li>';
    try {
        const response = await fetch('/api/Tramites/historial-cancelados', { credentials: 'include' });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'No se pudo cargar el historial.');
        perfil.innerHTML = `<h2>${escapeHtmlAlumno(formatearNombreVisible(data.nombreCompleto))}</h2><p>${escapeHtmlAlumno(data.numeroControl)}</p>`;
        if (!data.tramites?.length) {
            lista.innerHTML = '<li class="history-state" role="status">No tienes trámites cancelados.</li>';
            return;
        }
        lista.innerHTML = [...data.tramites].sort((a,b) => (Date.parse(b.fechaInicio)||0) - (Date.parse(a.fechaInicio)||0)).map(tramite => `
            <li class="history-card"><button class="history-open" type="button" data-tramite-cancelado-alumno="${Number(tramite.idTramite)}" aria-label="Abrir trámite cancelado del periodo ${escapeHtmlAlumno(formatearPeriodoAlumno(tramite.fechaInicio, tramite.fechaCierre))}">
                <h2>Trámite cancelado</h2><p class="history-period">Periodo: ${escapeHtmlAlumno(formatearPeriodoAlumno(tramite.fechaInicio, tramite.fechaCierre))}</p>
            </button></li>`).join('');
    } catch (error) {
        perfil.hidden = true;
        lista.innerHTML = `<li class="history-state"><p role="alert">No se pudo cargar el historial. Inténtalo de nuevo.</p><button type="button" class="button secondary" id="btn-reintentar-historial-alumno">Reintentar</button></li>`;
        document.getElementById('btn-reintentar-historial-alumno')?.addEventListener('click', () => cargarHistorialCanceladosAlumno());
    } finally {
        section.setAttribute('aria-busy', 'false');
    }
}

async function cargarTramiteCanceladoAlumno(idTramite) {
    const carga = iniciarCargaVistaAlumno('tramite_cancelado');
    document.querySelectorAll('main > section').forEach(s => s.hidden = s.id !== 'tramite_cancelado');
    try {
    try {
        const response = await fetch(`/api/Tramites/historial-cancelados/${idTramite}`, { credentials: 'include' });
        const expediente = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(expediente.message || 'No se pudo cargar el trámite cancelado.');

        renderTramiteCanceladoAlumno(expediente);
        sessionStorage.setItem('idTramiteCanceladoAlumno', idTramite);
        document.querySelectorAll('main > section').forEach(s => s.hidden = true);
        document.getElementById('tramite_cancelado').hidden = false;
        window.VistasSPA.guardar('tramite_cancelado');
    } catch (error) {
        window.mostrarAviso('No se pudo cargar el trámite cancelado. Inténtalo de nuevo.');
    }

    } finally { carga.terminar(); }
}

function renderTramiteCanceladoAlumno(expediente) {
    const perfil = document.getElementById('perfil-tramite-cancelado-alumno');
    const documentos = document.getElementById('documentos-tramite-cancelado-alumno');
    if (!perfil || !documentos) return;

    expedienteHistoricoAlumnoActual = expediente;

    if(!document.querySelector('#tramite_cancelado>.page-title')){const title=document.createElement('h2');title.className='page-title';title.textContent='Expediente histórico';perfil.before(title);}
    const horas = expediente.horas ?? 0;
    perfil.innerHTML = `
        <strong>${escapeHtmlAlumno(expediente.nombreCompleto)}</strong>
        <span>${escapeHtmlAlumno(expediente.numeroControl)}</span>
        <span>${escapeHtmlAlumno(expediente.carrera)}${expediente.semestre ? ` - ${expediente.semestre} semestre` : ''}</span>
        <span class="badge r">${escapeHtmlAlumno(expediente.estado)}</span>
        <span>${horas} horas registradas</span>
        <progress value="${Math.min(horas, 480)}" max="480"></progress>
        <span><b>Fecha de inicio:</b> ${escapeHtmlAlumno(formatearFechaAlumno(expediente.fechaInicio) || 'No registrada')}</span>
        <span><b>Fecha de cancelación:</b> ${escapeHtmlAlumno(formatearFechaAlumno(expediente.fechaCierre) || 'No registrada')}</span>
    `;

    window.ServicioUI?.perfil(perfil,expediente);
    documentos.className = 'student-documents';
    if (!documentos.previousElementSibling?.classList.contains('student-documents-heading')) {
        const heading = document.createElement('div');
        heading.className = 'section-heading student-documents-heading';
        heading.innerHTML = '<h2>Documentos</h2>';
        documentos.before(heading);
    }
    if (!expediente.documentos?.length) {
        documentos.innerHTML = '<li class="history-state">Este trámite no tiene documentos registrados.</li>';
    } else {
        documentos.innerHTML = ordenarDocumentosExpediente(expediente.documentos).map(documento => {
            const state = estadoDocumentoVisual(documento.estado, documento.idEstado);
            const action = accionDocumentoHistoricoAlumno(documento);
            const content = `<strong>${escapeHtmlAlumno(documento.nombre)}</strong><span class="badge ${state}">${escapeHtmlAlumno(etiquetaEstadoDocumento(documento.estado, documento.tipo))}</span>`;
            const wrapper = document.createElement('div');
            wrapper.innerHTML = action;
            const target = wrapper.querySelector('button,a') || document.createElement('div');
            target.className = 'document-open';
            target.innerHTML = content;
            return `<li class="student-document ${state}">${target.outerHTML}</li>`;
        }).join('');
    }

}

function accionDocumentoHistoricoAlumno(documento) {
    return `<button class="btn" type="button" data-documento-historico="${Number(documento.idDocumento)}" data-tipo-documento="${escapeHtmlAlumno(documento.tipo)}" data-tramite-historico="${Number(expedienteHistoricoAlumnoActual?.idTramite)}" aria-label="Ver ${escapeHtmlAlumno(documento.nombre)}">Ver documento</button>`;
}

function configurarContextoDocumentoAlumno(id, historico = false) {
    const section = document.getElementById(id);
    section.dataset.historicalRecord = String(historico);
    const destino = historico ? 'tramite_cancelado' : 'expediente';
    section.querySelectorAll('.acciones .cancel[data-target]').forEach(button => button.dataset.target = destino);
    const back = section.querySelector('.ui-back');
    if (back) back.onclick = () => window.CambiarVista?.(destino);
}

async function abrirDocumentoHistoricoAlumno(idDocumento, tipoDocumento, idTramite) {
    const expediente = expedienteHistoricoAlumnoActual;
    // El número de registro solo es único dentro de su tipo y de su expediente.
    if (!Number.isInteger(idDocumento) || idDocumento <= 0
        || !Number.isInteger(idTramite) || idTramite <= 0
        || Number(expediente?.idTramite) !== idTramite) return;
    const documento = expediente?.documentos?.find(item => item.tipo === tipoDocumento && Number(item.idDocumento) === idDocumento);
    if (!documento) return;
    if (documento.tipo === 'solicitud') return mostrarSolicitudHistoricaAlumno();
    const id = documento.tipo === 'reporte' ? 'reporte_bimestral' : documento.tipo;
    if (!['reporte_bimestral','carta_compromiso','carta_presentacion','carta_terminacion'].includes(id)) return;
    document.querySelectorAll('main > section').forEach(section => section.hidden = section.id !== id);
    sessionStorage.setItem(CLAVE_DOCUMENTO_HISTORICO_VISTA, JSON.stringify({idDocumento, tipoDocumento, idTramite}));
    window.VistasSPA.guardar(id);
    configurarContextoDocumentoAlumno(id, true);
    if (id === 'reporte_bimestral') {
        const numero = Number(documento.numeroReporte) || Number(String(documento.nombre).match(/(\d+)\s*$/)?.[1]);
        return cargarReporteBimestral(numero, expediente.idTramite, documento.idDocumento);
    }
    const tipo = {carta_compromiso:'Compromiso',carta_presentacion:'Presentacion',carta_terminacion:'Terminacion'}[id];
    return cargarCartaAlumno(tipo, id.replace('carta_', ''), {...documento, idTramite:expediente.idTramite, esSoloLectura:true});
}

async function restaurarDocumentoHistoricoAlumno(contexto) {
    await cargarTramiteCanceladoAlumno(contexto.idTramite);
    if (Number(expedienteHistoricoAlumnoActual?.idTramite) !== contexto.idTramite) return;
    if (contexto.tipoDocumento === 'solicitud') mostrarSolicitudHistoricaAlumno();
    else await abrirDocumentoHistoricoAlumno(contexto.idDocumento, contexto.tipoDocumento, contexto.idTramite);
}

let expedienteHistoricoAlumnoActual = null;
let mostrandoSolicitudHistoricaAlumno = false;

function mostrarSolicitudHistoricaAlumno() {
    const expediente = expedienteHistoricoAlumnoActual;
    const solicitud = expediente?.datosSolicitud;
    if (!expediente || !solicitud) {
        window.mostrarAviso('No hay datos de solicitud registrados para este trámite.');
        return;
    }

    const referenciaSolicitud = expediente.documentos?.find(item=>item.tipo==='solicitud');
    if (referenciaSolicitud && Number(solicitud.id) !== Number(referenciaSolicitud.idDocumento)) {
        document.querySelectorAll('main > section').forEach(section=>section.hidden=section.id!=='solicitud');
        configurarContextoDocumentoAlumno('solicitud',true);
        iniciarCargaVistaAlumno('solicitud').terminar('Solicitud no encontrada en el trámite seleccionado.');
        return;
    }

    asignarValorSolicitudHistorica('nombre_completo', expediente.nombreCompleto);
    asignarValorSolicitudHistorica('num_control', expediente.numeroControl);
    asignarValorSolicitudHistorica('sexo', solicitud.sexo);
    asignarValorSolicitudHistorica('telefono', solicitud.telefono);
    asignarValorSolicitudHistorica('domicilio', solicitud.domicilio);
    asignarValorSolicitudHistorica('periodo', solicitud.periodo);
    asignarValorSolicitudHistorica('semestre', solicitud.semestre);
    asignarValorSolicitudHistorica('dependencia', solicitud.dependencia);
    asignarValorSolicitudHistorica('titular', solicitud.titularDependencia);
    asignarValorSolicitudHistorica('puesto', solicitud.puestoTitularDependencia);
    asignarValorSolicitudHistorica('modalidad', solicitud.externo ? 'Externo' : 'Interno');
    asignarValorSolicitudHistorica('lugar', solicitud.lugarDireccion);
    asignarValorSolicitudHistorica('programa', solicitud.nombrePrograma);
    asignarValorSolicitudHistorica('programa_actividades', solicitud.programaActividades);
    asignarValorSolicitudHistorica('tipo_programa', solicitud.tipoPrograma);
    asignarValorSolicitudHistorica('fecha_inicio', fechaParaInputAlumno(solicitud.fechaInicioPrograma));
    asignarValorSolicitudHistorica('fecha_terminacion', fechaParaInputAlumno(solicitud.fechaFinPrograma));

    const carrera = document.getElementById('carrera');
    if (carrera && expediente.carrera) {
        let opcion = Array.from(carrera.options).find(o => o.textContent === expediente.carrera);
        if (!opcion) {
            opcion = document.createElement('option');
            opcion.value = '';
            opcion.textContent = expediente.carrera;
            carrera.appendChild(opcion);
        }
        opcion.selected = true;
    }

    const observaciones = document.getElementById('observaciones');
    const etiquetaObservaciones = document.querySelector('label[for="observaciones"]');
    if (observaciones) {
        observaciones.value = solicitud.observaciones || solicitud.motivoRechazo || '';
        observaciones.style.display = observaciones.value ? '' : 'none';
        if (etiquetaObservaciones) etiquetaObservaciones.style.display = observaciones.value ? '' : 'none';
    }

    limpiarErroresSolicitudAlumno();
    configurarContextoDocumentoAlumno('solicitud', true);
    document.querySelector('#solicitud .section-tab')?.click();
    const documento = expediente.documentos?.find(item => item.tipo === 'solicitud');
    window.ServicioUI?.documento('solicitud', {...solicitud, ...documento, esSoloLectura:true});
    mostrandoSolicitudHistoricaAlumno = true;
    document.getElementById("solicitud").dataset.documentReadonly = "true";
    document.querySelectorAll('#solicitud form input, #solicitud form select, #solicitud form textarea')
        .forEach(campo => campo.disabled = true);
    document.getElementById('btnGuardar')?.style.setProperty('display', 'none');
    document.getElementById('btnEnviarSolicitud')?.style.setProperty('display', 'none');

    const btnRegresar = document.querySelector('#solicitud .acciones .cancel');
    if (btnRegresar) {
        btnRegresar.textContent = 'Regresar';
        btnRegresar.setAttribute('data-target', 'tramite_cancelado');
    }

    document.querySelectorAll('main > section').forEach(s => s.hidden = true);
    document.getElementById('solicitud').hidden = false;
    sessionStorage.setItem(CLAVE_DOCUMENTO_HISTORICO_VISTA, JSON.stringify({
        idDocumento: Number(documento?.idDocumento) || 0, tipoDocumento: 'solicitud', idTramite: Number(expediente.idTramite)
    }));
    window.VistasSPA.guardar('solicitud');
}

function asignarValorSolicitudHistorica(id, valor) {
    const elemento = document.getElementById(id);
    if (elemento) elemento.value = valor ?? '';
}

function fechaParaInputAlumno(valor) {
    return valor ? String(valor).substring(0, 10) : '';
}

function textoDocumentoHistoricoAlumno(documento) {
    const partes = [];
    if (documento.fecha) partes.push(documento.fecha);
    if (documento.horas !== null && documento.horas !== undefined) partes.push(`${documento.horas} horas`);
    if (documento.calificacion !== null && documento.calificacion !== undefined) partes.push(`Calificación ${documento.calificacion}`);
    return partes.length ? partes.join(' - ') : 'Documento registrado';
}


function formatearPeriodoAlumno(inicio, cierre) {
    return `${formatearFechaAlumno(inicio) || 'Sin fecha de inicio'} - ${formatearFechaAlumno(cierre) || 'Sin fecha de cancelación'}`;
}

function formatearFechaAlumno(valor) {
    if (!valor) return '';
    const calendario = String(valor).match(/^(\d{4})-(\d{2})-(\d{2})/);
    const fecha = calendario ? new Date(+calendario[1], +calendario[2] - 1, +calendario[3]) : new Date(valor);
    if (Number.isNaN(fecha.getTime())) return valor;
    return fecha.toLocaleDateString('es-MX');
}

function escapeHtmlAlumno(valor) {
    return String(valor ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

let referenciasReportesAlumno = new Map();
let referenciasDocumentosAlumno = new Map();

function cargarDashboard(data) {
    referenciasDocumentosAlumno = new Map(Object.entries({solicitud:data.solicitud,carta_compromiso:data.cartaCompromiso,carta_presentacion:data.cartaPresentacion,carta_terminacion:data.cartaTerminacion})
        .filter(([,doc])=>Number(doc?.id)>0).map(([tipo,doc])=>[tipo,{id:Number(doc.id),idTramite:Number(doc.idTramite)}]));
    for(const reporte of data.reportesBimestrales || []) if(Number(reporte.id)>0)
        referenciasDocumentosAlumno.set('reporte_bimestral:'+Number(reporte.numeroReporte),{id:Number(reporte.id),idTramite:Number(reporte.idTramite)});

    referenciasReportesAlumno = new Map((data.reportesBimestrales || []).filter(r => Number(r.id)>0).map(r => [Number(r.numeroReporte), Number(r.id)]));
    window.ServicioUI?.alumno(data);
    const section = document.getElementById("expediente");
    if (!section) return;

    const cartaTerminacionBloqueaReportes = [1, 6]
        .includes(Number(data.cartaTerminacion?.idEstado));

    //Header
    let html = `
        <div class="div-perfil">
            <strong>${data.nombreCompleto}</strong>
            <span>${data.numeroControl}</span>
            <span for="pgbHoras">${data.horasAcumuladas} de 480 horas requeridas</span>
            <progress id="pgbHoras" value="${data.horasAcumuladas}" max="480"></progress>
        </div>
        <hr>
    `;

    let nextReportToCreate = data.reportesBimestrales ? data.reportesBimestrales.find(r => r.idEstado === 0) : null;

    if (data.puedeGenerarConstanciaTerminacion) {
        html += `<div class="student-final-certificate"><button class="btn" type="button" id="btnGenerarConstanciaTerminacion">Generar constancia de terminación</button></div>`;
    }

    html += `<ul class="lista-documentos">`;

    function generarDocumentoHtml(nombre, target, docInfo, isViewOnly = false) {
        if (!docInfo || docInfo.idEstado === -1) return '';

        let badgeHtml = '';
        let btnHtml = '';
        const targetId = target === 'solicitud' ? `id="btn${target}"` : '';
        let extraAttr = docInfo.numeroReporte ? `data-numero="${docInfo.numeroReporte}"` : '';

        if (isViewOnly) {
             badgeHtml = `<span class="badge g">${etiquetaEstadoDocumento(docInfo.estadoString,target)}</span>`;
             btnHtml = docInfo.archivoUrl
                 ? `<a class="btn" href="${docInfo.archivoUrl}" target="_blank" rel="noopener"><i class="fa-solid fa-eye"></i> Ver</a>`
                 : `<span class="badge y">Archivo no disponible</span>`;
        } else if (docInfo.idEstado === 0) {
            btnHtml = `<button class="btn" data-target="${target}" ${targetId} ${extraAttr}><i class="fa-solid fa-circle-plus"></i> Crear</button>`;
            if (target !== 'solicitud') {
                btnHtml = `<button class="btn" data-target="${target}" ${extraAttr}><i class="fa-solid fa-upload"></i> Subir documento</button>`;
            }
        }
        else if (docInfo.idEstado === 7 || docInfo.idEstado === 2 || docInfo.idEstado === 4) {
            let badgeClass = (docInfo.idEstado === 2 || docInfo.idEstado === 4) ? 'r' : 'y';
            badgeHtml = `<span class="badge ${badgeClass}">${etiquetaEstadoDocumento(docInfo.estadoString,target)}</span>`;
            const reporteRechazadoBloqueado = target === 'reporte_bimestral'
                && docInfo.idEstado === 2
                && cartaTerminacionBloqueaReportes;
            btnHtml = reporteRechazadoBloqueado
                ? `<button class="btn" data-target="${target}" ${extraAttr}><i class="fa-solid fa-eye"></i> Ver</button>`
                : `<button class="btn" data-target="${target}" ${extraAttr}><i class="fas fa-pen"></i> Editar</button>`;
        }
        else if (docInfo.idEstado === 6) {
            badgeHtml = `<span class="badge g">${etiquetaEstadoDocumento(docInfo.estadoString,target)}</span>`;
            btnHtml = `<button class="btn" data-target="${target}" ${extraAttr}><i class="fa-solid fa-eye"></i> Ver</button>`;
        }
        else {
            badgeHtml = `<span class="badge y">${etiquetaEstadoDocumento(docInfo.estadoString,target)}</span>`;
            btnHtml = `<button class="btn" data-target="${target}" ${extraAttr}><i class="fa-solid fa-eye"></i> Ver</button>`;
        }

        return `
            <li>
                <strong>${nombre}</strong>
                ${badgeHtml}
                ${btnHtml}
            </li>
        `;
    }

    const documentosDashboard = [
        {tipo:'solicitud', nombre:'Solicitud de servicio social', ...data.solicitud},
        {tipo:'carta_compromiso', nombre:'Carta compromiso', ...data.cartaCompromiso},
        {tipo:'carta_presentacion', nombre:'Carta de presentación', ...data.cartaPresentacion},
        {tipo:'carta_terminacion', nombre:'Carta de terminación', ...data.cartaTerminacion},
        ...(data.reportesBimestrales || [])
            .filter(reporte => reporte.idEstado !== 0)
            .map(reporte => ({...reporte, tipo:'reporte_bimestral', nombre:`Reporte bimestral ${reporte.numeroReporte}`}))
    ].filter(documento => documento.idEstado != null);
    for (const documento of ordenarDocumentosExpediente(documentosDashboard)) {
        html += generarDocumentoHtml(documento.nombre, documento.tipo, documento);
    }

    html += `</ul>`;
    if (nextReportToCreate && !cartaTerminacionBloqueaReportes && !data.puedeGenerarConstanciaTerminacion) {
        html += `<div class="student-report-create"><button type="button" class="student-add-report" data-target="reporte_bimestral" data-numero="${Number(nextReportToCreate.numeroReporte)}" aria-label="Crear reporte bimestral ${Number(nextReportToCreate.numeroReporte)}" title="Crear reporte bimestral"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>`;
    }
    section.innerHTML = html;
    window.ServicioUI?.perfil(section.querySelector(".div-perfil"),data);
    const documentList = section.querySelector(".lista-documentos");
    if (documentList) {
        const heading = document.createElement("div");
        heading.className = "section-heading student-documents-heading";
        heading.append(Object.assign(document.createElement("h2"), {textContent:"Documentos"}));
        const certificateAction = section.querySelector(".student-final-certificate");
        if (certificateAction) heading.append(certificateAction);
        documentList.before(heading);
    }

    section.querySelectorAll('[data-target]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const currentBtn = e.currentTarget;
            const idDestino = currentBtn.getAttribute('data-target');
            const dataNumero = currentBtn.getAttribute('data-numero');
            // Check window.CambiarVista exists, call it to trigger loads properly
            if (typeof window.CambiarVista === 'function') {
                window.CambiarVista(idDestino, dataNumero);
            } else {
                const VistaDestino = document.getElementById(idDestino);
                if (VistaDestino) {
                    document.querySelectorAll('main > section').forEach(s => s.hidden = true);
                    VistaDestino.hidden = false;
                }
            }
        });
    });

    section.querySelector('#btnGenerarConstanciaTerminacion')?.addEventListener('click', generarConstanciaTerminacion);
}

async function generarConstanciaTerminacion() {
    try {
        const response = await fetch('/api/alumno/ConstanciaTerminacion/generar', { credentials: 'include' });
        if (!response.ok) {
            throw new Error(await mensajeRespuestaAlumno(response, 'No fue posible generar la constancia.'));
        }

        const pdf = await response.blob();
        const enlace = document.createElement('a');
        enlace.href = URL.createObjectURL(pdf);
        enlace.download = 'Constancia_de_Terminacion.pdf';
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        URL.revokeObjectURL(enlace.href);
        window.mostrarAviso('Constancia generada correctamente.');
    } catch (error) {
        window.mostrarAviso(error.message || 'No fue posible generar la constancia.');
    }
}

function cardsConstanciasAlumno(contenido) {
    return `<h2>Constancias activas</h2><ul class="student-certificate-list">${contenido}</ul>`;
}

async function cargarConstanciasAlumno(idConstanciaObjetivo = null) {
    const resumen = document.getElementById("resumen-constancias-alumno");
    const lista = document.getElementById("lista-constancias-alumno");
    if (!resumen || !lista) return;

    const section = document.getElementById('constancias_alumno');
    section.setAttribute('aria-busy', 'true');
    resumen.hidden = false;
    resumen.classList.add('student-certificate-summary');
    resumen.innerHTML = '<div aria-hidden="true"><h2 class="student-loading-placeholder">&nbsp;</h2><p class="student-loading-placeholder student-loading-control">&nbsp;</p></div><div aria-hidden="true"><p class="student-loading-placeholder student-loading-caption">&nbsp;</p><strong class="student-loading-placeholder student-loading-hours">&nbsp;</strong></div>';
    lista.innerHTML = cardsConstanciasAlumno('<li class="student-certificate-state ui-loading-lines" role="status" aria-label="Cargando constancias"></li>');

    try {
        const response = await fetch("/api/Alumno", { credentials: "include" });
        if (response.status === 401 || response.status === 403) {
            window.location.href = "/html/login.html";
            return;
        }

        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || "No se pudieron cargar tus constancias.");

        const constancias = data.constancias || [];
        const totalHoras = constancias.reduce((total, constancia) => total + (Number(constancia.horas) || 0), 0);
        resumen.innerHTML = `<div><h2>${escapeHtmlAlumno(formatearNombreVisible(data.nombreCompleto))}</h2><p>${escapeHtmlAlumno(data.numeroControl)}</p></div><div><p>Horas reconocidas</p><strong>${totalHoras} horas</strong></div>`;
        resumen.classList.add('student-certificate-summary');
        lista.innerHTML = cardsConstanciasAlumno(constancias.length ? constancias.map(constancia => {
            const fecha = constancia.fecha ? formatearFechaAlumno(`${constancia.fecha}T00:00:00`) : 'Sin fecha registrada';
            const nombre = escapeHtmlAlumno(constancia.nombreDocumento || 'Constancia sin nombre');
            const contenido = `<h3>${nombre}</h3><p class="student-certificate-meta"><span>${Number(constancia.horas)||0} horas</span><span>Registrada el ${escapeHtmlAlumno(fecha)}</span></p>`;
            return `<li${Number(constancia.id) === Number(idConstanciaObjetivo) ? ' id="constancia-notificacion"' : ''}>${constancia.archivoUrl ? `<a class="student-certificate-card" href="${escapeHtmlAlumno(constancia.archivoUrl)}" target="_blank" rel="noopener" aria-label="Descargar PDF de ${nombre}">${contenido}</a>` : `<div class="student-certificate-card is-unavailable">${contenido}<small>Archivo no disponible</small></div>`}</li>`;
        }).join('') : '<li class="student-certificate-state" role="status">No tienes constancias activas.</li>');

        if (idConstanciaObjetivo) {
            document.getElementById('constancia-notificacion')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    } catch (error) {
        console.error("Error al cargar constancias del alumno:", error);
        resumen.hidden = true;
        lista.innerHTML = cardsConstanciasAlumno(`<li class="student-certificate-state"><p role="alert">No se pudieron cargar tus constancias. Inténtalo de nuevo.</p><button type="button" class="button secondary" id="btn-reintentar-constancias">Reintentar</button></li>`);
        document.getElementById("btn-reintentar-constancias")?.addEventListener("click", () => cargarConstanciasAlumno(idConstanciaObjetivo));
    } finally {
        section.setAttribute('aria-busy', 'false');
    }
}

async function checkAccess() {
    const carga = iniciarCargaVistaAlumno('expediente');
    try {
        const res = await fetch('/api/alumno', {credentials:'include'});
        if (res.status === 401 || res.status === 403) {
            window.location.href='/html/Login.html';return;
        }
        if (!res.ok) throw new Error(await mensajeRespuestaAlumno(res, 'No se pudo cargar tu expediente.'));
        const data = await res.json();
        if (!carga.vigente()) return;
        cargarDashboard(data);
        carga.terminar();
    } catch (error) {
        carga.terminar(error.message || 'No se pudo cargar tu expediente.');
    }
}

//---------SOLICITUD------------
//logica para la seccion de solicitud de servicio social

document.addEventListener("DOMContentLoaded", () => {

    const form = document.querySelector("#solicitud form");
    const btnGuardar = document.getElementById("btnGuardar");
    const btnAbrirSolicitud = document.getElementById("btnAbrirSolicitud");

    if (btnGuardar) {
        btnGuardar.addEventListener("click", function () {
            enviarFormularioSolicitud(7);
        });
    }

    if (btnAbrirSolicitud) {
        btnAbrirSolicitud.addEventListener("click", function () {
            cargarSolicitud();
        });
    }

    if (form) {
        form.addEventListener("submit", function (e) {
            e.preventDefault();
            if (mostrandoSolicitudHistoricaAlumno) return;
            enviarFormularioSolicitud(1);
        });
    }
});

function limpiarErroresSolicitudAlumno() {
    const section=document.getElementById('solicitud');
    section.querySelectorAll('.student-field-error').forEach(error=>error.remove());
    section.querySelectorAll('[data-student-error]').forEach(control=>{
        const id=control.dataset.studentError;
        const remaining=(control.getAttribute('aria-describedby')||'').split(' ').filter(value=>value&&value!==id);
        if(remaining.length)control.setAttribute('aria-describedby',remaining.join(' '));else control.removeAttribute('aria-describedby');
        control.removeAttribute('aria-invalid');delete control.dataset.studentError;
    });
    section.querySelectorAll('.section-tab.has-errors').forEach(tab=>{tab.classList.remove('has-errors');tab.removeAttribute('aria-label');});
    const summary=section.querySelector('.validation-summary-errors');
    if(summary){summary.replaceChildren();summary.hidden=true;}
}
function mostrarErroresSolicitudAlumno(errores) {
    const section=document.getElementById('solicitud');
    limpiarErroresSolicitudAlumno();
    const summary=section.querySelector('.validation-summary-errors');
    summary.hidden=false;summary.setAttribute('role','alert');
    const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
    const mappings=[['titular de la dependencia','titular'],['puesto del titular','puesto'],['nombre del programa','programa'],['tipo de programa','tipo_programa'],['programa de actividades','programa_actividades'],['titularDependencia','titular'],['puestoTitularDependencia','puesto'],['fechaFinPrograma','fecha_terminacion'],['fechaInicioPrograma','fecha_inicio'],['fecha de inicio','fecha_inicio'],['fecha de terminación','fecha_terminacion'],['fechas','fecha_inicio'],['tipoPrograma','tipo_programa'],['programaActividades','programa_actividades'],['nombrePrograma','programa'],['lugarDireccion','lugar'],['lugar','lugar'],['dependencia','dependencia'],['telefono','telefono'],['sexo','sexo'],['domicilio','domicilio'],['periodo','periodo'],['semestre','semestre'],['carrera','carrera']];
    let first=null;
    errores.forEach(error=>{
        const original=typeof error==='string'?error:error.mensaje;
        const message=window.MensajesUI.normalizar(original);
        const key=normalize(typeof error==='string'?error:error.campo||'');
        const id=typeof error==='object'&&error.id?error.id:mappings.find(([name])=>key.includes(normalize(name)))?.[1];
        const control=id?document.getElementById(id):null;
        const field=control?.closest('.field');
        if(!control||!field||control.disabled||control.readOnly){const p=document.createElement('p');p.textContent=message;summary.append(p);return;}
        let inline=field.querySelector('.student-field-error');
        if(!inline){inline=document.createElement('p');inline.className='student-field-error';inline.id='solicitud-error-'+id;field.append(inline);}
        inline.textContent=inline.textContent?inline.textContent+' '+message:message;
        control.setAttribute('aria-invalid','true');control.dataset.studentError=inline.id;
        const descriptions=new Set((control.getAttribute('aria-describedby')||'').split(' ').filter(Boolean));descriptions.add(inline.id);control.setAttribute('aria-describedby',[...descriptions].join(' '));
        const panel=control.closest('[role=tabpanel]');
        const tab=panel?section.querySelector('[aria-controls="'+panel.id+'"]'):null;
        if(tab){tab.classList.add('has-errors');tab.setAttribute('aria-label',tab.textContent+': contiene errores');}
        first ||= control;
    });
    summary.hidden = summary.children.length === 0;
    if(first){
        const panel=first.closest('[role=tabpanel]');
        section.querySelector('[aria-controls="'+panel.id+'"]')?.click();
        requestAnimationFrame(()=>{first.focus({preventScroll:true});first.scrollIntoView({block:'center',behavior:'smooth'});});
    }else{summary.tabIndex=-1;summary.focus();}
}

async function enviarFormularioSolicitud(estado) {
    if (mostrandoSolicitudHistoricaAlumno) return;
    limpiarErroresSolicitudAlumno();
    if (!await window.BorradoresAlumno?.antesAccion('solicitud')) return;

    try {
        const data = {...datosSolicitudAlumno(estado), ...window.BorradoresAlumno?.referencia('solicitud')};

        const response = await fetch("/api/tramites", {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        const errorContainer = document.querySelector("#solicitud .validation-summary-errors");
        errorContainer.innerHTML = "";

        if (!response.ok) {

            const errores = Array.isArray(result.errores) ? result.errores
                : result.errors ? Object.entries(result.errors).flatMap(([campo, mensajes]) =>
                    (Array.isArray(mensajes) ? mensajes : [mensajes]).map(mensaje => ({campo, mensaje})))
                : [result.mensaje || result.message || 'No se pudo guardar la solicitud.'];
            mostrarErroresSolicitudAlumno(errores);
            return;
        }

        await window.BorradoresAlumno?.accionGuardada('solicitud', estado === 1);
        if (estado === 1) {
            window.mostrarAviso("Solicitud enviada");
        } else {
            window.mostrarAviso(result.mensaje);
        }

        CambiarVista('expediente');

    } catch (error) {
        console.error(error);
        window.mostrarAviso("Error al conectar con el servidor");
    }
}

// Cargas de Alumno: no reutilizar datos de una respuesta anterior ni habilitar un error.
const cargasVistaAlumno = new Map();
async function mensajeRespuestaAlumno(response, fallback) {
    const body = await response.text();
    if (!body) return fallback;
    try {
        const data = JSON.parse(body);
        if (typeof data === 'string') return data;
        if (Array.isArray(data.errores)) return data.errores.join(' ');
        if (data.errors) return Object.values(data.errors).flat().join(' ');
        return data.message || data.mensaje || data.detail || fallback;
    } catch { return body.trim().startsWith('<') ? fallback : body; }
}
function iniciarCargaVistaAlumno(id) {
    const section = document.getElementById(id);
    section._draftSource = null;
    section.querySelectorAll('form').forEach(form=>form.inert=false);
    const token = (cargasVistaAlumno.get(id) || 0) + 1;
    cargasVistaAlumno.set(id, token);
    section.classList.add('student-view-loading');
    section.classList.remove('student-view-load-error');
    section.setAttribute('aria-busy', 'true');
    section.querySelectorAll(':scope > .student-view-status, :scope > .ui-view-loading-state').forEach(status => status.remove());
    section.append(crearEstadoCargaVista());
    return {
        vigente: () => cargasVistaAlumno.get(id) === token,
        terminar(error) {
            if (cargasVistaAlumno.get(id) !== token) return;
            section.classList.remove('student-view-loading');
            section.classList.toggle('student-view-load-error', Boolean(error));
            section.setAttribute('aria-busy','false');
            section.querySelectorAll(':scope > .student-view-status, :scope > .ui-view-loading-state').forEach(status => status.remove());
            if (!error && ['solicitud','reporte_bimestral'].includes(id)) void window.BorradoresAlumno?.cargar(id);
            if (error) {
                const status=document.createElement('div');
                status.className='student-view-status document-unavailable';
                status.setAttribute('role','alert');
                const missing=/no (?:se )?(?:encontr|existe)|no est[aá] disponible/i.test(String(error));
                const heading=document.createElement('h3');
                heading.textContent=missing?'Documento no disponible':'No pudimos cargar la información';
                const description=document.createElement('p');
                description.textContent=missing
                    ?'Si necesitas consultarlo, comunícate con Servicio Social.'
                    :'Vuelve al expediente e inténtalo de nuevo.';
                status.append(heading,description);section.append(status);
            }
        }
    };
}

function configurarDependenciasAlumno(input, dependencias) {
    input.removeAttribute('list');
    input.setAttribute('autocomplete','off');
    input.setAttribute('role','combobox');
    input.setAttribute('aria-autocomplete','list');
    input.setAttribute('aria-controls','sugerencias-dependencia-alumno');
    input.setAttribute('aria-expanded','false');
    const field=input.closest('.field') || input.parentElement;
    field.classList.add('student-dependency-field');
    let list=field.querySelector('.student-dependency-options');
    if(!list){list=document.createElement('div');list.className='student-dependency-options';list.id='sugerencias-dependencia-alumno';list.setAttribute('role','listbox');list.hidden=true;field.append(list);}
    const catalogo=[...new Set(dependencias.filter(value=>typeof value==='string'&&value.trim()))];
    const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es-MX');
    let selected=-1,matches=[];
    const close=()=>{list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');selected=-1;};
    const choose=index=>{if(!matches[index])return;input.value=matches[index];input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));close();input.focus();close();};
    const mark=()=>{[...list.children].forEach((option,index)=>{option.setAttribute('aria-selected',String(index===selected));if(index===selected){input.setAttribute('aria-activedescendant',option.id);option.scrollIntoView({block:'nearest'});}});};
    const draw=()=>{
        const query=normalize(input.value.trim());
        matches=query.length>=3&&!input.disabled&&!input.readOnly?catalogo.filter(value=>normalize(value).includes(query)).slice(0,20):[];
        selected=-1;input.removeAttribute('aria-activedescendant');list.replaceChildren();
        matches.forEach((name,index)=>{
            const option=document.createElement('button');option.type='button';option.className='student-dependency-option';option.id='dependencia-opcion-'+index;option.setAttribute('role','option');option.setAttribute('aria-selected','false');option.tabIndex=-1;option.textContent=name;
            option.onpointerdown=event=>event.preventDefault();option.onclick=()=>choose(index);list.append(option);
        });
        list.hidden=matches.length===0;input.setAttribute('aria-expanded',String(!list.hidden));
    };
    input.oninput=draw;input.onfocus=draw;input.onblur=close;
    input.onkeydown=event=>{
        if(event.key==='Escape'){close();return;}
        if(event.key==='Tab'){close();return;}
        if(event.key==='ArrowDown'||event.key==='ArrowUp'){
            if(list.hidden)draw();if(!matches.length)return;
            event.preventDefault();selected=event.key==='ArrowDown'?Math.min(selected+1,matches.length-1):(selected<0?matches.length-1:Math.max(0,selected-1));mark();
        }else if(event.key==='Enter'&&!list.hidden&&selected>=0){event.preventDefault();choose(selected);}
    };
    close();
}

async function cargarSolicitud() {
    const carga = iniciarCargaVistaAlumno("solicitud");
    try {
    mostrandoSolicitudHistoricaAlumno = false;
    configurarContextoDocumentoAlumno('solicitud');

    await window.BorradoresAlumno?.antesLectura('solicitud');
    const referencia = referenciasDocumentosAlumno.get('solicitud');
    const response = await fetch(urlDocumentoAlumno("/api/tramites", referencia), {
        method: "GET",
        credentials: "include"
    });

    if (!response.ok) throw new Error(await mensajeRespuestaAlumno(response, "No se pudo cargar la solicitud."));
    const data = await response.json();
    validarReferenciaDocumentoAlumno(data, referencia, 'solicitud');
    if (!carga.vigente()) return;
    limpiarErroresSolicitudAlumno();
    document.getElementById("solicitud").dataset.documentReadonly = String(Boolean(data.esSoloLectura));
    document.getElementById('solicitud')._draftSource = data;
    window.ServicioUI?.documento("solicitud", data);

    const btnRegresarSolicitud = document.querySelector("#solicitud .acciones .cancel");
    if (btnRegresarSolicitud) {
        btnRegresarSolicitud.textContent = "Cancelar";
        btnRegresarSolicitud.setAttribute("data-target", "expediente");
    }

    const dataList = document.getElementById("lista-dependencias");
    let dependencias = [];
    if (dataList && data.dependenciasExistentes) {
        dependencias = data.dependenciasExistentes;
        dataList.innerHTML = "";
    }

    const depInput = document.getElementById("dependencia");
    if (depInput) configurarDependenciasAlumno(depInput, dependencias);

    document.getElementById("nombre_completo").value = formatearNombreVisible(data.nombreCompleto);
    document.getElementById("sexo").value = data.solicitud?.sexo ?? "";
    document.getElementById("telefono").value = data.solicitud?.telefono ?? "";
    document.getElementById("domicilio").value = data.solicitud?.domicilio ?? "";

    document.getElementById("num_control").value = data.numeroControl ?? "";
    document.getElementById("correo").value = data.correo ?? "";

    const carreraSelect = document.getElementById("carrera");
    carreraSelect.innerHTML = '<option value="" selected disabled hidden>Carrera</option>';
    if (data.carreras) {
        data.carreras.forEach(c => {
            const option = document.createElement("option");
            option.value = c.id;
            option.textContent = c.nombre;
            carreraSelect.appendChild(option);
        });
    }

    const tipoProgramaSelect = document.getElementById("tipo_programa");
    if (tipoProgramaSelect) {
        tipoProgramaSelect.innerHTML = '<option value="" selected disabled hidden>--</option>';
        if (data.tiposPrograma) {
            data.tiposPrograma.forEach(tp => {
                const option = document.createElement("option");
                option.value = tp;
                option.textContent = tp;
                tipoProgramaSelect.appendChild(option);
            });
        }
    }

    document.getElementById("carrera").value = data.idCarrera ?? "";

    document.getElementById("periodo").value = data.solicitud?.periodo ?? "";
    document.getElementById("semestre").value = data.solicitud?.semestre ?? "";

    document.getElementById("dependencia").value = data.solicitud?.dependencia ?? "";
    document.getElementById("titular").value = data.solicitud?.titularDependencia ?? "";

    const puestoInput = document.getElementById("puesto");
    if(puestoInput) puestoInput.value = data.solicitud?.puestoTitularDependencia ?? "";

    const modalidadInput = document.getElementById("modalidad");
    if(modalidadInput) modalidadInput.value = data.solicitud?.externo ? "Externo" : "Interno";

    document.getElementById("lugar").value = data.solicitud?.lugarDireccion ?? "";
    document.getElementById("programa").value = data.solicitud?.nombrePrograma ?? "";
    document.getElementById("programa_actividades").value = data.solicitud?.programaActividades ?? "";
    if (document.getElementById("tipo_programa")) {
        document.getElementById("tipo_programa").value = data.solicitud?.tipoPrograma ?? "";
    }
    document.getElementById("fecha_inicio").value = data.solicitud?.fechaInicioPrograma?.substring(0, 10) ?? "";
    document.getElementById("fecha_terminacion").value = data.solicitud?.fechaFinPrograma?.substring(0, 10) ?? "";

    const txtObservaciones = document.getElementById("observaciones");
    if (txtObservaciones) {
        const lblObservaciones = document.querySelector('label[for="observaciones"]');
        if (data.solicitud?.observaciones) {
            txtObservaciones.value = data.solicitud.observaciones;
            txtObservaciones.style.display = "";
            if (lblObservaciones) lblObservaciones.style.display = "";
        } else {
            txtObservaciones.value = "";
            txtObservaciones.style.display = "none";
            if (lblObservaciones) lblObservaciones.style.display = "none";
        }
    }

    const formInputs = document.querySelectorAll("#solicitud form input:not([readonly]), #solicitud form select, #solicitud form textarea:not([readonly])");
    if (data.esSoloLectura) {
        formInputs.forEach(input => input.disabled = true);
        if (document.getElementById("btnGuardar")) document.getElementById("btnGuardar").style.display = "none";
        const btnSubmit = document.querySelector("#solicitud form button[type='submit']");
        if(btnSubmit) btnSubmit.style.display = "none";
    } else {
        formInputs.forEach(input => input.disabled = false);
        if (document.getElementById("btnGuardar")) document.getElementById("btnGuardar").style.display = "";
        const btnSubmit = document.querySelector("#solicitud form button[type='submit']");
        if(btnSubmit) btnSubmit.style.display = "";
    }
    // Estos valores proceden de la identidad del alumno y no se actualizan con la solicitud.
    ['nombre_completo','num_control','correo'].forEach(id => {
        const input = document.getElementById(id);
        input.readOnly = true;
        input.disabled = false;
    });
    // Los campos capturables recuperan su aspecto editable al volver de solo lectura.
    document.querySelectorAll('#solicitud .field').forEach(field => {
        const control = field.querySelector('input,select,textarea');
        if (!control || control.disabled || control.readOnly) return;
        control.hidden = false;
        field.classList.remove('request-read-field');
    });
    carga.terminar();
    } catch (error) { carga.terminar(error.message || 'No se pudo cargar la solicitud.'); }
}

//--------------------Carga de cartas----------------------

let resolverConfirmacionEnvioArchivoAlumno = null;
let focoPrevioConfirmacionAlumno = null;
let vistaPreviaArchivoAlumnoUrl = null;

function establecerFuentePdfAlumno(iframe, source) {
    if (!iframe) return;
    if (iframe.dataset.pdfSource !== source) iframe.dataset.pdfSource=source;
    iframe.removeAttribute('src');
}

function mostrarVistaPreviaArchivoAlumno(file, iframeId) {
    const iframe = document.getElementById(iframeId);
    if (!iframe) return;

    if (vistaPreviaArchivoAlumnoUrl) {
        URL.revokeObjectURL(vistaPreviaArchivoAlumnoUrl);
        vistaPreviaArchivoAlumnoUrl = null;
    }

    if (!file) {
        establecerFuentePdfAlumno(iframe, "/html/Waiting.html");
        return;
    }

    vistaPreviaArchivoAlumnoUrl = URL.createObjectURL(file);
    establecerFuentePdfAlumno(iframe, vistaPreviaArchivoAlumnoUrl);
}

function limpiarVistaPreviaArchivoAlumno(iframeId) {
    mostrarVistaPreviaArchivoAlumno(null, iframeId);
}

function confirmarEnvioArchivoAlumno(nombreDocumento) {
    const modal = document.getElementById("modalConfirmarEnvioArchivo");

    if (!modal) return Promise.resolve(true);

    if (resolverConfirmacionEnvioArchivoAlumno) {
        resolverConfirmacionEnvioArchivoAlumno(false);
    }

    focoPrevioConfirmacionAlumno = document.activeElement;
    modal.classList.remove("invisible");
    document.getElementById('btnCancelarEnvioArchivo').focus();

    return new Promise(resolve => {
        resolverConfirmacionEnvioArchivoAlumno = resolve;
    });
}

function resolverEnvioArchivoAlumno(confirmado) {
    document.getElementById("modalConfirmarEnvioArchivo")?.classList.add("invisible");

    const resolver = resolverConfirmacionEnvioArchivoAlumno;
    resolverConfirmacionEnvioArchivoAlumno = null;
    if (focoPrevioConfirmacionAlumno?.isConnected) focoPrevioConfirmacionAlumno.focus();
    focoPrevioConfirmacionAlumno = null;
    if (resolver) resolver(confirmado);
}

document.addEventListener('keydown', event => {
    const modal = document.getElementById('modalConfirmarEnvioArchivo');
    if (!modal || modal.classList.contains('invisible')) return;
    if (event.key === 'Escape') {event.preventDefault();resolverEnvioArchivoAlumno(false);}
    if (event.key === 'Tab') {
        const first=document.getElementById('btnCancelarEnvioArchivo'),last=document.getElementById('btnConfirmarEnvioArchivo');
        if (event.shiftKey && document.activeElement === first) {event.preventDefault();last.focus();}
        else if (!event.shiftKey && document.activeElement === last) {event.preventDefault();first.focus();}
    }
});

function limpiarSeleccionCartaAlumno(inputId, errorId, iframeId) {
    const fileInput = document.getElementById(inputId);
    const errorDiv = document.getElementById(errorId);

    if (fileInput) fileInput.value = "";
    if (errorDiv) errorDiv.innerHTML = "";
    if (iframeId) limpiarVistaPreviaArchivoAlumno(iframeId);
}

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("btnConfirmarEnvioArchivo")?.addEventListener("click", () => {
        resolverEnvioArchivoAlumno(true);
    });

    document.getElementById("btnCancelarEnvioArchivo")?.addEventListener("click", () => {
        resolverEnvioArchivoAlumno(false);
    });

    [
        ["formCartaPresentacion", "carta_presentacion_firmada", "cartaPresentacionErrors", "iframeCartaPresentacion"],
        ["formCartaCompromiso", "carta_compromiso_firmada", "cartaCompromisoErrors", "iframeCartaCompromiso"],
        ["formCartaTerminacion", "carta_terminacion_firmada", "cartaTerminacionErrors", "iframeCartaTerminacion"]
    ].forEach(([formId, inputId, errorId, iframeId]) => {
        const btnCancelar = document.querySelector(`#${formId} .acciones .cancel`);
        btnCancelar?.addEventListener("click", () => {
            limpiarSeleccionCartaAlumno(inputId, errorId, iframeId);
        });
    });

    [
        ["carta_presentacion_firmada", "iframeCartaPresentacion"],
        ["carta_compromiso_firmada", "iframeCartaCompromiso"],
        ["carta_terminacion_firmada", "iframeCartaTerminacion"],
        ["reporte_firmado", "iframeReporteBimestral"]
    ].forEach(([inputId, iframeId]) => {
        document.getElementById(inputId)?.addEventListener("change", function () {
            mostrarVistaPreviaArchivoAlumno(this.files?.[0] ?? null, iframeId);
        });
    });
});

//--------------------Carta de presentacion----------------------

document.addEventListener("DOMContentLoaded", () => {
    const formCartaPresentacion = document.getElementById("formCartaPresentacion");
    if (formCartaPresentacion) {
        formCartaPresentacion.addEventListener("submit", async function(e) {
            e.preventDefault();

            const fileInput = document.getElementById("carta_presentacion_firmada");
            const errorDiv = document.getElementById("cartaPresentacionErrors");
            if (!fileInput.files || fileInput.files.length === 0) {
                errorDiv.textContent = "Por favor selecciona un archivo PDF antes de cargar.";
                return;
            }

            const file = fileInput.files[0];
            // Verificar si el archivo pesa más de 10 MB
            if (file.size > 10 * 1024 * 1024) {
                errorDiv.textContent = "El archivo excede el tamaño máximo permitido de 10 MB.";
                return;
            }

            if (!await confirmarEnvioArchivoAlumno("Carta de presentación")) return;

            const formData = new FormData();
            formData.append("Archivo", file);

            try {
                const res = await fetch("/api/alumno/CartaPresentacion/subir", {
                    method: "POST",
                    body: formData,
                    credentials: "include"
                });

                if (res.ok) {
                    fileInput.value = "";
                    window.mostrarAviso("Carta subida con éxito");
                    CambiarVista('expediente');
                } else {
                    const errText = await res.text();
                    document.getElementById("cartaPresentacionErrors").textContent = errText;
                }
            } catch(e) {
                console.error(e);
                document.getElementById("cartaPresentacionErrors").textContent = "Error de red al subir la carta.";
            }
        });
    }
});

async function cargarCartaAlumno(tipo, slug, documentoHistorico = null) {
    const id = 'carta_' + slug;
    configurarContextoDocumentoAlumno(id, Boolean(documentoHistorico));
    const carga = iniciarCargaVistaAlumno(id);
    const iframe = document.getElementById('iframeCarta' + tipo);
    const form = document.getElementById('formCarta' + tipo);
    const submit = form.querySelector('button[type="submit"]');
    const input = document.getElementById(id + '_firmada');
    const errors = document.getElementById('carta' + tipo + 'Errors');
    limpiarSeleccionCartaAlumno(id + '_firmada', errors.id, iframe.id);
    input.disabled = true;
    if (submit) submit.style.display = 'none';
    try {
        const referencia = documentoHistorico ? null : referenciasDocumentosAlumno.get(id);
        const response = documentoHistorico ? null : await fetch(urlDocumentoAlumno('/api/alumno/Carta' + tipo, referencia), {credentials:'include',cache:'no-store'});
        if (!carga.vigente()) return;
        if (response && !response.ok && (response.status !== 404 || referencia))
            throw new Error(await mensajeRespuestaAlumno(response, 'No se pudo cargar la carta.'));
        const data = documentoHistorico || (response.ok ? await response.json() : {idEstado:7});
        if (!carga.vigente()) return;
        validarReferenciaDocumentoAlumno(data, referencia, id);
        if (tipo === 'Compromiso') {
            const generarPdf = form.querySelector('a[href*="/CartaCompromiso/generar"]');
            if (generarPdf) {
                const tramite = Number(data.idTramite);
                generarPdf.href = '/api/alumno/CartaCompromiso/generar'
                    + (Number.isInteger(tramite) && tramite > 0 ? '?idTramite=' + tramite : '');
            }
        }
        window.ServicioUI?.documento(id, data);
        const readonly = Boolean(data.esSoloLectura) || [1,6].includes(Number(data.idEstado));
        input.disabled = readonly;
        if (submit) submit.style.display = readonly ? 'none' : '';
        // La observación se presenta en el desplegable común, no duplicada en rojo.
        errors.textContent = '';
        if (data.idTramite) {
            const url = '/Carta' + tipo + '/' + data.idTramite + '.pdf?t=' + Date.now();
            try {
                const head = await fetch(url, {method:'HEAD'});
                if (!carga.vigente()) return;
                establecerFuentePdfAlumno(iframe, head.ok ? url : '/html/Waiting.html');
            } catch { if (carga.vigente()) establecerFuentePdfAlumno(iframe, '/html/Waiting.html'); }
        }
        carga.terminar();
    } catch (error) {
        if (!carga.vigente()) return;
        input.disabled = true;
        if (submit) submit.style.display = 'none';
        carga.terminar(error.message || 'No se pudo cargar la carta.');
    }
}

async function cargarCartaPresentacion() {
    return cargarCartaAlumno('Presentacion', 'presentacion');
}

//--------------------Carta compromiso----------------------

document.addEventListener("DOMContentLoaded", () => {
    const formCartaCompromiso = document.getElementById("formCartaCompromiso");
    if (formCartaCompromiso) {
        formCartaCompromiso.addEventListener("submit", async function(e) {
            e.preventDefault();

            const fileInput = document.getElementById("carta_compromiso_firmada");
            const errorDiv = document.getElementById("cartaCompromisoErrors");
            if (!fileInput.files || fileInput.files.length === 0) {
                errorDiv.textContent = "Por favor selecciona un archivo PDF antes de cargar.";
                return;
            }

           const file = fileInput.files[0];
            // Verificar si el archivo pesa más de 10 MB
            if (file.size > 10 * 1024 * 1024) {
                errorDiv.textContent = "El archivo excede el tamaño máximo permitido de 10 MB.";
                return;
            }

            if (!await confirmarEnvioArchivoAlumno("Carta compromiso")) return;

            const formData = new FormData();
            formData.append("Archivo", file);

            try {
                const res = await fetch("/api/alumno/CartaCompromiso/subir", {
                    method: "POST",
                    body: formData,
                    credentials: "include"
                });

                if (res.ok) {
                    fileInput.value = "";
                    window.mostrarAviso("Carta subida con éxito");
                    CambiarVista('expediente');
                } else {
                    const errText = await res.text();
                    document.getElementById("cartaCompromisoErrors").textContent = errText;
                }
            } catch(e) {
                console.error(e);
                document.getElementById("cartaCompromisoErrors").textContent = "Error de red al subir la carta.";
            }
        });
    }
});

async function cargarCartaCompromiso() {
    return cargarCartaAlumno('Compromiso', 'compromiso');
}

//--------------------Carta de terminacion----------------------

document.addEventListener("DOMContentLoaded", () => {
    const formCartaTerminacion = document.getElementById("formCartaTerminacion");
    if (formCartaTerminacion) {
        formCartaTerminacion.addEventListener("submit", async function(e) {
            e.preventDefault();

            const fileInput = document.getElementById("carta_terminacion_firmada");
            const errorDiv = document.getElementById("cartaTerminacionErrors");
            if (!fileInput.files || fileInput.files.length === 0) {
                errorDiv.textContent = "Por favor selecciona un archivo PDF antes de cargar.";
                return;
            }

            const file = fileInput.files[0];
            if (file.size > 10 * 1024 * 1024) {
                errorDiv.textContent = "El archivo excede el tamaño máximo permitido de 10 MB.";
                return;
            }

            if (!await confirmarEnvioArchivoAlumno("Carta de terminación")) return;

            const formData = new FormData();
            formData.append("Archivo", file);

            try {
                const res = await fetch("/api/alumno/CartaTerminacion/subir", {
                    method: "POST",
                    body: formData,
                    credentials: "include"
                });

                if (res.ok) {
                    fileInput.value = "";
                    window.mostrarAviso("Carta subida con éxito");
                    CambiarVista('expediente');
                } else {
                    const errText = await res.text();
                    errorDiv.textContent = errText;
                }
            } catch(e) {
                console.error(e);
                errorDiv.textContent = "Error de red al subir la carta.";
            }
        });
    }
});

async function cargarCartaTerminacion() {
    return cargarCartaAlumno('Terminacion', 'terminacion');
}

//--------------------Reporte bimestral----------------------
let numeroReporteActual = null;
let reporteBimestralBloqueado = false;

function mostrarGeneracionReporteBimestral(mostrar) {
    [
        "separadorGenerarReportePdfInicio",
        "seccionGenerarReportePdf",
        "separadorGenerarReportePdfFin"
    ].forEach(id => {
        const elemento = document.getElementById(id);
        if (elemento) elemento.style.display = mostrar ? "" : "none";
    });
}

async function cargarReporteBimestral(numeroReporte, idTramiteHistorico = null, idReporteHistorico = null) {
    configurarContextoDocumentoAlumno('reporte_bimestral', Boolean(idTramiteHistorico));
    const carga = iniciarCargaVistaAlumno("reporte_bimestral");
    document.querySelector("#reporte_bimestral .section-tab")?.click();
    prepararOpcionesEvaluacionReporte();
    limpiarFormularioReporteBimestral();
    mostrarGeneracionReporteBimestral(false);

    const numeroReporteValido = Number.parseInt(numeroReporte, 10);
    if (!Number.isInteger(numeroReporteValido) || numeroReporteValido <= 0) {
        carga.terminar();
        window.CambiarVista?.('expediente');
        return;
    }

    numeroReporteActual = numeroReporteValido;
    document.getElementById("no_reporte").value = numeroReporteValido;

    try {
        await window.BorradoresAlumno?.antesLectura('reporte_bimestral');
        const idReporteSolicitado = Number(idReporteHistorico || (!idTramiteHistorico ? referenciasReportesAlumno.get(numeroReporteValido) : null));
        if (idTramiteHistorico && !(Number.isInteger(idReporteSolicitado) && idReporteSolicitado > 0))
            throw new Error('Reporte no encontrado.');
        const endpoint = idReporteSolicitado > 0
            ? `/api/ReporteBimestral/por-id/${idReporteSolicitado}`
            : `/api/ReporteBimestral/${numeroReporteValido}`;
        const res = await fetch(endpoint, { credentials: "include", cache:'no-store' });
        if (!carga.vigente()) return;
        if(res.ok) {
            const data = await res.json();
            if (!carga.vigente()) return;
            if ((idReporteSolicitado > 0 && Number(data.id) !== idReporteSolicitado)
                || Number(data.numeroReporte) !== numeroReporteValido
                || (idTramiteHistorico && Number(data.idTramite) !== Number(idTramiteHistorico)))
                throw new Error('Reporte no encontrado en el trámite seleccionado.');
    if (!idTramiteHistorico) validarReferenciaDocumentoAlumno(data, referenciasDocumentosAlumno.get('reporte_bimestral:'+numeroReporteValido), 'reporte_bimestral');
    document.getElementById('reporte_bimestral')._draftSource = data;
    window.ServicioUI?.documento("reporte_bimestral", data);
            document.getElementById("inicio_periodo").value = data.fechaInicioPeriodo || "";
            document.getElementById("fin_periodo").value = data.fechaFinPeriodo || "";
            document.getElementById("horas").value = data.horasReportadas || "";

            // Evaluaciones Cuantitativas
            if(data.evaluaciones?.cuantitativa?.puntuaciones) {
                const punt = data.evaluaciones.cuantitativa.puntuaciones;
                setSelectValue("evaluacion_actividades_1", punt["EvaluacionActividades1"]);
                setSelectValue("evaluacion_actividades_2", punt["EvaluacionActividades2"]);
                setSelectValue("evaluacion_actividades_3", punt["EvaluacionActividades3"]);
                setSelectValue("evaluacion_actividades_4", punt["EvaluacionActividades4"]);
                setSelectValue("evaluacion_actividades_5", punt["EvaluacionActividades5"]);
                setSelectValue("evaluacion_actividades_6", punt["EvaluacionActividades6"]);
                setSelectValue("evaluacion_actividades_7", punt["EvaluacionActividades7"]);
                setSelectValue("evaluacion_actividades_8", punt["EvaluacionActividades8"]);
                setSelectValue("autoevaluacion_1", punt["Autoevaluacion1"]);
                setSelectValue("autoevaluacion_2", punt["Autoevaluacion2"]);
                setSelectValue("autoevaluacion_3", punt["Autoevaluacion3"]);
                setSelectValue("autoevaluacion_4", punt["Autoevaluacion4"]);
                setSelectValue("autoevaluacion_5", punt["Autoevaluacion5"]);
                setSelectValue("autoevaluacion_6", punt["Autoevaluacion6"]);
                setSelectValue("autoevaluacion_7", punt["Autoevaluacion7"]);
            }

            // Evaluaciones Cualitativas
            if(data.evaluaciones?.cualitativa?.respuestas) {
                const resp = data.evaluaciones.cualitativa.respuestas;
                document.getElementById("descripcion_act").value = resp["Descripción de actividades"] || "";
                document.getElementById("evaluacion_actividades_observaciones").value = resp["Observaciones evaluacion actividades"] || "";
                document.getElementById("autoevaluacion_observaciones").value = resp["Observaciones autoevaluacion"] || "";
                document.getElementById("nombre_evaluador").value = resp["Nombre del evaluador"] || "";
                document.getElementById("cargo_evaluador").value = resp["Cargo del evaluador"] || "";
                document.getElementById("fecha_evaluacion").value = resp["Fecha de evaluación"] || "";
            }

            const btnGuardar = document.getElementById("btnGuardarReporte");
            const btnEnviar = document.getElementById("btnEnviarReporteBimestral");
            const btnGenerarPdf = document.getElementById("btnGenerarReportePdf");
            const fileInput = document.getElementById("reporte_firmado");

            btnGenerarPdf.href = `/api/ReporteBimestral/${numeroReporteValido}/generar`;

            reporteBimestralBloqueado = Boolean(idTramiteHistorico) || data.esSoloLectura || data.idEstado === 1 || data.idEstado === 6;
            establecerReporteBimestralReadonly(reporteBimestralBloqueado);
            mostrarGeneracionReporteBimestral(!reporteBimestralBloqueado);

            if(reporteBimestralBloqueado) {
                if(btnGuardar) btnGuardar.style.display = "none";
                if(btnEnviar) btnEnviar.style.display = "none";
                if(btnGenerarPdf) btnGenerarPdf.style.display = "none";
                if(fileInput) fileInput.disabled = true;
            } else {
                if(btnGuardar) btnGuardar.style.display = "";
                if(btnEnviar) btnEnviar.style.display = "";
                if(btnGenerarPdf) btnGenerarPdf.style.display = "";
                if(fileInput) fileInput.disabled = false;
            }

            // TODO load iframe logic with URL base on PDF if needed here
            const iframe = document.getElementById("iframeReporteBimestral");
            const url = `/ReporteBimestral/${data.idTramite}/${numeroReporteValido}.pdf?t=${new Date().getTime()}`;
            try {
                const headRes = await fetch(url, { method: "HEAD" });
                if (!carga.vigente()) return;
                if (!carga.vigente()) return;
                if (headRes.ok) {
                    establecerFuentePdfAlumno(iframe, url);
                } else {
                    establecerFuentePdfAlumno(iframe, "/html/Waiting.html");
                }
            } catch(e) {
                if (!carga.vigente()) return;
                establecerFuentePdfAlumno(iframe, "/html/Waiting.html");
            }

        } else {
            if (res.status === 404 && !idTramiteHistorico && !(idReporteSolicitado > 0)) {
                window.ServicioUI?.documento("reporte_bimestral", {idEstado:7});
                mostrarGeneracionReporteBimestral(true);
            } else { throw new Error(await mensajeRespuestaAlumno(res, 'No se pudo cargar el reporte.')); }
        }
    carga.terminar();
    } catch(err) {
        if (!carga.vigente()) return;
        establecerReporteBimestralReadonly(true);
        carga.terminar(err.message || "No se pudo cargar el reporte.");
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const btnGuardarReporte = document.getElementById("btnGuardarReporte");
    if (btnGuardarReporte) {
        btnGuardarReporte.addEventListener("click", () => {
            if (reporteBimestralBloqueado) return;
            guardarReporteBimestral(7);
        }); // Borrador
    }

    const formSubirReporte = document.getElementById("formSubirReporteBimestral");
    if(formSubirReporte) {
        formSubirReporte.addEventListener("submit", async function(e) {
            e.preventDefault();
            if (reporteBimestralBloqueado) return;

            const fileInput = document.getElementById("reporte_firmado");
            const errorDiv = document.getElementById("erroresReporteBimestral");

            errorDiv.textContent = "";

            if (!validarFormularioReporteParaPdf()) return;

            if (!fileInput.files || fileInput.files.length === 0) {
                errorDiv.textContent = "Por favor selecciona el PDF firmado y sellado.";
                return;
            }

            const file = fileInput.files[0];
            if (file.size > 10 * 1024 * 1024) {
                errorDiv.textContent = "El archivo excede el tamaño máximo permitido de 10 MB.";
                return;
            }

            if (!await confirmarEnvioArchivoAlumno("Reporte bimestral " + numeroReporteActual)) return;

            if (!await window.BorradoresAlumno?.antesAccion('reporte_bimestral')) return;
            const subido = await subirPdfReporteBimestral(file);
            if (!subido) return;

            window.mostrarAviso("Reporte enviado con éxito.");
            CambiarVista('expediente');
        });
    }

    const btnGenerarReportePdf = document.getElementById("btnGenerarReportePdf");
    if (btnGenerarReportePdf) {
        btnGenerarReportePdf.addEventListener("click", async function(e) {
            e.preventDefault();
            if (reporteBimestralBloqueado) return;

            if (!validarFormularioReporteParaPdf()) return;

            if (!await window.BorradoresAlumno?.antesAccion('reporte_bimestral')) return;
            try {
                const datos={...datosReporteAlumno(7),...window.BorradoresAlumno?.referencia('reporte_bimestral')};
                const response=await fetch(`/api/ReporteBimestral/${numeroReporteActual}/generar`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(datos)});
                if(!response.ok){await mostrarErrorBackendReporteAlumno(response,'No se pudo generar el PDF.');return;}
                window.descargarBlobPdf(await response.blob(),`Reporte_bimestral_${numeroReporteActual}.pdf`);
            } catch(error) { window.ServicioUI?.notify(error.message); }
        });
    }
});

async function mostrarErrorBackendReporteAlumno(response, fallback) {
    const raw=await response.text();
    let data;try{data=JSON.parse(raw);}catch{data=raw;}
    let errors;
    if(typeof data==='string')errors=[{mensaje:data}];
    else if(Array.isArray(data?.errores))errors=data.errores.map(mensaje=>({mensaje}));
    else if(data?.errors)errors=Object.entries(data.errors).flatMap(([campo,values])=>(Array.isArray(values)?values:[values]).map(mensaje=>({campo,mensaje})));
    else errors=[{mensaje:data?.message||data?.mensaje||fallback}];
    const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
    const fields=[['horasreportadas','horas'],['fechainicioperiodo','inicio_periodo'],['fechadeinicio','inicio_periodo'],['fechafinperiodo','fin_periodo'],['fechadefin','fin_periodo'],['descripciondeactividades','descripcion_act'],['nombreevaluador','nombre_evaluador'],['nombredelevaluador','nombre_evaluador'],['cargoevaluador','cargo_evaluador'],['cargodelevaluador','cargo_evaluador'],['fechaevaluacion','fecha_evaluacion'],['fechadeevaluacion','fecha_evaluacion']];
    const mapped=[],other=[];
    errors.forEach(error=>{
        const key=normalize((error.campo||'')+' '+error.mensaje);
        const ids=new Set(fields.filter(([term])=>key.includes(term)).map(([,id])=>id));
        const rating=key.match(/(evaluacionactividades|autoevaluacion)([1-8])/);
        if(rating)ids.add((rating[1]==='autoevaluacion'?'autoevaluacion_':'evaluacion_actividades_')+rating[2]);
        const editable=[...ids].filter(id=>{const control=document.getElementById(id);return control&&!control.disabled&&!control.readOnly;});
        if(editable.length)editable.forEach(id=>mapped.push({id,mensaje:error.mensaje}));else other.push(error.mensaje||fallback);
    });
    const fileErrors=document.getElementById('erroresReporteBimestral');
    if(fileErrors)fileErrors.replaceChildren();
    if(mapped.length)mostrarErroresReporteAlumno(mapped);
    if(fileErrors&&other.length){fileErrors.textContent=other.join(' ');}
}

async function guardarReporteBimestral(estado, mostrarAlerta = true) {
    if (!await window.BorradoresAlumno?.antesAccion('reporte_bimestral')) return false;
    try {
        const dto = {...datosReporteAlumno(estado), ...window.BorradoresAlumno?.referencia('reporte_bimestral')};

        const res = await fetch("/api/ReporteBimestral", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(dto),
            credentials: "include"
        });

        const errorDiv = document.getElementById("erroresReporteBimestral");
        if (errorDiv) errorDiv.innerHTML = "";

        if(!res.ok) {
            await mostrarErrorBackendReporteAlumno(res, 'No se pudo guardar el reporte.');
            return false;
        }

        await window.BorradoresAlumno?.accionGuardada('reporte_bimestral', false);

        if(estado === 7 && mostrarAlerta) {
            window.mostrarAviso("Borrador guardado exitosamente");
            CambiarVista('expediente');
        }

        return true;
    } catch(err) {
        console.error(err);
        return false;
    }
}

async function subirPdfReporteBimestral(file) {
    const errorDiv = document.getElementById("erroresReporteBimestral");
    if (errorDiv) errorDiv.innerHTML = "";

    const formData = new FormData();
    formData.append("Archivo", file);
    formData.append("Datos", JSON.stringify({...datosReporteAlumno(7),...window.BorradoresAlumno?.referencia('reporte_bimestral')}));

    try {
        const res = await fetch(`/api/ReporteBimestral/${numeroReporteActual}/subir`, {
            method: "POST",
            body: formData,
            credentials: "include"
        });

        if (!res.ok) {
            await mostrarErrorBackendReporteAlumno(res, 'No se pudo subir el reporte firmado.');
            return false;
        }

        document.getElementById('reporte_firmado').value = '';
        await window.BorradoresAlumno?.accionGuardada('reporte_bimestral', true);
        return true;
    } catch (err) {
        console.error(err);
        if (errorDiv) errorDiv.textContent = "Error de red al subir el reporte firmado.";
        return false;
    }
}

function prepararOpcionesEvaluacionReporte() {
    document.querySelectorAll('#reporte_bimestral select[id^="evaluacion_"], #reporte_bimestral select[id^="autoevaluacion_"]').forEach(select => {
        Array.from(select.options).forEach(option => {
            const texto = option.textContent.trim().toLowerCase();

            if (texto === 'insuficiente') option.value = '0';
            if (texto === 'suficiente') option.value = '1';
            if (texto === 'bueno') option.value = '2';
            if (texto === 'notable') option.value = '3';
            if (texto === 'excelente') option.value = '4';
        });
    });
}

function obtenerPuntuacion(id) {
    const valor = document.getElementById(id)?.value;
    return valor === '' || valor === undefined ? undefined : parseInt(valor);
}

function setSelectValue(id, valor) {
    if (valor === undefined || valor === null) return;

    const select = document.getElementById(id);
    if (select) select.value = valor.toString();
}

function establecerReporteBimestralReadonly(bloqueado) {
    reporteBimestralBloqueado = bloqueado;

    document.querySelectorAll('#reporte_bimestral form.contenedor input, #reporte_bimestral form.contenedor select, #reporte_bimestral form.contenedor textarea')
        .forEach(campo => {
            if (campo.id === 'no_reporte') {
                campo.readOnly = true;
                campo.disabled = false;
                return;
            }

            if (campo.tagName === 'SELECT' || campo.type === 'file') {
                campo.disabled = bloqueado;
            } else {
                campo.readOnly = bloqueado;
                campo.disabled = false;
            }
        });
}

function limpiarFormularioReporteBimestral() {
    limpiarErroresReporteAlumno();
    establecerReporteBimestralReadonly(false);

    const form = document.querySelector('#reporte_bimestral form.contenedor');
    if (form) form.reset();

    const formSubir = document.getElementById('formSubirReporteBimestral');
    if (formSubir) formSubir.reset();

    const errores = document.getElementById('erroresReporteBimestral');
    if (errores) errores.innerHTML = '';

    limpiarVistaPreviaArchivoAlumno('iframeReporteBimestral');

    const btnGuardar = document.getElementById('btnGuardarReporte');
    const btnEnviar = document.getElementById('btnEnviarReporteBimestral');
    const btnGenerarPdf = document.getElementById('btnGenerarReportePdf');
    const fileInput = document.getElementById('reporte_firmado');

    if (btnGuardar) btnGuardar.style.display = '';
    if (btnEnviar) btnEnviar.style.display = '';
    if (btnGenerarPdf) btnGenerarPdf.style.display = '';
    if (fileInput) fileInput.disabled = false;
}

function limpiarErroresReporteAlumno() {
    const section=document.getElementById('reporte_bimestral');
    section.querySelectorAll('.student-report-field-error').forEach(error=>error.remove());
    section.querySelectorAll('[data-report-error]').forEach(control=>{
        const remaining=(control.getAttribute('aria-describedby')||'').split(' ').filter(id=>id&&id!==control.dataset.reportError);
        if(remaining.length)control.setAttribute('aria-describedby',remaining.join(' '));else control.removeAttribute('aria-describedby');
        control.removeAttribute('aria-invalid');delete control.dataset.reportError;
    });
    section.querySelectorAll('.section-tab.has-errors').forEach(tab=>{tab.classList.remove('has-errors');tab.removeAttribute('aria-label');});
}
function limpiarErrorCampoReporteAlumno(control) {
    if(!control?.dataset?.reportError || !control.validity.valid)return;
    const section=document.getElementById('reporte_bimestral'),id=control.dataset.reportError;
    document.getElementById(id)?.remove();
    const remaining=(control.getAttribute('aria-describedby')||'').split(' ').filter(value=>value&&value!==id);
    if(remaining.length)control.setAttribute('aria-describedby',remaining.join(' '));else control.removeAttribute('aria-describedby');
    control.removeAttribute('aria-invalid');delete control.dataset.reportError;
    const panel=control.closest('[role=tabpanel]');
    if(panel&&!panel.querySelector('[data-report-error]')){
        const tab=section.querySelector('[aria-controls="'+panel.id+'"]');
        tab?.classList.remove('has-errors');tab?.removeAttribute('aria-label');
    }
}
function mostrarErroresReporteAlumno(errores) {
    limpiarErroresReporteAlumno();
    const section=document.getElementById('reporte_bimestral');
    let first=null;
    errores.forEach(error=>{
        const control=document.getElementById(error.id),field=control?.closest('.field');
        if(!field||control.disabled||control.readOnly)return;
        const message=document.createElement('p');message.className='student-report-field-error';message.id='reporte-error-'+control.id;message.textContent=control.classList.contains('ui-rating-select')?window.MensajesUI.crear('VAL-012'):window.MensajesUI.normalizar(error.mensaje);if(control.classList.contains('ui-rating-select'))message.classList.add('student-rating-error-sr');field.append(message);
        control.setAttribute('aria-invalid','true');control.dataset.reportError=message.id;
        control.setAttribute('aria-describedby',((control.getAttribute('aria-describedby')||'')+' '+message.id).trim());
        const panel=control.closest('[role=tabpanel]'),tab=section.querySelector('[aria-controls="'+panel?.id+'"]');
        if(tab){tab.classList.add('has-errors');tab.setAttribute('aria-label',tab.textContent+': contiene errores');}
        first ||= control;
    });
    if(first){
        const panel=first.closest('[role=tabpanel]');section.querySelector('[aria-controls="'+panel.id+'"]')?.click();
        const target=first.classList.contains('ui-rating-select')?first.closest('.field').querySelector('.ui-rating-options input:not(:disabled)'):first;
        requestAnimationFrame(()=>{target?.focus({preventScroll:true});first.closest('.field').scrollIntoView({block:'center',behavior:'smooth'});});
    }
}
function validarFormularioReporteParaPdf() {
    const form=document.querySelector('#reporte_bimestral form.contenedor');
    const errores=document.getElementById('erroresReporteBimestral');
    if(errores)errores.replaceChildren();
    prepararOpcionesEvaluacionReporte();
    window.MensajesUI.formulario(form);
    const invalidos=form?[...form.elements].filter(control=>control.willValidate&&!control.validity.valid):[];
    mostrarErroresReporteAlumno(invalidos.map(control=>({id:control.id,mensaje:control.validationMessage})));
    return invalidos.length===0;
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
   const open=focusSelected=>{qa('.select-filter.menu-expanded').forEach(other=>{if(other!==wrap){other.classList.remove('menu-expanded');hide(q('.filter-options',other),true);q('.filter-trigger',other)?.setAttribute('aria-expanded','false')}});hide(options,false);wrap.classList.add('menu-expanded');trigger.setAttribute('aria-expanded','true');if(focusSelected)(qa('[role="option"]',options).find(option=>option.getAttribute('aria-selected')==='true')||q('[role="option"]',options))?.focus()};
   trigger.onclick=()=>options.hidden?open(false):close(false);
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
 const notify=text=>window.mostrarAviso(text);
 function navigate(id){if(typeof window.CambiarVista==='function')window.CambiarVista(id);else{qa('main>section').forEach(s=>s.hidden=s.id!==id);window.VistasSPA.guardar(id)}sync();}
 function validations(sectionId,data,target){if(!Array.isArray(data)){notify('No se pudo interpretar la lista de documentos.');return}const previous=records.get(sectionId);records.set(sectionId,{data,target,status:previous?.status||'enrevision',query:previous?.query||'',career:previous?.career||'',sort:previous?.sort||'oldest',limit:sectionId==='validacion_solicitud'&&innerWidth<1000?12:16});if(ready)validationView(sectionId)}
 function validationView(id){const section=document.getElementById(id),store=records.get(id);if(!section||!store)return;let toolbar=q('.ui-validation-toolbar',section);if(toolbar){toolbar.remove();toolbar=null;}if(!toolbar){toolbar=node('div','ui-validation-toolbar');toolbar.innerHTML='<div class="search"><input type="search" aria-label="Nombre o número de control" placeholder="Nombre o número de control"><button type="button" aria-label="Buscar">'+searchIcon+'</button></div><label class="select-filter"><span>Carrera:</span><select aria-label="Carrera"></select></label><label class="select-filter"><span>Ordenar:</span><select aria-label="Ordenar"><option value="oldest">Más antiguas primero</option><option value="newest">Más nuevas primero</option></select></label><div class="status-tabs"><button type="button" class="status-tab" data-status="enrevision"></button><button type="button" class="status-tab" data-status="rechazado"></button></div>';q('h2',section).after(toolbar);q('input',toolbar).oninput=e=>{store.query=e.target.value;store.limit=id==='validacion_solicitud'&&innerWidth<1000?12:16;draw()};q('.search button',toolbar).onclick=draw;const selects=qa('select',toolbar);selects[0].onchange=e=>{store.career=e.target.value;store.limit=id==='validacion_solicitud'&&innerWidth<1000?12:16;draw()};selects[1].onchange=e=>{store.sort=e.target.value;store.limit=id==='validacion_solicitud'&&innerWidth<1000?12:16;draw()};qa('[data-status]',toolbar).forEach(b=>b.onclick=()=>{store.status=b.dataset.status;store.limit=id==='validacion_solicitud'&&innerWidth<1000?12:16;draw()})}
 const career=q('select',toolbar);career.innerHTML='<option value="">Todas las carreras</option>'+[...new Set(store.data.map(r=>r.carrera).filter(Boolean))].sort().map(v=>'<option value="'+escape(v)+'">'+escape(v)+'</option>').join('');career.value=store.career;if(id==='validacion_solicitud'){toolbar.classList.add('toolbar');q('h2',section).textContent='Validación de solicitudes';const search=q('.search',toolbar);search.setAttribute('role','search');q('input',search).type='text';q('input',search).autocomplete='off';q('button',search).classList.add('icon-button');q('button',search).innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';updateSolicitudFilterLabels();}q('input',toolbar).value=store.query;qa('select',toolbar)[1].value=store.sort;draw();
 function draw(){const bodies=qa('tbody',section);qa('.status-tab',toolbar).forEach((b,i)=>{b.textContent=(i?'Rechazadas':'Pendientes')+' · '+store.data.filter(r=>norm(r.estado)===b.dataset.status).length;b.setAttribute('aria-pressed',String(store.status===b.dataset.status))});career.closest('label').classList.toggle('is-filtered',!!store.career);const items=store.data.filter(r=>norm(r.estado)===store.status&&(!store.query||norm(r.nombreCompleto+' '+r.numeroControl).includes(norm(store.query)))&&(!store.career||r.carrera===store.career)).sort((a,b)=>{const diff=(Date.parse(a.fechaEnvioUtc)||0)-(Date.parse(b.fechaEnvioUtc)||0);return store.sort==='newest'?-diff:diff});bodies.forEach((body,i)=>{const container=body.closest('.section-tabla');if(container)container.hidden=(i===0?'enrevision':'rechazado')!==store.status;const table=body.closest('table');q('colgroup',table)?.remove();q('thead',table).innerHTML='<tr><th scope="col">Alumno</th><th scope="col">No. de control</th><th scope="col">Carrera</th><th scope="col">'+(id==='validacion_solicitud'?'<span class="date-full">Fecha de envío</span><span class="date-short">Fecha</span>':'Fecha de envío')+'</th></tr>';const slice=items.slice(0,store.limit);if(id==='validacion_solicitud'){table.setAttribute('aria-label','Solicitudes '+(store.status==='enrevision'?'pendientes':'rechazadas'));container.classList.toggle('ui-solicitudes-empty',slice.length===0);let empty=q('.ui-request-empty',container);if(!empty){empty=node('p','empty ui-request-empty','No se encontraron solicitudes con estos criterios.');table.after(empty)}hide(empty,slice.length>0);}body.innerHTML=slice.length?(id==='validacion_solicitud'?slice.map(r=>solicitudListRow(r,store.target)).join(''):slice.map(r=>'<tr><td><button type="button" class="student-link" data-target="'+store.target+'" data-id="'+escape(r.id)+'" data-tramite="'+escape(r.idTramite)+'" data-estado="'+escape(r.estado)+'" data-motivo="'+escape(r.motivoRechazo||'')+'" data-nombre="'+escape(r.nombreCompleto)+'" data-control="'+escape(r.numeroControl)+'" data-carrera="'+escape(r.carrera)+'" data-fecha="'+escape(r.fechaEnvioUtc||'')+'" data-revision="'+escape(r.fechaRevisionUtc||'')+'">'+escape(r.nombreCompleto)+'</button><span class="mobile-control">'+escape(r.numeroControl)+'</span></td><td>'+escape(r.numeroControl)+'</td><td>'+escape(r.carrera)+'</td><td>'+escape(r.fechaEnvioUtc?stamp(r.fechaEnvioUtc).split(' · ')[0]:'—')+'</td></tr>').join('')):'<tr><td colspan="4">No se encontraron documentos con estos filtros.</td></tr>';let more=q('.ui-load-more',container);if(!more){more=node('div','load-row ui-load-more');table.parentElement.append(more)}more.innerHTML=slice.length<items.length?'<button type="button" class="load-button">Cargar más</button>':'';q('button',more)?.addEventListener('click',()=>{store.limit+=id==='validacion_solicitud'?8:16;draw()});});let count=q('.ui-count',section);if(!count){count=node('p','counter ui-count');section.append(count)}count.textContent=Math.min(items.length,store.limit)+' de '+items.length+(id==='validacion_solicitud'?' solicitudes '+(store.status==='enrevision'?'pendientes':'rechazadas'):' documentos cargados');enhanceTables(section);}
 }

 // Requests reuse the approved standalone markup, preserving the API IDs and SPA actions.
 function solicitudListRow(record,target){
  const date=record.fechaEnvioUtc?stamp(record.fechaEnvioUtc).split(' · ')[0]:'—';
  const attributes={'data-target':target,'data-id':record.id,'data-tramite':record.idTramite,'data-estado':record.estado,'data-motivo':record.motivoRechazo||'','data-nombre':record.nombreCompleto,'data-control':record.numeroControl,'data-carrera':record.carrera,'data-fecha':record.fechaEnvioUtc||'','data-revision':record.fechaRevisionUtc||''};
  return '<tr><td><button type="button" class="student-link" '+Object.entries(attributes).map(([key,value])=>key+'="'+escape(value)+'"').join(' ')+'>'+escape(record.nombreCompleto)+'</button><span class="mobile-control">'+escape(record.numeroControl)+'</span></td><td class="desktop-control">'+escape(record.numeroControl)+'</td><td><span class="career-full">'+escape(record.carrera)+'</span><span class="career-short" title="'+escape(record.carrera)+'" aria-label="'+escape(record.carrera)+'">'+escape(String(record.numeroControl).match(/[A-Z]/)?.[0]||'—')+'</span></td><td><span class="date-full">'+escape(date)+'</span><span class="date-short">'+escape(date==='—'?date:date.slice(0,6)+date.slice(-2))+'</span></td></tr>';
 }

const studentNavIcons={"Expediente":"<svg width=\"23\" height=\"23\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3 6h7l2 2h9v11H3V6z\" fill=\"none\" stroke=\"#071C4D\" stroke-width=\"1.9\" stroke-linejoin=\"round\"/></svg>","Constancias":"<svg width=\"23\" height=\"23\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M6 2h9l4 4v16H6V2zm9 0v5h4M9 12h7M9 16h5\" fill=\"none\" stroke=\"#071C4D\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M15.5 17.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3 1-2z\" fill=\"#E8F3FF\" stroke=\"#071C4D\" stroke-width=\"1\" stroke-linejoin=\"round\"/></svg>","Trámites cancelados":"<svg width=\"23\" height=\"23\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M6 2h9l4 4v16H6V2zm9 0v5h4M9 12h7M9 16h7\" fill=\"none\" stroke=\"#071C4D\" stroke-width=\"1.9\" stroke-linejoin=\"round\"/></svg>","Cerrar sesión":"<svg width=\"23\" height=\"23\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M10 4H4v16h6M14 8l4 4-4 4M8 12h10\" fill=\"none\" stroke=\"#B01622\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"};
 function setupSolicitudIcons(){
  const labels={expediente:'Expediente',constancias_alumno:'Constancias',lista_tramites_cancelados:'Trámites cancelados'};
  qa('header>nav>ul>.nav-item').forEach(item=>{const title=item.classList.contains('cerrar-sesion')?'Cerrar sesión':labels[item.dataset.target];if(!title)return;qa('i,.ui-request-nav-icon',item).forEach(icon=>icon.remove());item.replaceChildren(node('span','ui-request-nav-icon',studentNavIcons[title]),node('span','nav-label',title));});
 }

 function updateSolicitudFilterLabels(){
  const toolbar=q('#validacion_solicitud .ui-validation-toolbar');if(!toolbar)return;
  const [career,sort]=qa('select',toolbar),compact=innerWidth<600;
  if(career?.options[0])career.options[0].textContent=compact?'Carrera':'Todas las carreras';
  if(sort){sort.options[0].textContent=compact?'Antiguas':'Más antiguas primero';sort.options[1].textContent=compact?'Recientes':'Más recientes primero';}
 }
 window.matchMedia('(min-width:600px)').addEventListener('change',()=>{updateSolicitudFilterLabels();qa('#validacion_solicitud .select-filter select').forEach(select=>select.dispatchEvent(new Event('change',{bubbles:true})))});

 function documento(id,data){if(!data)return;const original=data.solicitud||data;metadata.set(id,{...data,...original,nombreCompleto:data.nombreCompleto||original.nombreCompleto,numeroControl:data.numeroControl||original.numeroControl,fechaEnvioUtc:data.fechaEnvioUtc||original.fechaEnvioUtc,fechaRevisionUtc:data.fechaRevisionUtc||original.fechaRevisionUtc});if(ready)paintMetadata(id)}
 function paintMetadata(id){const section=document.getElementById(id),data=metadata.get(id);if(!section||!data)return;const heading=q(':scope>h2',section)||q('.ui-document-heading>h2',section);if(!heading)return;let line=q('.ui-document-heading',section);if(!line){line=node('div','detail-heading ui-document-heading');heading.before(line);line.append(heading)}let badge=q('.ui-document-state',line);if(!badge){badge=node('span','badge ui-document-state');line.append(badge)}const labels={1:'En revisión',2:'Rechazado',6:'Aprobado',7:'Borrador'};const raw=data.estado||labels[data.idEstado]||'Borrador';const status=({enrevision:'En revisión',rechazado:'Rechazado',aprobado:'Aprobado',borrador:'Borrador'})[norm(raw)]||raw;section.dataset.reviewRejected=String(/^rechazad[oa]$/.test(norm(status)));section.classList.toggle('student-letter-initial',/^carta_/.test(id)&&[0,7].includes(Number(data.idEstado??7)));badge.className='badge ui-document-state '+stateClass(status);badge.textContent=etiquetaEstadoDocumento(status,id);let time=q('.sent-date',line);if(!time){time=node('span','sent-date');line.append(time)}const reviewed=data.fechaRevisionUtc;time.textContent=(reviewed?'Revisado: ':'Enviado: ')+stamp(reviewed||data.fechaEnvioUtc);time.hidden=!(reviewed||data.fechaEnvioUtc);const reason=data.motivoRechazo||data.observaciones||'';let details=q('.ui-read-observations',section);if(reason&&stateClass(status)==='rejected'){if(!details){details=node('details','ui-read-observations','<summary>Observaciones</summary><p></p>');(q('.section-tabs',section)||line).after(details);}text(q('p',details),reason);hide(details,false);details.open=true;section.dataset.rejectionReason=reason;}else{section.dataset.rejectionReason='';if(details)hide(details,true);}q('.ui-document-student',section)?.remove(); }

 function fields(root){qa('label[for]',root).forEach(label=>{if(label.closest('.field,.select-filter,.ui-radio-row')||label.dataset.ui)return;const input=document.getElementById(label.htmlFor);if(!input||!root.contains(input)||input.type==='hidden'||input.type==='checkbox'||input.type==='radio')return;if(input.parentElement!==label.parentElement)return;label.dataset.ui='1';const wrap=node('div','field');label.before(wrap);wrap.append(label,input);label.textContent=label.textContent.replace(/:\s*$/,'');});}

 function independentFieldColumns(grid){
  if(grid.dataset.independentColumns)return;
  const fields=qa(':scope>.field',grid);if(fields.length<2)return;
  grid.dataset.independentColumns='1';
  const media=window.matchMedia('(min-width:600px)');
  const arrange=()=>{
   const columns=qa(':scope>.student-field-column',grid);
   if(media.matches){
    if(columns.length)return;
    const left=node('div','student-field-column'),right=node('div','student-field-column');
    fields.forEach((field,index)=>(index%2?right:left).append(field));grid.append(left,right);
   }else{
    if(!columns.length)return;
    fields.forEach(field=>grid.append(field));columns.forEach(column=>column.remove());
   }
  };
  arrange();media.addEventListener('change',arrange);
 }
 function prepareSolicitudCards(section){
  if(section.dataset.requestCardsReady)return;section.dataset.requestCardsReady='1';
  const titles=['Datos personales','Datos escolares','Datos del programa de servicio'];
  qa('.ui-tab-panel',section).forEach((panel,index)=>{
   const heading=q('h2',panel);if(heading)text(heading,titles[index]||heading.textContent);
   const grid=node('div','field-grid request-panel-fields');
   [...panel.children].filter(child=>child!==heading).forEach(child=>grid.append(child));panel.append(grid);independentFieldColumns(grid);
  });
  const summary=q('.validation-summary-errors',section);if(summary){q('form',section).prepend(summary);summary.hidden=!summary.textContent.trim();}
  const labels={num_control:'Número de control',titular:'Titular de la dependencia',lugar:'Lugar'};
  Object.entries(labels).forEach(([id,label])=>{const element=q('label[for="'+id+'"]',section);if(element)text(element,label)});
 }
 function refreshSolicitudCards(){
  const section=q('#solicitud');if(!section||!section.dataset.requestCardsReady)return;
  qa('.request-panel-fields',section).forEach(grid=>{
   const fields=qa('.field:not(.ui-reason-field)',grid);
   grid.classList.toggle('readonly',fields.length>0&&fields.every(field=>(()=>{const c=q('input,select,textarea',field);return c&&(c.disabled||c.readOnly)})()));
   fields.forEach(field=>{const control=q('input,select,textarea',field);if(!control)return;
    field.classList.toggle('request-read-field',Boolean(control.disabled||control.readOnly));
    let value=q('.request-read-value',field);
    if((control.disabled||control.readOnly)&&!value){value=node('p','request-read-value');field.append(value)}
    if(value){const content=control.tagName==='SELECT'?control.selectedOptions[0]?.textContent:control.type==='date'&&control.value?control.value.split('-').reverse().join('/'):control.value;text(value,(control.id==='nombre_completo'?formatearNombreVisible(content):content)||'—');hide(value,!(control.disabled||control.readOnly));}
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
  const meta=q('.cc-file-meta',section),description=meta&&q(':scope>span:not(.student-upload-icon)',meta),pages=meta&&qa(':scope>span:not(.student-upload-icon)',meta)[1];
  if(description)text(description,bytes>0?'PDF · '+(bytes>=1048576?(bytes/1048576).toLocaleString('es-MX',{maximumFractionDigits:1})+' MB':Math.max(1,Math.round(bytes/1024))+' KB'):'PDF · Documento firmado');
  if(pages)text(pages,'');
  if(url===undefined)return;
  try{
   if(!url)throw Error('Archivo no disponible');
   const source=new URL(url,location.href);if(source.origin!==location.origin)throw Error('Origen de PDF no permitido');
   const renderer=await loadPdfRenderer();if(job.cancelled)return;
   job.task=renderer.getDocument({url:source.href,withCredentials:true,isEvalSupported:false,cMapUrl:pdfRendererRoot+'cmaps/',cMapPacked:true,standardFontDataUrl:pdfRendererRoot+'standard_fonts/',wasmUrl:pdfRendererRoot+'wasm/'});
   job.task.onPassword=()=>{void job.task.destroy().catch(()=>{});};
   const pdf=await job.task.promise;job.document=pdf;if(job.cancelled)return;if(!bytes&&description){try{const info=await pdf.getDownloadInfo();if(job.cancelled)return;const size=info.length||0;if(size)text(description,'PDF · '+(size>=1048576?(size/1048576).toLocaleString('es-MX',{maximumFractionDigits:1})+' MB':Math.max(1,Math.round(size/1024))+' KB'));}catch{}}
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
 function letters(section){if(section.dataset.letterReady)return;const form=q('form',section),middle=q('.medio-contenedor',section),original=q('.div-formulario',middle);if(!middle||!original)return;section.dataset.letterReady='1';middle.classList.add('ui-letter-columns');const instructions=node('div','form-card ui-instructions');const heading=q('strong',original),list=q('ol',original);instructions.append(node('h2','','Instrucciones'));heading?.remove();if(list)instructions.append(list);qa('a',original).filter(a=>a.id.includes('Generar')||a.textContent.includes('Generar')||a.textContent.includes('ejemplo')).forEach(a=>instructions.append(a));middle.prepend(instructions);const file=node('div','form-card ui-file-card');file.append(node('h2','','Archivo firmado'));middle.insertBefore(file,instructions.nextSibling);const iframe=q('iframe',middle);if(iframe)file.append(iframe);file.append(original);qa('label:not([for]),small',original).forEach(item=>instructions.append(item));const actions=q('.acciones',middle);if(actions)form.append(actions);const send=q('button[type=submit]',form);if(send){send.innerHTML=svg('<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>')+'<span>Enviar carta</span>';}if(section.id==='carta_compromiso'&&list){['Genera el PDF con tus datos.','Revisa que la información sea correcta.','Descárgalo e imprímelo.','Firma el documento.','Selecciona el PDF firmado.'].forEach((label,index)=>{if(list.children[index])text(list.children[index],label)});}fields(original)}
 function enhanceTables(root=document){qa('table',root).forEach(table=>{if(table.closest('.ui-table-scroll'))return;let wrap=table.parentElement;if(!wrap.classList.contains('div-table-wrap')){wrap=node('div','ui-table-scroll');table.before(wrap);wrap.append(table)}else wrap.classList.add('ui-table-scroll');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Tabla de registros');});qa('tbody tr',root).forEach(row=>{if(row.dataset.uiRow||!q('button[data-target],button[data-id],a[href]',row))return;row.dataset.uiRow='1';row.classList.add('ui-click-row');row.onclick=e=>{if(e.target.closest('a,button,input,select,details,summary'))return;(row.closest('.table-constancias')?q('a[href]',row):q('button[data-target],button[data-id],a[href]',row))?.click()}})}
 function prepareReportCards(){
  const section=q('#reporte_bimestral');if(!section||section.dataset.reportCardsReady)return;section.dataset.reportCardsReady='1';fields(section);
  const panels=qa('.ui-tab-panel',section);const labels={no_reporte:'Número de reporte',inicio_periodo:'Inicio del periodo',fin_periodo:'Fin del periodo',horas:'Horas reportadas',descripcion_act:'Descripción de actividades',nombre_evaluador:'Nombre del evaluador',cargo_evaluador:'Cargo del evaluador',fecha_evaluacion:'Fecha de evaluación',observaciones_evaluador:'Observaciones',calificacion_reporte:'Calificación del reporte'};
  for(const [id,label]of Object.entries(labels)){const control=q('#'+id,section),field=control?.closest('.field');if(field){text(q('label',field),label);if(id==='descripcion_act')control.rows=1;if(id==='calificacion_reporte')control.placeholder='0 a 4';}}
  for(const index of [0,3]){const panel=panels[index];if(!panel)continue;const grid=node('div','field-grid report-panel-fields');qa(':scope>.field',panel).forEach(field=>grid.append(field));panel.append(grid);independentFieldColumns(grid);}
  const criteria=[['Importancia del Servicio Social','Pertinencia de las actividades','Contribución a la formación integral','Beneficio social comunitario','Protección al medio ambiente','Aplicación de competencias escolares','Continuidad del proyecto','Recomendación de la dependencia'],['Cumplimiento de objetivos','Trabajo en equipo y adaptación','Liderazgo','Organización y proactividad','Aportación de soluciones','Sugerencias innovadoras','Iniciativa y espíritu de servicio']];
  for(const [offset,index]of [1,2].entries()){
   const panel=panels[index],prefix=index===1?'evaluacion_actividades_':'autoevaluacion_';if(!panel)continue;panel.classList.add('report-rating-panel','rating-editable');
   const header=node('div','rating-header'),heading=q('h2',panel),scale=node('div','rating-scale ui-rating-legend');scale.setAttribute('aria-label','Escala de evaluación');['Insuficiente','Suficiente','Bueno','Notable','Excelente'].forEach((name,i)=>scale.append(node('div','','<strong>'+(i+1)+'</strong><span>'+name+'</span>')));if(heading)header.append(heading);header.append(scale);panel.prepend(header);
   const list=node('div','rating-list');criteria[offset].forEach((title,i)=>{const field=q('#'+prefix+(i+1),panel)?.closest('.field');if(!field)return;const label=q('label',field);const fullQuestion=label.textContent.trim();label.title=fullQuestion;text(label,fullQuestion);field.classList.add('rating-row');list.append(field);});panel.append(list);
   const notes=q('textarea',panel)?.closest('.field');if(notes)notes.hidden=true;
  }

 }
 function prepareReportDocument(section){
  if(section.dataset.reportDocumentReady)return;
  const panel=q('.ui-document-panel',section),instructions=q('.student-report-instructions',panel),form=q('#formSubirReporteBimestral',panel),file=q('.medio-contenedor',form);
  if(!panel||!instructions||!form||!file)return;section.dataset.reportDocumentReady='1';
  const columns=node('div','ui-letter-columns student-report-document-columns');panel.prepend(columns);
  instructions.classList.add('form-card','ui-instructions');columns.append(instructions);
  const generate=q('#seccionGenerarReportePdf',section);if(generate)instructions.append(generate);
  form.classList.add('student-report-file-form');columns.append(form);
  file.classList.add('form-card','ui-file-card');file.prepend(node('h2','','Archivo firmado'));
 }
 function refreshReportCards(){
  const section=q('#reporte_bimestral');if(!section?.dataset.reportCardsReady)return;
  qa('.report-panel-fields',section).forEach(grid=>{
   const controls=qa('input,textarea,select',grid),readonly=controls.length>0&&controls.every(control=>(control.disabled||control.readOnly));grid.classList.toggle('readonly',readonly);
   qa('.field',grid).forEach(field=>{const control=q('input,textarea,select',field);field.classList.toggle('report-read-field',readonly);let value=q('.report-read-value',field);if(!value){value=node('p','report-read-value');field.append(value);}let content=control.value;if(control.type==='date'&&content){const [y,m,d]=content.split('-');content=d+'/'+m+'/'+y;}text(value,content||'—');hide(value,!readonly);});
  });
  qa('.report-rating-panel',section).forEach(panel=>{const controls=qa('select',panel),readonly=controls.every(control=>(control.disabled||control.readOnly));panel.classList.toggle('report-readonly',readonly);panel.classList.toggle('rating-editable',!readonly);qa('.ui-rating-options',panel).forEach(group=>{group.classList.add('rating-choices');q('label',group.parentElement)?.textContent&&group.setAttribute('aria-label',q('label',group.parentElement).textContent);qa('label>span',group).forEach(number=>number.classList.add('choice-number'));});});
  const observations=q('.ui-read-observations',section),form=q(':scope>form',section);if(observations&&form&&observations.nextElementSibling!==form)form.before(observations);
  const actions=q(':scope>.acciones',section);if(actions)hide(actions,qa('button:not(.cancel)',actions).every(button=>button.style.display==='none'));
 }
 function setupAssignment(){const form=q('#formConstancia'),source=q('#alumnos');if(!form||!source)return;const field=source.closest('.field');if(field)field.hidden=true;const assignment=node('div','form-card ui-assignment','<div class="section-heading"><h2>Alumnos seleccionados</h2><button type="button" class="button secondary">Asignar</button></div><div class="ui-assigned-preview"></div>');form.append(assignment);const actions=q('.acciones',form);if(actions)form.append(actions);const dialog=node('dialog','ui-selection-dialog','<h2>Seleccionar alumnos</h2><div class="ui-selection-toolbar"><div class="search"><input type="search" placeholder="Nombre o número de control" aria-label="Buscar alumnos"><button type="button" aria-label="Buscar">'+searchIcon+'</button></div><button type="button" class="button primary ui-confirm-selection">Confirmar selección</button></div><p class="ui-selection-status" role="status"></p><div class="ui-table-scroll"><table><thead><tr><th style="width:50%">Alumno</th><th>No. de control</th><th>Carrera</th></tr></thead><tbody></tbody></table></div><div class="dialog-actions"><button type="button" class="button secondary ui-cancel-selection">Cancelar</button></div>');document.body.append(dialog);let selected=new Set(),students=new Map(),items=[],controller;const controls=()=>source.value.split(/[\s,;]+/).filter(Boolean);function selectedTable(){const values=controls();const html=values.length?'<div class="ui-table-scroll"><table><thead><tr><th>Alumno</th><th>No. de control</th><th>Carrera</th></tr></thead><tbody>'+values.map(control=>{const st=students.get(control);return '<tr><td>'+escape(st?.nombreCompleto||control)+'</td><td>'+escape(control)+'</td><td>'+escape(st?.carrera||'—')+'</td></tr>'}).join('')+'</tbody></table></div>':'<p class="muted">Ningún alumno seleccionado</p>';q('.ui-assigned-preview',assignment).innerHTML=html;assignment.dataset.value=source.value;}function draw(){const query=norm(q('input[type=search]',dialog).value);const list=[...selected].map(c=>students.get(c)||{numeroControl:c,nombreCompleto:c,carrera:'—'}).concat(items.filter(st=>!selected.has(st.numeroControl)&&(!query||norm(st.nombreCompleto+' '+st.numeroControl).includes(query))));q('tbody',dialog).innerHTML=list.length?list.map(st=>'<tr><td><label class="ui-selection-label"><input type="checkbox" value="'+escape(st.numeroControl)+'" '+(selected.has(st.numeroControl)?'checked':'')+'><span>'+escape(st.nombreCompleto)+'</span></label></td><td>'+escape(st.numeroControl)+'</td><td>'+escape(st.carrera)+'</td></tr>').join(''):'<tr><td colspan="3">No se encontraron alumnos.</td></tr>';qa('input[type=checkbox]',dialog).forEach(c=>c.onchange=()=>{if(c.checked)selected.add(c.value);else selected.delete(c.value);draw()});q('.ui-selection-status',dialog).textContent=selected.size+' seleccionados · '+items.length+' resultados en la búsqueda';}async function load(){controller?.abort();controller=new AbortController();const params=new URLSearchParams({busqueda:q('input[type=search]',dialog).value,seleccionados:[...selected].join(',')});try{const response=await fetch('/api/AdminAlumno?'+params,{credentials:'include',signal:controller.signal});if(!response.ok)throw Error('No se pudieron consultar los alumnos.');const data=await response.json();if(!Array.isArray(data))throw Error('Respuesta de alumnos no válida.');items=data;items.forEach(st=>students.set(st.numeroControl,st));draw()}catch(e){if(e.name!=='AbortError')q('.ui-selection-status',dialog).textContent='No se pudieron cargar los alumnos. Inténtalo de nuevo.';}}q('button',assignment).onclick=()=>{selected=new Set(controls());q('input[type=search]',dialog).value='';dialog.showModal();load()};q('.ui-cancel-selection',dialog).onclick=()=>dialog.close();q('.ui-confirm-selection',dialog).onclick=()=>{source.value=[...selected].join(',');source.dispatchEvent(new Event('input',{bubbles:true}));source.dispatchEvent(new Event('change',{bubbles:true}));selectedTable();dialog.close()};q('input[type=search]',dialog).oninput=()=>{draw();clearTimeout(load.timer);load.timer=setTimeout(load,200)};q('.search button',dialog).onclick=load;source.addEventListener('change',selectedTable);source.form.addEventListener('reset',()=>queueMicrotask(selectedTable));assignment._refresh=selectedTable;selectedTable();}

 function setupTabs(section,report){const group=q(report?'form>.div-formulario.full':'form>.div-formulario',section);if(!group||section.dataset.tabsReady)return;section.dataset.tabsReady='1';const panels=[];let panel=null;for(const child of [...group.children]){if(child.matches('strong')){panel=node('div','ui-tab-panel form-card');const title=child.textContent;panels.push(panel);panel.append(node('h2','',escape(title)));child.remove()}else if(child.matches('hr')){child.remove()}else{if(!panel){panel=node('div','ui-tab-panel form-card');panels.push(panel)}panel.append(child)}}group.classList.add('ui-panel-container');group.append(...panels);if(report){const doc=node('div','ui-tab-panel ui-document-panel');const instructions=qa(':scope>.div-formulario',group.closest('form')).find(el=>el!==group);if(instructions){instructions.classList.add('student-report-instructions');const title=q('strong',instructions);if(title){const h=node('h2','','Instrucciones');title.replaceWith(h);}doc.append(instructions);}qa(':scope>hr',group.closest('form')).forEach(el=>el.remove());const others=[...section.children].filter(n=>n.matches('form')&&n!==group.closest('form'));others.forEach(n=>doc.append(n));const gen=q('#seccionGenerarReportePdf',section);if(gen){if(instructions)instructions.after(gen);else doc.prepend(gen)};section.append(doc);panels.push(doc)}const labels=report?['Datos','Actividades','Autoeval.','Evaluador','Documento']:['Personales','Escolares','Programa'];const tabs=node('div','section-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Secciones del documento');panels.forEach((p,i)=>{p.id=section.id+'-panel-'+i;p.setAttribute('role','tabpanel');const b=node('button','section-tab',labels[i]||'Documento');b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-controls',p.id);b.id=p.id+'-tab';p.setAttribute('aria-labelledby',b.id);tabs.append(b);b.onclick=()=>activate(i);b.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const next=(i+(e.key==='ArrowRight'?1:-1)+panels.length)%panels.length;activate(next);tabs.children[next].focus()}}});group.closest('form').before(tabs);function activate(index){panels.forEach((p,i)=>{p.hidden=i!==index;tabs.children[i].setAttribute('aria-selected',String(i===index));tabs.children[i].tabIndex=i===index?0:-1});section.dataset.activeTab=String(index)}activate(0);let invalidFields=[],invalidScheduled=false;section.addEventListener('invalid',e=>{if(['solicitud','reporte_bimestral'].includes(section.id)){e.preventDefault();invalidFields.push({id:e.target.id,mensaje:e.target.validationMessage});if(!invalidScheduled){invalidScheduled=true;queueMicrotask(()=>{const errors=invalidFields;invalidFields=[];invalidScheduled=false;if(section.id==='solicitud')mostrarErroresSolicitudAlumno(errors);else mostrarErroresReporteAlumno(errors);});}return;}const i=panels.findIndex(p=>p.contains(e.target));if(i>=0)activate(i)},true);fields(group);}
 function prepareSearch(section){const form=q('.section-filtros form',section);if(!form)return;fields(form);form.classList.add('ui-filters');const input=q('input[type=text]',form);if(input){const field=input.closest('.field');if(field){field.className='search ui-management-search';q('label',field)?.remove();input.placeholder=section.id==='expediente'?'Nombre o número de control':'Constancia o alumno';const search=node('button','',searchIcon);search.type='button';search.setAttribute('aria-label','Buscar');field.append(search);const submit=q('input[type=button]',form);search.onclick=()=>submit?.click();input.addEventListener('input',()=>{clearTimeout(input.timer);input.timer=setTimeout(()=>submit?.click(),250)});form.prepend(field)}}qa('select',form).forEach(select=>{const wrap=select.closest('.field');if(wrap){wrap.className='select-filter';const label=q('label',wrap);if(label){const span=node('span','',escape(label.textContent)+':');label.replaceWith(span)}select.addEventListener('change',()=>{wrap.classList.toggle('is-filtered',!!select.value);q('input[type=button]',form)?.click()})}});const clear=node('button','text-button ui-clear','Limpiar');clear.type='button';clear.onclick=()=>{form.reset();qa('.is-filtered',form).forEach(n=>n.classList.remove('is-filtered'));q('input[type=button]',form)?.click()};form.append(clear);}
 function perfil(element,data){
  if(!element)return;
  const status=data.estadoTramite||data.estado||'Sin iniciar',hours=norm(status)==='sininiciar'?0:(data.horas??data.horasAcumuladas??0),cancelled=norm(status)==='cancelado';
  element.className='student-summary';
  element.classList.toggle('student-summary-released',norm(status)==='liberado');
  element.closest('section')?.classList.add('student-record');
  element.closest('section')?.classList.toggle('expediente-cancelled',cancelled);
  const initial=norm(status)==='sininiciar';element.classList.toggle('student-summary-unstarted',initial);
  if(initial){element.innerHTML='<div class="student-identity"><h2>'+escape(formatearNombreVisible(data.nombreCompleto))+'</h2><p class="student-control-number">'+escape(data.numeroControl)+'</p></div><span class="badge student-process-status unstarted">Sin iniciar</span>';return;}
  const date=formatearFechaAlumno(data.fechaInicio)||'No registrada';
  const revisionLiberacion=norm(status)==='liberado'?data.cartaTerminacion?.fechaRevisionUtc:null;
  const fechaCierre=data.fechaCierre?formatearFechaAlumno(data.fechaCierre):revisionLiberacion?stamp(revisionLiberacion).split(' · ')[0]:'';
  const cierre=fechaCierre?'<span>'+ (cancelled?'Cancelación':'Liberación')+': '+escape(fechaCierre)+'</span>':'';
  element.innerHTML='<div class="student-identity"><h2>'+escape(formatearNombreVisible(data.nombreCompleto))+'</h2><p class="student-control-number">'+escape(data.numeroControl)+'</p><p class="student-career-name">'+escape(data.carrera||'')+'</p></div><span class="badge student-process-status '+stateClass(status)+'">'+escape(status)+'</span><div class="progress-summary"><p class="progress-caption">Avance del servicio social</p><strong>'+escape(hours)+' de 480 horas</strong><progress value="'+Math.max(0,Math.min(480,+hours))+'" max="480" aria-label="Avance del servicio social"></progress></div><p class="student-start-date record-dates"><span>Inicio: '+escape(date)+'</span>'+cierre+'</p>';
 }
 function normalizeStudentRecordCards(){
  qa('#expediente .lista-documentos,#tramite_cancelado .lista-documentos,#expediente_cancelado .lista-documentos').forEach(list=>{
   list.classList.remove('lista-documentos');list.classList.add('student-documents');
   qa(':scope>li',list).forEach(card=>{
    const title=q(':scope>strong',card),badge=q('.badge',card);if(!title)return;
    let action=q('button[data-target],button[data-ver-solicitud-historica],a.btn',card);
    if(!action)action=node('div','document-open');
    const actionLabel=action.textContent.trim(),status=badge?stateClass(badge.textContent):'draft';card.removeAttribute('data-accent');
    action.className='document-open';action.replaceChildren(title);if(badge)action.append(badge);else if(actionLabel){action.classList.add('document-create');const initial=action.dataset.target==='solicitud'&&norm(dashboard?.estadoTramite)==='sininiciar';const available=['carta_presentacion','carta_compromiso','carta_terminacion'].includes(action.dataset.target);action.append(node('span',initial?'badge unstarted':available?'badge available':'document-create-label',initial?'Sin iniciar':available?'Disponible':escape(actionLabel)));if(initial)action.setAttribute('aria-label','Crear solicitud de servicio social');}
    card.className='student-document '+(q('.badge.available',action)?'available':status);card.replaceChildren(action);
   });
  });
 }

 function decorate(root=document){fields(root);enhanceTables(root);ratings(root);observations(root);qa('.badge',root).forEach(b=>{const cls=stateClass(b.textContent);if(!b.classList.contains(cls)||['g','r','y','review'].some(legacy=>b.classList.contains(legacy))){b.classList.remove('g','r','y','review','pending','rejected','approved','in-progress','draft','available');b.classList.add(cls)}});qa('.lista-documentos>li,.recuadro',root).forEach(card=>{const b=q('.badge',card);const accent=b?stateClass(b.textContent):'draft';if(card.dataset.accent!==accent){card.dataset.accent=accent;card.classList.add('ui-status-card')}const action=q('button[data-target],a.btn,button[data-tramite-cancelado-id],button[data-tramite-id],button[data-tramite-cancelado-alumno]',card);if(action&&!card.dataset.uiCard&&!card.closest('[data-tipo]')){card.dataset.uiCard='1';action.classList.add('ui-card-open');action.setAttribute('aria-label',q('strong',card)?.textContent||action.textContent);card.addEventListener('click',e=>{if(!e.target.closest('a,button,input,summary,details'))action.click()})}});qa('iframe',root).forEach(frame=>{const card=frame.closest('.ui-file-card,.medio-contenedor');if(!card)return;let link=q('.ui-open-pdf',card);if(!link){link=node('a','button secondary ui-open-pdf','Descargar PDF');link.target='_blank';link.rel='noopener';card.append(link)}const source=frame.dataset.pdfSource||frame.getAttribute('src')||'';if(link.getAttribute('href')!==source)link.setAttribute('href',source);const hidden=!source||source.includes('Waiting');if(link.hidden!==hidden)link.hidden=hidden;});qa('.div-perfil',root).forEach(profile=>{if(profile.querySelector('progress')){const cancelled=/cancelado/i.test(profile.textContent)||!!profile.closest('#tramite_cancelado,#expediente_cancelado');profile.classList.toggle('ui-profile-cancelled',cancelled)}});icons(root)}

 function ratings(root){qa('select[id^="evaluacion_actividades_"],select[id^="autoevaluacion_"]',root).forEach(select=>{const field=select.closest('.field');if(!field)return;field.classList.add('ui-rating-row');select.classList.add('ui-rating-select');let group=q('.ui-rating-options',field);const signature=[...select.options].filter(o=>o.value&&!o.disabled).map(o=>o.value+'|'+o.textContent).join(';');if(!group){group=node('div','ui-rating-options');group.setAttribute('role','radiogroup');group.setAttribute('aria-label',q('label',field)?.textContent||'Evaluación');field.append(group)}if(group.dataset.signature!==signature){group.dataset.signature=signature;group.innerHTML=[...select.options].filter(o=>o.value&&!o.disabled).map((o,i)=>'<label title="'+escape(o.textContent)+'"><input type="radio" name="ui-rating-'+select.id+'" value="'+escape(o.value)+'" aria-label="'+escape(o.textContent)+'"><span>'+(i+1)+'</span></label>').join('');qa('input',group).forEach(r=>r.onchange=()=>{select.value=r.value;select.dispatchEvent(new Event('change',{bubbles:true}));select.dispatchEvent(new Event('input',{bubbles:true}))})}qa('input',group).forEach(r=>{r.checked=r.value===select.value;if(r.disabled!==select.disabled)r.disabled=select.disabled});let readonly=q('.ui-rating-value',field);if(!readonly){readonly=node('strong','ui-rating-value');field.append(readonly)}text(readonly,select.selectedOptions[0]?.textContent?.trim()||'—');hide(readonly,!select.disabled);hide(group,select.disabled);const panel=field.closest('.ui-tab-panel');if(panel&&!q('.ui-rating-legend',panel)){const legend=node('p','ui-rating-legend','1 Insuficiente · 2 Suficiente · 3 Bueno · 4 Notable · 5 Excelente');q('h2',panel)?.after(legend)}});}
 function observations(root){qa('textarea#observaciones,textarea[id^="motivo_rechazo_"]',root).forEach(textarea=>{const field=textarea.closest('.field');if(!field)return;const section=textarea.closest('section');if(!section)return;field.classList.add('ui-reason-field');let details=q('.ui-read-observations',section);if(!details){details=node('details','ui-read-observations','<summary>Observaciones</summary><p></p>');const tabs=q('.section-tabs',section),heading=q('.ui-document-heading',section);(tabs||heading||q('h2',section)).after(details)}const rejected=section.dataset.reviewRejected==='true';const text=rejected?(section.dataset.rejectionReason||textarea.value.trim()||''):'';hide(details,!rejected||!text);if(q('p',details).textContent!==text){q('p',details).textContent=text;if(text)details.open=true;}});}

 function enhanceAdministration(){
  const main=q('body[data-role="admin"] main'),signature=q('#firma_Digital'),documents=q('#header_footer'),careers=q('#Gestion_Carreras');
  if(!main||!signature||!documents||!careers)return;
  main.classList.add('module-administracion');
  q('#gestion-admin-chrome>h2',main)?.classList.add('admin-page-title');
  q('#gestion-admin-chrome>.tabs',main)?.classList.add('segmented-tabs');
  const signatureList=q('.lista-documentos[data-tipo="firma"]',signature);
  if(signatureList){
   signatureList.classList.add('settings-grid','signature-settings-grid');
   const title=q('h3',signatureList);if(title){title.textContent='Configuración actual';title.classList.add('admin-section-heading');}
   qa('li[data-accion]',signatureList).forEach(item=>{
    item.classList.add('settings-card','signature-card');
    const oldActions=q('.acciones',item);
    const buttons=oldActions?qa('button',oldActions):qa('button',item);
    installAdminMenu(item,buttons,'Opciones de firma');
    oldActions?.remove();
    q('strong',item)?.remove();
    const view=q('.row-menu button',item);if(view){const link=node('a','menu-action','Descargar firma');link.target='_blank';link.rel='noopener';link.dataset.signatureDownload='true';view.replaceWith(link);}
    const preview=q('.ui-signature-preview',item);
    if(preview&&!preview.closest('.signature-image-panel')){const panel=node('div','signature-image-panel');item.prepend(panel);panel.append(preview);}
    if(!q('.signature-information',item)){const info=node('div','signature-information');const name=q('strong',item),date=q('span',item);if(name)info.append(name);if(date)info.append(date);item.append(info);}
   });
  }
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
  const letter=q('input[id$="_letra"]',form)?.value.trim().toUpperCase()||'';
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
    careerState.deleteId=button.dataset.id;q('#eliminar_carrera').value=name;q('#eliminar_letra').value=letter;
    setCareerFormError(deleteForm);q('#modal-eliminar-carrera').classList.remove('invisible');
   }
  });
 }

 function createAdminMenu(label){const menu=node('details','row-menu');const summary=node('summary','',svg('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'));summary.setAttribute('aria-label',label);menu.append(summary,node('div','action-menu'));menu.addEventListener('toggle',()=>{if(menu.open)qa('.row-menu[open]').forEach(other=>{if(other!==menu)other.open=false;});});menu.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('.menu-action'))menu.open=false;});return menu;}
 function installAdminMenu(container,buttons,label){if(!buttons.length||q(':scope>.row-menu',container))return;const menu=createAdminMenu(label);buttons.forEach(button=>{button.classList.add('menu-action');if(/ver/i.test(button.textContent))button.textContent='Ver';if(/reemplazar/i.test(button.textContent))button.textContent=container.closest('#firma_Digital')?'Reemplazar firma':'Reemplazar';menu.querySelector('.action-menu').append(button);});container.append(menu);}
 function refreshAdministration(){const main=q('.module-administracion');if(!main)return;qa('#header_footer .document-setting').forEach(list=>{const configured=!!q('li[data-accion="reemplazar"]:not([hidden])',list)&&getComputedStyle(q('li[data-accion="reemplazar"]',list)).display!=='none';list.classList.toggle('configured',configured);list.classList.toggle('unconfigured',!configured);qa('.setting-status',list).forEach(b=>{text(b,configured?'Configurado':'Sin configurar');b.classList.toggle('configured',configured);});});qa('#firma_Digital li[data-accion]',main).forEach(item=>{const configured=item.dataset.accion==='reemplazar'&&!item.hidden&&getComputedStyle(item).display!=='none';let badge=q('.signature-status',item);if(!badge){badge=node('span','badge signature-status');q('.signature-information',item)?.prepend(badge);}text(badge,configured?'Configurada':'Sin configurar');badge.classList.toggle('unconfigured',!configured);const date=q('.signature-information>span:not(.badge)',item);if(date){date.classList.add('signature-updated');text(date,date.textContent.replace(/^Ultima fecha de carga:\s*/i,'Actualizada el '));}const preview=q('.ui-signature-preview',item);if(preview&&!preview.closest('.signature-image-panel')){const panel=node('div','signature-image-panel');item.prepend(panel);panel.append(preview);}const download=q('[data-signature-download="true"]',item);if(download&&preview?.src){download.href=preview.src;download.download='firma-institucional';}let help=q('.signature-help',item);if(configured&&!help){help=node('p','muted signature-help','Descarga la firma desde el menú de opciones.');q('.signature-information',item)?.append(help);}if(!configured)help?.remove();});}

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
  arrangeExpedienteToolbar();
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
 }
 function arrangeExpedienteToolbar(){const section=q('#expediente'),main=section?.parentElement,toolbar=q('.management-toolbar',section),heading=q('.page-heading',section),add=q('#add-student');if(!main||!toolbar||!heading)return;const mobile=innerWidth<1000;if(add)(mobile?heading:toolbar).append(add);const toggle=q('.mobile-filter-toggle',toolbar);if(toggle)toggle.hidden=!mobile;}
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

 function refreshStudentFiles(){
  for(const section of qa('main>section')){
   if(!['carta_compromiso','carta_presentacion','carta_terminacion','reporte_bimestral'].includes(section.id))continue;
   const frame=q('iframe',section);if(!frame)continue;
   const card=frame.closest('.ui-file-card,.medio-contenedor');if(!card)continue;
   let row=q('.student-signed-file',card);
   if(!row){
    row=node('div','student-signed-file signed-file cc-file-row','<a class="cc-preview-link" target="_blank" rel="noopener" aria-label="Descargar PDF"><div class="cc-file-thumb"></div></a><div class="cc-file-meta"><strong></strong><span></span><span></span></div>');
    frame.before(row);let link=q('.ui-open-pdf',card);if(!link){link=node('a','button secondary ui-open-pdf','Descargar PDF');link.target='_blank';link.rel='noopener';}link.classList.add('cc-open-pdf');row.append(link);
   }
   qa('.validation-summary-errors>p',section).forEach(message=>hide(message,!!section.dataset.rejectionReason&&message.textContent.includes(section.dataset.rejectionReason)));const input=q('input[type=file]',section);let picker=q('.student-pick-pdf',card);if(input&&!picker){picker=node('button','button secondary student-pick-pdf','Seleccionar PDF');picker.type='button';picker.onclick=()=>input.click();input.hidden=true;const label=q('label[for="'+input.id+'"]',section);if(label)label.hidden=true;input.after(picker);}const file=input?.files?.[0],src=frame.dataset.pdfSource||frame.getAttribute('src')||'',available=!!src&&!/Waiting\.html/i.test(src);if(picker){if(picker.disabled!==input.disabled)picker.disabled=input.disabled;text(picker,available?'Reemplazar archivo':'Seleccionar PDF firmado');hide(picker,input.disabled);}
   const preview=q('.cc-preview-link',row),link=q('.ui-open-pdf',row);
   if(available){if(preview.getAttribute('href')!==src)preview.href=src;if(link.getAttribute('href')!==src)link.href=src;}else preview.removeAttribute('href');
   hide(preview,!available);hide(link,!available);row.classList.toggle('is-empty',!available);
   const name=section.id==='reporte_bimestral'?'Reporte bimestral firmado':section.id==='carta_compromiso'?'Carta compromiso firmada':section.id==='carta_presentacion'?'Carta de presentación firmada':'Carta de terminación firmada';
   text(q('.cc-file-meta strong',row),available?name:'Ningún archivo seleccionado');
   if(!available){text(q('.cc-file-meta>span:not(.student-upload-icon)',row),'PDF · Máximo 10 MB');text(qa('.cc-file-meta>span:not(.student-upload-icon)',row)[1],'');}
   {
    section.classList.toggle(section.id==='reporte_bimestral'?'student-report-document-empty':'student-letter-empty',!available);
    const meta=q('.cc-file-meta',row);if(picker&&picker.parentElement!==meta)meta.append(picker);
    let uploadIcon=q('.student-upload-icon',meta);
    if(!uploadIcon){uploadIcon=node('div','student-upload-icon',svg('<path d="M12 16V3m-5 5 5-5 5 5M5 14v6h14v-6"/>'));uploadIcon.setAttribute('aria-hidden','true');meta.prepend(uploadIcon);}
    hide(uploadIcon,available);
    meta.onclick=event=>{if(row.classList.contains('is-empty')&&!input.disabled&&!event.target.closest('button'))picker?.click();};
    if(picker)text(picker,available?'Reemplazar archivo':'Seleccionar PDF firmado');
    const data=metadata.get(section.id)||{};
    const missingFile=!available&&!file&&input.disabled&&Number(data.idEstado)>0;
    let missingNotice=q('.student-file-unavailable',card);
    if(missingFile&&!missingNotice){
     missingNotice=node('div','student-file-unavailable','<h3>PDF no disponible</h3><p>No pudimos recuperar el archivo. Comunícate con Servicio Social.</p>');
     missingNotice.setAttribute('role','status');row.after(missingNotice);
    }
    if(missingNotice)hide(missingNotice,!missingFile);
    hide(row,missingFile);
    const rejected=Number(data.idEstado)===2||stateClass(data.estado||data.estadoString)==='rejected';
    const replacementRequired=rejected&&!input.disabled&&!file;
    let notice=q('.student-replacement-notice',meta);
    if(replacementRequired&&!notice){notice=node('p','student-replacement-notice');notice.setAttribute('role','status');meta.append(notice);}
    if(notice){
     const documentName=section.id==='reporte_bimestral'?'este reporte':'esta carta';
     text(notice,'Para volver a enviar '+documentName+', '+(available?'reemplaza el PDF firmado por la versión corregida.':'selecciona el PDF firmado corregido.'));
     hide(notice,!replacementRequired);
    }
    const send=section.id==='reporte_bimestral'?q('#btnEnviarReporteBimestral',section):q('button[type=submit]',section);
    if(send){const disabled=input.disabled||replacementRequired;if(send.disabled!==disabled)send.disabled=disabled;}
    const field=input?.closest('.field');if(field)hide(field,true);
    let hint=q('.student-file-hint',card);if(!hint){hint=node('p','student-file-hint','Haz clic en la miniatura para descargar el PDF.');card.append(hint);}hide(hint,!available);
    if(available){preview.download=name;preview.setAttribute('aria-label','Descargar '+name);}
   }
   if(!section.hidden&&row.dataset.source!==src){row.dataset.source=src;if(available)void renderLetterThumbnail(section.id,src,file?.size||0);}
  }
 }
 function sync(){if(!ready)return;const assignment=q('.ui-assignment'),assignmentSource=q('#alumnos');if(assignment&&assignmentSource&&assignment.dataset.value!==assignmentSource.value)assignment._refresh();const active=qa('main>section').find(s=>!s.hidden);const detail=active&&active.id!=='lista_tramites_cancelados'&&(/^(revision_|solicitud$|carta_|reporte_|creacion_|expediente_alumno|expediente_cancelado|historial_|lista_tramites|tramite_cancelado)/.test(active.id));document.body.classList.toggle('ui-detail',!!detail);const current=active?.id;const recordOpen=['expediente','tramite_cancelado','expediente_cancelado'].includes(current);document.body.classList.toggle('student-record-open',recordOpen);q('main')?.classList.toggle('module-expedientes',recordOpen||['lista_tramites_cancelados'].includes(current));q('main')?.classList.toggle('expediente-student-page',recordOpen);normalizeStudentRecordCards();document.body.classList.toggle('solicitudes-list-open',current==='validacion_solicitud');q('main')?.classList.toggle('solicitudes-list-page',current==='validacion_solicitud');document.body.classList.toggle('request-detail-open',current==='solicitud');document.body.classList.toggle('report-detail-open',current==='reporte_bimestral');document.body.classList.toggle('student-letter-open',['carta_compromiso','carta_presentacion','carta_terminacion'].includes(current));document.body.classList.toggle('student-home-open',current==='expediente');document.body.classList.toggle('student-history-open',['lista_tramites_cancelados','tramite_cancelado'].includes(current));refreshSolicitudCards();refreshReportCards();refreshStudentFiles();if(current!==sync.previous){sync.previous=current;requestAnimationFrame(()=>window.scrollTo(0,0));if(current==='Gestion_Carreras')loadCareers();}qa('header>nav [data-target]').forEach(b=>b.classList.toggle('active',b.dataset.target===current));const mobileBack=q('#ui-mobile-back');if(mobileBack)hide(mobileBack,!detail);q('#label-navigation')?.setAttribute('aria-expanded',String(!q('header>nav')?.classList.contains('invisible')));refreshAdministration();decorate();refreshReportCards();normalizeBackButtons();}
 function init(){ready=true;if(document.body.dataset.role==='login'){const logo=q('.login-head img');if(logo){logo.src='/imgs/logo-itesrc.png';logo.alt='Escudo del ITESRC'}return}document.body.classList.add('ui-ready');const header=q('body>header');header?.classList.add('brand-header');const nav=q('header>nav');if(nav)nav.setAttribute('aria-label','Navegación principal');const mobileBack=node('button','icon-button ui-detail-mobile-back',arrow);mobileBack.type='button';mobileBack.id='ui-mobile-back';mobileBack.setAttribute('aria-label','Volver');mobileBack.hidden=true;mobileBack.onclick=()=>{const active=qa('main>section').find(s=>!s.hidden);const back=active&&q('.ui-back',active);if(back)back.click();else navigate(document.body.dataset.role==='alumno'?'expediente':'validacion_solicitud')};header?.prepend(mobileBack);qa('nav>ul>button,nav>ul>a').forEach(n=>n.classList.add('nav-item'));const menu=q('#label-navigation');if(menu&&!q('.ui-request-menu-icon',menu)){const glyph=node('span','ui-request-menu-icon',svg('<path d="M2 4h20M2 12h20M2 20h20"/>'));glyph.setAttribute('aria-hidden','true');menu.append(glyph);}setupSolicitudIcons();qa('button.cancel').forEach(b=>{if(!b.hasAttribute('type'))b.type='button'});document.addEventListener('pointerdown',e=>{if(!e.target.closest('.row-menu'))qa('.row-menu[open]').forEach(menu=>menu.open=false)});document.addEventListener('keydown',e=>{if(e.key==='Escape')qa('.row-menu[open]').forEach(menu=>{menu.open=false;q('summary',menu)?.focus()})});enhanceAdministration();initCareerManagement();
 qa('main>section').forEach(section=>{const isRequest=['solicitud','revision_solicitud'].includes(section.id),isReport=['reporte_bimestral','revision_reporte'].includes(section.id);if(isRequest||isReport)setupTabs(section,isReport);if(section.id==='solicitud')prepareSolicitudCards(section);if(section.id==='reporte_bimestral'){prepareReportCards();prepareReportDocument(section);}if(/^carta_/.test(section.id))letters(section);if(section.id.startsWith('revision_carta_')){q('form',section)?.classList.add('ui-review-letter');}const cancel=qa('.acciones .cancel[data-target]',section).find(b=>!b.closest('.overlay,dialog,[role=dialog]'));if(cancel&&!q('.ui-back',section)){const back=node('button','detail-back ui-back',arrow+'Volver');back.type='button';back.onclick=()=>cancel.click();section.prepend(back);cancel.classList.add('ui-footer-back')}if(['expediente','gestion_constancias'].includes(section.id)&&document.body.dataset.role==='admin')prepareSearch(section);});enhanceExpedientes();enhanceConstancias();
 setupAssignment();q('main')?.addEventListener('input',event=>{if(event.target.closest('#reporte_bimestral'))limpiarErrorCampoReporteAlumno(event.target);refreshSolicitudCards();refreshReportCards();});
 const dialog=node('dialog','ui-reject-dialog');dialog.innerHTML='<form method="dialog"><h2>Rechazar documento</h2><p>Indica qué debe corregir el alumno.</p><label class="field">Observaciones<textarea id="ui-reason" rows="5" required maxlength="1500"></textarea></label><div class="dialog-actions"><button type="button" class="button secondary" id="ui-reject-cancel">Cancelar</button><button class="button primary" value="confirm">Rechazar</button></div></form>';document.body.append(dialog);q('#ui-reject-cancel').onclick=()=>dialog.close();let rejectionButton=null,rejectionField=null,confirming=false;document.addEventListener('click',e=>{const b=e.target.closest('button.reject');if(!b||confirming||!b.closest('[id^=revision_]'))return;const section=b.closest('section');const field=q('textarea[id*=rechazo],textarea#observaciones',section);if(!field)return;e.preventDefault();e.stopImmediatePropagation();rejectionButton=b;rejectionField=field;q('#ui-reason').value=field.value;dialog.showModal()},true);q('form',dialog).onsubmit=e=>{e.preventDefault();if(!q('#ui-reason').reportValidity())return;rejectionField.value=q('#ui-reason').value;rejectionField.dispatchEvent(new Event('input',{bubbles:true}));dialog.close();confirming=true;rejectionButton.click();confirming=false};
 document.addEventListener('click',e=>{const b=e.target.closest('[data-target]');if(b&&b.closest('nav'))queueMicrotask(sync)});document.addEventListener('invalid',e=>{e.target.closest('.field')?.classList.add('has-error')},true);
 for(const id of records.keys())validationView(id);for(const id of metadata.keys())paintMetadata(id);sync();document.body.classList.add('ui-initialized');let scheduled=false;new MutationObserver(()=>{if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;sync()})}).observe(q('main'),{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','src','data-pdf-source','disabled','readonly']});}
 window.ServicioUI={validaciones:validations,documento,perfil,alumno(data){dashboard=data;},notify};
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

function urlDocumentoAlumno(url, referencia) {
    if (!referencia) return url;
    return url+'?'+new URLSearchParams({idDocumento:referencia.id,idTramite:referencia.idTramite});
}
function validarReferenciaDocumentoAlumno(data, referencia, tipo) {
    if (!referencia) return;
    const documento = tipo === 'solicitud' ? data.solicitud : data;
    if (Number(documento?.id) !== referencia.id || Number(data.idTramite) !== referencia.idTramite)
        throw new Error('Documento no encontrado en el trámite seleccionado.');
}

function datosSolicitudAlumno(estado = 7) { return {
            sexo: document.getElementById("sexo").value || null,
            telefono: document.getElementById("telefono").value || null,
            domicilio: document.getElementById("domicilio").value || null,

            periodo: document.getElementById("periodo").value || null,

            semestre: document.getElementById("semestre").value
                ? parseInt(document.getElementById("semestre").value)
                : null,

            lugarDireccion: document.getElementById("lugar").value || null,
            titularDependencia: document.getElementById("titular").value || null,
            puestoTitularDependencia: document.getElementById("puesto").value || null,
            externo: document.getElementById("modalidad").value === "Externo",
            nombrePrograma: document.getElementById("programa").value || null,
            programaActividades: document.getElementById("programa_actividades").value || null,
            tipoPrograma: document.getElementById("tipo_programa").value || null,

            fechaInicioPrograma: document.getElementById("fecha_inicio").value || null,
            fechaFinPrograma: document.getElementById("fecha_terminacion").value || null,

            dependencia: document.getElementById("dependencia").value || null,
            idCarrera: document.getElementById("carrera").value
                ? parseInt(document.getElementById("carrera").value)
                : null,
            idEstado: estado
        }; }

function datosReporteAlumno(estado = 7) { return {
            numeroReporte: parseInt(document.getElementById("no_reporte").value),
            fechaInicioPeriodo: document.getElementById("inicio_periodo").value || null,
            fechaFinPeriodo: document.getElementById("fin_periodo").value || null,
            horasReportadas: parseInt(document.getElementById("horas").value) || null,
            idEstado: estado,
            evaluaciones: {
                cualitativa: {
                    respuestas: {
                        ...(document.getElementById('reporte_bimestral')._draftSource?.evaluaciones?.cualitativa?.respuestas || {}),
                        "Descripción de actividades": document.getElementById("descripcion_act").value,
                        "Observaciones evaluacion actividades": document.getElementById("evaluacion_actividades_observaciones").value,
                        "Observaciones autoevaluacion": document.getElementById("autoevaluacion_observaciones").value,
                        "Nombre del evaluador": document.getElementById("nombre_evaluador").value,
                        "Cargo del evaluador": document.getElementById("cargo_evaluador").value,
                        "Fecha de evaluación": document.getElementById("fecha_evaluacion").value
                    }
                },
                cuantitativa: {
                    puntuaciones: {
                        ...(document.getElementById('reporte_bimestral')._draftSource?.evaluaciones?.cuantitativa?.puntuaciones || {}),
                        "EvaluacionActividades1": obtenerPuntuacion("evaluacion_actividades_1"),
                        "EvaluacionActividades2": obtenerPuntuacion("evaluacion_actividades_2"),
                        "EvaluacionActividades3": obtenerPuntuacion("evaluacion_actividades_3"),
                        "EvaluacionActividades4": obtenerPuntuacion("evaluacion_actividades_4"),
                        "EvaluacionActividades5": obtenerPuntuacion("evaluacion_actividades_5"),
                        "EvaluacionActividades6": obtenerPuntuacion("evaluacion_actividades_6"),
                        "EvaluacionActividades7": obtenerPuntuacion("evaluacion_actividades_7"),
                        "EvaluacionActividades8": obtenerPuntuacion("evaluacion_actividades_8"),
                        "Autoevaluacion1": obtenerPuntuacion("autoevaluacion_1"),
                        "Autoevaluacion2": obtenerPuntuacion("autoevaluacion_2"),
                        "Autoevaluacion3": obtenerPuntuacion("autoevaluacion_3"),
                        "Autoevaluacion4": obtenerPuntuacion("autoevaluacion_4"),
                        "Autoevaluacion5": obtenerPuntuacion("autoevaluacion_5"),
                        "Autoevaluacion6": obtenerPuntuacion("autoevaluacion_6"),
                        "Autoevaluacion7": obtenerPuntuacion("autoevaluacion_7")
                    }
                }
            }
        }; }

// Borradores compartidos por la SPA y la futura PWA. Nunca guarda PDFs ni envía a revisión.
window.BorradoresAlumno = (() => {
    const contexts = new Map(), generations = new Map();
    let dbPromise, restoring = false;
    const database = () => dbPromise ||= new Promise((resolve,reject) => {
        const request=indexedDB.open('servicio-social-borradores',1);
        request.onupgradeneeded=()=>request.result.createObjectStore('borradores',{keyPath:'key'});
        request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
    });
    async function local(action,value){
        const db=await database();
        return new Promise((resolve,reject)=>{
            const tx=db.transaction('borradores',action==='get'?'readonly':'readwrite'),store=tx.objectStore('borradores');
            const request=action==='get'?store.get(value):action==='put'?store.put(value):store.delete(value);
            let result;request.onsuccess=()=>result=request.result;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
        });
    }
    function editable(id){
        const section=document.getElementById(id);
        return section&&!section.hidden&&section.dataset.historicalRecord!=='true'&&section.dataset.documentReadonly!=='true'
            &&!section.classList.contains('student-view-loading')&&!section.classList.contains('student-view-load-error')
            &&(id==='solicitud'?!document.getElementById('telefono').disabled:!document.getElementById('horas').disabled);
    }
    const serialize=id=>id==='solicitud'?datosSolicitudAlumno(7):datosReporteAlumno(7);
    function fields(id){return Object.fromEntries([...document.querySelectorAll('#'+id+' input[id],#'+id+' select[id],#'+id+' textarea[id]')].filter(e=>e.type!=='file'&&e.type!=='radio'&&!e.readOnly&&!e.disabled&&!e.closest('.field')?.hidden).map(e=>[e.id,e.type==='checkbox'?e.checked:e.value]));}
    function indicator(ctx,message,conflict=false){
        const section=document.getElementById(ctx.id);let status=section.querySelector(':scope>.draft-save-status');
        if(!status){status=document.createElement('div');status.className='draft-save-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');section.append(status);}
        status.replaceChildren(document.createTextNode(message));
        if(/Pendiente de sincronizar|No se pudo guardar/.test(message)){
            const retry=document.createElement('button');retry.type='button';retry.className='text-button';retry.textContent='Reintentar';retry.onclick=()=>void flush(ctx);status.append(retry);
        }
    }
    function restore(ctx,values){restoring=true;try{for(const [id,value]of Object.entries(values||{})){const control=document.getElementById(id);if(!control||!control.closest('#'+ctx.id)||control.disabled||control.readOnly)continue;if(control.type==='checkbox')control.checked=value;else control.value=value;control.dispatchEvent(new Event('change',{bubbles:true}));}}finally{restoring=false;}}
    const record=ctx=>({key:ctx.key,account:ctx.account,kind:ctx.id,numero:ctx.numero,endpoint:ctx.endpoint,version:ctx.version,documentId:ctx.documentId,tramite:ctx.tramite,data:ctx.data,fields:ctx.fields,updatedAt:Date.now()});
    function persist(ctx){const entry=record(ctx);ctx.localWrites=(ctx.localWrites||Promise.resolve()).catch(()=>{}).then(()=>local('put',entry)).catch(()=>{ctx.localFailed=true;indicator(ctx,'No se pudo guardar en este dispositivo.');});return ctx.localWrites;}
    function removeLocal(ctx,key){ctx.localWrites=(ctx.localWrites||Promise.resolve()).catch(()=>{}).then(()=>local('delete',key)).catch(()=>{});return ctx.localWrites;}
    function clearTimers(ctx){clearTimeout(ctx.timer);clearTimeout(ctx.maxTimer);ctx.timer=null;ctx.maxTimer=null;}
    function change(ctx,force=false){
        if(ctx.paused||!editable(ctx.id))return;
        const data=serialize(ctx.id),hash=JSON.stringify(data);
        if(!force&&hash===ctx.hash)return;
        ctx.data=data;ctx.fields=fields(ctx.id);ctx.hash=hash;
        if(ctx.hash===ctx.savedHash)return;
        void persist(ctx);indicator(ctx,'Cambios pendientes de guardar');

        clearTimeout(ctx.timer);ctx.timer=setTimeout(()=>void flush(ctx),5000);
        if(!ctx.maxTimer)ctx.maxTimer=setTimeout(()=>void flush(ctx),30000);
    }
    async function flush(ctx){
        if(ctx.flight)return ctx.flight;
        if(ctx.paused)return false;
        if(ctx.hash===ctx.savedHash)return true;
        clearTimers(ctx);
        if(ctx.localOnly){await persist(ctx);return !ctx.localFailed;}
        ctx.flight=(async()=>{
            await ctx.localWrites;
            const sent={...ctx.data,id:ctx.documentId||0,idTramite:ctx.tramite||null,versionBorrador:ctx.version};
            if(ctx.id==='reporte_bimestral')sent.idTramite=ctx.tramite;
            else sent.idCarrera=Number(sent.idCarrera)||0;
            const sentHash=ctx.hash;
            indicator(ctx,'Guardando…');
            try{
                const response=await fetch(ctx.endpoint,{uiBackground:true,method:'PUT',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(sent)});
                if(!response.ok){
                    if(response.status===409){indicator(ctx,'No se pudo guardar. El documento ya no permite edición.');}
                    else indicator(ctx,response.status===401||response.status===403?'Inicia sesión para sincronizar. Tu copia local se conservó.':'Guardado en este dispositivo · Pendiente de sincronizar');
                    return false;
                }
                const result=await response.json();
                if(Number(result.idAlumno)!==ctx.account||!result.versionBorrador)throw new Error('Respuesta de guardado inválida');
                const oldKey=ctx.key;
                ctx.documentId=Number(result.id);ctx.tramite=Number(result.idTramite);ctx.version=result.versionBorrador;ctx.savedHash=sentHash;
                ctx.key=ctx.account+':'+ctx.id+':'+ctx.tramite+':'+ctx.numero;
                if(ctx.id==='solicitud')referenciasDocumentosAlumno.set('solicitud',{id:ctx.documentId,idTramite:ctx.tramite});
                else{referenciasReportesAlumno.set(ctx.numero,ctx.documentId);referenciasDocumentosAlumno.set('reporte_bimestral:'+ctx.numero,{id:ctx.documentId,idTramite:ctx.tramite});}
                await ctx.localWrites;
                if(oldKey!==ctx.key)await removeLocal(ctx,oldKey);
                if(ctx.hash===sentHash){await removeLocal(ctx,ctx.key);indicator(ctx,ctx.hash===sentHash?'Guardado':'Cambios pendientes de guardar');}
                else{await persist(ctx);indicator(ctx,'Cambios pendientes de guardar');ctx.timer=setTimeout(()=>void flush(ctx),5000);}
                return true;
            }catch{indicator(ctx,ctx.localFailed?'No se pudo guardar. Reintentar al recuperar conexión.':'Guardado en este dispositivo · Pendiente de sincronizar');return false;}
        })();
        try{return await ctx.flight;}finally{ctx.flight=null;}
    }
    async function cargar(id){
        if(!editable(id))return;
        const generation=(generations.get(id)||0)+1;generations.set(id,generation);
        const previous=contexts.get(id);if(previous){clearTimers(previous);if(previous.flight)await previous.flight;previous.paused=true;}
        const numero=id==='reporte_bimestral'?Number(document.getElementById('no_reporte').value):0;
        const baseline=JSON.stringify(serialize(id));
        const url=id==='solicitud'?'/api/tramites/borrador':'/api/ReporteBimestral/'+numero+'/borrador';
        try{
            let data=document.getElementById(id)._draftSource;
            if(!data?.versionBorrador){
                const response=await fetch(url,{credentials:'include',cache:'no-store'});
                if(!response.ok)return;
                data=await response.json();
            }
            if(generations.get(id)!==generation||!editable(id))return;
            const loadedDocument=id==='solicitud'?data.solicitud:data,estado=Number(loadedDocument?.idEstado??7);
            if(!data.versionBorrador||!(Number(data.idAlumno)>0)||data.esSoloLectura||![0,2,7].includes(estado))return;
            const ctx={id,numero,account:Number(data.idAlumno),documentId:Number(loadedDocument?.id)||0,tramite:Number(data.idTramite)||0,version:data.versionBorrador,
                endpoint:id==='solicitud'?'/api/tramites/borrador':'/api/ReporteBimestral/borrador',localOnly:estado===2,paused:false};
            ctx.key=ctx.account+':'+id+':'+ctx.tramite+':'+numero;ctx.data=serialize(id);ctx.fields=fields(id);ctx.hash=JSON.stringify(ctx.data);ctx.savedHash=baseline;contexts.set(id,ctx);
            const saved=await local('get',ctx.key).catch(()=>{ctx.localFailed=true;return null;});
            if(generations.get(id)!==generation||!editable(id))return;
            if(saved){if(Number(saved.documentId)===ctx.documentId){restore(ctx,saved.fields);change(ctx,true);}}
            else if(ctx.hash!==ctx.savedHash)change(ctx,true);else indicator(ctx,'');
        }catch{/* La carga principal muestra el error; no se afirma que el borrador esté guardado. */}
    }
    function salirVista(){for(const ctx of contexts.values())if(!ctx.paused){if(ctx.hash!==ctx.savedHash)void persist(ctx);void flush(ctx);}}
    async function antesAccion(id){
        const ctx=contexts.get(id);if(!ctx||ctx.paused)return true;
        clearTimers(ctx);if(ctx.flight)await ctx.flight;
        if(ctx.localOnly){await persist(ctx);return !ctx.localFailed;}
        if(ctx.hash!==ctx.savedHash&&!await flush(ctx))return false;
        return ctx.hash===ctx.savedHash;
    }
    async function accionGuardada(id,enviado){const ctx=contexts.get(id);if(ctx){clearTimers(ctx);ctx.paused=true;await removeLocal(ctx,ctx.key);}document.getElementById(id)._draftSource=null;if(!enviado&&editable(id))await cargar(id);}
    document.addEventListener('input',event=>{if(restoring||event.target.type==='file')return;const section=event.target.closest('main>section');const ctx=section&&contexts.get(section.id);if(ctx)change(ctx);});
    document.addEventListener('change',event=>{if(restoring||event.target.type==='file')return;const section=event.target.closest('main>section');const ctx=section&&contexts.get(section.id);if(ctx)change(ctx);});
    window.addEventListener('online',()=>{for(const ctx of contexts.values())if(!ctx.paused)void flush(ctx);});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)salirVista();else for(const ctx of contexts.values())if(!ctx.paused)void flush(ctx);});
    document.addEventListener('click',event=>{if(event.target.closest('.cerrar-sesion')&&!window.ArchivosPendientesAlumno?.tienePendientes())for(const ctx of contexts.values()){clearTimers(ctx);ctx.paused=true;}},true);
    function referencia(id){
        const ctx=contexts.get(id);
        if(ctx&&!ctx.paused&&(id!=='reporte_bimestral'||ctx.numero===Number(document.getElementById('no_reporte').value)))
            return {id:ctx.documentId,idTramite:ctx.tramite||null,versionBorrador:ctx.version};
        const source=document.getElementById(id)?._draftSource,doc=id==='solicitud'?source?.solicitud:source;
        return source?{id:doc?.id||0,idTramite:source.idTramite,versionBorrador:source.versionBorrador}:{};
    }
    async function antesLectura(id){const ctx=contexts.get(id);if(ctx?.flight)await ctx.flight;}
    return {cargar,salirVista,antesAccion,accionGuardada,referencia,antesLectura};
})();

// El PDF seleccionado todavía no forma parte del borrador guardado en el servidor.
window.ArchivosPendientesAlumno = (() => {
    const frames = {carta_presentacion_firmada:'iframeCartaPresentacion',carta_compromiso_firmada:'iframeCartaCompromiso',carta_terminacion_firmada:'iframeCartaTerminacion',reporte_firmado:'iframeReporteBimestral'};
    let dialog, pending, previousFocus;
    const inputs = () => [...document.querySelectorAll('main>section:not([hidden]) input[type=file]')].filter(input => frames[input.id] && input.files?.length);
    function close() { pending=null;dialog.close();previousFocus?.isConnected && previousFocus.focus(); }
    function confirmarSalida(action) {
        if (!inputs().length) return false;
        if (!dialog) {
            dialog=document.createElement('dialog');dialog.className='student-discard-file-dialog';dialog.setAttribute('aria-labelledby','discard-file-title');dialog.setAttribute('aria-describedby','discard-file-description');
            dialog.innerHTML='<h2 id="discard-file-title">¿Descartar el archivo?</h2><p id="discard-file-description">El PDF seleccionado aún no se ha enviado. Si sales, tendrás que seleccionarlo de nuevo.</p><div class="dialog-actions"><button type="button" class="button secondary">Seguir editando</button><button type="button" class="button danger">Descartar y salir</button></div>';
            document.body.append(dialog);
            dialog.querySelector('.secondary').onclick=close;
            dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
            dialog.querySelector('.danger').onclick=()=>{
                const action=pending;pending=null;
                for(const input of inputs()) {input.value='';limpiarVistaPreviaArchivoAlumno(frames[input.id]);input.dispatchEvent(new Event('change',{bubbles:true}));}
                dialog.close();action?.();
            };
        }
        if(dialog.open)return true;
        pending=action;previousFocus=document.activeElement;dialog.showModal();dialog.querySelector('.secondary').focus();return true;
    }
    document.addEventListener('click',event=>{
        const target=event.target.closest('[data-target],.ui-back,#ui-mobile-back,.cerrar-sesion,header>a');
        if(!target||target.closest('dialog,.overlay')||!inputs().length)return;
        event.preventDefault();event.stopImmediatePropagation();confirmarSalida(()=>target.click());
    },true);
    window.addEventListener('beforeunload',event=>{if(inputs().length){event.preventDefault();event.returnValue='';}});
    return {confirmarSalida,tienePendientes:()=>inputs().length>0};
})();
