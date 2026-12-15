document.addEventListener('DOMContentLoaded', function () {
    let documentoActual = 'Reporte';
    let tipoActual = 'encabezado';
    let solicitudPieActual = 0;

    prepararModales();
    prepararFormularioFirma();
    prepararFormularioDocumento('encabezado', 'modal-subir-header', 'header');
    prepararBotonPruebaEncabezado();
    prepararFormularioPie('modal-subir-footer', 'POST', 'footer_clave', 'footer_revision');
    prepararFormularioPie('modal-ver-footer', 'PUT', 'ver_footer_clave', 'ver_footer_revision');

    cargarEstadoFirma();
    cargarEstadosDocumentos();
    cargarFirmanteConstancia();
    prepararFormularioFirmante();

    async function cargarFirmanteConstancia() {
        const response = await fetch('/api/configuracion/firmante');
        if (!response.ok) return;
        const firmante = await response.json();
        document.getElementById('editar-firmante-nombre').value = firmante.nombre || '';
        document.getElementById('editar-firmante-puesto').value = firmante.puesto || '';
    }

    function prepararFormularioFirmante() {
        const form = document.getElementById('form-firmante-constancia');
        if (!form) return;
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const errores = form.querySelector('.validation-summary-errors');
            errores.textContent = '';
            try {
                const response = await fetch('/api/configuracion/firmante', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        nombre: document.getElementById('editar-firmante-nombre').value,
                        puesto: document.getElementById('editar-firmante-puesto').value
                    })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.mensaje || 'No se pudo guardar el firmante.');
                document.getElementById('modal-editar-firmante').classList.add('invisible');
                mostrarAvisoAdmin(data.mensaje);
            } catch (error) {
                errores.textContent = error.message;
            }
        });
    }

    function prepararModales() {
        document.querySelectorAll('#firma_Digital .abrir-modal, #header_footer .abrir-modal').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.dataset.modal === 'modal-ver-header' && btn.dataset.previewUrl) {
                    if (/\.pdf(?:$|[?#])/i.test(btn.dataset.previewUrl)) {
                        window.descargarPdfArchivo(btn.dataset.previewUrl).catch(error=>mostrarAvisoAdmin(error.message));
                    } else { window.open(btn.dataset.previewUrl, '_blank', 'noopener'); }
                    return;
                }
                if (btn.dataset.tipo) tipoActual = btn.dataset.tipo;
                if (btn.dataset.documento) documentoActual = btn.dataset.documento;

                const modal = document.getElementById(btn.dataset.modal);
                if (modal) {
                    limpiarModal(modal.id);
                    modal.classList.remove('invisible');
                }

                if (btn.dataset.modal === 'modal-ver-firma') {
                    cargarFirmaEnModal();
                }

                if (btn.dataset.modal === 'modal-editar-firmante') {
                    cargarFirmanteConstancia();
                }

                if (btn.dataset.modal === 'modal-ver-header') {
                    cargarDocumentoEnModal('encabezado', documentoActual);
                }

                if (btn.dataset.modal === 'modal-ver-footer') {
                    cargarPieEnModal(documentoActual);
                }
            });
        });

        document.querySelectorAll('#firma_Digital .cancel, #header_footer .cancel').forEach(btn => {
            btn.addEventListener('click', e => {
                e.preventDefault();
                const modal = btn.closest('.overlay');
                if (modal) {
                    limpiarModal(modal.id);
                    modal.classList.add('invisible');
                }
            });
        });
    }

    function mostrarCargaConfiguracion(lista, cargando) {
        lista.setAttribute('aria-busy', String(cargando));
        let aviso = lista.querySelector('.admin-config-loading');
        if (cargando && !aviso) {
            aviso = document.createElement('li');
            aviso.className = 'admin-config-loading ui-loading-lines';
            aviso.setAttribute('role', 'status');
            aviso.setAttribute('aria-label', 'Cargando configuración');
            lista.append(aviso);
        }
        if (aviso) aviso.hidden = !cargando;
    }

    async function cargarEstadoFirma() {
        const listaFirma = document.querySelector('.lista-documentos[data-tipo="firma"]') || document.querySelectorAll('.lista-documentos')[0];
        if (!listaFirma) return;

        const itemSubir = listaFirma.querySelector('[data-accion="subir"]') || listaFirma.querySelectorAll('li')[0];
        const itemReemplazar = listaFirma.querySelector('[data-accion="reemplazar"]') || listaFirma.querySelectorAll('li')[1];

        if (!itemSubir || !itemReemplazar) return;

        mostrarCargaConfiguracion(itemSubir.closest(".lista-documentos"), true);
        itemSubir.hidden = true;
        itemReemplazar.hidden = true;

        try {
            const response = await fetch('/api/configuracion/firma');
            const data = await response.json();

            if (!response.ok) throw new Error(data.mensaje);

            mostrarReemplazar(itemSubir, itemReemplazar, data.fecha);
            if (data.url) { let preview = itemReemplazar.querySelector(".ui-signature-preview"); if (!preview) { preview = document.createElement("img"); preview.className = "ui-signature-preview"; preview.alt = "Firma institucional configurada"; itemReemplazar.prepend(preview); } preview.src = data.url; }
        } catch {
            mostrarSubir(itemSubir, itemReemplazar);
        } finally {
            mostrarCargaConfiguracion(itemSubir.closest(".lista-documentos"), false);
        }
    }

    async function cargarEstadoDocumento(tipo, documento) {
        const lista = document.querySelector(`.lista-documentos[data-tipo="${tipo}"][data-documento="${documento}"]`);
        if (!lista) return;

        const itemSubir = lista.querySelector('[data-accion="subir"]');
        const itemReemplazar = lista.querySelector('[data-accion="reemplazar"]');

        if (!itemSubir || !itemReemplazar) return;

        mostrarCargaConfiguracion(itemSubir.closest(".lista-documentos"), true);
        itemSubir.hidden = true;
        itemReemplazar.hidden = true;

        try {
            const response = await fetch(`/api/configuracion/${tipo}/${documento}`);
            const data = await response.json();

            if (!response.ok) throw new Error(data.mensaje);

            const fecha = tipo === 'pie' ? formatearRevision(data.revision) : data.fecha;
            mostrarReemplazar(itemSubir, itemReemplazar, fecha);
            if (tipo === 'encabezado') lista.querySelectorAll('[data-modal="modal-ver-header"]').forEach(button => { button.dataset.previewUrl = data.url || ''; });
        } catch {
            mostrarSubir(itemSubir, itemReemplazar);
        } finally {
            mostrarCargaConfiguracion(itemSubir.closest(".lista-documentos"), false);
        }
    }

    async function cargarEstadosDocumentos() {
        const documentos = document.querySelectorAll('.lista-documentos[data-tipo][data-documento]');

        await Promise.all([...documentos].map(lista =>
            cargarEstadoDocumento(lista.dataset.tipo, lista.dataset.documento)));
    }

    function prepararFormularioFirma() {
        const form = document.querySelector('#modal-subir-firma form');
        if (!form) return;

        form.addEventListener('submit', async function (e) {
            e.preventDefault();

            const archivo = document.getElementById('firma').files[0];
            const errores = form.querySelector('.validation-summary-errors');
            errores.textContent = '';

            try {
                const base64Png = await convertirImagenAPng(archivo);

                const response = await fetch('/api/configuracion/imagen', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        base64: base64Png,
                        carpeta: 'firma',
                        nombreArchivo: archivo.name
                    })
                });

                const data = await response.json();

                if (!response.ok) {
                    errores.textContent = data.mensaje;
                    return;
                }

                limpiarModal('modal-subir-firma');
                document.getElementById('modal-subir-firma').classList.add('invisible');
                await cargarEstadoFirma();
                mostrarAvisoAdmin(data.mensaje || 'Firma actualizada.');
            } catch (error) {
                errores.textContent = error.message;
            }
        });
    }

    function prepararFormularioDocumento(tipo, modalId, inputId) {
        const form = document.querySelector(`#${modalId} form`);
        if (!form) return;

        form.addEventListener('submit', async function (e) {
            e.preventDefault();

            const archivo = document.getElementById(inputId).files[0];
            const errores = form.querySelector('.validation-summary-errors');
            errores.textContent = '';

            try {
                const base64Png = await convertirImagenAPng(archivo);
                const carpeta = esParteReporte(documentoActual)
                    ? 'encabezados/Reporte'
                    : `encabezados/${documentoActual}`;
                const nombreArchivo = `${obtenerFechaArchivo()}-${documentoActual}-${tipo}-${obtenerHoraArchivo()}.png`;

                const response = await fetch('/api/configuracion/imagen', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        base64: base64Png,
                        carpeta: carpeta,
                        nombreArchivo: nombreArchivo
                    })
                });

                const data = await response.json();

                if (!response.ok) {
                    errores.textContent = data.mensaje;
                    return;
                }

                limpiarModal(modalId);
                document.getElementById(modalId).classList.add('invisible');
                await cargarEstadoDocumento(tipo, documentoActual);
                mostrarAvisoAdmin(data.mensaje || 'Encabezado actualizado.');
            } catch (error) {
                errores.textContent = error.message;
            }
        });
    }

    function prepararBotonPruebaEncabezado() {
        const boton = document.getElementById('btn-probar-encabezado');
        const input = document.getElementById('header');
        const errores = document.querySelector('#modal-subir-header .validation-summary-errors');

        if (!boton || !input || !errores) return;

        boton.addEventListener('click', async function () {
            errores.textContent = '';
            try {
                const base64Png = await convertirImagenAPng(input.files[0]);
                await generarPdfPrueba(base64Png, documentoActual);
            } catch (error) {
                errores.textContent = error.message;
            }
        });
    }

    function prepararFormularioPie(modalId, metodo, claveId, revisionId) {
        const form = document.querySelector(`#${modalId} form`);
        if (!form) return;

        form.addEventListener('submit', async function (e) {
            e.preventDefault();

            const clave = document.getElementById(claveId).value.trim();
            const revisionMes = document.getElementById(revisionId).value;
            const errores = form.querySelector('.validation-summary-errors');
            errores.textContent = '';

            try {
                if (!revisionMes) throw new Error('Selecciona la fecha de revision.');

                const response = await fetch('/api/configuracion/pie', {
                    method: metodo,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        nombreDocumento: documentoActual,
                        clave: clave,
                        revision: `${revisionMes}-01`
                    })
                });

                const data = await response.json();

                if (!response.ok) {
                    errores.textContent = data.mensaje;
                    return;
                }

                limpiarModal(modalId);
                document.getElementById(modalId).classList.add('invisible');
                await cargarEstadoDocumento('pie', documentoActual);
               mostrarAvisoAdmin(data.mensaje || 'Pie de página actualizado.');
            } catch (error) {
                errores.textContent = error.message;
            }
        });
    }

    async function cargarFirmaEnModal() {
        limpiarImagen('img_firma');

        const response = await fetch('/api/configuracion/firma');
        const data = await response.json();

        if (response.ok) {
            document.getElementById('img_firma').src = data.url;
            document.querySelector('#modal-ver-firma #ver_fecha').value = data.fecha;
        } else {
            mostrarAvisoAdmin('No se encontro la firma: ' + data.mensaje);
        }
    }

    async function cargarDocumentoEnModal(tipo, documento) {
        limpiarImagen('img_header');

        const response = await fetch(`/api/configuracion/${tipo}/${documento}`);
        const data = await response.json();

        if (response.ok) {
            document.getElementById('img_header').src = data.url;
        } else {
            mostrarAvisoAdmin(`No se encontro el ${tipo}: ` + data.mensaje);
        }
    }

    async function cargarPieEnModal(documento) {
        const solicitudActual = ++solicitudPieActual;
        document.getElementById('ver_footer_clave').value = '';
        document.getElementById('ver_footer_revision').value = '';

        const response = await fetch(`/api/configuracion/pie/${documento}`);
        const data = await response.json();

        if (solicitudActual !== solicitudPieActual || documento !== documentoActual) return;

        if (response.ok) {
            document.getElementById('ver_footer_clave').value = data.clave || '';
            document.getElementById('ver_footer_revision').value = obtenerMesInput(data.revision);
        } else {
            mostrarAvisoAdmin('No se encontro el pie de pagina: ' + data.mensaje);
        }
    }

    function mostrarReemplazar(itemSubir, itemReemplazar, fechaCarga) {
        itemSubir.hidden = true;
        itemReemplazar.hidden = false;
        itemSubir.style.display = 'none';
        itemReemplazar.style.display = '';

        const fecha = itemReemplazar.closest('#firma_Digital')
            ? itemReemplazar.querySelector('.signature-information > span:not(.signature-status), span:not(.signature-status)')
            : itemReemplazar.querySelector('.document-upload-date');
        if (fecha) {
            const fechaVisible = String(fechaCarga ?? '').replace(/^[^\d]*(?=\d)/u, '');
            fecha.textContent = fechaVisible;
        }
    }

    function mostrarSubir(itemSubir, itemReemplazar) {
        itemSubir.hidden = false;
        itemReemplazar.hidden = true;
        itemSubir.style.display = '';
        itemReemplazar.style.display = 'none';
    }

    function limpiarModal(modalId) {
        const modal = document.getElementById(modalId);
        if (!modal) return;

        modal.querySelectorAll('form').forEach(form => form.reset());

        modal.querySelectorAll('input[type="file"]').forEach(input => {
            input.value = '';
        });

        modal.querySelectorAll('.validation-summary-errors').forEach(error => {
            error.textContent = '';
        });

        if (modalId === 'modal-ver-firma') limpiarImagen('img_firma');
        if (modalId === 'modal-ver-header') limpiarImagen('img_header');
        if (modalId === 'modal-ver-footer') solicitudPieActual++;
    }

    function limpiarImagen(imgId) {
        const img = document.getElementById(imgId);
        if (!img) return;

        img.removeAttribute('src');
    }



    if (!document.getElementById('validacion_solicitud')) {
    const label_nav = document.getElementById('label-navigation');
    const nav = document.querySelector('nav');

    //Cambiar visibilidad del panel de navegacion
    window.addEventListener('click', function (e) {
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


    //En caso de que venga de otra página (Navegar de firma digital al resto de admin)
    const hash = window.location.hash; // Obtiene el #
    if (hash) {
        const targetId = hash.replace('#', '');
        if (hash != 'dashboard') {
            const dashboard = document.getElementById('dashboard');
            if (dashboard) dashboard.hidden = true;
        }
        const targetSection = document.getElementById(targetId);

        if (targetSection) {
            CambiarVista(targetId);
        }
    }

    //Todo esto es la lógica de cambiar de vistas y guardar la vista actual en el ss, 
    // cargarlo y eliminarlo
    const btnCerrarSesion = document.querySelector('.cerrar-sesion');
    const vistaGuardada = sessionStorage.getItem('idVista');
    if (vistaGuardada) {
        CambiarVista(vistaGuardada);
    }

    const tabs = Array.from(document.querySelectorAll(".tab-button"));

    document.querySelectorAll('[data-target]').forEach(btn => {
        btn.addEventListener('click', () => {
            const idDestino = btn.getAttribute('data-target');

            //Actualizacion para mostrar las tabs de gestion
            if (tabs.includes(btn)) {
                tabs.forEach(p => p.classList.remove('active'));
                btn.classList.add('active');
            }

            CambiarVista(idDestino);
        });
    });

    btnCerrarSesion.addEventListener('click', function (e) {
        e.preventDefault();
        sessionStorage.removeItem('idVistaAdmin');
        window.location.href = '/api/auth/logout';
    });

    function CambiarVista(idVista) {
        const VistaDestino = document.getElementById(idVista);
        if (VistaDestino) {
            // 1. Ocultar todas las secciones
            document.querySelectorAll('section').forEach(s => s.hidden = true);

            // 2. Mostrar y guardar la sección con IdVista
            VistaDestino.hidden = false;
            sessionStorage.setItem('idVistaAdmin', idVista);
        }
    }
    }


});

