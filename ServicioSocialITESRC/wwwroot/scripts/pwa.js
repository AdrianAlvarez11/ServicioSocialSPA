// Mensajes compartidos: código, motivo y acción. No cambia las reglas ni los estados del trámite.
window.MensajesUI = (() => {
    const catalogo = {
        "VAL-001": [
                "Falta un dato obligatorio.",
                "Completa el campo indicado."
        ],
        "VAL-002": [
                "El dato no tiene un formato válido.",
                "Revisa el formato e introdúcelo de nuevo."
        ],
        "VAL-003": [
                "El texto no tiene la longitud permitida.",
                "Ajusta la cantidad de caracteres indicada."
        ],
        "VAL-004": [
                "El valor está fuera del rango permitido.",
                "Introduce un valor dentro del rango indicado."
        ],
        "VAL-005": [
                "El número no tiene el incremento permitido.",
                "Introduce un número entero o respeta el incremento indicado."
        ],
        "VAL-006": [
                "El teléfono debe tener 10 dígitos.",
                "Escribe solo números, sin espacios ni guiones."
        ],
        "VAL-007": [
                "El correo electrónico no tiene un formato válido.",
                "Escribe una dirección como nombre@dominio.com."
        ],
        "VAL-008": [
                "El número de control no es válido.",
                "Usa 8 caracteres, como 221G0321, con una letra de carrera registrada."
        ],
        "VAL-009": [
                "La fecha no es válida.",
                "Selecciona una fecha completa en el calendario."
        ],
        "VAL-010": [
                "La fecha está fuera del periodo permitido.",
                "Selecciona una fecha dentro de los años indicados."
        ],
        "VAL-011": [
                "La fecha de inicio debe ser anterior a la fecha de terminación.",
                "Ajusta una de las fechas; no pueden ser iguales ni estar invertidas."
        ],
        "VAL-012": [
                "Falta seleccionar una opción.",
                "Selecciona una de las opciones disponibles."
        ],
        "ARC-001": [
                "No se seleccionó un archivo o el archivo está vacío.",
                "Selecciona un archivo con contenido e inténtalo de nuevo."
        ],
        "ARC-002": [
                "El archivo debe estar en formato PDF.",
                "Selecciona un archivo con extensión .pdf."
        ],
        "ARC-003": [
                "La imagen debe estar en formato PNG o JPG.",
                "Selecciona una imagen .png, .jpg o .jpeg."
        ],
        "ARC-004": [
                "El archivo supera el tamaño permitido.",
                "Selecciona un archivo de hasta 10 MB."
        ],
        "ARC-005": [
                "No se pudo leer o procesar el archivo.",
                "Vuelve a seleccionarlo; si el problema continúa, utiliza otro archivo."
        ],
        "DOC-001": [
                "El documento o registro no está disponible.",
                "Vuelve al listado o expediente y abre un registro disponible."
        ],
        "DOC-002": [
                "El estado actual no permite realizar esta acción.",
                "Actualiza la vista y consulta las acciones disponibles."
        ],
        "DOC-003": [
                "Todavía no se cumplen los requisitos para continuar.",
                "Completa los requisitos indicados antes de volver a intentarlo."
        ],
        "DOC-004": [
                "Los datos ya no corresponden al documento seleccionado.",
                "Vuelve a abrirlo desde el expediente o listado antes de continuar."
        ],
        "ADM-001": [
                "Ya existe un registro con esos datos.",
                "Utiliza datos distintos o edita el registro existente."
        ],
        "SES-001": [
                "La sesión terminó o no se ha iniciado.",
                "Inicia sesión de nuevo para continuar."
        ],
        "SES-002": [
                "No tienes permiso para realizar esta acción.",
                "Accede con la cuenta autorizada para ese trámite."
        ],
        "RED-001": [
                "No se pudo conectar con el servidor.",
                "Comprueba tu conexión y vuelve a intentarlo."
        ],
        "SIS-001": [
                "No fue posible completar la operación.",
                "Inténtalo de nuevo; si el problema continúa, comunícate con Servicio Social."
        ],
        "SIS-002": [
                "Falta una configuración necesaria para generar el documento.",
                "Solicita al administrador que revise el encabezado, el pie de página y la firma."
        ]
};
    const api = {mostrarCodigos:true, catalogo};
    const frase = value => String(value).trim().replace(/[.;\s]+$/u,'')+'.';
    function crear(codigo, motivo, accion) {
        const entrada=catalogo[codigo]||catalogo['SIS-001'];
        const texto=frase(motivo||entrada[0]);
        const yaExplicaAccion=!accion&&/\. (Completa|Escribe|Selecciona|Introduce|Reduce|Ajusta|Vuelve|Actualiza|Abre|Usa|Utiliza|Revisa|Inicia|Accede|Comprueba|Solicita|Corrige|Inténtalo|Comunícate)\b/u.test(texto);
        return (api.mostrarCodigos?'['+codigo+'] ':'')+texto+(yaExplicaAccion?'':' '+frase(accion||entrada[1]));
    }
    const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    function normalizar(valor) {
        const mensaje=String(valor??'').trim();
        if(!mensaje)return '';
        if(!api.mostrarCodigos&&/\. (Completa|Escribe|Selecciona|Introduce|Reduce|Ajusta|Vuelve|Actualiza|Abre|Usa|Utiliza|Revisa|Inicia|Accede|Comprueba|Solicita|Corrige|Inténtalo|Comunícate)\b/u.test(mensaje))return mensaje.replace(/^\[[A-Z]{3}-\d{3}\]\s*/,'');
        const prefijo=mensaje.match(/^\[([A-Z]{3}-\d{3})\]\s*/);
        if(prefijo&&catalogo[prefijo[1]])return api.mostrarCodigos?mensaje:mensaje.slice(prefijo[0].length);
        const t=norm(mensaje),has=(...parts)=>parts.some(part=>t.includes(part));
        let codigo,conservar=true;
        if(has('failed to fetch','networkerror','network error','error de red','error al conectar','conectar con el servidor')){codigo='RED-001';conservar=false;}
        else if(has('<html','<!doctype','system.','microsoft.','exception','stack trace','sql','data too long','duplicate entry')){codigo='SIS-001';conservar=false;}
        else if(has('encabezado','pie de pagina','firma digital')&&has('no se','falta','no tiene','no fue'))codigo='SIS-002';
        else if(has('sesion termino','inicia sesion','session expired','unauthorized')){codigo='SES-001';conservar=false;}
        else if(has('no tienes permiso','no tienes acceso','no pertenece al alumno','forbidden')){codigo='SES-002';conservar=false;}
        else if(has('letra de control debe ser una sola letra'))return crear('VAL-002',mensaje,'Introduce una sola letra, como G.');
        else if(has('las correcciones','se guardan solo en este dispositivo'))return crear('DOC-002',mensaje,'Realiza la corrección en este dispositivo y envía el documento cuando esté listo.');
        else if(has('fechas incoherentes','fecha de inicio es posterior','fecha de inicio debe ser anterior')){codigo='VAL-011';conservar=false;}
        else if(has('fecha')&&has('entre los anos','fuera del rango','fuera del periodo'))codigo='VAL-010';
        else if(has('10 digitos','telefono debe')){codigo='VAL-006';conservar=false;}
        else if(has('numero de control')&&has('valido','formato','usa un','8 caracteres'))codigo='VAL-008';
        else if((has('correo','email')&&has('valido','formato'))||has('email address','e-mail address')){codigo='VAL-007';conservar=false;}
        else if(has('hasta 10 mb','excede','tamano maximo','supera el tamano')){codigo='ARC-004';conservar=false;}
        else if(has('png','jpg','jpeg')){codigo='ARC-003';conservar=false;}
        else if(has('archivo debe ser un pdf','archivo pdf valido','selecciona un pdf','pdf valido')){codigo='ARC-002';conservar=false;}
        else if(has('ningun archivo','selecciona un archivo','archivo es invalido','selecciona el archivo')){codigo='ARC-001';conservar=false;}
        else if(has('procesar la imagen','leer el archivo','servidor no devolvio un archivo pdf')){codigo='ARC-005';conservar=false;}
        else if(has('must not be empty','is required','please fill','es obligatorio','es requerida','es requerido','ingresa el motivo','observaciones para rechazar','no se recibieron los datos','faltan datos para generar')){codigo='VAL-001';conservar=!has('must not','is required','please fill');}
        else if(has('caracteres','length of','maximum length','minimum length')){codigo='VAL-003';conservar=!has('length');}
        else if(has('entero','incremento'))codigo='VAL-005';
        else if(has('must be between')){codigo='VAL-004';conservar=false;}
        else if(has('entre 0 y 4','mayores a cero','mayores que cero','mayores a 500','rango permitido','entre 1 y 500','de 0 a 4','maximo 500'))codigo='VAL-004';
        else if(has('the value','not valid','could not be converted','json','formato','no es valido','no son validos','no se envio correctamente','reporte invalido')){codigo='VAL-002';conservar=!has('the value','not valid','json','converted');}
        else if(has('fecha')&&has('valida','selecciona'))codigo='VAL-009';
        else if(has('selecciona una','valoracion','selecciona un elemento','select an item','select one','evaluaciones son requeridas'))codigo='VAL-012';
        else if(has('ya existe','ya esta asignada','ya esta activa','ya se encuentra registrado'))codigo='ADM-001';
        else if(has('no encontrado','no encontrada','no existe','no se encontro','no disponible','no pudimos recuperar'))codigo='DOC-001';
        else if(has('cambio','no corresponde','vuelve a abrir','otra sesion','continuacion'))codigo='DOC-004';
        else if(has('no puede ser modificad','no permite','solo se pueden','solo se puede','no se pueden','ya tienes una carta','ya esta cancelado','solo puede guardarse','no puede cancelarse'))codigo='DOC-002';
        else if(has('debes','deben','debe estar aprobada','no tienes un tramite','no tienes permitido','todavia','antes de','al menos','requisito','aun no','solo esta disponible para tramites liberados'))codigo='DOC-003';
        if(!codigo)return crear('SIS-001');
        return crear(codigo,conservar?mensaje:null);
    }
    function etiqueta(control) {
        if(control.classList.contains('ui-rating-select')||control.type==='radio')return 'Valoración';
        const label=control.labels?.[0]||control.closest('.field')?.querySelector('label');
        const nombre=(label?.textContent||control.getAttribute('aria-label')||'Dato').replace(/[:*]/g,'').replace(/\s+/g,' ').trim();
        return nombre.length>100?'Dato':nombre;
    }
    function limpiarPropio(control) {
        if(control.dataset.uiNativeMessage&&control.validationMessage===control.dataset.uiNativeMessage)control.setCustomValidity('');
        delete control.dataset.uiNativeMessage;
    }
    function asignar(control,mensaje) {
        control.setCustomValidity(mensaje);control.dataset.uiNativeMessage=mensaje;return mensaje;
    }
    function campo(control) {
        if(!control?.willValidate||typeof control.setCustomValidity!=='function')return '';
        limpiarPropio(control);
        if(control.validity.customError){const mensaje=normalizar(control.validationMessage);control.setCustomValidity(mensaje);return mensaje;}
        const v=control.validity,nombre=etiqueta(control),tipo=control.type;
        let codigo,motivo,accion;
        if(v.valueMissing){
            if(tipo==='file')codigo='ARC-001';
            else if(control.tagName==='SELECT'||tipo==='radio'||tipo==='checkbox'){codigo='VAL-012';motivo='Falta seleccionar «'+nombre+'».';}
            else{codigo='VAL-001';motivo='El campo «'+nombre+'» es obligatorio.';}
        }else if(v.typeMismatch){codigo=tipo==='email'?'VAL-007':'VAL-002';}
        else if(v.badInput){codigo=tipo==='date'||tipo==='month'?'VAL-009':'VAL-002';}
        else if(v.patternMismatch){codigo=/telefono/i.test(control.id)?'VAL-006':/control/i.test(control.id)?'VAL-008':'VAL-002';}
        else if(v.tooLong||v.tooShort){codigo='VAL-003';const min=control.minLength,max=control.maxLength;motivo='El campo «'+nombre+'» no tiene la longitud permitida.';accion=min>0&&max>0?'Escribe entre '+min+' y '+max+' caracteres.':v.tooLong?'Reduce el texto a '+max+' caracteres o menos.':'Escribe al menos '+min+' caracteres.';}
        else if(v.rangeUnderflow||v.rangeOverflow){
            if(tipo==='date'||tipo==='month'){
                codigo=control.closest('#solicitud,#reporte_bimestral,#revision_solicitud,#revision_reporte')?'VAL-010':'VAL-009';
                motivo='La fecha de «'+nombre+'» está fuera del periodo permitido.';accion='Selecciona una fecha'+(control.min?' a partir de '+control.min:'')+(control.max?' y hasta '+control.max:'')+'.';
            }else{codigo='VAL-004';motivo='El valor de «'+nombre+'» está fuera del rango permitido.';accion=control.min!==''&&control.max!==''?'Introduce un valor entre '+control.min+' y '+control.max+'.':control.min!==''?'Introduce un valor mayor o igual a '+control.min+'.':'Introduce un valor menor o igual a '+control.max+'.';}
        }else if(v.stepMismatch){codigo='VAL-005';accion=!control.step||control.step==='1'?'Introduce un número entero.':'Introduce un valor en incrementos de '+control.step+'.';}
        if(codigo)return asignar(control,crear(codigo,motivo,accion));
        return '';
    }
    function fechas(form) {
        if(!form)return;
        for(const [inicio,fin] of [['fecha_inicio','fecha_terminacion'],['inicio_periodo','fin_periodo']]){
            const a=form.querySelector('#'+inicio),b=form.querySelector('#'+fin);
            if(!a||!b||a.disabled||b.disabled||a.readOnly||b.readOnly)continue;
            campo(b);
            if(a.value&&b.value&&a.validity.valid&&b.validity.valid&&a.value>=b.value)asignar(b,crear('VAL-011'));
        }
    }
    function formulario(form) {
        if(!form)return;
        [...form.elements].forEach(control=>campo(control));fechas(form);
    }
    function respuesta(valor,estado) {
        const defecto=()=>crear(({400:'VAL-002',401:'SES-001',403:'SES-002',404:'DOC-001',409:'DOC-004',413:'ARC-004'})[estado]||'SIS-001');
        if(estado===413)return typeof valor==='string'?defecto():{message:defecto()};
        const map=(item,esMensaje=false)=>{
            if(typeof item==='string')return esMensaje?normalizar(item)||defecto():item;
            if(Array.isArray(item))return item.map(value=>map(value,esMensaje));
            if(item&&typeof item==='object')return Object.fromEntries(Object.entries(item).map(([key,value])=>{
                if(['campo','propertyName','errorCode','codigo','traceId','type','instance'].includes(key))return [key,value];
                return [key,map(value,esMensaje||/^(message|mensaje|error|errores|errors|detail|title|errorMessage)$/i.test(key))];
            }));
            return item;
        };
        if(typeof valor==='string'){
            if(!valor.trim())return defecto();
            try{const data=JSON.parse(valor);return JSON.stringify(typeof data==='string'?normalizar(data):map(data));}
            catch{return /^\s*</.test(valor)?defecto():normalizar(valor);}
        }
        return map(valor);
    }
    function esError(texto){return /^\[(?:VAL|ARC|DOC|ADM|SES|RED|SIS)-\d{3}\]|^(?:error|no (?:se |fue |pudo |puede|tienes)|debes|falta|failed|network|the value)/i.test(String(texto).trim());}
    Object.assign(api,{crear,normalizar,campo,formulario,esError,respuesta});
    // Captura también la validación nativa y los formularios/modales creados por la SPA.
    document.addEventListener('invalid',event=>{
        const control=event.target;if(!control.matches?.('input,select,textarea'))return;
        campo(control);fechas(control.form);
        if(control.type==='file'&&(control.hidden||!control.getClientRects().length)){
            const section=control.closest('section'),error=section?.querySelector('.validation-summary-errors');
            if(error){event.preventDefault();error.textContent=control.validationMessage;error.hidden=false;error.setAttribute('role','alert');section.querySelector('.student-pick-pdf,.file-upload button')?.focus();}
        }
    },true);
    for(const name of ['input','change'])document.addEventListener(name,event=>{
        const control=event.target;if(!control.matches?.('input,select,textarea'))return;
        campo(control);fechas(control.form);
    },true);
    document.addEventListener('click',event=>{const button=event.target.closest('button,input[type=submit]');if(button?.type==='submit')formulario(button.form);},true);
    document.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.matches?.('input,select'))formulario(event.target.form);},true);
    function erroresVisibles(root) {
        const selector='.validation-summary-errors,.student-field-error,.student-report-field-error,.field-error';
        const elementos=new Set();
        if(root.nodeType===Node.TEXT_NODE){const parent=root.parentElement?.closest(selector);if(parent)elementos.add(parent);}
        else if(root.nodeType===Node.ELEMENT_NODE){if(root.matches(selector))elementos.add(root);root.querySelectorAll(selector).forEach(el=>elementos.add(el));const parent=root.closest(selector);if(parent)elementos.add(parent);}
        for(const element of elementos){
            const leaves=element.children.length?[...element.querySelectorAll('p,li')].filter(el=>!el.children.length):[element];
            for(const leaf of leaves){const old=leaf.textContent.trim();if(!old)continue;const message=normalizar(old);if(leaf.textContent!==message)leaf.textContent=message;}
        }
    }
    document.addEventListener('DOMContentLoaded',()=>{
        erroresVisibles(document.body);
        new MutationObserver(records=>{for(const record of records){if(record.type==='characterData')erroresVisibles(record.target);else{record.addedNodes.forEach(erroresVisibles);erroresVisibles(record.target);}}})
            .observe(document.body,{childList:true,subtree:true,characterData:true});
    });
    return api;
})();

