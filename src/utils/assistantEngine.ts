import { getItemsForVehicle } from '../data/inspectionGuide';
import { InspectionRecord } from '../types/inspection';
import { computeInspectionStats } from './scoring';

interface KnowledgeRule {
  keywords: string[];
  answer: string;
  tips: string[];
}

const KNOWLEDGE_BASE: KnowledgeRule[] = [
  {
    keywords: ['chocado', 'choque', 'estrellado', 'golpe', 'puntas', 'chasis', 'paral', 'estructura'],
    answer:
      'Para detectar si un vehículo tuvo un choque estructural fuerte, no te fíes solo de la pintura exterior: revisa siempre las zonas ocultas donde los latoneros no pueden ocultar reparaciones fácilmente.',
    tips: [
      'Levanta los empaques de las puertas y verifica los puntos de soldadura originales de fábrica.',
      'Revisa las puntas de chasis en el vano motor y la tina de la llanta de repuesto en el baúl.',
      'Compara que los tornillos de guardafangos y capó no tengan pintura saltada o marcas de llave.',
      'Verifica que la fecha (marquilla) de todos los vidrios coincida con el año del carro.',
    ],
  },
  {
    keywords: ['pintura', 'masilla', 'repintado', 'iman', 'micras', 'piel de naranja'],
    answer:
      'Un repintado superficial por rayones no es grave, pero capas gruesas de masilla suelen ocultar golpes fuertes o deformaciones.',
    tips: [
      'Mira la carrocería en ángulo de 45° bajo luz natural para detectar ondas o diferencia de tono.',
      'Pasa la yema de los dedos por los bordes internos de puertas y guardafangos: si se siente áspero, fue repintado.',
      'Si tienes medidor de micras, valores de fábrica rondan 90–140 µm; más de 300 µm indica masilla.',
    ],
  },
  {
    keywords: ['motor', 'aceite', 'humo', 'culata', 'fuga', 'refrigerante', 'cafe', 'calienta'],
    answer:
      'La inspección del motor siempre debe iniciar en frío. Un vendedor que entrega el carro ya caliente podría estar ocultando fallas de arranque o ruidos de cadena/botadores.',
    tips: [
      'Abre la tapa de llenado de aceite: si ves pasta color "café con leche", hay mezcla de agua y aceite.',
      'Humo azul al acelerar = quema de aceite (anillos o sellos). Humo blanco espeso continuo = paso de refrigerante.',
      'Revisa el depósito de refrigerante: debe tener coolant limpio, nunca agua oxidada.',
    ],
  },
  {
    keywords: ['kilometraje', 'adulterado', 'odometro', 'km', 'desgaste', 'pedales', 'timon'],
    answer:
      'El kilometraje es uno de los datos más alterados en usados. La mejor forma de validarlo es cruzar el odómetro contra el desgaste físico del interior y el historial.',
    tips: [
      'Revisa los cauchos de los pedales (freno/clutch), el cuero del timón y la palanca de cambios.',
      'Con 40.000–60.000 km el timón y pedales deben conservar su textura original.',
      'Pide facturas de mantenimiento o revisa el historial de kilometraje en revisiones técnico-mecánicas anteriores.',
    ],
  },
  {
    keywords: ['impronta', 'vin', 'runt', 'soat', 'prenda', 'embargo', 'documentos', 'legal', 'robado'],
    answer:
      'Antes de entregar cualquier dinero o señal, valida la identidad física del vehículo contra el RUNT y la tarjeta de propiedad.',
    tips: [
      'Verifica dígito por dígito el VIN/chasis y número de motor directamente en el metal.',
      'Revisa en el RUNT que no existan prendas sin levantar, embargos o reportes de siniestro.',
      'Asegúrate de que el vendedor sea el titular en la tarjeta de propiedad o tenga poder autenticado.',
    ],
  },
  {
    keywords: ['moto', 'cadena', 'arrastre', 'barras', 'telescopicas', 'manubrio'],
    answer:
      'En motocicletas, la alineación del chasis y el estado de las barras delanteras son críticos porque una caída fuerte compromete toda la estabilidad.',
    tips: [
      'Revisa los topes de dirección en la pipa del chasis: si están partidos o soldados, hubo caída fuerte.',
      'Pasa un dedo por las barras telescópicas buscando aceite (retenes dañados) o rayones.',
      'Observa los dientes del plato trasero: si parecen "aleta de tiburón", toca cambiar kit de arrastre.',
    ],
  },
  {
    keywords: ['caja', 'automatica', 'embrague', 'clutch', 'cambios', 'transmision'],
    answer:
      'Las reparaciones de caja automática son de las más costosas. Haz siempre una prueba de ruta de al menos 10 minutos para que alcance temperatura normal.',
    tips: [
      'En automática, pasa de N a D y de N a R: debe acoplar suave en menos de 1.5 segundos, sin golpes.',
      'En caja manual, arranca en 2da o suelta el clutch suavemente: si patina o corta muy arriba, está desgastado.',
    ],
  },
  {
    keywords: ['inundado', 'agua', 'humedad', 'moho', 'oxido'],
    answer:
      'Un vehículo inundado desarrolla fallas eléctricas crónicas muy difíciles de corregir.',
    tips: [
      'Hala los cinturones de seguridad hasta el final y revisa si tienen manchas de barro o moho en la base.',
      'Mira debajo de los rieles de los asientos y en los conectores bajo el tablero en busca de óxido.',
      'Percibe si hay olor a humedad oculto con ambientadores muy fuertes.',
    ],
  },
];

