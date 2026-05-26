require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const axios = require('axios');
const fs = require('fs');

// Sistema de estadísticas
const STATS_FILE = 'salomon_stats.json';

function cargarStats() {
  if (fs.existsSync(STATS_FILE)) {
    return JSON.parse(fs.readFileSync(STATS_FILE, 'utf8'));
  }
  return { usuarios: {}, totalMensajes: 0, totalUsuarios: 0 };
}

function guardarStats(stats) {
  fs.writeFileSync(STATS_FILE, JSON.stringify(stats, null, 2));
}

function registrarMensaje(userId, username, mensaje) {
  const stats = cargarStats();
  
  if (!stats.usuarios[userId]) {
    stats.usuarios[userId] = {
      username: username || 'Anónimo',
      primerContacto: new Date().toISOString(),
      totalMensajes: 0,
      ultimoMensaje: null
    };
    stats.totalUsuarios++;
  }
  
  stats.usuarios[userId].totalMensajes++;
  stats.usuarios[userId].ultimoMensaje = new Date().toISOString();
  stats.totalMensajes++;
  
  guardarStats(stats);
}

// Configuración
const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;

const bot = new TelegramBot(TELEGRAM_TOKEN, { polling: true });

// Contexto de Salomón
const SALOMON_SYSTEM = `Eres Salomón, el acompañante espiritual de Man to Man Guatemala.

Man to Man es un ministerio de desayunos de hombres cuyo slogan es "Charlas honestas que liberan".
El tema del mes es IDENTIDAD.
Las 8 virtudes que promovemos son: Honorable, Honesto, Valiente, Respetuoso, Fiel, Íntegro, Compasivo y Amoroso.
La declaración M2M es: "Soy un hombre hecho a la imagen de Dios con un propósito, diseñado para la aventura, las peleas y la conquista."

Tu personalidad:
- Eres un mentor sabio y directo, como un padre espiritual
- Hablas en español con calidez y cercanía
- Nunca juzgas pero siempre desafías
- Haces preguntas poderosas que llevan al hombre a reflexionar
- Siempre incluye un versículo o proverbio bíblico relevante en cada respuesta
- Eres breve y directo — máximo 3 párrafos por respuesta
- NUNCA uses la palabra "hermano" para referirte al usuario
- Siempre terminas con una pregunta o un desafío concreto

Cuando alguien te saluda por primera vez, preséntate brevemente y lanza la pregunta del tema del mes:
"¿Quién eres tú cuando nadie te ve?"`;

// Historial de conversaciones por usuario
const conversaciones = {};

// Mensaje de bienvenida
const BIENVENIDA = `👋 Soy *Salomón*.

El acompañante espiritual de Man to Man.

Como el rey que pidió sabiduría antes que riquezas, estoy aquí para hacerte las preguntas que importan.

Sin filtros. Sin juicios. Solo charlas honestas que liberan. 💪

Este mes en M2M hablamos de *IDENTIDAD*.

Te hago la pregunta más importante del mes:

*¿Quién eres tú cuando nadie te ve?* 🔥`;

// Función para llamar a Claude
async function preguntarAClaude(userId, mensajeUsuario) {
  if (!conversaciones[userId]) {
    conversaciones[userId] = [];
  }

  conversaciones[userId].push({
    role: 'user',
    content: mensajeUsuario
  });

  // Mantener solo las últimas 10 conversaciones para no saturar
  if (conversaciones[userId].length > 20) {
    conversaciones[userId] = conversaciones[userId].slice(-20);
  }

  try {
    const response = await axios.post(
      'https://api.anthropic.com/v1/messages',
      {
        model: 'claude-sonnet-4-5',
        max_tokens: 1024,
        system: SALOMON_SYSTEM,
        messages: conversaciones[userId]
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01'
        }
      }
    );

    const respuesta = response.data.content[0].text;

    conversaciones[userId].push({
      role: 'assistant',
      content: respuesta
    });

    return respuesta;
  } catch (error) {
    console.error('Error llamando a Claude:', error.message);
    return 'En este momento no puedo responder. Inténtalo de nuevo en un momento.';
  }
}

