# Prototipo funcional — Sistema "Gestión El Mirador"

Evaluación Parcial N°3 (RQY1102) · Situación evaluativa 1 (Encargo)
Basado en el caso del Edificio El Mirador (DAS v2.0).

## Cómo ejecutar
Es un prototipo web autocontenido, **sin instalaciones ni internet**.

1. Abre la carpeta `Prototipo_GestionElMirador`.
2. Haz **doble clic en `index.html`** (se abre en tu navegador: Chrome, Edge o Firefox).

> Los datos se guardan en el navegador (localStorage). Para reiniciar con los
> datos de ejemplo, borra los datos del sitio o usa una ventana de incógnito.

## Cuentas de demostración
| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@mirador.cl` | `admin123` |
| Residente | `residente@mirador.cl` | `residente123` |
| Conserje | `conserje@mirador.cl` | `conserje123` |

(En la pantalla de login hay botones que autocompletan estas credenciales.)

## Herramienta de prototipado
Construido con **HTML5 + CSS3 + JavaScript (Vanilla)**, aplicando una separación
por capas en el cliente (Datos · Lógica de negocio · Presentación) coherente con
el patrón MVC adaptado descrito en el DAS (RNF07 mantenibilidad).

## Cobertura de requerimientos funcionales
| RF | Funcionalidad | Dónde se ve |
|---|---|---|
| RF01 | Registro y gestión de residentes | Admin → Residentes |
| RF02 | Autenticación con roles | Pantalla de login |
| RF03 | Generación automática de cuotas (prorrateo por alícuota) | Admin → Cuotas y Pagos → "Generar cuotas del mes" |
| RF04 | Registro/pago y conciliación | Residente → Pagar · Admin → Registrar pago |
| RF05 | Emisión de comprobantes en PDF | Botón "Comprobante" (vista imprimible → Guardar como PDF) |
| RF06 | Notificaciones de cobro | Admin → Notificaciones → "Enviar recordatorios" |
| RF07 | Auditoría y respaldos de egresos | Admin → Egresos / Respaldos |
| RF08 | Solicitudes y quejas | Residente → Mis Solicitudes · Conserje/Admin → Gestionar |
| RF09 | Informes de gestión (flujo de caja, morosidad) | Admin → Informes |

## Requerimientos no funcionales implementados
- **RNF01 Ciberseguridad:** contraseñas cifradas con **SHA-256** (Web Crypto API); nunca se almacenan en texto plano.
- **RNF02 Usabilidad:** interfaz intuitiva con notas de ayuda por sección.
- **RNF04 Movilidad:** diseño **responsive** (menú lateral colapsable en móvil/tablet).
- **RNF07 Mantenibilidad:** arquitectura por capas (Repositorio / Servicios / Vistas).

## Archivos
- `index.html` — estructura de la aplicación.
- `styles.css` — estilos y diseño responsive.
- `app.js` — datos semilla, lógica de negocio y render de vistas.
