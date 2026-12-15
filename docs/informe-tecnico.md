# Informe Técnico de Proyecto — FinLogix Austral SpA (TI3062)

- **Asignatura:** Gestión de Seguridad de la Información (TI3062) — Unidad 4 (ABPro)
- **Integrantes:** `[Apellido1 Nombre1]` | `[Apellido2 Nombre2]` | `[Apellido3 Nombre3]`
- **Docente:** `[Nombre del Docente]`
- **Repositorio Git Público:** https://github.com/TomiauT2G/evaluacion-4-gsi
- **PDF Compilado (10 páginas de cuerpo + portada + referencias):** [`TI3062_U4_ES07_Informe_Apellido1_Apellido2_Apellido3.pdf`](TI3062_U4_ES07_Informe_Apellido1_Apellido2_Apellido3.pdf)

> **Cómo incrustar tus capturas reales y regenerar el PDF:**
> 1. Edita los nombres de integrantes y docente en `docs/generar-pdf.mjs`.
> 2. Guarda tus capturas PNG en `docs/evidencias/` con los nombres:
>    - `01-stack-create-complete.png`
>    - `02-operacion-alb.png`
>    - `03-prueba1-shift-left.png`
>    - `04-prueba2-failover.png`
>    - `05-prueba3-acceso-iam.png`
>    - `06-prueba4-cloudtrail.png`
> 3. Ejecuta `cd docs && npm install && node generar-pdf.mjs`.

---

## 1. Análisis de la Problemática y Levantamiento de Requerimientos (Criterio 4.1.1)

**FinLogix Austral SpA** (logística y factoring de carga terrestre en la zona centro-sur de Chile) opera su plataforma digital (**LogixPortal** Frontend + **LogixPay-API** Backend) sobre un único servidor aprovisionado manualmente, con credenciales quemadas en el código fuente y sin automatización. Dos incidentes críticos afectaron la tríada CIA:
1. **Filtración de credenciales en un commit:** acceso no autorizado a liquidaciones financieras de terceros (Confidencialidad e Integridad).
2. **Interrupción operativa de 6 horas por falla del servidor único:** paralización de flota y multas contractuales en horario punta (Disponibilidad).

### Actores y Procesos Afectados
- **Transportistas:** consulta de guías de despacho electrónicas y estado de liquidaciones.
- **Clientes corporativos:** validación de trazabilidad y autorización de pagos en tiempo real.
- **Desarrolladores / operadores TI:** despliegue seguro sin configuración manual ni secretos en código.
- **Auditores:** trazabilidad verificable bajo NIST SP 800-53 (Rev. 5) y Ley N° 21.663.

### Requerimientos Funcionales y No Funcionales
| ID | Tipo | Descripción | Criterio de Aceptación |
|---|---|---|---|
| RF-01 | Funcional | LogixPortal servido vía ALB en `/` consumiendo la API. | HTTP 200 desde contenedor Nginx no-root. |
| RF-02 | Funcional | `GET /health` en LogixPay-API para health check del ALB. | HTTP 200 JSON con estado y AZ activa. |
| RF-03 | Funcional | `POST /api/v1/auth/login` contra AWS Secrets Manager. | Emite JWT HS256 válido. |
| RF-04 | Funcional | `GET /api/v1/liquidaciones` protegida por Bearer JWT. | HTTP 401 sin token / HTTP 200 con token válido. |
| RF-05 | Funcional | Respaldos/artefactos en Amazon S3 privado. | Bucket cifrado AES256, versionado y privado. |
| RNF-01 | Seguridad | Cero secretos en código/Dockerfile; uso de Secrets Manager. | Gitleaks 0 hallazgos. |
| RNF-02 | Seguridad | VPC `10.20.0.0/16` y Security Groups encadenados. | Cero acceso `0.0.0.0/0` a nodos EC2. |
| RNF-03 | Disponib. | Arquitectura Multi-AZ (`us-east-1a` y `us-east-1b`) con ALB. | Failover transparente al detener una EC2. |
| RNF-04 | Seguridad | Contenedores Docker no-root minimalistas, 0 CVE `CRITICAL`. | Trivy exit-code 0; UID != 0; `--read-only`. |
| RNF-05 | Auditoría | Registro centralizado de eventos en AWS CloudTrail. | Eventos reales `CreateStack` y `GetSecretValue`. |
| RNF-06 | Recuperac. | RTO <= 1 min ante falla de AZ y <= 15 min por IaC. | Stack reproducible en `CREATE_COMPLETE`. |

---

## 2. Selección de Tecnología Cloud Computing (Criterio 4.1.2)

| Dimensión | Amazon Web Services (AWS) | Microsoft Azure |
|---|---|---|
| Cómputo / Contenedores | EC2 (`t3.micro`) + Docker no-root Multi-AZ | Azure VMs / Container Apps Multi-AZ |
| IaC Nativa | AWS CloudFormation (YAML + `cfn-lint`/`Checkov`) | ARM Templates / Bicep |
| Secretos | AWS Secrets Manager / SSM Parameter Store | Azure Key Vault |
| Balanceo y Red | VPC `10.20.0.0/16` + ALB + Security Groups encadenados | VNet + Application Gateway |
| Costo Estimado | ~$48–$62 USD/mes ($0 en AWS Academy) | ~$68–$95 USD/mes |

