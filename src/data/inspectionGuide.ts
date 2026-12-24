import { CategoryInfo, GuideItemTemplate } from '../types/inspection';

export const INSPECTION_CATEGORIES: CategoryInfo[] = [
  {
    id: 'legal',
    name: 'Identificación y Legalidad',
    shortName: 'Legal',
    icon: 'document-text-outline',
    description: 'Verificación de identidad, improntas y documentos al día.',
  },
  {
    id: 'structure',
    name: 'Estructura y Chasis',
    shortName: 'Chasis',
    icon: 'shield-checkmark-outline',
    description: 'Integridad estructural, puntas, parales y soldaduras originales.',
  },
  {
    id: 'exterior',
    name: 'Exterior, Pintura y Llantas',
    shortName: 'Exterior',
    icon: 'car-sport-outline',
    description: 'Lámina, repintados, vidrios, luces y desgaste de llantas.',
  },
  {
    id: 'engine',
    name: 'Motor y Mecánica',
    shortName: 'Motor',
    icon: 'construct-outline',
    description: 'Fluidos, fugas, humo, ruidos anormales y sistema eléctrico.',
  },
  {
    id: 'interior',
    name: 'Interior y Electrónica',
    shortName: 'Interior',
    icon: 'speedometer-outline',
    description: 'Testigos del tablero, kilometraje real, seguridad y confort.',
  },
  {
    id: 'roadtest',
    name: 'Prueba de Ruta y Frenos',
    shortName: 'Ruta',
    icon: 'navigate-outline',
    description: 'Comportamiento dinámico, caja, dirección y suspensión.',
  },
];

