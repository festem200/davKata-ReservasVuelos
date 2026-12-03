# Especificación de infraestructura como código para AWS

El objetivo es desplegar la demo de reservas en AWS a partir de infraestructura reproducible y cambios revisables. Esta etapa define el alcance, el contrato de despliegue y las verificaciones. El [diseño de AWS](aws.md) detalla los componentes y la decisión de mantener una sola tarea activa de la API. [Tareas de infraestructura en GitHub](https://github.com/festem200/davKata-ReservasVuelos/issues/18)

## Repositorios y contrato de despliegue

| Repositorio | Responsabilidad | Entrega o entrada |
| --- | --- | --- |
| Aplicación | Mantener React, Express, las migraciones y las pruebas. Construir una imagen cuando se verifique una versión y publicarla en ECR. | Entrega el commit de origen, el digest de la imagen y el enlace al resultado de las pruebas. |
| Infraestructura, propuesto como repositorio aparte | Versionar los recursos, la configuración por ambiente y el flujo de despliegue. | Recibe el digest validado y el ambiente autorizado. Registra qué commit, digest y revisión de ECS quedaron desplegados. |

El digest identifica el contenido de la imagen. La propuesta es verificar una imagen en `laboratory` y promover ese mismo digest a `main` cuando se apruebe la salida. El flujo de infraestructura será el responsable de actualizar la revisión de ECS. La aplicación publica la imagen y la evidencia de sus pruebas. [Imágenes por digest en ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_definition_parameters.html#container_definition_image)

Proponemos Terraform para revisar cada cambio de infraestructura con un plan y guardar el estado remoto en S3 con versionado y bloqueo de estado. Cada ambiente que se habilite en AWS tendrá estado y permisos separados. GitHub Actions se autenticará con OIDC y roles limitados al repositorio y ambiente correspondientes. [Terraform plan](https://developer.hashicorp.com/terraform/cli/commands/plan) · [Estado en S3](https://developer.hashicorp.com/terraform/language/backend/s3) · [OIDC con AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)

## Tareas y criterios de verificación

| Tarea | Resultado a especificar | Evidencia esperada al implementarla |
| --- | --- | --- |
| Definir el repositorio y el contrato de despliegue | Acordar herramienta, repositorios, ambientes, alcance inicial en AWS y datos de la imagen que se promueve. | Se puede relacionar la imagen de ECR con el commit y las pruebas que la produjeron. El plan identifica el ambiente y el digest que cambiará. |
| Especificar estado remoto, red y PostgreSQL | Definir estado por ambiente, roles OIDC, VPC y grupos de seguridad, RDS privado, Secrets Manager, migraciones y recuperación de datos. | El plan muestra una base de datos privada accesible desde la API y permisos acotados. Se documentan las migraciones y la evidencia de recuperación para el ambiente de ensayo. |
| Especificar ECR, ECS Fargate y entrada HTTPS | Definir la imagen, una tarea activa, el balanceador, el certificado, la comprobación de salud y los registros de CloudWatch. | La demo abre por HTTPS y un reemplazo de la tarea conserva un solo receptor para las solicitudes de pago. El mapa recupera el estado persistido al reconectar por SSE. |
| Planear promoción, pruebas en AWS y reversión | Definir cómo se revisa el plan, cómo se promueve el digest, qué pruebas pasan en laboratorio y cómo se vuelve a la versión anterior. | Se prueban dos sesiones sobre el mismo asiento, la reconexión y el reemplazo. Quedan registrados el digest anterior y la compatibilidad de las migraciones antes de aprobar la salida. |

Los resultados del despliegue y las pruebas de seguridad, carga y recuperación se registrarán en el [checklist de salida a producción](https://github.com/festem200/davKata-ReservasVuelos/issues/15).

## Decisiones pendientes

- Confirmar la herramienta y la ubicación y visibilidad del repositorio de infraestructura.
- Definir la cuenta, región, dominio y el primer ambiente con infraestructura real en AWS.
- Acordar cómo arranca la infraestructura inicial que habilita el acceso por OIDC, el estado remoto y ECR.
- Definir quién autoriza el despliegue de un digest por ambiente y cómo se promueve a `laboratory` y `main`. El flujo actual de trabajo de la aplicación es `feature` → `integration` por pull request.

## Registro de la candidata

La versión de `integration` es `v0.1.0-alpha.1` y corresponde al commit `c3fcb54375f8d1722e49ee1cc21d49e4f76082a8`. El manifiesto local del contenedor `linux/amd64` tiene el digest `sha256:60c74abbe1ccbfe0febf10f1a965a175b88688668fe1017b8f50d21365263a11`. El PR #105 registra la suite de 31 pruebas de Node y 15 de Chromium. El ensayo con contenedores sucesivos comprobó sesión, persistencia y recuperación SSE. [Evidencia de la demo](aws.md#evidencia-de-la-candidata-de-integración)

Cuando se habilite el ambiente, registrar la ubicación de ECR y el digest devuelto por el registro junto con el commit y la versión. Usar el digest al definir la imagen de ECS. Añadir al checklist la revisión de tarea, el resultado de las comprobaciones HTTPS, SSE y RDS, y la revisión anterior disponible para reversión. [Checklist de salida](https://github.com/festem200/davKata-ReservasVuelos/issues/15)
