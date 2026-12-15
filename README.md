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

Para ambiente local, mantenha `SEED_DEMO=true` no `backend/.env` para criar dados demonstrativos no primeiro início. Em produção, use `SEED_DEMO=false` (padrão seguro):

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
- `RESEND_API_KEY` / `RESEND_FROM_EMAIL` — envio dos links de redefinição de senha
- `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN` e `WHATSAPP_APP_SECRET` — WhatsApp Cloud API
- `WHATSAPP_TEMPLATE_NAME` / `WHATSAPP_TEMPLATE_LANGUAGE` — template de lembrete aprovado na Meta (padrão: `vetflow_consulta_lembrete` / `pt_BR`)

Para produção, configure os segredos acima no Render, sem adicioná-los ao frontend ou ao repositório. Cadastre como URIs de redirecionamento OAuth:

- Google: `{VETFLOW_API_URL}/api/auth/oauth/google/callback`

O remetente informado em `RESEND_FROM_EMAIL` precisa estar verificado no Resend. A URL pública do frontend deve estar acessível sem a proteção de login da Vercel para que os retornos OAuth e os links de redefinição abram corretamente.

### Lembretes por WhatsApp

Configure a WhatsApp Cloud API da Meta e cadastre/aprove um template de categoria utilidade com o corpo `Olá! Lembrete da consulta de {{1}} em {{2}}, às {{3}}. Responda 1 para confirmar ou 2 para cancelar.`. O template recebe nome do pet, data e horário nessa ordem. No painel da Meta, configure o webhook para `{VETFLOW_API_URL}/api/webhooks/whatsapp`, assine o campo `messages` e use o mesmo valor de `WHATSAPP_VERIFY_TOKEN`; `WHATSAPP_APP_SECRET` valida a assinatura dos eventos recebidos.

O serviço cron `vetflow-whatsapp-reminders` no Render roda a cada 15 minutos e procura consultas agendadas a cerca de 24 horas. O índice único por consulta impede reenvio; respostas são vinculadas pelo ID da mensagem respondida ou, sem contexto, somente quando houver uma única consulta elegível. O envio é limitado a tutores com autorização registrada no cadastro. Configure os segredos do serviço web e do cron no Render; localmente, use `backend/.env.example` como referência.

A Agenda também permite buscar por nome do pet/tutor e filtrar por dia, semana ou mês. Ao agendar ou alterar uma consulta ativa, a API rejeita sobreposição com outra consulta agendada/confirmada; durações não informadas contam como 30 minutos.

Em Configurações da clínica, escolha o fuso e a janela local de envio do WhatsApp. O cron aguarda a janela permitida quando o marco de 24 horas cai fora dela, mas não envia se restarem menos de 10 horas para o atendimento. O detalhe da consulta mostra histórico de tentativa, entrega, leitura, falha e resposta. O cadastro do tutor mantém eventos de autorização e revogação.

O login social com Google está disponível atualmente na versão web.

Frontend:

- `EXPO_PUBLIC_BACKEND_URL`