function convertirImagenAPng(archivo) {
    return new Promise((resolve, reject) => {
        if (!archivo) {
            reject(new Error('Selecciona una imagen PNG o JPG.'));
            return;
        }

        if (archivo.type !== 'image/png' && archivo.type !== 'image/jpeg') {
            reject(new Error('Solo se permiten imagenes PNG o JPG.'));
            return;
        }

        const reader = new FileReader();

        reader.onload = function (e) {
            const img = new Image();

            img.onload = function () {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;

                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);

                resolve(canvas.toDataURL('image/png'));
            };

            img.onerror = () => reject(new Error('No se pudo procesar la imagen.'));
            img.src = e.target.result;
        };

        reader.onerror = () => reject(new Error('No se pudo procesar la imagen.'));
        reader.readAsDataURL(archivo);
    });
}

function obtenerFechaArchivo() {
    const hoy = new Date();
    const year = hoy.getFullYear();
    const month = String(hoy.getMonth() + 1).padStart(2, '0');
    const day = String(hoy.getDate()).padStart(2, '0');

    return `${year}${month}${day}`;
}

function obtenerHoraArchivo() {
    const hoy = new Date();
    const hours = String(hoy.getHours()).padStart(2, '0');
    const minutes = String(hoy.getMinutes()).padStart(2, '0');
    const seconds = String(hoy.getSeconds()).padStart(2, '0');

    return `${hours}${minutes}${seconds}`;
}

function obtenerMesInput(fecha) {
    if (!fecha) return '';
    return fecha.substring(0, 7);
}

function formatearRevision(fecha) {
    if (!fecha) return '';

    const mesInput = obtenerMesInput(fecha);
    const partes = mesInput.split('-');

    if (partes.length !== 2) return fecha;

    return `${partes[1]}/${partes[0]}`;
}

function esParteReporte(documento) {
    return [
        'Reporte',
        'AutoevaluacionPrestador',
        'EvaluacionPrestador',
        'EvaluacionActividades'
    ].includes(documento);
}

async function generarPdfPrueba(encabezadoBase64, nombreDocumento) {
    const response = await fetch('/api/configuracion/encabezado/prueba', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64: encabezadoBase64, nombreDocumento: nombreDocumento })
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.mensaje || 'No se pudo generar el PDF de prueba.');
    }

    const pdf = await response.blob();
    window.descargarBlobPdf(pdf, 'prueba-encabezado.pdf');
}
