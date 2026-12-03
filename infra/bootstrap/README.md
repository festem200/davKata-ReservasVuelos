# Identidad federada para producción

Esta configuración prepara una identidad de GitHub restringida por los identificadores del repositorio y de su propietario, la rama `main` y el ambiente de GitHub `main`. Usa estado remoto separado bajo `bootstrap/`. Se debe revisar y aplicar con una identidad administradora después de activar las APIs de IAM y Security Token Service.

La cuenta de servicio creada **no tiene permisos sobre recursos del proyecto ni sobre el bucket de estado**. Hay que definir y otorgar los permisos mínimos que requieran los flujos revisados antes de habilitar un `apply`. No crear claves JSON de larga duración. Los valores de salida sirven para configurar las variables del ambiente de GitHub. La protección del ambiente y la protección de rama siguen siendo necesarias.