export const GUIDE_ITEMS: GuideItemTemplate[] = [
  // 1. LEGALIDAD
  {
    id: 'legal-vin',
    categoryId: 'legal',
    title: 'Número de Chasis (VIN) y Motor',
    howToCheck:
      'Compara físicamente el número grabado en chasis/torreta/bloque con la tarjeta de propiedad. Verifica que los dígitos tengan tipografía uniforme y sin rayones.',
    redFlags:
      'Números remarcados, soldadura alrededor de la plaqueta, pintura fresca cubriendo el grabado o diferencias con el documento.',
    requiresPhoto: true,
    applicableTo: 'all',
  },
  {
    id: 'legal-docs',
    categoryId: 'legal',
    title: 'RUNT, SOAT, Tecnomecánica y Antecedentes',
    howToCheck:
      'Consulta la placa en el RUNT para validar propietario actual, vigencia de SOAT, Revisión Técnico-Mecánica, multas y posibles prendas o embargos.',
    redFlags:
      'Limitaciones a la propiedad (prenda sin levantar, embargo), reportes de hurto o historial de pérdida total.',
    applicableTo: 'all',
  },

  // 2. ESTRUCTURA Y CHASIS
  {
    id: 'struct-tips',
    categoryId: 'structure',
    title: 'Puntas de chasis y traviesa frontal',
    howToCheck:
      'Con linterna observa las puntas delanteras y traseras desde el vano motor y por debajo. Deben verse rectas, con sellador de fábrica uniforme.',
    redFlags:
      'Arrugas en el metal, dobleces, soldaduras artesanales, tornillos de guardafango o capó con pintura removida.',
    requiresPhoto: true,
    applicableTo: 'car',
  },
  {
    id: 'struct-pillars',
    categoryId: 'structure',
    title: 'Parales (A, B, C) y marcos de puertas',
    howToCheck:
      'Retira suavemente un tramo del empaque de goma de las puertas para revisar los puntos de soldadura de fábrica (puntos redondos parejos).',
    redFlags:
      'Ausencia de puntos de soldadura originales, masilla en el paral o puertas descuadradas al cerrar.',
    applicableTo: 'car',
  },
  {
    id: 'struct-moto-frame',
    categoryId: 'structure',
    title: 'Chasis, cuna y alineación de barras (Moto)',
    howToCheck:
      'Revisa la pipa de dirección en busca de fisuras, observa si las barras telescópicas están rectas y verifica que la rueda trasera esté alineada con el chasis.',
    redFlags:
      'Topes de dirección partidos o soldados, fisuras cerca de soldaduras, manubrio torcido o fuga en retenes de barras.',
    requiresPhoto: true,
    applicableTo: 'moto',
  },
  {
    id: 'struct-floor',
    categoryId: 'structure',
    title: 'Pisos, baúl y corrosión inferior',
    howToCheck:
      'Levanta el tapete del baúl (donde va la llanta de repuesto) y revisa por debajo del vehículo en busca de óxido profundo o golpes.',
    redFlags:
      'Lámina arrugada en el hueco de la llanta de repuesto (indica choque trasero), óxido perforante o humedad estancada.',
    applicableTo: 'car',
  },

  // 3. EXTERIOR Y PINTURA
  {
    id: 'ext-paint',
    categoryId: 'exterior',
    title: 'Uniformidad de pintura y líneas de cierre',
    howToCheck:
      'Observa el vehículo en ángulo contra la luz. Verifica que el espacio (luz) entre puertas, capó y guardafangos sea parejo de lado a lado.',
    redFlags:
      'Tonos distintos entre piezas, textura "piel de naranja" excesiva, restos de pintura en empaques o sonido hueco/opaco por masilla.',
    requiresPhoto: true,
    applicableTo: 'all',
  },
  {
    id: 'ext-glass',
    categoryId: 'exterior',
    title: 'Vidrios, espejos y farolas originales',
    howToCheck:
      'Revisa las marquillas (logo y año) en la esquina de cada vidrio. Todos deberían corresponder al año del vehículo o uno anterior.',
    redFlags:
      'Un vidrio sin marca o con año posterior al del carro (indica cambio por rotura o siniestro), farolas opacas o con humedad interna.',
    applicableTo: 'car',
  },
  {
    id: 'ext-tires',
    categoryId: 'exterior',
    title: 'Llantas, labrado y fecha de fabricación',
    howToCheck:
      'Revisa que el desgaste sea parejo en toda la banda de rodadura y busca el código DOT (4 dígitos: semana y año, ej. 2423 = semana 24 de 2023).',
    redFlags:
      'Desgaste marcado en un solo borde (mala alineación o chasis torcido), grietas laterales o llantas con más de 5 años.',
    requiresPhoto: true,
    applicableTo: 'all',
  },

  // 4. MOTOR Y MECÁNICA
  {
    id: 'eng-fluids',
    categoryId: 'engine',
    title: 'Aceite, refrigerante y posibles fugas',
    howToCheck:
      'Con motor frío, saca la varilla de aceite y abre la tapa de llenado. Revisa el depósito de refrigerante (debe ser de color limpio, nunca agua oxidada).',
    redFlags:
      'Sustancia color "café con leche" en la tapa o varilla (indica mezcla de agua y aceite / empaque de culata dañado), aceite muy espeso o fugas activas.',
    requiresPhoto: true,
    applicableTo: 'all',
  },
  {
    id: 'eng-smoke',
    categoryId: 'engine',
    title: 'Encendido en frío, ralentí y humo de escape',
    howToCheck:
      'Pide encender el vehículo con el motor totalmente frío. Observa el tubo de escape al acelerar suavemente y escucha la estabilidad del motor.',
    redFlags:
      'Humo azul (quema aceite), humo blanco denso continuo (paso de refrigerante), humo negro excesivo o golpeteo metálico al encender.',
    applicableTo: 'all',
  },
  {
    id: 'eng-kit-moto',
    categoryId: 'engine',
    title: 'Kit de arrastre, cadena y embrague (Moto)',
    howToCheck:
      'Revisa la tensión de la cadena y el perfil de los dientes del piñón y plato trasero. Prueba suavidad de la leva de clutch.',
    redFlags:
      'Dientes afilados tipo "aleta de tiburón", cadena oxidada o con eslabones trabados, juego excesivo en la manzana trasera.',
    applicableTo: 'moto',
  },

  // 5. INTERIOR Y ELECTRÓNICA
  {
    id: 'int-cluster',
    categoryId: 'interior',
    title: 'Testigos del tablero (Check Engine, ABS, Airbag)',
    howToCheck:
      'Al girar la llave a contacto (sin encender), todos los testigos deben prender. Al encender el motor, deben apagarse de forma independiente.',
    redFlags:
      'Testigo de Airbag o Check Engine que no enciende nunca (bombillo tapado) o que se apaga exactamente al mismo tiempo que el de aceite (puenteado).',
    requiresPhoto: true,
    applicableTo: 'car',
  },
  {
    id: 'int-mileage',
    categoryId: 'interior',
    title: 'Coherencia de kilometraje vs. desgaste',
    howToCheck:
      'Compara el odómetro con el desgaste real de cauchos de pedales, timón, palanca de cambios y borde del asiento del conductor.',
    redFlags:
      'Vehículo que marca menos de 60.000 km pero tiene pedales lisos, timón pelado o asiento vencido (posible adulteración de kilometraje).',
    applicableTo: 'all',
  },
  {
    id: 'int-ac-elec',
    categoryId: 'interior',
    title: 'Aire acondicionado, vidrios y comandos',
    howToCheck:
      'Enciende el aire acondicionado al máximo durante al menos 3 minutos. Prueba todos los vidrios eléctricos, bloqueos, luces y pito.',
    redFlags:
      'Aire que no enfría o compresor ruidoso, olor a humedad/moho (posible inundación) o fallos intermitentes en el tablero.',
    applicableTo: 'car',
  },

  // 6. PRUEBA DE RUTA Y FRENOS
  {
    id: 'road-brakes',
    categoryId: 'roadtest',
    title: 'Frenado recto, vibraciones y ABS',
    howToCheck:
      'En un tramo seguro a velocidad moderada, frena firme manteniendo el volante suave para comprobar si el vehículo se desvía hacia un lado.',
    redFlags:
      'Vibración en el pedal o volante al frenar (discos alabeados), chirrido metálico o desvío brusco hacia un costado.',
    applicableTo: 'all',
  },
  {
    id: 'road-gearbox',
    categoryId: 'roadtest',
    title: 'Transmisión, embrague y cambios',
    howToCheck:
      'En caja manual revisa que el clutch no corte muy arriba ni patine. En automática, prueba cambios suaves de P-R-N-D sin golpes.',
    redFlags:
      'Golpes bruscos al pasar de N a D/R, demora en acoplar, marchas que rascan o revoluciones que suben sin que el vehículo acelere.',
    applicableTo: 'all',
  },
  {
    id: 'road-susp',
    categoryId: 'roadtest',
    title: 'Suspensión, dirección y ruidos en baches',
    howToCheck:
      'Pasa por un reductor de velocidad o terreno irregular a baja velocidad. Gira la dirección a tope hacia ambos lados en marcha lenta.',
    redFlags:
      'Golpes secos en amortiguadores, crujidos al girar a tope (puntas de eje/homocinéticas) o volante descentrado al ir en línea recta.',
    applicableTo: 'all',
  },
];

export function getItemsForVehicle(type: 'car' | 'moto'): GuideItemTemplate[] {
  return GUIDE_ITEMS.filter((item) => item.applicableTo === 'all' || item.applicableTo === type);
}
