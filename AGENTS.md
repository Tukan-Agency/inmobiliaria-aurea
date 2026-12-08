# Instrucciones obligatorias para agentes de IA

Antes de hacer cualquier cambio, lee **[DEPLOY.md](DEPLOY.md)**. Resumen no negociable:

1. **Diagnosticar** (local, o producción en modo SOLO LECTURA: `docker logs`, `docker compose ps`, `curl`).
2. **Aplicar la solución SOLO EN LOCAL** y probarla.
3. **`git commit` + `git push origin main`**.
4. **GitHub Actions publica a producción** automáticamente (`.github/workflows/deploy.yml`).
5. Verificar el resultado en producción.

**NUNCA** modificar archivos, contenedores, base de datos ni configuración directamente en el servidor.
**NUNCA** versionar `.env`, llaves SSH, contraseñas, tokens, archivos `.db` ni respaldos.
**NUNCA** usar la contraseña de root del servidor; el acceso es solo con llave SSH.
