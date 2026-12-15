(() => {
    const endpointApi = '/api/notificaciones';
    const claveLocal = 'servicioSocialPushActivo';

    function publicarEstado() {
        window.dispatchEvent(new Event('servicio-social-push-state'));
    }

    function convertirClaveBase64Url(valor) {
        const padding = '='.repeat((4 - valor.length % 4) % 4);
        const base64 = (valor + padding).replace(/-/g, '+').replace(/_/g, '/');
        return Uint8Array.from(atob(base64), caracter => caracter.charCodeAt(0));
    }

    function suscripcionUsaClave(subscription, clavePublica) {
        const key = subscription?.options?.applicationServerKey;
        if (!key) return false;
        const actual = new Uint8Array(key);
        const esperada = convertirClaveBase64Url(clavePublica);
        return actual.length === esperada.length && actual.every((byte, index) => byte === esperada[index]);
    }

    function codificarBuffer(buffer) {
        return btoa(String.fromCharCode(...new Uint8Array(buffer)))
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=+$/g, '');
    }

    async function obtenerRegistro() {
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
            throw new Error('Este navegador no admite notificaciones Web Push.');
        }
        return navigator.serviceWorker.ready;
    }

    async function enviarSuscripcionAlServidor(suscripcion) {
        const response = await fetch(`${endpointApi}/dispositivos`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                endpoint: suscripcion.endpoint,
                p256dh: codificarBuffer(suscripcion.getKey('p256dh')),
                auth: codificarBuffer(suscripcion.getKey('auth'))
            })
        });
        if (!response.ok) throw new Error('No se pudo registrar la suscripción push en el servidor.');
    }

    async function activarNotificacionesPush(actualizarEstado = () => {}) {
        if (!('Notification' in window)) throw new Error('Este navegador no admite notificaciones.');
        if (Notification.permission === 'denied') {
            throw new Error('El permiso está bloqueado. Cámbialo desde la configuración del sitio.');
        }

        // Solicitar permiso mientras todavía se procesa el clic del usuario.
        const permiso = Notification.permission === 'granted'
            ? 'granted'
            : await Notification.requestPermission();
        if (permiso !== 'granted') throw new Error('No se concedió permiso para las notificaciones.');

        actualizarEstado('Preparando la suscripción de este navegador...');
        const configResponse = await fetch(`${endpointApi}/configuracion`, { cache: 'no-store' });
        if (!configResponse.ok) throw new Error('No se pudo obtener la clave pública de Web Push.');
        const config = await configResponse.json();
        if (!config.publicKey) throw new Error('El servidor no tiene configuradas las claves VAPID.');

        const registration = await obtenerRegistro();
        let subscription = await registration.pushManager.getSubscription();
        if (subscription && !suscripcionUsaClave(subscription, config.publicKey)) {
            await subscription.unsubscribe();
            subscription = null;
        }
        if (!subscription) {
            subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: convertirClaveBase64Url(config.publicKey)
            });
        }

        await enviarSuscripcionAlServidor(subscription);
        localStorage.setItem(claveLocal, 'activado');
        publicarEstado();
        return 'Notificaciones activadas en este dispositivo.';
    }

    async function desactivarNotificacionesPush() {
        const registration = await obtenerRegistro();
        const subscription = await registration.pushManager.getSubscription();
        if (!subscription) {
            localStorage.removeItem(claveLocal);
            publicarEstado();
            return 'No había una suscripción activa en este dispositivo.';
        }

        const response = await fetch(`${endpointApi}/dispositivos`, {
            method: 'DELETE',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: subscription.endpoint })
        });
        if (!response.ok) throw new Error('No se pudo desactivar la suscripción en el servidor.');

        await subscription.unsubscribe();
        localStorage.removeItem(claveLocal);
        publicarEstado();
        return 'Notificaciones desactivadas en este dispositivo.';
    }

    async function enviarPushDePrueba() {
        const response = await fetch(`${endpointApi}/dispositivos/prueba`, {
            method: 'POST',
            credentials: 'include'
        });
        const resultado = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(resultado.message || 'Falló la prueba de notificaciones.');
        return resultado;
    }

    window.activarNotificacionesPush = activarNotificacionesPush;
    window.desactivarNotificacionesPush = desactivarNotificacionesPush;
    window.enviarPushDePrueba = enviarPushDePrueba;

    // Reasocia una suscripción existente a la sesión actual al cambiar de cuenta.
    document.addEventListener('DOMContentLoaded', async () => {
        try {
            if (Notification.permission !== 'granted') return;
            const registration = await obtenerRegistro();
            const subscription = await registration.pushManager.getSubscription();
            if (subscription) {
                const configResponse = await fetch(`${endpointApi}/configuracion`, { cache: 'no-store' });
                const config = configResponse.ok ? await configResponse.json() : null;
                if (config?.publicKey && suscripcionUsaClave(subscription, config.publicKey)) {
                    await enviarSuscripcionAlServidor(subscription);
                    localStorage.setItem(claveLocal, 'activado');
                } else {
                    await subscription.unsubscribe();
                    localStorage.removeItem(claveLocal);
                }
            } else {
                localStorage.removeItem(claveLocal);
            }
        } catch (error) {
            console.warn('No se pudo sincronizar la suscripción Web Push:', error);
        } finally {
            publicarEstado();
        }
    });
})();
