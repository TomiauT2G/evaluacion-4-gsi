# FinLogix Austral SpA — Plataforma DevSecOps Multi-AZ en AWS (TI3062)

Solución integral de **Infraestructura como Código (AWS CloudFormation)** y **Pipeline DevSecOps (GitHub Actions)** diseñada para **FinLogix Austral SpA** (Evaluación Sumativa Unidad 4 – Gestión de Seguridad de la Información, TI3062).

## Arquitectura de Tres Planos

1. **Plano de Aplicación (`frontend/` y `backend/`):**
   - **LogixPortal (`frontend/`):** Portal web ligero servido sobre `nginxinc/nginx-unprivileged:1.27-alpine` (usuario no-root UID `101`, puerto `8080`, sistema de archivos `--read-only`).
   - **LogixPay-API (`backend/`):** API REST minimalista en `node:22-alpine` (usuario no-root UID `1000`, cero dependencias npm externas, puerto `3000`) que expone:
     - `GET /health`
     - `POST /api/v1/auth/login` (valida credenciales obtenidas en tiempo de ejecución desde **AWS Secrets Manager** vía IAM Instance Profile + IMDSv2)
     - `GET /api/v1/liquidaciones` (protegida con JWT HS256 firmado con llave almacenada en **AWS Secrets Manager**)
2. **Plano de Infraestructura Cloud Resiliente (`template.yaml`):**
   - **VPC `10.20.0.0/16`** segmentada en 2 Zonas de Disponibilidad (`us-east-1a` y `us-east-1b`).
   - **Application Load Balancer (ALB)** público enrutando `/` hacia Frontend (`8080`) y `/api/*` + `/health` hacia Backend (`3000`).
   - **Security Groups encadenados (NIST SC-7):** los nodos EC2 solo aceptan tráfico desde el SG del ALB (cero puertos abiertos a `0.0.0.0/0`, sin SSH expuesto).
   - **2 nodos EC2 Multi-AZ** con IMDSv2 obligatorio, volúmenes EBS cifrados y contenedores ejecutados endurecidos (`--read-only`, `--cap-drop=ALL`, `no-new-privileges`).
   - **AWS Secrets Manager** (secretos generados automáticamente, cero credenciales en código), **Amazon S3** cifrado/versionado/privado con política anti-borrado desde los nodos, **IAM Instance Profile** (`LabInstanceProfile` o rol dedicado) y **AWS CloudTrail**.
3. **Plano DevSecOps (`.github/workflows/devsecops.yml`):**
   - **Gate 1 – Gitleaks:** Escaneo de secretos en código e historial Git.
   - **Gate 2 – cfn-lint + Checkov:** Validación sintáctica y auditoría estática de seguridad sobre `template.yaml`.
   - **Gate 3 – Trivy:** Análisis de vulnerabilidades `CRITICAL` sobre ambas imágenes Docker antes de publicar en GHCR y desplegar en AWS.

## Despliegue Rápido

### Opción A: Automático vía GitHub Actions (recomendado)
1. En el repositorio GitHub, ir a **Settings → Secrets and variables → Actions** y cargar las credenciales temporales de AWS Academy:
   - `AWS_ACCESS_KEY_ID`
   - `AWS_SECRET_ACCESS_KEY`
   - `AWS_SESSION_TOKEN`
2. Ejecutar el workflow **DevSecOps Pipeline - FinLogix Austral** (push a `main` o `workflow_dispatch`).

### Opción B: Directo con `template.yaml` (100% autocontenido)
`template.yaml` descarga las imágenes verificadas desde GHCR y, si aún no están disponibles, clona automáticamente este repositorio público y construye los contenedores endurecidos directamente en cada nodo EC2:

```bash
aws cloudformation deploy \
  --stack-name finlogix-prod-stack \
  --template-file template.yaml \
  --capabilities CAPABILITY_NAMED_IAM
```

## Guía Rápida para las 4 Pruebas Obligatorias (Paso 5)

```bash
# Obtener salidas del stack
aws cloudformation describe-stacks --stack-name finlogix-prod-stack \
  --query "Stacks[0].Outputs" --output table

# Obtener credenciales generadas automaticamente en Secrets Manager (genera evento CloudTrail)
aws secretsmanager get-secret-value \
  --secret-id finlogix/prod/auth-credentials \
  --query SecretString --output text

# Prueba operativa vía ALB
curl -s http://<ALB_DNS>/health
TOKEN=$(curl -s -X POST http://<ALB_DNS>/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"operador@finlogix.cl","password":"<PASSWORD_DE_SECRETS_MANAGER>"}' | jq -r .accessToken)
curl -s http://<ALB_DNS>/api/v1/liquidaciones -H "Authorization: Bearer $TOKEN"

# Prueba 3: Intentar acceso directo a la IP de un nodo (debe dar timeout/bloqueo)
curl --max-time 5 http://<EC2_PUBLIC_IP>:3000/health
curl --max-time 5 http://<EC2_PUBLIC_IP>:8080/

# Prueba 4: Extraer eventos reales desde AWS CloudTrail
aws cloudtrail lookup-events --max-results 20 \
  --query "Events[*].[EventTime,EventName,Username]" --output table
```

## Informe Técnico

El informe consolidado en formato PDF y su generador editable se encuentran en [`docs/`](docs/):
- Informe PDF: [`docs/TI3062_U4_ES07_Informe_Apellido1_Apellido2_Apellido3.pdf`](docs/TI3062_U4_ES07_Informe_Apellido1_Apellido2_Apellido3.pdf)
- Versión Markdown editable: [`docs/informe-tecnico.md`](docs/informe-tecnico.md)
