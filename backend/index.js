const http = require('http');
const { createWorker } = require('tesseract.js');

const PORT = Number(process.env.PORT) || 8080;

let ocrWorkerPromise = null;
async function getOcrWorker() {
  if (!ocrWorkerPromise) {
    ocrWorkerPromise = (async () => {
      const worker = await createWorker('eng');
      await worker.setParameters({
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
      });
      return worker;
    })();
  }
  return ocrWorkerPromise;
}

let docOcrWorkerPromise = null;
async function getDocOcrWorker() {
  if (!docOcrWorkerPromise) {
    docOcrWorkerPromise = createWorker('eng');
  }
  return docOcrWorkerPromise;
}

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

  if (req.method === 'POST' && req.url === '/api/vin/analyze') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1e5) req.destroy();
    });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body || '{}');
        const vin = String(parsed.vin || '').trim().toUpperCase().replace(/\s+/g, '');
        if (!vin) {
          sendJson(res, 400, { error: 'vin is required' });
          return;
        }
        sendJson(res, 200, analyzeVinServer(vin));
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON payload' });
      }
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/api/vin/ocr') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 8 * 1024 * 1024) req.destroy();
    });
    req.on('end', async () => {
      try {
        const parsed = JSON.parse(body || '{}');
        const rawB64 = String(parsed.imageBase64 || '');
        const cleanB64 = rawB64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
        if (!cleanB64) {
          sendJson(res, 400, { error: 'imageBase64 is required' });
          return;
        }
        const imgBuffer = Buffer.from(cleanB64, 'base64');
        const worker = await getOcrWorker();
        const { data } = await worker.recognize(imgBuffer);
        const rawText = String(data?.text || '').toUpperCase();
        const cleaned = rawText.replace(/[^A-Z0-9]/g, '');

        // Buscar secuencia de 17 caracteres alfanuméricos válida como candidato de VIN
        const match17 = rawText
          .split(/\s+/)
          .map((t) => t.replace(/[^A-Z0-9]/g, ''))
          .find((t) => t.length === 17);

        const candidate = match17 || (cleaned.length >= 17 ? cleaned.slice(0, 17) : cleaned);
        if (candidate && candidate.length >= 11) {
          const analysis = candidate.length === 17 ? analyzeVinServer(candidate) : null;
          sendJson(res, 200, {
            found: candidate.length === 17,
            detectedVin: candidate,
            rawText: rawText.slice(0, 300),
            analysis,
          });
        } else {
          sendJson(res, 200, {
            found: false,
            detectedVin: '',
            rawText: rawText.slice(0, 300),
            analysis: null,
          });
        }
      } catch (err) {
        sendJson(res, 500, { error: 'OCR processing failed' });
      }
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/api/legal/ocr') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 8 * 1024 * 1024) req.destroy();
    });
    req.on('end', async () => {
      try {
        const parsed = JSON.parse(body || '{}');
        const rawB64 = String(parsed.imageBase64 || '');
        const cleanB64 = rawB64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
        if (!cleanB64) {
          sendJson(res, 400, { error: 'imageBase64 is required' });
          return;
        }
        const imgBuffer = Buffer.from(cleanB64, 'base64');
        const worker = await getDocOcrWorker();
        const { data } = await worker.recognize(imgBuffer);
        const rawText = String(data?.text || '');
        const norm = normalize(rawText);

        // Detectar fechas (DD/MM/YYYY o YYYY-MM-DD)
        const dates = rawText.match(/\b(?:\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{4}[\/\-]\d{2}[\/\-]\d{2})\b/g) || [];

        let soat = 'Vigente';
        if (norm.includes('soat') && (norm.includes('vencid') || norm.includes('no vigente') || norm.includes('inactiv'))) {
          soat = 'Vencido';
        }

        let rtm = 'Vigente';
        if ((norm.includes('rtm') || norm.includes('tecnomec') || norm.includes('revision')) && (norm.includes('vencid') || norm.includes('no vigente'))) {
          rtm = 'Vencida';
        } else if (norm.includes('no aplica')) {
          rtm = 'No aplica';
        }

        let lien = 'Sin prendas/embargos';
        if (
          (norm.includes('prenda') || norm.includes('embargo') || norm.includes('limitacion')) &&
          !norm.includes('sin prenda') &&
          !norm.includes('sin limitacion') &&
          !norm.includes('no registra') &&
          !norm.includes('ninguna')
        ) {
          lien = 'Con prenda o embargo';
        }

        let fines = 'Sin multas';
        if (
          (norm.includes('comparendo') || norm.includes('multa')) &&
          !norm.includes('sin multa') &&
          !norm.includes('sin comparendo') &&
          !norm.includes('paz y salvo') &&
          !norm.includes('no registra')
        ) {
          fines = 'Con multas SIMIT';
        }

        const hasLegalKeywords =
          norm.includes('soat') ||
          norm.includes('runt') ||
          norm.includes('rtm') ||
          norm.includes('tecnomec') ||
          norm.includes('simit') ||
          dates.length > 0;

        sendJson(res, 200, {
          detected: hasLegalKeywords,
          soat,
          rtm,
          lien,
          fines,
          dates: dates.slice(0, 4),
          rawText: rawText.slice(0, 400),
        });
      } catch {
        sendJson(res, 500, { error: 'Legal OCR processing failed' });
      }
    });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

