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
2. Frontend, en otra terminal:
   ```bash
   cd app/frontend
   npm run dev      # http://localhost:8080
   ```

## Seguridad

- Contenedores no-root (usuario `nginx` / `node`).
- Tokens HMAC-SHA256 con expiración y comparación en tiempo constante.
- Secretos vía variables de entorno; `.env` fuera de control de versiones.
- `AUTH_SECRET` obligatorio en producción.
- Rate limiting en login y validación/límite de body.
- Pendiente: HTTPS y WAF.

## Despliegue en AWS

Infraestructura en `infra/templates/`: VPC en 2 AZ, ALB, 2 nodos en subredes
privadas, ECR, Secrets Manager, S3 y CloudTrail.

1. Iniciar el laboratorio de AWS Academy.
2. En GitHub, *Settings → Secrets and variables → Actions*, crear
   `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` y `AWS_SESSION_TOKEN`
   (caducan con cada sesión del laboratorio).
3. Hacer push a `main`. El pipeline (`.github/workflows/`) ejecuta las pruebas y
   los 3 gates (Gitleaks, cfn-lint/Checkov, Trivy) y, si todos pasan, despliega.
4. La URL del portal aparece en el resumen de la ejecución.

Las claves de los usuarios `demo` y `andes` las genera AWS. Se leen con
`aws secretsmanager get-secret-value --secret-id <ARN>` (ARN en los outputs del stack).
