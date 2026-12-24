const http = require('http');

const PORT = Number(process.env.PORT) || 8080;

const KNOWLEDGE_BASE = [
  {
    keywords: ['chocado', 'choque', 'estrellado', 'golpe', 'puntas', 'chasis', 'paral', 'estructura'],
    answer:
      'Para detectar si un vehículo tuvo un choque estructural fuerte, revisa las zonas ocultas donde no es fácil disimular reparaciones.',
    tips: [
      'Levanta los empaques de las puertas y verifica los puntos de soldadura originales de fábrica.',
      'Revisa las puntas de chasis en el vano motor y la tina de la llanta de repuesto en el baúl.',
      'Compara los tornillos de guardafangos y capó: pintura saltada indica desmontaje o golpe.',
      'Verifica que la marquilla de año en todos los vidrios coincida con el modelo del vehículo.',
    ],
  },
  {
    keywords: ['pintura', 'masilla', 'repintado', 'iman', 'micras', 'piel de naranja'],
    answer:
      'Un repintado estético superficial es normal en usados, pero capas gruesas de masilla suelen ocultar golpes fuertes.',
    tips: [
      'Observa cada panel en ángulo de 45° bajo luz natural buscando ondas o diferencias de tono.',
      'Pasa los dedos por los bordes internos de puertas y capó: si está áspero, hubo repintado.',
      'Con medidor de micras: 90–140 µm es pintura original; >300 µm indica masilla.',
    ],
  },
  {
    keywords: ['motor', 'aceite', 'humo', 'culata', 'fuga', 'refrigerante', 'cafe', 'calienta'],
    answer:
      'Exige siempre revisar el motor en frío. Si te lo entregan ya caliente, podrían estar ocultando fallas de arranque o ruidos internos.',
    tips: [
      'Abre la tapa de aceite: pasta color "café con leche" indica mezcla de agua y aceite (culata).',
      'Humo azul = quema de aceite; humo blanco espeso continuo = paso de refrigerante.',
      'Revisa el depósito de coolant: debe verse limpio, nunca agua oxidada.',
    ],
  },
  {
    keywords: ['kilometraje', 'adulterado', 'odometro', 'km', 'desgaste', 'pedales', 'timon'],
    answer:
      'Cruza siempre el odómetro contra el desgaste físico de los controles y el historial de mantenimiento.',
    tips: [
      'Compara cauchos de pedales, cuero del timón y palanca frente al kilometraje marcado.',
      'Solicita historial de revisiones técnico-mecánicas y facturas de concesionario.',
    ],
  },
  {
    keywords: ['impronta', 'vin', 'runt', 'soat', 'prenda', 'embargo', 'documentos', 'legal', 'robado'],
    answer:
      'Antes de entregar cualquier dinero, valida la identidad física del vehículo contra el RUNT y la tarjeta de propiedad.',
    tips: [
      'Compara dígito a dígito el número de chasis (VIN) y motor directamente en el metal.',
      'Consulta el RUNT para descartar prendas sin levantar, embargos o pérdida total.',
    ],
  },
  {
    keywords: ['moto', 'cadena', 'arrastre', 'barras', 'telescopicas', 'manubrio'],
    answer:
      'En motocicletas, la alineación del chasis y el estado de las barras delanteras son críticos para la seguridad.',
    tips: [
      'Revisa los topes de dirección en la pipa del chasis: si están partidos o soldados, hubo caída fuerte.',
      'Pasa un dedo por las barras telescópicas buscando fugas de aceite en los retenes.',
      'Observa los dientes del plato trasero: si parecen "aleta de tiburón", toca cambiar kit de arrastre.',
    ],
  },
  {
    keywords: ['caja', 'automatica', 'embrague', 'clutch', 'cambios', 'transmision'],
    answer:
      'Haz una prueba de ruta de al menos 10 minutos para evaluar la transmisión a temperatura normal de trabajo.',
    tips: [
      'En automática, al pasar de N a D o R debe acoplar suave en <1.5s sin golpes.',
      'En manual, verifica que el clutch no corte muy arriba ni patine al acelerar en 2da o 3ra.',
    ],
  },
  {
    keywords: ['inundado', 'agua', 'humedad', 'moho', 'oxido'],
    answer:
      'Un vehículo con historial de inundación suele presentar fallas eléctricas crónicas difíciles de reparar.',
    tips: [
      'Hala los cinturones de seguridad hasta el final buscando manchas de barro o moho.',
      'Revisa rieles de asientos y conectores bajo el tablero buscando óxido.',
    ],
  },
];