function analyzeVinServer(vin) {
  const TRANSLIT = {
    A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
    J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
    S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
    0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9,
  };
  const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
  const YEAR_CODES = {
    A: '2010 / 1980', B: '2011 / 1981', C: '2012 / 1982', D: '2013 / 1983',
    E: '2014 / 1984', F: '2015 / 1985', G: '2016 / 1986', H: '2017 / 1987',
    J: '2018 / 1988', K: '2019 / 1989', L: '2020 / 1990', M: '2021 / 1991',
    N: '2022 / 1992', P: '2023 / 1993', R: '2024 / 1994', S: '2025 / 1995',
    T: '2026 / 1996', V: '1997', W: '1998', X: '1999', Y: '2000',
    1: '2001', 2: '2002', 3: '2003', 4: '2004', 5: '2005',
    6: '2006', 7: '2007', 8: '2008', 9: '2009',
  };
  const WMI_PREFIXES = {
    '9FB': 'Renault (Sofasa Colombia)',
    '9FC': 'Nissan / Renault (Colombia)',
    '9BG': 'Chevrolet (Brasil)',
    '9BD': 'Fiat (Brasil)',
    '9BW': 'Volkswagen (Brasil)',
    '93Y': 'Renault (Brasil)',
    '93H': 'Honda (Brasil)',
    '3VW': 'Volkswagen (México)',
    '3N1': 'Nissan (México)',
    '3FA': 'Ford (México)',
    '3G1': 'Chevrolet (México)',
    '3MZ': 'Mazda (México)',
    '1FA': 'Ford (EE.UU.)',
    '1G1': 'Chevrolet (EE.UU.)',
    '1HG': 'Honda (EE.UU.)',
    '1N4': 'Nissan (EE.UU.)',
    '2T1': 'Toyota (Canadá)',
    JTD: 'Toyota (Japón)',
    JM1: 'Mazda (Japón)',
    JHM: 'Honda (Japón)',
    JN1: 'Nissan (Japón)',
    JS1: 'Suzuki Motos (Japón)',
    JY1: 'Yamaha (Japón)',
    KMH: 'Hyundai (Corea del Sur)',
    KNA: 'Kia (Corea del Sur)',
    KNM: 'Renault Samsung (Corea del Sur)',
    WBA: 'BMW (Alemania)',
    WDB: 'Mercedes-Benz (Alemania)',
    WAU: 'Audi (Alemania)',
    WVW: 'Volkswagen (Alemania)',
    VF1: 'Renault (Francia)',
    VF3: 'Peugeot (Francia)',
  };

  const issues = [];
  if (vin.length !== 17) {
    issues.push(`Longitud inválida: tiene ${vin.length} caracteres (debe tener exactamente 17).`);
  }
  const forbidden = vin.match(/[IOQ]/g);
  if (forbidden) {
    issues.push(`Contiene caracteres prohibidos (${[...new Set(forbidden)].join(', ')}). Ningún VIN oficial usa I, O ni Q.`);
  }
  if (/[^A-Z0-9]/.test(vin)) {
    issues.push('Contiene símbolos o espacios no permitidos en un VIN.');
  }

  const isValidFormat = issues.length === 0;
  let isCheckDigitValid = null;
  if (isValidFormat) {
    let sum = 0;
    for (let i = 0; i < 17; i++) {
      sum += (TRANSLIT[vin[i]] ?? 0) * WEIGHTS[i];
    }
    const rem = sum % 11;
    const expected = rem === 10 ? 'X' : String(rem);
    isCheckDigitValid = vin[8] === expected;
    if (!isCheckDigitValid) {
      issues.push(`El dígito verificador (posición 9) es '${vin[8]}', pero matemáticamente debería ser '${expected}' según norma ISO 3779.`);
    }
  }

  const two = vin.slice(0, 2);
  let country = 'Desconocido';
  if (two >= '9F' && two <= '9K') country = 'Colombia';
  else if (['1', '4', '5'].includes(vin[0])) country = 'Estados Unidos';
  else if (vin[0] === '2') country = 'Canadá';
  else if (vin[0] === '3') country = 'México';
  else if (vin[0] === '8') country = 'Argentina / Chile / Venezuela';
  else if (vin[0] === '9') country = 'Brasil / Sudamérica';
  else if (vin[0] === 'J') country = 'Japón';
  else if (vin[0] === 'K') country = 'Corea del Sur';
  else if (vin[0] === 'L') country = 'China';
  else if (vin[0] === 'W') country = 'Alemania';
  else if (vin[0] === 'V') country = 'Francia / España';

  const wmi = vin.slice(0, 3);
  const manufacturer = WMI_PREFIXES[wmi] || (vin.length >= 3 ? `Fabricante código ${wmi}` : 'No determinado');
  const modelYear = vin.length >= 10 && YEAR_CODES[vin[9]] ? YEAR_CODES[vin[9]] : 'No determinado';

  let verdict = 'VALIDO';
  let summary = 'El VIN cumple con el formato estándar de 17 caracteres y supera la validación matemática ISO 3779. Verifica que coincida físicamente con la tarjeta de propiedad y el RUNT.';
  if (!isValidFormat) {
    verdict = 'FALSO';
    summary = 'ALERTA: Este VIN NO es válido (posible falsificación o error de lectura). No coincide con el estándar internacional de 17 caracteres.';
  } else if (isCheckDigitValid === false) {
    verdict = 'SOSPECHOSO';
    summary = 'ALERTA DE POSIBLE ALTERACIÓN: El dígito de control (posición 9) no cuadra. En vehículos americanos es señal clara de VIN falso o remarcado (algunos modelos europeos/asiáticos no usan dígito verificador obligatorio; confirma en el RUNT).';
  }

  return { vin, isValidFormat, isCheckDigitValid, verdict, summary, country, manufacturer, modelYear, issues };
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`PeritoPro Inspector API listening on port ${PORT}`);
});