// La URL y la vista guardada se actualizan juntas, sin recargar la SPA.
window.VistasSPA = (() => {
    const role = document.body?.dataset.role;
    const key = role === 'admin' ? 'idVistaAdmin' : 'idVistaAlumno';
    const fallback = role === 'admin' ? 'validacion_solicitud' : 'expediente';
    const valid = id => Boolean(id && document.getElementById(id)?.matches('main > section'));
    function guardar(id) {
        if (id === 'dashboard') id = fallback;
        if (!valid(id)) return;
        sessionStorage.setItem(key, id);
        const url = new URL(location.href);
        url.hash = id;
        if (url.href !== location.href) history.replaceState(history.state, '', url);
    }
    function inicial() {
        const saved = sessionStorage.getItem(key);
        const fragment = location.hash.slice(1);
        const target = fragment === 'dashboard' ? fallback : fragment;
        const reload = performance.getEntriesByType('navigation')[0]?.type === 'reload';
        // Un fragmento heredado no debe sobrescribir el documento al recargar.
        return reload && valid(saved) ? saved : valid(target) ? target : valid(saved) ? saved : fallback;
    }
    return {guardar, inicial};
})();

// Avisos no bloqueantes compartidos por toda la interfaz.
window.mostrarAviso = (() => {
    let timer;
    return mensaje => {
        const raw = String(mensaje ?? '').trim();
        const texto = window.MensajesUI.esError(raw) ? window.MensajesUI.normalizar(raw) : raw;
        if (!texto) return;
        let aviso = document.getElementById('ui-feedback');
        if (!aviso) {
            aviso = document.createElement('div');
            aviso.id = 'ui-feedback';
            aviso.className = 'toast';
            aviso.setAttribute('role', 'status');
            aviso.setAttribute('aria-live', 'polite');
            document.body.append(aviso);
        }
        aviso.textContent = texto;
        aviso.hidden = false;
        clearTimeout(timer);
        timer = setTimeout(() => aviso.hidden = true, Math.max(3500, Math.min(15000, texto.length * 65)));
    };
})();
document.addEventListener('DOMContentLoaded', () => {
    try {
        const mensaje = sessionStorage.getItem('avisoInicioSesion');
        sessionStorage.removeItem('avisoInicioSesion');
        if (mensaje) window.mostrarAviso(mensaje);
    } catch { /* El aviso no depende de que el almacenamiento este disponible. */ }
});

