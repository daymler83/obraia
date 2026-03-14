# ObraIA — Backend

Servidor Express que actúa como proxy seguro entre el frontend y OpenAI / Twilio.

---

## Instalación local (Windows)

```bash
# 1. Instalar dependencias
npm install

# 2. Crear archivo de variables de entorno
copy .env.example .env

# 3. Editar .env con tus keys reales (ver sección abajo)

# 4. Correr en modo desarrollo
npm run dev

# El servidor queda en: http://localhost:3000
# Verifica en: http://localhost:3000/api/health
```

---

## Variables de entorno (.env)

| Variable | Dónde obtenerla | Obligatoria |
|---|---|---|
| `OPENAI_API_KEY` | platform.openai.com/api-keys | ✅ Sí |
| `API_SECRET` | Cualquier texto largo que tú inventes | ✅ Sí |
| `TWILIO_ACCOUNT_SID` | console.twilio.com | ⏳ Después |
| `TWILIO_AUTH_TOKEN` | console.twilio.com | ⏳ Después |
| `TWILIO_WHATSAPP_FROM` | console.twilio.com | ⏳ Después |

---

## Endpoints

### GET /api/health
Verifica que el servidor esté vivo y las keys configuradas.

### POST /api/chat
Llama a GPT-4o mini con un system prompt y un mensaje de usuario.

**Headers:**
```
x-api-secret: TU_API_SECRET
Content-Type: application/json
```

**Body:**
```json
{
  "system": "Eres experto en construcción en Chile...",
  "user": "¿Cuáles son las partidas de una obra gruesa?"
}
```

**Respuesta:**
```json
{ "text": "Las partidas típicas son..." }
```

### POST /api/whatsapp
Envía un mensaje de WhatsApp por Twilio.

**Body:**
```json
{
  "to": "+56912345678",
  "message": "Hola, el avance de su obra esta semana fue..."
}
```

---

## Despliegue en Railway

1. Crear cuenta en railway.app
2. Nuevo proyecto → "Deploy from GitHub repo"
3. Subir este proyecto a GitHub (sin el .env)
4. En Railway: Settings → Variables → agregar cada variable del .env
5. Railway asigna una URL pública automáticamente

---

## Cambios en el frontend

Reemplazar en `constructora-mvp-v2.html` la función `callClaude`:

```javascript
// ANTES (llamada directa — insegura)
async function callClaude(system, user) {
  const res = await fetch('https://api.anthropic.com/v1/messages', { ... });
  ...
}

// DESPUÉS (llamada al backend propio)
const BACKEND_URL = 'https://TU-APP.railway.app'; // URL de Railway
const API_SECRET  = 'TU_API_SECRET';               // El mismo del .env

async function callAI(system, user) {
  const res = await fetch(`${BACKEND_URL}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-secret': API_SECRET
    },
    body: JSON.stringify({ system, user })
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.text;
}
```

Luego reemplazar todas las llamadas a `callClaude(...)` por `callAI(...)` — el nombre de parámetros es idéntico.
