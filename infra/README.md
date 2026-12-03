# Infraestructura temporal

La configuración define la VPC, la subred con rangos de Pods y servicios, el acceso privado a servicios, el registro de imágenes, un clúster GKE Autopilot y PostgreSQL privado. Estos recursos ya se aplicaron en Santiago; falta comparar la latencia desde Colombia y desplegar la aplicación. Los cambios posteriores requieren revisión y aplicación por separado.

Para la demo se reserva una IP pública global y se propone un nombre temporal basado en `sslip.io`. El nombre depende de un servicio DNS externo; no incluye certificado. El ingreso HTTPS y el certificado administrado se configuran por separado y deben verificarse antes de publicar credenciales o usar la aplicación.

Para validar sin acceder a GCP: `terraform -chdir=infra init -backend=false`, `terraform -chdir=infra fmt -check` y `terraform -chdir=infra validate`. El estado de producción usa el bucket privado y versionado `kata-e1-reserva-vuelo-tfstate-662158291646`, creado como bootstrap fuera de Terraform. Antes de aplicar se debe revisar el plan, el costo y el procedimiento de retirada. No guardar estado ni credenciales en Git; preservar el bucket de estado hasta terminar la retirada.

El flujo de promoción será `feature → integration → laboratory → main`. Producción se desplegará solamente tras integrar `laboratory` en `main`; esta entrega todavía no configura ese despliegue.

El flujo de GitHub Actions valida Terraform y comprueba la rama de origen de cada PR. Para que el control sea obligatorio se debe exigir el check `Comprobar origen de promoción` en las reglas de protección de las ramas; sin esa protección, el check por sí solo no impide un merge. Este flujo no usa credenciales ni aplica cambios.

La [configuración separada de identidad](bootstrap/README.md) define la federación para producción sin llaves. La configuración principal prepara lectura del registro para los nodos, escritura del registro y acceso de desarrollo a Kubernetes para la identidad federada. Estos permisos no autorizan aplicar Terraform ni leer secretos de la aplicación.

El clúster y la base tienen protección de eliminación activada. Para retirarlos al terminar la demo primero se debe acordar qué datos y evidencia conservar, y después desactivar explícitamente esas protecciones y revisar el plan de destrucción. Cloud NAT proporciona salida a los nodos privados y genera cargos. Se necesitan además credenciales de base de datos, manifiestos de la aplicación y validación del acceso a la API antes del despliegue. No colocar contraseñas en variables de Terraform ni en el estado.