// Indicador compartido de las acciones de Admin y Alumno. No bloquea el autoguardado.
(() => {
    if (!['admin', 'alumno'].includes(document.body?.dataset.role)) return;
    const originalFetch = window.fetch.bind(window);
    let pending = 0, loading;
    function begin() {
        if (++pending === 1) {
            if (!loading) {
                loading = document.createElement('dialog');
                loading.className = 'ui-action-loading';
                loading.setAttribute('aria-label', 'Procesando');
                loading.setAttribute('aria-busy', 'true');
                loading.tabIndex = -1;
                const spinner = document.createElement('span');
                spinner.className = 'ui-action-spinner';
                spinner.setAttribute('aria-hidden', 'true');
                loading.append(spinner);
                loading.addEventListener('cancel', event => event.preventDefault());
                document.body.append(loading);
            }
            document.body.classList.add('ui-action-pending');
            setScrollBlocked(true);
            loading.showModal();
        }
        let ended = false;
        return () => {
            if (ended) return;
            ended = true;
            if (--pending === 0) {
                setScrollBlocked(false);
                loading.close();
                document.body.classList.remove('ui-action-pending');
            }
        };
    }
    // Tambien bloquea Enter, Escape y envios programaticos mientras llega la respuesta.
    function blockInteraction(event) {
        if (!pending) return;
        // Conserva los clics internos de la SPA y la descarga mediante enlaces temporales.
        if (event.type === 'click' && !event.isTrusted) return;
        if (event.cancelable) event.preventDefault();
        event.stopImmediatePropagation();
    }
    for (const name of ['click', 'dblclick', 'submit', 'keydown']) {
        window.addEventListener(name, blockInteraction, true);
    }
    // Fuera de una operación, el navegador conserva sus gestos nativos de scroll y recarga.
    function setScrollBlocked(blocked) {
        for (const name of ['wheel', 'touchmove']) {
            if (blocked) window.addEventListener(name, blockInteraction, {capture: true, passive: false});
            else window.removeEventListener(name, blockInteraction, true);
        }
    }
    window.fetch = async function(input, init) {
        const {uiBackground = false, ...options} = init || {};
        const url = new URL(input instanceof Request ? input.url : input, location.href);
        const method = String(options.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
        const tracked = !uiBackground && url.origin === location.origin && method !== 'HEAD'
            && (/^\/api\//i.test(url.pathname) || /\.pdf$/i.test(url.pathname));
        if (!tracked) return originalFetch(input, options);
        const end = begin();
        try {
            const response = await originalFetch(input, options);
            // La espera incluye JSON y PDFs, no solo la recepcion de cabeceras.
            for (const name of ['json', 'text', 'blob', 'arrayBuffer', 'formData', 'bytes']) {
                if (typeof response[name] !== 'function') continue;
                const consume = response[name].bind(response);
                response[name] = async (...args) => {
                    const finish = begin();
                    try {
                        const contenido=await consume(...args);
                        return !response.ok && (name==='text'||name==='json')
                            ? window.MensajesUI.respuesta(contenido,response.status) : contenido;
                    } catch (error) {
                        if(!response.ok&&name==='json'&&error instanceof SyntaxError)
                            return {message:window.MensajesUI.respuesta('',response.status)};
                        throw error;
                    } finally { finish(); }
                };
            }
            return response;
        } catch (error) {
            if(error?.name==='AbortError')throw error;
            if(error instanceof TypeError||error?.name==='NetworkError')
                throw new Error(window.MensajesUI.crear('RED-001'),{cause:error});
            throw error;
        } finally {
            // Permite que el consumidor tome el cuerpo antes de liberar el bloqueo.
            setTimeout(end, 0);
        }
    };
})();

if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/serviceworker.js", { scope: "/" })
            .catch(error => console.error("No se pudo registrar el service worker:", error));
    });
}

