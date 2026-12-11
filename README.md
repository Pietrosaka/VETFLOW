# VetFlow

Aplicativo full-stack para clínica veterinária, com frontend Expo/React Native e API FastAPI/MongoDB.

O app inclui painel, agenda, cadastros e prontuários de pets, tutores, lembretes, financeiro e configurações da clínica.

## Stack

- Frontend: Expo Router, React Native, React, TanStack Query
- Backend: FastAPI, Motor, Pydantic
- Banco: MongoDB

## Início rápido

### 1. MongoDB

Com Docker:

```bash
docker compose up -d mongo
```

Ou mantenha MongoDB instalado localmente em `mongodb://localhost:27017`.

### 2. Backend

Windows PowerShell:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

API: `http://localhost:8001/health`

### 3. Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run web
```

O Expo informa o endereço web local, normalmente `http://localhost:8081`.

Em um celular físico, use o IP da máquina no `.env`:

```text
EXPO_PUBLIC_BACKEND_URL=http://192.168.1.20:8001
```

Não use `localhost` no celular.

## Conta demo

A API cria dados demonstrativos no primeiro início:

- Email: `vet@vetflow.com.br`
- Senha: `VetFlow@123`

## Validação

```powershell
cd backend
python -m compileall .

cd ..\frontend
npm run typecheck
npm run lint
npm run web
```

## Variáveis de ambiente

Backend:

- `MONGO_URL`
- `DB_NAME`
- `EMERGENT_LLM_KEY` — opcional, para uploads
- `EMERGENT_PUSH_KEY` — opcional, para notificações
- `INTEGRATION_PROXY_URL` — opcional
- `VETFLOW_API_URL` e `VETFLOW_FRONTEND_URL` — URLs públicas da API e do frontend
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`
- `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET`
- `RESEND_API_KEY` / `RESEND_FROM_EMAIL` — envio dos links de redefinição de senha

Para produção, configure os segredos acima no Render, sem adicioná-los ao frontend ou ao repositório. Cadastre como URIs de redirecionamento OAuth:

- Google: `{VETFLOW_API_URL}/api/auth/oauth/google/callback`
- Microsoft: `{VETFLOW_API_URL}/api/auth/oauth/microsoft/callback`

O remetente informado em `RESEND_FROM_EMAIL` precisa estar verificado no Resend. A URL pública do frontend deve estar acessível sem a proteção de login da Vercel para que os retornos OAuth e os links de redefinição abram corretamente.

O login social está disponível atualmente na versão web.

Frontend:

- `EXPO_PUBLIC_BACKEND_URL`