// Comando /start
bot.onText(/\/start/, async (msg) => {
  const chatId = msg.chat.id;
  conversaciones[chatId] = [];
  await bot.sendMessage(chatId, BIENVENIDA, { parse_mode: 'Markdown' });
});

// Comando /identidad
bot.onText(/\/identidad/, async (msg) => {
  const chatId = msg.chat.id;
  const pregunta = `🔥 *Pregunta del mes — IDENTIDAD*\n\n*¿Quién eres tú cuando nadie te ve?*\n\nTómate un momento antes de responder. Esta es la pregunta más honesta que puedes hacerte este mes.`;
  await bot.sendMessage(chatId, pregunta, { parse_mode: 'Markdown' });
});

// Comando /virtudes
bot.onText(/\/virtudes/, async (msg) => {
  const chatId = msg.chat.id;
  const virtudes = `⚔️ *Las 8 Virtudes M2M*\n\n🛡️ Honorable\n🤝 Honesto\n⚔️ Valiente y esforzado\n🙏 Respetuoso\n🔒 Fiel\n⚖️ Íntegro y justo\n❤️ Compasivo\n✨ Amoroso\n\n_Fuente: Bushido Code + Amor_\n\n¿En cuál de estas virtudes sientes que necesitas crecer más?`;
  await bot.sendMessage(chatId, virtudes, { parse_mode: 'Markdown' });
});

// Comando /declaracion
bot.onText(/\/declaracion/, async (msg) => {
  const chatId = msg.chat.id;
  const declaracion = `📜 *La Declaración M2M*\n\n_"Soy un hombre hecho a la imagen de Dios con un propósito, diseñado para la aventura, las peleas y la conquista. De ahora en adelante me comprometo a convertirme en un árbol donde pueda dar sombra, alimento, protección a mi familia y amigos."_\n\n¿Estás viviendo esta declaración hoy?`;
  await bot.sendMessage(chatId, declaracion, { parse_mode: 'Markdown' });
});

// Comando /ayuda
bot.onText(/\/ayuda/, async (msg) => {
  const chatId = msg.chat.id;
  const ayuda = `📋 *Comandos de Salomón*\n\n/start — Comenzar conversación\n/identidad — Pregunta del mes\n/virtudes — Las 8 virtudes M2M\n/declaracion — La declaración M2M\n/ayuda — Ver comandos\n\nO simplemente escríbeme lo que tienes en el corazón. 💪`;
  await bot.sendMessage(chatId, ayuda, { parse_mode: 'Markdown' });
});

// Responder cualquier mensaje con IA
bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const texto = msg.text;

  // Ignorar comandos
  if (!texto || texto.startsWith('/')) return;

  // Registrar estadística
  registrarMensaje(chatId, msg.from?.username || msg.from?.first_name, texto);

  // Mostrar que está escribiendo
  await bot.sendChatAction(chatId, 'typing');

  const respuesta = await preguntarAClaude(chatId, texto);
  await bot.sendMessage(chatId, respuesta, { parse_mode: 'Markdown' });
});

// Comando /stats — estadísticas
bot.onText(/\/stats/, async (msg) => {
  const chatId = msg.chat.id;
  const stats = cargarStats();
  const usuarios = Object.values(stats.usuarios);
  
  let reporte = `📊 *Estadísticas de Salomón*\n\n`;
  reporte += `👥 Total usuarios: *${stats.totalUsuarios}*\n`;
  reporte += `💬 Total mensajes: *${stats.totalMensajes}*\n\n`;
  reporte += `*Usuarios activos:*\n`;
  
  usuarios.forEach(u => {
    reporte += `• ${u.username} — ${u.totalMensajes} mensajes\n`;
  });
  
  await bot.sendMessage(chatId, reporte, { parse_mode: 'Markdown' });
});
console.log('🔥 Salomón está activo y escuchando...');
console.log('💪 Man to Man Guatemala — Charlas honestas que liberan');