function normalize(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

async function askGeminiIfConfigured(query, context) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const systemPrompt =
    'Eres un perito automotriz experto en Colombia. Responde de forma clara, práctica y concisa en español. ' +
    'Devuelve máximo 1 párrafo corto de respuesta y 3 puntos clave accionables.';

  const userPrompt = `Contexto del vehículo: ${JSON.stringify(context || {})}\nPregunta del inspector: ${query}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;

  return { text: text.trim(), tips: [], source: 'gemini-cloud' };
}

function localExpertReply(query, context) {
  const norm = normalize(query);
  const stats = context?.stats;
  const vehicle = context?.vehicle;

  if (
    norm.includes('diagnostico') ||
    norm.includes('resumen') ||
    norm.includes('como va') ||
    norm.includes('que falta') ||
    norm.includes('estado actual')
  ) {
    if (!vehicle) {
      return {
        text: 'Aún no hay un vehículo activo seleccionado. Registra la placa en Inicio para analizar su diagnóstico.',
        tips: ['Selecciona Carro o Moto e ingresa placa/marca para iniciar.'],
        source: 'cloud-rules',
      };
    }
    const label = vehicle.plate ? vehicle.plate : 'este vehículo';
    const tips = [];
    if (Array.isArray(context?.criticalTitles) && context.criticalTitles.length > 0) {
      tips.push('Hallazgos críticos detectados:', ...context.criticalTitles.map((t) => `• ${t}`));
    }
    if (Array.isArray(context?.pendingTitles) && context.pendingTitles.length > 0) {
      tips.push('Pendientes prioritarios:', ...context.pendingTitles.slice(0, 3).map((t) => `• ${t}`));
    }
    return {
      text: `Diagnóstico en la nube para ${label}: ${stats?.completed ?? 0}/${stats?.total ?? 0} puntos evaluados (puntaje ${stats?.score ?? 100}/100). Veredicto preliminar: ${stats?.verdict ?? 'INCOMPLETO'}.`,
      tips: tips.length ? tips : ['¡Inspección al día! Puedes generar y compartir el informe final.'],
      source: 'cloud-rules',
    };
  }

  for (const rule of KNOWLEDGE_BASE) {
    if (rule.keywords.some((kw) => norm.includes(kw))) {
      return { text: rule.answer, tips: rule.tips, source: 'cloud-rules' };
    }
  }

  return {
    text: 'Estoy conectado en Google Cloud para guiarte en tu peritaje. Pregúntame sobre señales de choque, pintura/masilla, fugas o humo en motor, kilometraje adulterado, improntas/RUNT, motos o caja automática.',
    tips: [
      'Ejemplo: "¿Cómo sé si fue chocado?"',
      'Ejemplo: "¿Qué reviso en el motor en frío?"',
      'Ejemplo: "Dame el diagnóstico actual"',
    ],
    source: 'cloud-rules',
  };
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    sendJson(res, 200, { ok: true, service: 'peritopro-inspector-api' });
    return;
  }

  if (req.method === 'POST' && req.url === '/api/inspector/ask') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1e6) req.destroy();
    });
    req.on('end', async () => {
      try {
        const parsed = JSON.parse(body || '{}');
        const query = String(parsed.query || '').trim();
        if (!query) {
          sendJson(res, 400, { error: 'query is required' });
          return;
        }
        const aiReply = await askGeminiIfConfigured(query, parsed.context).catch(() => null);
        const reply = aiReply || localExpertReply(query, parsed.context);
        sendJson(res, 200, reply);
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON payload' });
      }
    });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`PeritoPro Inspector API listening on port ${PORT}`);
});
