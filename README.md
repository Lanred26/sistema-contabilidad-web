# Kontara

Kontara es una aplicación web de contabilidad para administrar empresas, cuentas y movimientos, consultar saldos y generar reportes financieros.

## Funciones

- Acceso por sesión y permisos de administrador, contabilidad y solo lectura.
- Catálogo de cuentas con tipo, subtipo y saldo inicial.
- Registro de movimientos entre dos cuentas, con Debe y Haber balanceados.
- Consulta del mayor y del saldo de cada cuenta.
- Balanza de comprobación, balance general y estado de resultados.
- Comparación mensual de ingresos, gastos y utilidad o pérdida con gráficas.
- Administración de integrantes de una empresa y exportación de reportes a Excel.

## Arquitectura y tecnologías

El frontend usa React, TypeScript, Vite y Recharts. La API usa Node.js y Express. MySQL almacena los datos y Sequelize realiza las operaciones desde los repositorios. Las rutas aplican middlewares de validación, sesión, empresa y permisos; los controladores coordinan la respuesta y los servicios contienen las reglas de negocio. Los errores pasan a un middleware central.

El esquema está en `db/schema.sql`. La aplicación no recrea las tablas al arrancar. Las variables obligatorias se validan al iniciar y las contraseñas locales no se incluyen en Git.

## Ejecutar una copia nueva en local

Se necesitan Docker Desktop y Node.js 24 o posterior.

1. Copia `.env.example` a `.env` y asigna valores propios a `DB_PASSWORD` y `MYSQL_ROOT_PASSWORD`. Elige puertos libres para `API_PORT` y `DB_PORT`.
2. Ejecuta `docker compose up -d --build` desde la raíz del proyecto. Docker crea una base nueva, aplica el esquema y compila la interfaz.
3. Abre `http://localhost:<API_PORT>`. En modo de desarrollo puedes usar «Crear acceso de prueba» para registrar una empresa.

El volumen de MySQL conserva los datos entre reinicios. No ejecutes `docker compose down -v` si quieres conservarlos.

## Pruebas y despliegue

`npm run build:frontend` comprueba y compila React. `npm test` ejecuta las pruebas unitarias y de integración; estas últimas requieren una base de datos de pruebas separada y las variables indicadas en `.env.test.example`. `npm run test:e2e` ejecuta el recorrido de navegador con Playwright. El flujo de GitHub Actions prepara una base temporal, ejecuta estas comprobaciones y construye la imagen Docker.

`docker-compose.prod.yml` y `Caddyfile` contienen una configuración de despliegue con HTTPS para un servidor y dominio propios. La creación de cuentas de prueba está deshabilitada en producción; `scripts/iniciar-administrador.js` permite crear el primer administrador con variables de entorno. Esta configuración no implica que exista ya una URL pública.

La documentación de planeación del primer sprint permanece en `docs/sprint-1` como antecedente del proyecto.