Se selecciona **AWS** (`CloudFormation + ALB + EC2/Contenedores + IAM + Secrets Manager + S3 + CloudTrail`) por cumplimiento exacto de RF/RNF, madurez NIST, eficiencia en costos del ALB frente a Application Gateway y alineamiento con Gobierno TI (COBIT 2019: BAI06, APO12, DSS05).

---

## 3. Controles de Acceso bajo NIST SP 800-53 (Rev. 5) (Criterio 4.1.3)

| Control NIST | Punto de Aplicación | Riesgo Mitigado | Implementación |
|---|---|---|---|
| **AC-2 / AC-3 / AC-6** | IAM Instance Profile, S3, API | Escalamiento de privilegios y borrado de respaldos | Rol acotado + Bucket Policy `Deny s3:DeleteBucket` a nodos EC2 |
| **IA-2 / IA-5** | GitHub, Login API, Secrets Manager | Robo de cuentas y fuga de credenciales | MFA en GitHub + Secrets Manager KMS + JWT HS256 |
| **SC-7** | VPC `10.20.0.0/16` y Security Groups | Acceso directo a contenedores y SSH expuesto | SG encadenados (solo ALB SG -> App SG:8080/3000), SSH cerrado |
| **SC-28 / SC-8** | EBS, S3, Secrets Manager | Lectura no autorizada en reposo/tránsito | EBS cifrado, S3 AES256 + `Deny aws:SecureTransport=false` |
| **AU-2 / AU-12** | AWS CloudTrail y GitHub Actions | Falta de trazabilidad y no repudio | Registro de `CreateStack`, `GetSecretValue`, `StopInstances` |
| **CM-7 / SI-7** | Dockerfiles y Pipeline CI/CD | Contenedores root y despliegue de CVEs críticos | Alpine no-root, `--read-only`, `--cap-drop=ALL` + 3 Gates |

---

## 4. Implementación CloudFormation y Pipeline DevSecOps (Criterio 4.1.4)

- **Plantilla autocontenida:** [`template.yaml`](../template.yaml) aprovisiona toda la red Multi-AZ, ALB, Target Groups, 2 nodos EC2, Secrets Manager, S3 endurecido, IAM y CloudTrail opcional, y construye automáticamente los contenedores si aún no están publicados en GHCR.
- **Pipeline Shift-Left:** [`.github/workflows/devsecops.yml`](../.github/workflows/devsecops.yml) ejecuta **Gitleaks**, **cfn-lint + Checkov** y **Trivy (`CRITICAL`)** antes de publicar en GHCR y desplegar el stack en AWS.

---

## 5. Validación Integral y Pruebas de Seguridad (Criterio 4.1.5)

1. **Prueba 1 (Shift-Left):** Commit en rama/PR con puerto `22` en `0.0.0.0/0` o secreto simulado -> bloqueo en Gitleaks / Checkov (`CKV_AWS_24`).
2. **Prueba 2 (Failover Multi-AZ):** Detención de `AppInstanceAZ1` (`us-east-1a`) -> ALB mantiene servicio activo desde `us-east-1b`.
3. **Prueba 3 (Control de Acceso y Segmentación):** Acceso directo a IP del nodo EC2 -> timeout; `s3api delete-bucket` e `iam create-policy` -> `AccessDenied`.
4. **Prueba 4 (Auditoría CloudTrail):** Extracción de `CreateStack`, `GetSecretValue` y `StopInstances`.

---

## 6. Evaluación Final y Estrategia de Gobierno TI (Criterio 4.1.6)

- **Tríada CIA:** Confidencialidad (Alta), Integridad (Alta), Disponibilidad (Media-Alta).
- **Riesgos residuales:** ausencia de TLS/HTTPS (ACM sin dominio), ausencia de AWS WAF L7, región única (`us-east-1`) y rotación manual de secretos / `LabRole` en AWS Academy.
- **Cumplimiento:** RTO < 1 min (AZ) / ~10–15 min (IaC regional), RPO ~0 (Git/S3 versionado), ISO/IEC 27001:2022 (A.5.15, A.8.9, A.8.20, A.8.24, A.8.25) y Ley N° 21.663 (reporte al CSIRT Nacional 3h/72h).
- **Mejoras (con estrategia Multicloud):** (1) Route 53 + ACM TLS 1.3 + AWS WAF + ASG; (2) ECS Fargate + GitHub OIDC + GuardDuty/SIEM; (3) Portabilidad Multicloud combinando contenedores Docker OCI agnósticos, módulos OpenTofu/Terraform (AWS + Azure/GCP) y External Secrets Operator / HashiCorp Vault para mitigar *Vendor Lock-In*.
