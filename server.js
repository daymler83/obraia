require('dotenv').config();
const express = require('express');
const cors = require('cors');
const OpenAI = require('openai');

const app = express();
const PORT = process.env.PORT || 3000;

// =============================================
// MIDDLEWARE
// =============================================

app.use(cors({
  origin: '*', // En producción restringe a tu dominio Netlify
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'x-api-secret']
}));

app.use(express.json({ limit: '2mb' }));

// Autenticación simple por header secreto
function requireSecret(req, res, next) {
  const secret = req.headers['x-api-secret'];
  if (!process.env.API_SECRET || secret !== process.env.API_SECRET) {
    return res.status(401).json({ error: 'No autorizado' });
  }
  next();
}

// =============================================
// CLIENTE OPENAI
// =============================================

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// =============================================
// RUTA: Health check
// =============================================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      openai: !!process.env.OPENAI_API_KEY,
      twilio: !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN)
    }
  });
});

// =============================================
// RUTA: Chat con OpenAI
// Body: { system: string, user: string }
// Response: { text: string }
// =============================================

app.post('/api/chat', requireSecret, async (req, res) => {
  const { system, user } = req.body;

  if (!user) {
    return res.status(400).json({ error: 'El campo "user" es obligatorio' });
  }

  try {
    const messages = [];
    if (system) messages.push({ role: 'system', content: system });
    messages.push({ role: 'user', content: user });

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages,
      max_tokens: 1000,
      temperature: 0.7
    });

    const text = completion.choices[0]?.message?.content || '';
    res.json({ text });

  } catch (err) {
    console.error('OpenAI error:', err.message);
    res.status(500).json({ error: 'Error al consultar OpenAI', detail: err.message });
  }
});

// =============================================
// RUTA: Enviar WhatsApp por Twilio
// Body: { to: string, message: string }
// Response: { success: true, sid: string }
// =============================================

app.post('/api/whatsapp', requireSecret, async (req, res) => {
  const { to, message } = req.body;

  if (!to || !message) {
    return res.status(400).json({ error: 'Los campos "to" y "message" son obligatorios' });
  }

  // Validar que Twilio esté configurado
  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
    return res.status(503).json({ error: 'Twilio no está configurado aún' });
  }

  try {
    // Importar Twilio solo cuando se necesita
    const twilio = require('twilio');
    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

    // Normalizar el número destino
    // Acepta: +56912345678 o whatsapp:+56912345678
    const toFormatted = to.startsWith('whatsapp:') ? to : `whatsapp:${to}`;

    const msg = await client.messages.create({
      from: process.env.TWILIO_WHATSAPP_FROM,
      to: toFormatted,
      body: message
    });

    res.json({ success: true, sid: msg.sid });

  } catch (err) {
    console.error('Twilio error:', err.message);
    res.status(500).json({ error: 'Error al enviar WhatsApp', detail: err.message });
  }
});

// =============================================
// INICIO
// =============================================

app.listen(PORT, () => {
  console.log(`✅ ObraIA backend corriendo en puerto ${PORT}`);
  console.log(`   OpenAI:  ${process.env.OPENAI_API_KEY ? '✓ configurado' : '✗ falta OPENAI_API_KEY'}`);
  console.log(`   Twilio:  ${process.env.TWILIO_ACCOUNT_SID ? '✓ configurado' : '✗ falta configurar (opcional por ahora)'}`);
});
