# AGENTS - Reglas generales del proyecto

## Propósito
Construir un directorio web minimalista para artistas digitales. Permite publicar anuncios sin cuentas, buscar oportunidades, contactar por WhatsApp con autorización y moderar reportes.

## Stack tecnológico
- HTML semántico, CSS adaptable y JavaScript del navegador.
- Node.js con módulos nativos y sin framework ni dependencias de ejecución.
- Persistencia JSON local mediante `STORE_FILE`.

## Reglas obligatorias
1. Antes de cualquier modificación o decisión de implementación, leer `memoria.md`.
2. La funcionalidad solo se considera terminada después de pasar pruebas y revisión de calidad.
3. Ejecutar una función a la vez según `funciones.md`. No iniciar la siguiente mientras la anterior falle o quede sin probar.
4. Actualizar `memoria.md` únicamente tras una implementación comprobada y con resumen breve.
5. No almacenar secretos, contraseñas, precios, correos reales ni credenciales en archivos versionados.
6. No añadir cuentas, chat propio, pagos propios, carga de archivos ni datos personales innecesarios.
7. Validar siempre en servidor. Los datos privados no deben llegar a respuestas públicas.
8. Los cambios premium solo son válidos por eventos de pago firmados externamente.

## Sinergia de agentes
- Coordinador: asegura alcance, orden y cumplimiento de memoria/funciones.
- Planificador: convierte requisitos en tareas pequeñas y verificables.
- Ejecutor: implementa una tarea y registra exactamente qué cambió.
- Tester: prueba la tarea antes de declarar éxito y rechaza regresiones.

## Definición de terminado
Código probado, estado visible documentado, variables de entorno identificadas y memoria actualizada.