// Limites comunes para las fechas editables, incluidas las que se crean dinamicamente.
(() => {
    function limitar(input) {
        if (!input.closest('#solicitud, #reporte_bimestral, #revision_solicitud, #revision_reporte')) return;
        const year = new Date().getFullYear();
        input.min = `${year - 5}-01-01`;
        input.max = `${year + 5}-12-31`;
        if (input.dataset.dateRangeError) {
            input.setCustomValidity('');
            delete input.dataset.dateRangeError;
        }
        if (!input.disabled && !input.readOnly && (input.validity.rangeUnderflow || input.validity.rangeOverflow)) {
            const message = window.MensajesUI.crear('VAL-010', `La fecha debe estar entre los años ${year - 5} y ${year + 5}.`);
            input.setCustomValidity(message);
            input.dataset.dateRangeError = 'true';
        }
    }
    function preparar(root) {
        if (root.matches?.('input[type=date]')) limitar(root);
        root.querySelectorAll?.('input[type=date]').forEach(limitar);
    }
    document.addEventListener('DOMContentLoaded', () => {
        preparar(document);
        new MutationObserver(records => {
            for (const record of records) {
                if (record.type === 'attributes') preparar(record.target);
                else record.addedNodes.forEach(node => preparar(node));
            }
        }).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['type']});
    });
    for (const name of ['input', 'change', 'focusin']) {
        window.addEventListener(name, event => {
            if (event.target.matches?.('input[type=date]')) limitar(event.target);
        }, true);
    }
})();

