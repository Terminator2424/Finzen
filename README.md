# FinZen

Gestor de finanzas personales para Android, pensado para Colombia (pesos COP). Funciona sin internet, guarda todo cifrado en tu celular y lee las notificaciones de tus bancos y billeteras para registrar los movimientos solo.

## Capturas

Las imágenes van en `docs/screenshots/`.

| Inicio | Cuentas | Herramientas |
|---|---|---|
| ![Inicio](docs/screenshots/inicio.png) | ![Cuentas](docs/screenshots/cuentas.png) | ![Herramientas](docs/screenshots/herramientas.png) |

| Movimientos | Agregar | Asistente |
|---|---|---|
| ![Movimientos](docs/screenshots/movimientos.png) | ![Agregar](docs/screenshots/agregar.png) | ![Asistente](docs/screenshots/asistente.png) |

## Qué hace

**Registro automático**
- Lee las notificaciones de las apps que tú elijas (Modo Aprendizaje: no viene ninguna app por defecto).
- Descarta claves y códigos de un solo uso antes de leer nada, y enmascara números de tarjeta, teléfonos y correos.
- Reconoce pagos de tarjeta, pagos de cuotas, facturas por pagar y transferencias entre tus propias cuentas.
- Las notificaciones que no entiende quedan en una bandeja de borradores para revisarlas a mano.

**Cuentas y deudas**
- Cuentas, billeteras y efectivo, con patrimonio neto y evolución mensual.
- Tarjetas de crédito con cupo, corte y fecha de pago.
- Compras a cuotas (Addi, Sistecrédito, tarjeta) con tabla de amortización: puedes dar la cuota que ves en tu app, la tasa efectiva anual o marcar la compra como sin intereses.
- Cuentas por cobrar ("Me deben") con fecha de pago y sugerencia de cobro cuando entra una transferencia.

**Planeación**
- Presupuestos por categoría, presupuesto por mes y arrastre del sobrante.
- Gastos e ingresos fijos, metas de ahorro, reto de 52 semanas, fondo de emergencia y lista de deseos.
- Flujo de caja a 30 y 60 días, agenda de pagos y cupo diario de gasto.

**Herramientas**
- Más de 40 pantallas agrupadas en Cómo voy, Planear, Calculadoras, Decidir y Gestionar: salud financiera, regla 50/30/20, gastos hormiga, simulador de crédito, sueldo neto y prestaciones, avalancha contra bola de nieve, dividir una cuenta y más.

**Captura manual**
- Formulario con sugerencia de categoría por reglas.
- Dictado por voz en español de Colombia.
- Escaneo de recibos con OCR en el celular.
- Importación de extractos en CSV.

**Asistente de IA (opcional)**
- Gemini (clave gratuita de Google AI Studio) u Ollama en tu propio computador.
- Solo recibe totales y porcentajes: nunca nombres de cuentas, bancos, comercios, notas ni fechas exactas.

## Privacidad y seguridad

- **Local primero.** La base de datos vive en tu celular y está cifrada con SQLCipher (AES-256). La clave se genera en el primer arranque y se guarda en el almacén seguro de Android.
- **Bloqueo.** PIN con huella o rostro, bloqueo automático por inactividad y bloqueo de capturas de pantalla (se puede desactivar en Ajustes).
- **Respaldos cifrados.** La copia de seguridad sale cifrada con AES-256-GCM y una contraseña que solo tú conoces. Al restaurar, el archivo se valida y no puede cambiar ajustes de seguridad del dispositivo.
- **Notificaciones.** Solo se leen las apps que agregas. El texto original no se guarda: solo la versión enmascarada, y nada si era un código de un solo uso.
- **Sin analítica ni rastreo.** La app no envía datos a ningún servicio propio. La sincronización con Supabase y la IA son opcionales y las activas tú.
- **Eliminación total.** Un botón borra datos, PIN, claves y archivos temporales de este celular.

## Tecnología

- Expo SDK 57, React Native 0.86, expo-router y TypeScript estricto.
- SQLite con SQLCipher mediante `expo-sqlite`.
- Módulo nativo en Kotlin para leer notificaciones (`apps/mobile/modules/finzen-notifications`).
- Lógica financiera pura y probada en `packages/core`, sin dependencias de plataforma.
- Pruebas con Vitest.

## Estructura

```text
finzen/
  apps/mobile/            App Android (Expo)
    app/                  Pantallas y rutas (expo-router)
    src/components/       Componentes de interfaz
    src/theme/            Paletas, modo claro y oscuro, tokens de diseño
    src/services/         Acceso a datos y servicios
    modules/              Módulo nativo de notificaciones
  packages/core/          Cálculo de cuotas, deudas, notificaciones, planeación
  packages/db/            Esquema SQLite y migraciones
  packages/supabase/      SQL opcional para la sincronización en la nube
  docs/                   Arquitectura y auditoría de seguridad
```

## Cómo correrlo

Requisitos: Node.js 20 o superior, una cuenta de Expo y un celular Android.

La app usa módulos nativos (SQLCipher y el lector de notificaciones), así que no funciona en Expo Go. Necesitas un build propio.

```bash
git clone https://github.com/Terminator2424/Finzen.git
cd Finzen
npm install
```

Pruebas y revisión de tipos:

```bash
npm run test --workspaces
cd apps/mobile
npx tsc --noEmit
```

Generar un APK instalable (usa el perfil que tengas definido en tu `eas.json`):

```bash
cd apps/mobile
npx eas-cli build --platform android --profile preview
```

Publicar un cambio de JavaScript sin generar APK nuevo:

```bash
cd apps/mobile
npx eas-cli update --channel preview --environment preview --platform android --message "descripcion"
```

## Paso a paso: lectura de notificaciones

1. En Ajustes, abre Lectura de notificaciones y activa el acceso a FinZen.
2. En Android 13 o superior, si el interruptor sale gris, permite los ajustes restringidos desde la información de la app.
3. Quita la restricción de batería para que el sistema no cierre el lector.
4. Activa el Modo Aprendizaje, haz una operación en tu banco y agrega la app que aparezca.
5. Crea una cuenta con el nombre de esa app (por ejemplo Nu o Nequi) para que los movimientos muevan su saldo.

## Documentación

- [Arquitectura](docs/ARQUITECTURA.md)
- [Auditoría de seguridad](docs/AUDITORIA_SEGURIDAD.md)
- [Sincronización con Supabase](packages/supabase/README.md)

## Licencia

Consulta el archivo [LICENSE](LICENSE).