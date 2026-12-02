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

```mermaid
flowchart LR
  Browser["Navegador"] -->|"HTTPS y SSE"| ALB["Application Load Balancer"]
  ALB --> App["ECS Fargate · Express y React compilado"]
  App --> DB[("RDS para PostgreSQL · privado")]
  Actions["GitHub Actions"] -->|"Publicación de imagen"| ECR["Amazon ECR"]
  ECR -->|"Imagen del contenedor"| App
```

## Una sola tarea durante el reemplazo

La kata anterior usó ECS Express Mode. Su actualización canary predeterminada reparte tráfico entre la versión anterior y la nueva durante el despliegue. En reservas, dos tareas atendiendo solicitudes al mismo tiempo requerirían una coordinación compartida para respetar el orden de llegada del asiento 12A. [Actualizaciones en ECS Express Mode](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-update-full.html)

Para la demo proponemos un servicio ECS estándar, con `desiredCount=1` y reemplazo de la tarea anterior antes de iniciar la nueva (`minimumHealthyPercent=0` y `maximumPercent=100`). La API tendrá una interrupción durante el reemplazo. Los bloqueos registrados permanecen en RDS y el mapa recuperará el estado vigente al reconectar. [Reemplazo de tareas en ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-type-ecs.html)

## Verificación en AWS

1. Abrir la demo por HTTPS y comprobar que carga el mapa desde la API desplegada.
2. Abrir dos sesiones e intentar iniciar el pago por el mismo asiento. Verificar un solo bloqueo registrado, prioridad para la primera solicitud válida y el cambio en ambos mapas sin recargar la página.
3. Verificar el canal SSE tras un período sin cambios. Configurar mensajes de mantenimiento de conexión antes del tiempo de inactividad del balanceador. Esos mensajes mantienen el canal de red y el vencimiento del bloqueo conserva su plazo. [Tiempo de inactividad del ALB](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/edit-load-balancer-attributes.html#connection-idle-timeout)
4. Reemplazar la tarea con un bloqueo vigente. Verificar que solo una versión tramita solicitudes en cada momento y que el mapa recupera el estado persistido al reconectar.

Quedan por definir la cuenta, la región, el dominio y el ambiente que recibirá el primer despliegue. La promoción a `laboratory` y `main` y el aprovisionamiento se definirán para esta kata.
