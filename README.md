# Sistema de Servicio Social ITESRC

Aplicación web para gestionar los trámites de servicio social del Instituto Tecnológico de Estudios Superiores de la Región Carbonífera (ITESRC). Cuenta con un espacio para alumnos y un panel administrativo para revisar solicitudes, documentos y constancias.

## Funcionalidades

### Alumnos

- Consultar el expediente y el estado de los trámites.
- Capturar y enviar la solicitud de servicio social.
- Cargar cartas de compromiso, presentación y terminación.
- Preparar y enviar reportes bimestrales.
- Consultar trámites cancelados y descargar documentos disponibles.
- Consultar constancias asignadas.

### Administración

- Consultar métricas y expedientes.
- Revisar solicitudes y validar documentos enviados por los alumnos.
- Administrar constancias y su asignación a alumnos.
- Gestionar la configuración de documentos institucionales, firma digital y carreras.
- Dar de alta alumnos con casos especiales.

## Tecnologías

- ASP.NET Core sobre .NET 10.
- C# y controladores REST.
- Entity Framework Core con MySQL (proveedor Pomelo).
- HTML, CSS y JavaScript para la interfaz.
- Microsoft Entra ID (Azure AD) para el inicio de sesión institucional.
- AutoMapper, FluentValidation e iText para mapeo, validación y generación de documentos PDF.

## Estructura del proyecto

```text
ServicioSocialITESRC/
├── Controllers/       # Endpoints de autenticación, alumnos y administración
├── Helpers/           # Funciones auxiliares
├── Mappers/           # Perfiles de AutoMapper
├── Migrations/        # Migraciones de Entity Framework Core
├── Models/
│   ├── DTOs/          # Modelos de entrada y salida de la API
│   └── Entities/      # Entidades y contexto de base de datos
├── Repositories/      # Acceso a datos
├── Services/          # Lógica de negocio
├── Validators/        # Validaciones de datos
└── wwwroot/
    ├── css/           # Estilos
    ├── html/          # Páginas de acceso, alumno y administración
    ├── imgs/          # Imágenes institucionales
    └── scripts/       # Lógica de interfaz en JavaScript
```

## Requisitos

- .NET SDK 10.
- MySQL compatible con la versión configurada para Entity Framework Core.
- Una aplicación de Microsoft Entra ID configurada para inicio de sesión con OpenID Connect.

## Configuración

Antes de ejecutar la aplicación, configura una base de datos MySQL remota y registra una aplicación en Microsoft Entra ID para el inicio de sesión institucional. El secreto de cliente de Azure y la cadena de conexión de la base de datos deben proporcionarse mediante variables de entorno. No guardes contraseñas ni secretos de cliente en el repositorio.

| Variable de entorno | Descripción |
| --- | --- |
| `ConnectionStrings__RemoteConnection` | Cadena de conexión a la base de datos MySQL remota. |
| `AzureAd__ClientSecret` | Secreto de cliente de la aplicación registrada. |

Los demás valores de configuración de Microsoft Entra ID (`AzureAd:TenantId`, `AzureAd:ClientId` y `AzureAd:CallbackPath`) se definen en `appsettings.json` y deben corresponder a la aplicación registrada. En ASP.NET Core, los dos guiones bajos de los nombres de variable de entorno representan dos puntos de la clave de configuración.

Ejemplo de nombres de variables de entorno:

```text
ConnectionStrings__LocalConnection=<cadena-de-conexion-remota>
AzureAd__ClientSecret=<secreto-de-cliente>
```

Registra la URL base de la aplicación y la ruta de retorno configurada en `AzureAd:CallbackPath` en Microsoft Entra ID. La cuenta debe tener permisos para iniciar sesión y leer el perfil básico requerido por el sistema.

## Ejecución local

Desde la raíz del repositorio:

```bash
dotnet restore ServicioSocialITESRC.slnx
dotnet run --project ServicioSocialITESRC/ServicioSocialITESRC.csproj
```

Al iniciar, la aplicación aplica las migraciones pendientes y prepara los catálogos iniciales. Abre en el navegador la dirección local que indique la consola. La ruta raíz redirige a la página de acceso.

## Interfaz SPA

La interfaz está construida como páginas HTML estáticas servidas desde `wwwroot/html`, con navegación por secciones dentro de las vistas de alumno y administrador. Los archivos JavaScript (`alumno.js` y `admin.js`) controlan la navegación, los formularios y las interacciones; realizan solicitudes `fetch` a los controladores de la API y actualizan la vista sin recargar toda la página en cada operación.

El servidor separa el acceso por rol: las vistas y endpoints de administración requieren el rol `Admin`, mientras que las operaciones del expediente requieren el rol `Alumno`. El inicio de sesión se realiza con Microsoft y la sesión autenticada se mantiene mediante una cookie segura según el entorno.

Las páginas principales son `Login.html`, `Alumno.html` y `Admin.html`. Las rutas de la API se implementan en `Controllers/`, y la lógica de negocio correspondiente se encuentra en `Services/`.



## Declaración de uso de inteligencia artificial

Se utilizó ChatGPT como apoyo durante el desarrollo del proyecto para:

- Integrar y corregir HTML y CSS del diseño renovado.
- Corregir la navegación de la SPA.
- Analizar y orientar la implementación del inicio de sesión institucional con Microsoft, incluido el flujo de autenticación y su integración con la aplicación.
- Ajustar y generar PDF oficiales.
- Generar validadores y mappers de datos.
- Analizar e implementar el catálogo vivo de dependencias.
- Normalizar nombres de alumnos en el frontend.
- Implementar búsquedas con carga diferida (*lazy loading*).
- Depurar diversos errores.
