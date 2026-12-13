# FinLogix AWS DevSecOps

Proyecto **LogixPortal · FinLogix Austral**: portal de consulta y liquidaciones,
con enfoque DevSecOps sobre AWS.

## Estructura

```
Finlogix-aws-devsecops/
├── app/
│   ├── backend/     # API Node.js (sin dependencias externas)
│   └── frontend/    # SPA estática servida por nginx no-root
├── infra/           # Plantillas CloudFormation
├── docs/            # Documentación (pendiente)
├── .github/
│   └── workflows/   # Pipeline DevSecOps (GitHub Actions)
└── README.md
```

## Componentes

### Backend (`app/backend`)
API HTTP en Node.js con módulos nativos. Ver [`app/backend/README.md`](app/backend/README.md).

- `GET /health` y `/api/v1/health`
- `POST /api/v1/auth/login`
- `GET /api/v1/liquidaciones` (Bearer token)

```bash
cd app/backend
npm start      # http://localhost:3000
npm test
```

### Frontend (`app/frontend`)
SPA estática servida por nginx como usuario no-root. Ver [`app/frontend/README.md`](app/frontend/README.md).

```bash
cd app/frontend
docker build -t finlogix-frontend .
docker run --rm -p 8080:8080 -e BACKEND_URL=http://host.docker.internal:3000 finlogix-frontend
```

Abrir <http://localhost:8080>.

## Flujo local (sin Docker)

1. Backend:
   ```bash
   cd app/backend
   copy .env.example .env
   npm start
   ```
2. Frontend: servir `app/frontend/src` con cualquier servidor estático y apuntar
   las llamadas a la API al backend (o usar el contenedor nginx con `BACKEND_URL`).

## Seguridad

- Contenedores no-root (usuario `nginx` / `node`).
- Tokens HMAC-SHA256 con expiración y comparación en tiempo constante.
- Secretos vía variables de entorno; `.env` fuera de control de versiones.
- `AUTH_SECRET` obligatorio en producción.
- Rate limiting en login y validación/límite de body.
- Pipeline DevSecOps con 3 gates (Gitleaks, cfn-lint/Checkov, Trivy) en `.github/workflows/`. Secretos requeridos en GitHub: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`.
- Infraestructura en `infra/templates/`: VPC en 2 AZ, ALB, 2 nodos en subredes privadas, Secrets Manager, S3 y CloudTrail.
- Las claves de los usuarios `demo` y `andes` las genera AWS. Se leen con `aws secretsmanager get-secret-value --secret-id <ARN>` (ARN en los outputs del stack).
- Pendiente: desplegar y validar en AWS Academy; HTTPS y WAF.
