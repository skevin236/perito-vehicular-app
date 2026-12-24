export interface VinAnalysisResult {
  vin: string;
  isValidFormat: boolean;
  isCheckDigitValid: boolean | null;
  verdict: 'VALIDO' | 'SOSPECHOSO' | 'FALSO';
  summary: string;
  country: string;
  manufacturer: string;
  modelYear: string;
  issues: string[];
  source?: 'cloud' | 'offline';
}

const TRANSLIT: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
  '0': 0, '1': 1, '2': 2, '3': 3, '4': 4,
  '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
};

const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

const YEAR_CODES: Record<string, string> = {
  A: '2010 / 1980', B: '2011 / 1981', C: '2012 / 1982', D: '2013 / 1983',
  E: '2014 / 1984', F: '2015 / 1985', G: '2016 / 1986', H: '2017 / 1987',
  J: '2018 / 1988', K: '2019 / 1989', L: '2020 / 1990', M: '2021 / 1991',
  N: '2022 / 1992', P: '2023 / 1993', R: '2024 / 1994', S: '2025 / 1995',
  T: '2026 / 1996', V: '1997', W: '1998', X: '1999', Y: '2000',
  '1': '2001', '2': '2002', '3': '2003', '4': '2004', '5': '2005',
  '6': '2006', '7': '2007', '8': '2008', '9': '2009',
};

const WMI_PREFIXES: Record<string, string> = {
  '9FB': 'Renault (Sofasa Colombia)',
  '9FC': 'Nissan / Renault (Colombia)',
  '9BG': 'Chevrolet (Brasil)',
  '9BD': 'Fiat (Brasil)',
  '9BW': 'Volkswagen (Brasil)',
  '93Y': 'Renault (Brasil)',
  '93H': 'Honda (Brasil)',
  '936': 'Peugeot (Brasil)',
  '9BF': 'Ford (Brasil)',
  '9BM': 'Mercedes-Benz (Brasil)',
  '8AF': 'Ford (Argentina)',
  '8AG': 'Chevrolet (Argentina)',
  '8AW': 'Volkswagen (Argentina)',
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
  '5YJ': 'Tesla (EE.UU.)',
  'JTD': 'Toyota (Japón)',
  'JTE': 'Toyota (Japón)',
  'JM1': 'Mazda (Japón)',
  'JHM': 'Honda (Japón)',
  'JN1': 'Nissan (Japón)',
  'JS1': 'Suzuki Motos (Japón)',
  'JY1': 'Yamaha (Japón)',
  'KMH': 'Hyundai (Corea del Sur)',
  'KNA': 'Kia (Corea del Sur)',
  'KNM': 'Renault Samsung (Corea del Sur)',
  'WBA': 'BMW (Alemania)',
  'WDB': 'Mercedes-Benz (Alemania)',
  'WAU': 'Audi (Alemania)',
  'WVW': 'Volkswagen (Alemania)',
  'VF1': 'Renault (Francia)',
  'VF3': 'Peugeot (Francia)',
  'VSS': 'SEAT (España)',
  'ZFA': 'Fiat (Italia)',
  'LVS': 'Ford / Changan (China)',
};

function detectCountry(firstChar: string, twoChars: string): string {
  if (twoChars >= '9F' && twoChars <= '9K') return 'Colombia';
  if (['1', '4', '5'].includes(firstChar)) return 'Estados Unidos';
  if (firstChar === '2') return 'Canadá';
  if (firstChar === '3') return 'México';
  if (firstChar === '8') return 'Argentina / Chile / Venezuela';
  if (firstChar === '9') return 'Brasil / Sudamérica';
  if (firstChar === 'J') return 'Japón';
  if (firstChar === 'K') return 'Corea del Sur';
  if (firstChar === 'L') return 'China';
  if (firstChar === 'M') return 'India / Tailandia / Indonesia';
  if (firstChar === 'S') return 'Reino Unido';
  if (firstChar === 'V') return 'Francia / España';
  if (firstChar === 'W') return 'Alemania';
  if (firstChar === 'Y') return 'Suecia / Finlandia';
  if (firstChar === 'Z') return 'Italia';
  return 'Desconocido';
}

