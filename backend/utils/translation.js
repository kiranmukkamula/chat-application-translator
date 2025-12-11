import { pipeline } from '@xenova/transformers';

// Language code mapping for NLLB
const LANGUAGE_MAP = {
  'english': 'eng_Latn',
  'telugu': 'tel_Telu',
  'hindi': 'hin_Deva',
  'french': 'fra_Latn',
  'spanish': 'spa_Latn',
  'german': 'deu_Latn',
  'japanese': 'jpn_Jpan',
  'chinese': 'zho_Hans',
  'arabic': 'arb_Arab',
  'russian': 'rus_Cyrl',
  'portuguese': 'por_Latn',
  'italian': 'ita_Latn',
  'korean': 'kor_Hang',
  'tamil': 'tam_Taml',
  'bengali': 'ben_Beng',
  'urdu': 'urd_Arab'
};

// Language detection mapping (simplified - can be enhanced with actual detection model)
const DETECTION_MAP = {
  'eng_Latn': 'english',
  'tel_Telu': 'telugu',
  'hin_Deva': 'hindi',
  'fra_Latn': 'french',
  'spa_Latn': 'spanish',
  'deu_Latn': 'german',
  'jpn_Jpan': 'japanese',
  'zho_Hans': 'chinese',
  'arb_Arab': 'arabic',
  'rus_Cyrl': 'russian',
  'por_Latn': 'portuguese',
  'ita_Latn': 'italian',
  'kor_Hang': 'korean',
  'tam_Taml': 'tamil',
  'ben_Beng': 'bengali',
  'urd_Arab': 'urdu'
};

let translator = null;
let detector = null;

// Initialize translation model
export async function initializeTranslator() {
  if (!translator) {
    console.log('🔄 Loading NLLB translation model...');
    try {
      translator = await pipeline(
        'translation',
        'Xenova/nllb-200-distilled-600M',
        { device: 'cpu' }
      );
      console.log('✅ Translation model loaded');
    } catch (error) {
      console.error('❌ Error loading translation model:', error);
      throw error;
    }
  }
  return translator;
}

// Initialize language detection model
export async function initializeDetector() {
  if (!detector) {
    console.log('🔄 Loading language detection model...');
    try {
      detector = await pipeline(
        'text-classification',
        'Xenova/bert-base-multilingual-uncased-language-detection',
        { device: 'cpu' }
      );
      console.log('✅ Language detection model loaded');
    } catch (error) {
      console.log('⚠️ Using fallback language detection');
      // Fallback to simple detection
      detector = null;
    }
  }
  return detector;
}

// Detect language from text
export async function detectLanguage(text) {
  try {
    // Try using the detection model if available
    if (detector) {
      const result = await detector(text);
      // Map the detected language code to our language format
      const detectedCode = result[0]?.label || 'eng_Latn';
      return DETECTION_MAP[detectedCode] || 'english';
    }
    
    // Fallback: Simple heuristic-based detection
    // This is a basic implementation - can be enhanced
    const textLower = text.toLowerCase().trim();
    
    // Check for common patterns
    if (/[\u0C00-\u0C7F]/.test(text)) return 'telugu';
    if (/[\u0900-\u097F]/.test(text)) return 'hindi';
    if (/[\u0B80-\u0BFF]/.test(text)) return 'tamil';
    if (/[\u0980-\u09FF]/.test(text)) return 'bengali';
    if (/[\u0600-\u06FF]/.test(text)) return 'arabic';
    if (/[\u0400-\u04FF]/.test(text)) return 'russian';
    if (/[\u4E00-\u9FFF]/.test(text)) return 'chinese';
    if (/[\u3040-\u309F\u30A0-\u30FF]/.test(text)) return 'japanese';
    if (/[\uAC00-\uD7AF]/.test(text)) return 'korean';
    if (/[\u0600-\u06FF]/.test(text)) return 'urdu';
    
    // Check for common words in different languages
    const frenchWords = ['bonjour', 'merci', 'oui', 'non', 'au revoir', 'comment', 'ça va'];
    const spanishWords = ['hola', 'gracias', 'sí', 'no', 'adiós', 'cómo', 'estás'];
    const germanWords = ['hallo', 'danke', 'ja', 'nein', 'auf wiedersehen', 'wie', 'geht'];
    
    if (frenchWords.some(word => textLower.includes(word))) return 'french';
    if (spanishWords.some(word => textLower.includes(word))) return 'spanish';
    if (germanWords.some(word => textLower.includes(word))) return 'german';
    
    // Default to English
    return 'english';
  } catch (error) {
    console.error('Error detecting language:', error);
    return 'english'; // Default fallback
  }
}

// Translate text using NLLB
export async function translateText(text, sourceLang, targetLang) {
  try {
    if (!translator) {
      await initializeTranslator();
    }
    
    // If source and target are the same, return original text
    if (sourceLang === targetLang) {
      return text;
    }
    
    const sourceCode = LANGUAGE_MAP[sourceLang.toLowerCase()] || 'eng_Latn';
    const targetCode = LANGUAGE_MAP[targetLang.toLowerCase()] || 'eng_Latn';
    
    if (!sourceCode || !targetCode) {
      throw new Error(`Unsupported language: ${sourceLang} or ${targetLang}`);
    }
    
    // Translate using NLLB model
    const result = await translator(text, {
      src_lang: sourceCode,
      tgt_lang: targetCode
    });
    
    return result[0]?.translation_text || text;
  } catch (error) {
    console.error('Translation error:', error);
    // Fallback: return original text if translation fails
    return text;
  }
}

// Initialize models on module load
initializeTranslator().catch(console.error);
initializeDetector().catch(console.error);


