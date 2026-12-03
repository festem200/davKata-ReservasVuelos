# Infraestructura temporal

Este primer incremento define únicamente la VPC, la subred con rangos de Pods y servicios, el acceso privado a servicios y el registro de imágenes. **No crea GKE, Cloud SQL ni despliega la aplicación.** La región inicial es Santiago; falta comparar latencia desde Colombia.

Para validar sin acceder a GCP: `terraform -chdir=infra init -backend=false`, `terraform -chdir=infra fmt -check` y `terraform -chdir=infra validate`. Antes de aplicar se requiere acordar y configurar un estado remoto protegido, revisar el plan, el costo y el procedimiento de retirada. No guardar estado ni credenciales en Git.

El flujo de promoción será `feature → integration → laboratory → main`. Producción se desplegará solamente tras integrar `laboratory` en `main`; esta entrega todavía no configura ese despliegue.

El flujo de GitHub Actions valida Terraform y comprueba la rama de origen de cada PR. Para que el control sea obligatorio se debe exigir el check `Comprobar origen de promoción` en las reglas de protección de las ramas; sin esa protección, el check por sí solo no impide un merge. Este flujo no usa credenciales ni aplica cambios.
