# Diseño de despliegue en AWS

El objetivo es publicar en AWS una demo completa de la kata, con el frontend React, la API Express, el mapa en tiempo real y los bloqueos persistidos en PostgreSQL. El backend conserva el diseño de [monolito modular](architecture.md#por-qué-un-monolito-modular). Fargate ofrece ejecución serverless para contenedores, y los principios de Clean Architecture orientan las dependencias dentro del módulo de reservas. [AWS Fargate](https://aws.amazon.com/fargate/) · [Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html#the-dependency-rule)

La [especificación de IaC](iac.md) define la división de responsabilidades entre repositorios, el contrato de entrega de la imagen y las tareas de despliegue.

## Referencia de la kata anterior

La kata más reciente, `davKata-CoreEcommerce`, empaquetó el frontend compilado y el backend en la misma imagen. Su repositorio documenta Amazon ECR, ECS Express Mode con Fargate, RDS para PostgreSQL y GitHub Actions autenticado con OIDC. El historial de Actions muestra un despliegue exitoso desde `main`. Esa experiencia sirve de referencia para empaquetar y desplegar esta kata. [Infraestructura anterior](https://github.com/festem200/davKata-CoreEcommerce/tree/main/infra/aws) · [Dockerfile anterior](https://github.com/festem200/davKata-CoreEcommerce/blob/main/infra/Dockerfile) · [Despliegue verificado](https://github.com/festem200/davKata-CoreEcommerce/actions/runs/34391199069)

## Componentes propuestos

| Componente | Qué hará en esta kata |
| --- | --- |
| Amazon ECR | Guardará la imagen del contenedor con Express y los archivos compilados de React. [Amazon ECR](https://docs.aws.amazon.com/AmazonECR/latest/userguide/what-is-ecr.html) |
| Amazon ECS sobre Fargate | Ejecutará una tarea del backend. Express servirá el frontend compilado, la API y el canal SSE bajo el mismo origen. [ECS con Fargate](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html) |
| Application Load Balancer y AWS Certificate Manager | Recibirán las conexiones HTTPS del navegador y las dirigirán a la tarea. El nombre de dominio del certificado queda por definir. [Certificados para ALB](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/https-listener-certificates.html) |
| Amazon RDS para PostgreSQL | Guardará vuelos, asientos, bloqueos y reservas. La base estará en red privada y aceptará conexiones desde el servicio ECS. [RDS para PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_PostgreSQL.html) |
| AWS Secrets Manager y Amazon CloudWatch Logs | Proveerán a la tarea las credenciales de la base de datos y recibirán los registros del contenedor, respectivamente. [Secretos en ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/secrets-envvar-secrets-manager.html) · [Registros en CloudWatch](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/using_awslogs.html) |
| GitHub Actions con OIDC | Ejecutará las pruebas y podrá publicar o desplegar la imagen con un rol de AWS limitado al repositorio y al ambiente autorizado. [OIDC con AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws) |

![Despliegue propuesto en AWS, con un ALB público, una tarea Fargate y RDS en redes privadas. La fila inferior muestra la evolución a varias tareas.](diagrams/diagrama-arquitectura-aws.png)

[Fuente editable en draw.io](diagrams/diagrama-arquitectura-aws.drawio) · [Ver los tres diagramas](diagrams/README.md)

## Seguridad del despliegue

Los controles de red, identidad y registros del diagrama se complementan con los criterios de ciberseguridad de la aplicación y su evidencia esperada. [Criterios de ciberseguridad](seguridad.md#controles-y-evidencia)

| Superficie | Control propuesto para la demo |
| --- | --- |
| Entrada pública | ALB con listener HTTPS en el puerto 443 y certificado ACM. El ALB usa subredes públicas en dos zonas de disponibilidad. El grupo de seguridad de la tarea acepta tráfico de aplicación y salud desde el del ALB. [Subredes del ALB](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/application-load-balancers.html) · [Grupos de seguridad del ALB](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-update-security-groups.html) |
| Aplicación y base de datos | Tarea Fargate sin IP pública. RDS con acceso público desactivado, grupo de subredes privadas en al menos dos zonas y entrada TCP 5432 desde el grupo de la tarea. La conexión de la API a PostgreSQL usará TLS con validación del certificado y del nombre del servidor. Queda por elegir cómo accede Fargate a ECR, Secrets Manager y CloudWatch Logs desde la red privada. [Red de tareas Fargate](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-task-networking.html) · [RDS en una VPC](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_VPC.WorkingWithRDSInstanceinaVPC.html) · [TLS en RDS para PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.SSL.html) |
| Identidad y secretos | Roles OIDC acotados por repositorio y ambiente para publicar y desplegar. El rol de ejecución de ECS autoriza la descarga de la imagen, la lectura de los secretos autorizados y el envío de registros. Secrets Manager guarda las credenciales de PostgreSQL y la clave de firma de la cookie, que se mantiene estable durante el reemplazo. [OIDC con AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws) · [Rol de ejecución de ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_execution_IAM_role.html) · [Titularidad de la sesión](specs/reservas-vuelos/research.md#5-sesión-del-navegador-y-datos-del-pago-simulado) |
| Aplicación y registros | La API verifica la sesión titular y el origen según el contrato HTTP. CloudWatch Logs recibe diagnóstico con identificadores de correlación. Los valores de tarjeta se quedan en el navegador y las cookies y secretos se excluyen de los registros. [Contrato HTTP y SSE](specs/reservas-vuelos/contracts/http-sse.md#bloqueo-continuación-y-confirmación) |
| Abuso del inventario | Evaluar AWS WAF asociado al ALB con una regla de tasa limitada a la ruta de inicio de pago. Medir el efecto sobre intentos legítimos antes de elegir el umbral. Los dos plazos de liberación y la validación de titularidad se siguen aplicando en la API. [Reglas de tasa de AWS WAF](https://docs.aws.amazon.com/waf/latest/developerguide/waf-rule-statement-type-rate-based.html) · [Riesgo de inventario](architecture.md#denegación-de-inventario-y-sustentación) |

## Una sola tarea durante el reemplazo

La kata anterior usó ECS Express Mode. Su actualización canary predeterminada reparte tráfico entre la versión anterior y la nueva durante el despliegue. En reservas, dos tareas atendiendo solicitudes al mismo tiempo requerirían una coordinación compartida para respetar el orden de llegada del asiento 12A. [Actualizaciones en ECS Express Mode](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-update-full.html)

Para la demo proponemos un servicio ECS estándar, con `desiredCount=1` y reemplazo de la tarea anterior antes de iniciar la nueva (`minimumHealthyPercent=0` y `maximumPercent=100`). La API tendrá una interrupción durante el reemplazo. Los bloqueos registrados permanecen en RDS y el mapa recuperará el estado vigente al reconectar. [Reemplazo de tareas en ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-type-ecs.html)

## Evolución con varias tareas

Antes de aumentar el número de tareas, medir las conexiones SSE simultáneas, la latencia de inicio de pago, la espera por turno y la contención de PostgreSQL. Esas mediciones orientarán el dimensionamiento y las pruebas de carga.

1. **Orden de recepción por asiento.** Registrar el turno de cada inicio de pago en un punto de recepción compartido antes del procesamiento asíncrono. Ese punto define el orden para cada par `(vueloId, asientoId)`. Mantener el bloqueo de fila y las restricciones de PostgreSQL. Definir el contrato de orden y reintento antes de habilitar varias tareas.
2. **Entrega de eventos.** Escribir el evento pendiente en una tabla *outbox* dentro de la misma transacción que modifica el asiento. Después del commit, distribuir el evento a cada tarea con clientes SSE. Diseñar el consumo para tolerar reentregas y mantener la recuperación del estado por HTTP al reconectar. El servicio de distribución queda por definir. [Patrón transactional outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html)
3. **Vencimientos y verificación.** Coordinar el procesamiento de los plazos persistidos y conservar la comprobación del identificador y vigencia bajo bloqueo de fila. Antes de habilitar el escalamiento, repetir la prueba de dos compradores para el mismo asiento con sesiones conectadas a tareas distintas, comprobar las actualizaciones en ambos mapas y verificar la reconexión tras retirar una tarea. [Vigencia y transiciones](specs/reservas-vuelos/data-model.md#transiciones-del-inventario)

## Verificación en AWS

1. Abrir la demo por HTTPS y comprobar que carga el mapa desde la API desplegada.
2. Abrir dos sesiones e intentar iniciar el pago por el mismo asiento. Verificar un solo bloqueo registrado, prioridad para la primera solicitud válida y el cambio en ambos mapas sin recargar la página.
3. Verificar el canal SSE tras un período sin cambios. Configurar mensajes de mantenimiento de conexión antes del tiempo de inactividad del balanceador. Esos mensajes mantienen el canal de red y el vencimiento del bloqueo conserva su plazo. [Tiempo de inactividad del ALB](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/edit-load-balancer-attributes.html#connection-idle-timeout)
4. Reemplazar la tarea con un bloqueo vigente. Verificar que solo una versión tramita solicitudes en cada momento y que el mapa recupera el estado persistido al reconectar.
5. Comprobar las reglas de acceso al contenedor y a RDS, la validación TLS de PostgreSQL y que los registros de la demo excluyen cookies, secretos y datos de tarjeta.

Quedan por definir la cuenta, la región, el dominio y el ambiente que recibirá el primer despliegue. La promoción a `laboratory` y `main` y el aprovisionamiento se definirán para esta kata.

## Evidencia de la candidata de integración

| Dato | Valor verificado |
| --- | --- |
| Versión SemVer | [`v0.1.0-alpha.1`](https://github.com/festem200/davKata-ReservasVuelos/tree/v0.1.0-alpha.1) |
| Commit de la imagen | [`c3fcb54`](https://github.com/festem200/davKata-ReservasVuelos/commit/c3fcb54375f8d1722e49ee1cc21d49e4f76082a8) |
| Imagen local `linux/amd64` | `kata-reservas:0.1.0-alpha.1` |
| Digest del manifiesto local | `sha256:60c74abbe1ccbfe0febf10f1a965a175b88688668fe1017b8f50d21365263a11` |
| Evidencia TDD | 31 pruebas de Node y 15 de Chromium, con PostgreSQL 18.7. [Validación de la candidata](https://github.com/festem200/davKata-ReservasVuelos/pull/105) |

En Docker Desktop sobre un equipo ARM se ejecutó la imagen Linux x86-64 y se reemplazó un contenedor por otro del mismo digest sin ejecutar ambos al mismo tiempo. PostgreSQL permaneció activo. La sesión titular recuperó el bloqueo con el plazo original, la sesión ajena recibió `404` y el panel reconectó por SSE. La confirmación posterior produjo un boleto y actualizó la ocupación sin recargar la vista de la segunda sesión.

La ejecución en ECS, la publicación del digest en ECR y la comprobación HTTPS quedan pendientes de la cuenta, la región, el dominio y el ambiente acordados. En la primera ejecución en AWS, repetir las verificaciones anteriores sobre el digest de ECR y registrar la revisión de ECS, el resultado de la reconexión, la conservación de la cookie `Secure` y la persistencia del bloqueo en RDS. [Contrato de IaC](iac.md#registro-de-la-candidata)