// Prueba reversible: vista previa de documentos firmados, solo en escritorio.
(() => {
    if (!['admin', 'alumno'].includes(document.body?.dataset.role)) return;
    const desktop = matchMedia('(min-width:1000px)');
    const previews = new Map();
    let scheduled = false;
    function dispose(row, state) {
        state.controller.abort();
        if (state.blobUrl) URL.revokeObjectURL(state.blobUrl);
        state.panel.remove();
        row.classList.remove('desktop-pdf-row');
        previews.delete(row);
    }
    function sourceFor(row) {
        for (const link of row.querySelectorAll('.cc-preview-link[href],.cc-open-pdf[href],.ui-open-pdf[href]')) {
            const raw = link.getAttribute('href');
            if (!raw || raw === '#' || link.getAttribute('aria-disabled') === 'true') continue;
            try {
                const url = new URL(raw, location.href);
                if (url.origin === location.origin && ['http:', 'https:', 'blob:'].includes(url.protocol)
                    && !/Waiting\.html/i.test(url.pathname)) return url.href;
            } catch {}
        }
        return '';
    }
    async function show(row, url) {
        const panel = document.createElement('div');
        panel.className = 'desktop-pdf-preview';
        panel.setAttribute('aria-label', 'Vista previa del PDF');
        panel.setAttribute('aria-busy', 'true');
        const status = document.createElement('div');
        status.className = 'desktop-pdf-status ui-loading-lines';
        status.setAttribute('role', 'status');
        status.setAttribute('aria-label', 'Cargando vista previa del PDF');
        panel.append(status);
        const state = {url, panel, controller: new AbortController(), blobUrl: null};
        previews.set(row, state);
        row.classList.add('desktop-pdf-row');
        row.prepend(panel);
        try {
            const response = await fetch(url, {credentials: 'same-origin', signal: state.controller.signal, uiBackground: true});
            if (!response.ok) throw Error('PDF no disponible');
            const bytes = await response.arrayBuffer();
            if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') throw Error('Archivo no válido');
            if (previews.get(row) !== state || state.controller.signal.aborted) return;
            state.blobUrl = URL.createObjectURL(new Blob([bytes], {type: 'application/pdf'}));
            const viewer = document.createElement('object');
            viewer.className = 'desktop-pdf-viewer';
            viewer.type = 'application/pdf';
            viewer.setAttribute('aria-label', 'Documento PDF: vista previa');
            viewer.data = state.blobUrl + '#view=FitH&navpanes=0';
            viewer.textContent = 'Vista previa no disponible. Puedes descargar el PDF.';
            panel.replaceChildren(viewer);
        } catch (error) {
            if (state.controller.signal.aborted || previews.get(row) !== state) return;
            status.classList.remove('ui-loading-lines');
            status.removeAttribute('aria-label');
            status.textContent = 'Vista previa no disponible. Puedes descargar el PDF.';
        } finally {
            panel.setAttribute('aria-busy', 'false');
        }
    }
    function sync() {
        scheduled = false;
        const rows = new Set(document.querySelectorAll('main .cc-file-row'));
        for (const [row, state] of previews) {
            if (!desktop.matches || !rows.has(row) || row.closest('[hidden]') || row.classList.contains('is-empty') || sourceFor(row) !== state.url) dispose(row, state);
        }
        if (!desktop.matches) return;
        for (const row of rows) {
            if (row.closest('[hidden]') || row.classList.contains('is-empty') || previews.has(row)) continue;
            const url = sourceFor(row);
            if (url) void show(row, url);
        }
    }
    function schedule() {
        if (!scheduled) {scheduled = true; queueMicrotask(sync);}
    }
    function init() {
        const main = document.querySelector('main');
        if (!main) return;
        new MutationObserver(schedule).observe(main, {subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'href', 'aria-disabled', 'data-pdf-source', 'src']});
        desktop.addEventListener('change', schedule);
        window.addEventListener('pagehide', () => {for (const [row, state] of previews) dispose(row, state);});
        window.addEventListener('pageshow', schedule);
        sync();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true});
    else init();
})();