export function analyzeVinLocally(rawVin: string): VinAnalysisResult {
  const vin = rawVin.trim().toUpperCase().replace(/\s+/g, '');
  const issues: string[] = [];

  if (vin.length !== 17) {
    issues.push(`Longitud inválida: tiene ${vin.length} caracteres (debe tener exactamente 17).`);
  }

  const forbidden = vin.match(/[IOQ]/g);
  if (forbidden) {
    issues.push(
      `Contiene caracteres prohibidos (${[...new Set(forbidden)].join(', ')}). Ningún VIN oficial usa I, O ni Q.`
    );
  }

  if (/[^A-Z0-9]/.test(vin)) {
    issues.push('Contiene símbolos o espacios no permitidos en un VIN.');
  }

  const isValidFormat = issues.length === 0;
  let isCheckDigitValid: boolean | null = null;

  if (isValidFormat) {
    let sum = 0;
    let translitOk = true;
    for (let i = 0; i < 17; i++) {
      const val = TRANSLIT[vin[i]];
      if (val === undefined) {
        translitOk = false;
        break;
      }
      sum += val * WEIGHTS[i];
    }
    if (translitOk) {
      const rem = sum % 11;
      const expected = rem === 10 ? 'X' : String(rem);
      isCheckDigitValid = vin[8] === expected;
      if (!isCheckDigitValid) {
        issues.push(
          `El dígito verificador (posición 9) es '${vin[8]}', pero matemáticamente debería ser '${expected}' según norma ISO 3779.`
        );
      }
    }
  }

  const wmi = vin.slice(0, 3);
  const country = vin.length >= 2 ? detectCountry(vin[0], vin.slice(0, 2)) : 'No determinado';
  const manufacturer = WMI_PREFIXES[wmi] || (vin.length >= 3 ? `Fabricante código ${wmi}` : 'No determinado');
  const modelYear = vin.length >= 10 && YEAR_CODES[vin[9]] ? YEAR_CODES[vin[9]] : 'No determinado';

  let verdict: VinAnalysisResult['verdict'] = 'VALIDO';
  let summary =
    'El VIN cumple con el formato estándar de 17 caracteres y supera la validación matemática ISO 3779. Verifica que coincida físicamente con la tarjeta de propiedad y el RUNT.';

  if (!isValidFormat) {
    verdict = 'FALSO';
    summary =
      'ALERTA: Este VIN NO es válido (posible falsificación o error de lectura). No coincide con el estándar internacional de 17 caracteres.';
  } else if (isCheckDigitValid === false) {
    verdict = 'SOSPECHOSO';
    summary =
      'ALERTA DE POSIBLE ALTERACIÓN: El dígito de control (posición 9) no cuadra. En vehículos americanos es señal clara de VIN falso o remarcado (algunos modelos europeos/asiáticos no usan dígito verificador obligatorio; confirma en el RUNT).';
  }

  return {
    vin,
    isValidFormat,
    isCheckDigitValid,
    verdict,
    summary,
    country,
    manufacturer,
    modelYear,
    issues,
    source: 'offline',
  };
}

export const VIN_API_URL =
  'https://peritopro-inspector-api-845031178985.us-east1.run.app/api/vin/analyze';

export async function analyzeVinCloud(rawVin: string): Promise<VinAnalysisResult> {
  const clean = rawVin.trim().toUpperCase().replace(/\s+/g, '');
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(VIN_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vin: clean }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (res.ok) {
      const data = await res.json();
      if (data && data.verdict) {
        return { ...data, source: 'cloud' };
      }
    }
  } catch {
    // Fallback local
  }
  return analyzeVinLocally(clean);
}

export const VIN_OCR_API_URL =
  'https://peritopro-inspector-api-845031178985.us-east1.run.app/api/vin/ocr';

export async function extractVinFromPhotoCloud(imageBase64: string): Promise<{
  found: boolean;
  detectedVin: string;
  rawText: string;
  analysis: VinAnalysisResult | null;
}> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);
    const res = await fetch(VIN_OCR_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64 }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (res.ok) {
      const data = await res.json();
      return {
        found: Boolean(data.found),
        detectedVin: String(data.detectedVin || ''),
        rawText: String(data.rawText || ''),
        analysis: data.analysis ?? null,
      };
    }
  } catch {
    // Error de red o timeout
  }
  return { found: false, detectedVin: '', rawText: '', analysis: null };
}