export function generateInspectorReply(
  query: string,
  record: InspectionRecord | null
): { text: string; tips: string[] } {
  const normalized = query
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Si pregunta por el estado actual / resumen / diagnóstico
  if (
    normalized.includes('diagnostico') ||
    normalized.includes('resumen') ||
    normalized.includes('como va') ||
    normalized.includes('que falta') ||
    normalized.includes('estado actual')
  ) {
    if (!record) {
      return {
        text: 'Aún no tienes un peritaje activo. Ve a la pestaña Inicio para registrar la placa y tipo de vehículo.',
        tips: ['Selecciona Carro o Moto', 'Ingresa la placa y marca para empezar la guía'],
      };
    }
    const stats = computeInspectionStats(record);
    const items = getItemsForVehicle(record.vehicle.type);
    const criticalTitles = items
      .filter((i) => record.results[i.id]?.status === 'critical')
      .map((i) => `• ${i.title}`);
    const pendingTitles = items
      .filter((i) => !record.results[i.id] || record.results[i.id].status === 'pending')
      .slice(0, 3)
      .map((i) => `• ${i.title}`);

    const label = record.vehicle.plate ? record.vehicle.plate.toUpperCase() : 'este vehículo';
    let text = `Diagnóstico actual para ${label}: llevas ${stats.completed} de ${stats.total} puntos revisados (puntaje ${stats.score}/100). Veredicto preliminar: ${stats.verdict}.`;
    const tips: string[] = [];

    if (criticalTitles.length > 0) {
      tips.push('Hallazgos críticos detectados:', ...criticalTitles);
    }
    if (pendingTitles.length > 0) {
      tips.push('Próximos puntos sugeridos por revisar:', ...pendingTitles);
    }
    if (tips.length === 0) {
      tips.push('¡Inspección completa! Ya puedes revisar y compartir el informe en la pestaña Informe.');
    }
    return { text, tips };
  }

  for (const rule of KNOWLEDGE_BASE) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return { text: rule.answer, tips: rule.tips };
    }
  }

  return {
    text: 'Como tu inspector guía, puedo ayudarte paso a paso. Pregúntame sobre señales de choque, pintura y masilla, fugas o humo del motor, adulteración de kilometraje, improntas/RUNT, motos, caja automática o pide el "diagnóstico actual" de tu inspección.',
    tips: [
      'Prueba preguntar: "¿Cómo sé si fue chocado?"',
      'Prueba preguntar: "¿Qué reviso en el motor en frío?"',
      'Prueba preguntar: "Dame el diagnóstico actual"',
    ],
  };
}

export const INSPECTOR_API_URL =
  'https://peritopro-inspector-api-845031178985.us-east1.run.app/api/inspector/ask';

export async function askInspectorCloud(
  query: string,
  record: InspectionRecord | null
): Promise<{ text: string; tips: string[]; source: 'cloud' | 'offline' }> {
  try {
    let context: Record<string, unknown> | undefined;
    if (record) {
      const stats = computeInspectionStats(record);
      const items = getItemsForVehicle(record.vehicle.type);
      const criticalTitles = items
        .filter((i) => record.results[i.id]?.status === 'critical')
        .map((i) => i.title);
      const pendingTitles = items
        .filter((i) => !record.results[i.id] || record.results[i.id].status === 'pending')
        .map((i) => i.title);
      context = {
        vehicle: record.vehicle,
        stats,
        criticalTitles,
        pendingTitles,
      };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(INSPECTOR_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, context }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data?.text) {
        return {
          text: String(data.text),
          tips: Array.isArray(data.tips) ? data.tips : [],
          source: 'cloud',
        };
      }
    }
  } catch {
    // Respaldo automático offline
  }

  const local = generateInspectorReply(query, record);
  return { ...local, source: 'offline' };
}

