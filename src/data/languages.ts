export type ScriptId =
  | 'latin'
  | 'cyrillic'
  | 'greek'
  | 'japanese'
  | 'korean'
  | 'hans'
  | 'hant'
  | 'arabic'
  | 'hebrew'
  | 'devanagari'
  | 'bengali'
  | 'gurmukhi'
  | 'gujarati'
  | 'oriya'
  | 'sinhala'
  | 'tamil'
  | 'telugu'
  | 'kannada'
  | 'malayalam'
  | 'thai'
  | 'lao'
  | 'khmer'
  | 'myanmar'
  | 'tibetan'
  | 'ethiopic'
  | 'georgian'
  | 'armenian'
  | 'cherokee';

export interface Language {
  id: string;
  /** How "I love you" is written in this language. */
  text: string;
  /** English name of the language. */
  name: string;
  /** The language's own name for itself. */
  native: string;
  czech: boolean;
  /**
   * Relative appetite for this language among the non-Czech tongues.
   * The builder turns these into a fixed bag of words so that every single
   * language is guaranteed to appear on the bloom.
   */
  weight: number;
  script: ScriptId;
}

/**
 * 120 tongues from every inhabited continent, each saying the same thing.
 * Czech sits first and is weighted above every other single language: roughly
 * 10 % of all words on the bouquet are MILUJI TĚ, while the remaining 119
 * languages share the rest by their relative weights. Even the smallest tongue
 * appears at least a handful of times, so the whole world is genuinely present.
 */
export const LANGUAGES: Language[] = [
  // ── Europe ────────────────────────────────────────────────────────────────
  { id: 'cs', text: 'MILUJI TĚ', name: 'Czech', native: 'Čeština', czech: true, weight: 0, script: 'latin' },
  { id: 'sk', text: 'ĽÚBIM ŤA', name: 'Slovak', native: 'Slovenčina', czech: false, weight: 5, script: 'latin' },
  { id: 'pl', text: 'KOCHAM CIĘ', name: 'Polish', native: 'Polski', czech: false, weight: 6, script: 'latin' },
  { id: 'de', text: 'ICH LIEBE DICH', name: 'German', native: 'Deutsch', czech: false, weight: 7.5, script: 'latin' },
  { id: 'fr', text: "JE T'AIME", name: 'French', native: 'Français', czech: false, weight: 7.5, script: 'latin' },
  { id: 'it', text: 'TI AMO', name: 'Italian', native: 'Italiano', czech: false, weight: 6, script: 'latin' },
  { id: 'es', text: 'TE AMO', name: 'Spanish', native: 'Español', czech: false, weight: 7.5, script: 'latin' },
  { id: 'pt', text: 'EU TE AMO', name: 'Portuguese', native: 'Português', czech: false, weight: 5.5, script: 'latin' },
  { id: 'nl', text: 'IK HOU VAN JE', name: 'Dutch', native: 'Nederlands', czech: false, weight: 4, script: 'latin' },
  { id: 'sv', text: 'JAG ÄLSKAR DIG', name: 'Swedish', native: 'Svenska', czech: false, weight: 2.8, script: 'latin' },
  { id: 'no', text: 'JEG ELSKER DEG', name: 'Norwegian', native: 'Norsk', czech: false, weight: 2.4, script: 'latin' },
  { id: 'da', text: 'JEG ELSKER DIG', name: 'Danish', native: 'Dansk', czech: false, weight: 2.2, script: 'latin' },
  { id: 'fi', text: 'RAKASTAN SINUA', name: 'Finnish', native: 'Suomi', czech: false, weight: 2.4, script: 'latin' },
  { id: 'is', text: 'ÉG ELSKA ÞIG', name: 'Icelandic', native: 'Íslenska', czech: false, weight: 1.2, script: 'latin' },
  { id: 'et', text: 'MA ARMASTAN SIND', name: 'Estonian', native: 'Eesti', czech: false, weight: 1.3, script: 'latin' },
  { id: 'lv', text: 'ES MĪLU TEVI', name: 'Latvian', native: 'Latviešu', czech: false, weight: 1.4, script: 'latin' },
  { id: 'lt', text: 'AŠ TAVE MYLIU', name: 'Lithuanian', native: 'Lietuvių', czech: false, weight: 1.6, script: 'latin' },
  { id: 'be', text: 'Я ЦЯБЕ КАХАЮ', name: 'Belarusian', native: 'Беларуская', czech: false, weight: 1.8, script: 'cyrillic' },
  { id: 'uk', text: 'Я ТЕБЕ КОХАЮ', name: 'Ukrainian', native: 'Українська', czech: false, weight: 5, script: 'cyrillic' },
  { id: 'ru', text: 'Я ТЕБЯ ЛЮБЛЮ', name: 'Russian', native: 'Русский', czech: false, weight: 6, script: 'cyrillic' },
  { id: 'hu', text: 'SZERETLEK', name: 'Hungarian', native: 'Magyar', czech: false, weight: 2.6, script: 'latin' },
  { id: 'ro', text: 'TE IUBESC', name: 'Romanian', native: 'Română', czech: false, weight: 2.8, script: 'latin' },
  { id: 'bg', text: 'ОБИЧАМ ТЕ', name: 'Bulgarian', native: 'Български', czech: false, weight: 2.2, script: 'cyrillic' },
  { id: 'sr', text: 'ВОЛИМ ТЕ', name: 'Serbian', native: 'Српски', czech: false, weight: 2.4, script: 'cyrillic' },
  { id: 'hr', text: 'VOLIM TE', name: 'Croatian', native: 'Hrvatski', czech: false, weight: 2, script: 'latin' },
  { id: 'bs', text: 'VOLIM TE', name: 'Bosnian', native: 'Bosanski', czech: false, weight: 1.2, script: 'latin' },
  { id: 'sl', text: 'LJUBIM TE', name: 'Slovenian', native: 'Slovenščina', czech: false, weight: 1.4, script: 'latin' },
  { id: 'mk', text: 'ТЕ САКАМ', name: 'Macedonian', native: 'Македонски', czech: false, weight: 1.2, script: 'cyrillic' },
  { id: 'sq', text: 'TË DUA', name: 'Albanian', native: 'Shqip', czech: false, weight: 1.6, script: 'latin' },
  { id: 'el', text: "Σ' ΑΓΑΠΩ", name: 'Greek', native: 'Ελληνικά', czech: false, weight: 3, script: 'greek' },
  { id: 'tr', text: 'SENİ SEVİYORUM', name: 'Turkish', native: 'Türkçe', czech: false, weight: 4.5, script: 'latin' },
  { id: 'az', text: 'SƏNİ SEVİRƏM', name: 'Azerbaijani', native: 'Azərbaycanca', czech: false, weight: 1.6, script: 'latin' },
  { id: 'hy', text: 'ԵՍ ՔԵԶ ՍԻՐՈՒՄ ԵՄ', name: 'Armenian', native: 'Հայերեն', czech: false, weight: 1.6, script: 'armenian' },
  { id: 'ka', text: 'მე შენ მიყვარხარ', name: 'Georgian', native: 'ქართული', czech: false, weight: 1.8, script: 'georgian' },
  { id: 'ca', text: "T'ESTIMO", name: 'Catalan', native: 'Català', czech: false, weight: 2.2, script: 'latin' },
  { id: 'gl', text: 'QUÉROTE', name: 'Galician', native: 'Galego', czech: false, weight: 1.4, script: 'latin' },
  { id: 'eu', text: 'MAITE ZAITUT', name: 'Basque', native: 'Euskara', czech: false, weight: 1.4, script: 'latin' },
  { id: 'cy', text: "RYDW I'N DY GARU DI", name: 'Welsh', native: 'Cymraeg', czech: false, weight: 1.2, script: 'latin' },
  { id: 'ga', text: 'TÁ GRÁ AGAM DUIT', name: 'Irish', native: 'Gaeilge', czech: false, weight: 1.2, script: 'latin' },
  { id: 'gd', text: 'THA GAOL AGAM ORT', name: 'Scottish Gaelic', native: 'Gàidhlig', czech: false, weight: 0.8, script: 'latin' },
  { id: 'br', text: 'DA GAROUT A RAN', name: 'Breton', native: 'Brezhoneg', czech: false, weight: 0.7, script: 'latin' },
  { id: 'mt', text: 'INĦOBBOK', name: 'Maltese', native: 'Malti', czech: false, weight: 0.8, script: 'latin' },
  { id: 'lb', text: 'ECH HUNN DECH GÄR', name: 'Luxembourgish', native: 'Lëtzebuergesch', czech: false, weight: 0.8, script: 'latin' },
  { id: 'fo', text: 'EG ELSKI TEG', name: 'Faroese', native: 'Føroyskt', czech: false, weight: 0.7, script: 'latin' },
  { id: 'la', text: 'TE AMO', name: 'Latin', native: 'Latina', czech: false, weight: 1.8, script: 'latin' },
  { id: 'eo', text: 'MI AMAS VIN', name: 'Esperanto', native: 'Esperanto', czech: false, weight: 1.4, script: 'latin' },
  { id: 'non', text: 'EK ANN ÞÉR', name: 'Old Norse', native: 'Norræna', czech: false, weight: 0.6, script: 'latin' },
  { id: 'grc', text: 'ΦΙΛΩ ΣΕ', name: 'Ancient Greek', native: 'Ἀρχαία Ἑλληνική', czech: false, weight: 0.7, script: 'greek' },

  // ── Middle East, Caucasus & Asia ──────────────────────────────────────────
  { id: 'he', text: 'אני אוהב אותך', name: 'Hebrew', native: 'עברית', czech: false, weight: 3, script: 'hebrew' },
  { id: 'ar', text: 'أحبك', name: 'Arabic', native: 'العربية', czech: false, weight: 5, script: 'arabic' },
  { id: 'fa', text: 'دوستت دارم', name: 'Persian', native: 'فارسی', czech: false, weight: 3, script: 'arabic' },
  { id: 'ur', text: 'مجھے تم سے محبت ہے', name: 'Urdu', native: 'اردو', czech: false, weight: 2.2, script: 'arabic' },
  { id: 'ps', text: 'زه تا سره مینه لرم', name: 'Pashto', native: 'پښتو', czech: false, weight: 1, script: 'arabic' },
  { id: 'ku', text: 'EZ JI TE HEZ DIKIM', name: 'Kurdish', native: 'Kurdî', czech: false, weight: 1.2, script: 'latin' },
  { id: 'hi', text: 'मैं तुमसे प्यार करता हूँ', name: 'Hindi', native: 'हिन्दी', czech: false, weight: 4.5, script: 'devanagari' },
  { id: 'mr', text: 'माझं तुझ्यावर प्रेम आहे', name: 'Marathi', native: 'मराठी', czech: false, weight: 1.6, script: 'devanagari' },
  { id: 'ne', text: 'म तिमीलाई माया गर्छु', name: 'Nepali', native: 'नेपाली', czech: false, weight: 1.4, script: 'devanagari' },
  { id: 'sa', text: 'अहं त्वां प्रेम करोमि', name: 'Sanskrit', native: 'संस्कृतम्', czech: false, weight: 1, script: 'devanagari' },
  { id: 'bn', text: 'আমি তোমাকে ভালোবাসি', name: 'Bengali', native: 'বাংলা', czech: false, weight: 2.6, script: 'bengali' },
  { id: 'pa', text: 'ਮੈਂ ਤੁਹਾਨੂੰ ਪਿਆਰ ਕਰਦਾ ਹਾਂ', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', czech: false, weight: 1.8, script: 'gurmukhi' },
  { id: 'gu', text: 'હું તને પ્રેમ કરું છું', name: 'Gujarati', native: 'ગુજરાતી', czech: false, weight: 1.8, script: 'gujarati' },
  { id: 'or', text: 'ମୁଁ ତୁମକୁ ଭଲ ପାଏ', name: 'Odia', native: 'ଓଡ଼ିଆ', czech: false, weight: 1, script: 'oriya' },
  { id: 'si', text: 'මම ඔයාට ආදරෙයි', name: 'Sinhala', native: 'සිංහල', czech: false, weight: 1, script: 'sinhala' },
  { id: 'ta', text: 'நான் உன்னை காதலிக்கிறேன்', name: 'Tamil', native: 'தமிழ்', czech: false, weight: 2.6, script: 'tamil' },
  { id: 'te', text: 'నేను నిన్ను ప్రేమిస్తున్నాను', name: 'Telugu', native: 'తెలుగు', czech: false, weight: 2.2, script: 'telugu' },
  { id: 'kn', text: 'ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ', name: 'Kannada', native: 'ಕನ್ನಡ', czech: false, weight: 1.8, script: 'kannada' },
  { id: 'ml', text: 'ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു', name: 'Malayalam', native: 'മലയാളം', czech: false, weight: 1.8, script: 'malayalam' },
  { id: 'zh', text: '我爱你', name: 'Chinese', native: '中文', czech: false, weight: 5, script: 'hans' },
  { id: 'yue', text: '我愛你', name: 'Cantonese', native: '廣東話', czech: false, weight: 1.8, script: 'hant' },
  { id: 'ja', text: '愛してる', name: 'Japanese', native: '日本語', czech: false, weight: 6, script: 'japanese' },
  { id: 'ko', text: '사랑해', name: 'Korean', native: '한국어', czech: false, weight: 5, script: 'korean' },
  { id: 'mn', text: 'БИ ТАНД ХАЙРТАЙ', name: 'Mongolian', native: 'Монгол', czech: false, weight: 1.2, script: 'cyrillic' },
  { id: 'bo', text: 'ང་ཁྱེད་ལ་དགའ་པོ་ཡོད།', name: 'Tibetan', native: 'བོད་སྐད', czech: false, weight: 0.7, script: 'tibetan' },
  { id: 'my', text: 'ငါ မင်းကို ချစ်တယ်', name: 'Burmese', native: 'မြန်မာ', czech: false, weight: 1.2, script: 'myanmar' },
  { id: 'th', text: 'ฉันรักเธอ', name: 'Thai', native: 'ไทย', czech: false, weight: 3, script: 'thai' },
  { id: 'lo', text: 'ຂ້ອຍຮັກເຈົ້າ', name: 'Lao', native: 'ລາວ', czech: false, weight: 1, script: 'lao' },
  { id: 'km', text: 'ខ្ញុំស្រឡាញ់អ្នក', name: 'Khmer', native: 'ខ្មែរ', czech: false, weight: 1, script: 'khmer' },
  { id: 'vi', text: 'ANH YÊU EM', name: 'Vietnamese', native: 'Tiếng Việt', czech: false, weight: 3.6, script: 'latin' },
  { id: 'id', text: 'AKU CINTA KAMU', name: 'Indonesian', native: 'Bahasa Indonesia', czech: false, weight: 3.6, script: 'latin' },
  { id: 'ms', text: 'SAYA CINTA AWAK', name: 'Malay', native: 'Bahasa Melayu', czech: false, weight: 2.2, script: 'latin' },
  { id: 'tl', text: 'MAHAL KITA', name: 'Filipino', native: 'Filipino', czech: false, weight: 2.8, script: 'latin' },
  { id: 'jv', text: 'AKU TRESNA KOWE', name: 'Javanese', native: 'Basa Jawa', czech: false, weight: 1.2, script: 'latin' },
  { id: 'su', text: 'ABDI BOGOH KA ANJEUN', name: 'Sundanese', native: 'Basa Sunda', czech: false, weight: 0.9, script: 'latin' },
  { id: 'ceb', text: 'GIHIGUGMA KO IKAW', name: 'Cebuano', native: 'Cebuano', czech: false, weight: 0.9, script: 'latin' },
  { id: 'kk', text: 'МЕН СЕНІ СҮЙЕМІН', name: 'Kazakh', native: 'Қазақша', czech: false, weight: 1.8, script: 'cyrillic' },
  { id: 'ky', text: 'МЕН СЕНИ СҮЙӨМ', name: 'Kyrgyz', native: 'Кыргызча', czech: false, weight: 1, script: 'cyrillic' },
  { id: 'uz', text: 'MEN SENI SEVAMAN', name: 'Uzbek', native: 'Oʻzbekcha', czech: false, weight: 1.6, script: 'latin' },

  // ── Africa ────────────────────────────────────────────────────────────────
  { id: 'sw', text: 'NAKUPENDA', name: 'Swahili', native: 'Kiswahili', czech: false, weight: 3.2, script: 'latin' },
  { id: 'am', text: 'እወድሃለሁ', name: 'Amharic', native: 'አማርኛ', czech: false, weight: 2.2, script: 'ethiopic' },
  { id: 'so', text: 'WAAN KU JECLAHAY', name: 'Somali', native: 'Soomaali', czech: false, weight: 1.2, script: 'latin' },
  { id: 'ha', text: 'INA SON KA', name: 'Hausa', native: 'Hausa', czech: false, weight: 1.6, script: 'latin' },
  { id: 'yo', text: 'MO FẸ́RÀN RẸ', name: 'Yoruba', native: 'Yorùbá', czech: false, weight: 1.4, script: 'latin' },
  { id: 'ig', text: "AHỤRỤ M GỊ N'ANYA", name: 'Igbo', native: 'Igbo', czech: false, weight: 1, script: 'latin' },
  { id: 'zu', text: 'NGIYAKUTHANDA', name: 'Zulu', native: 'isiZulu', czech: false, weight: 1.8, script: 'latin' },
  { id: 'xh', text: 'NDIYAKUTHANDA', name: 'Xhosa', native: 'isiXhosa', czech: false, weight: 1.4, script: 'latin' },
  { id: 'af', text: 'EK IS LIEF VIR JOU', name: 'Afrikaans', native: 'Afrikaans', czech: false, weight: 2, script: 'latin' },
  { id: 'st', text: 'KE A U RATA', name: 'Sesotho', native: 'Sesotho', czech: false, weight: 0.9, script: 'latin' },
  { id: 'tn', text: 'KE A GO RATA', name: 'Setswana', native: 'Setswana', czech: false, weight: 0.9, script: 'latin' },
  { id: 'sn', text: 'NDINOKUDA', name: 'Shona', native: 'chiShona', czech: false, weight: 1.2, script: 'latin' },
  { id: 'ny', text: 'NDIMAKUKONDA', name: 'Chichewa', native: 'Chichewa', czech: false, weight: 0.9, script: 'latin' },
  { id: 'rw', text: 'NDAGUKUNDA', name: 'Kinyarwanda', native: 'Ikinyarwanda', czech: false, weight: 1, script: 'latin' },
  { id: 'mg', text: 'TIANKO IANAO', name: 'Malagasy', native: 'Malagasy', czech: false, weight: 0.9, script: 'latin' },
  { id: 'wo', text: 'BEGG NA LA', name: 'Wolof', native: 'Wolof', czech: false, weight: 0.8, script: 'latin' },
  { id: 'ln', text: 'NALINGI YO', name: 'Lingala', native: 'Lingála', czech: false, weight: 0.8, script: 'latin' },

  // ── The Americas & the Pacific ────────────────────────────────────────────
  { id: 'haw', text: 'ALOHA AU IĀ ʻOE', name: 'Hawaiian', native: 'ʻŌlelo Hawaiʻi', czech: false, weight: 0.9, script: 'latin' },
  { id: 'mi', text: 'KEI TE AROHA AU KI A KOE', name: 'Māori', native: 'Te Reo Māori', czech: false, weight: 0.9, script: 'latin' },
  { id: 'sm', text: 'OU TE ALOFA IA TE OE', name: 'Samoan', native: 'Gagana Samoa', czech: false, weight: 0.8, script: 'latin' },
  { id: 'to', text: 'ʻOKU OU ʻOFA KIA KOE', name: 'Tongan', native: 'Lea Faka-Tonga', czech: false, weight: 0.6, script: 'latin' },
  { id: 'fj', text: 'AU LOMANA IKO', name: 'Fijian', native: 'Na Vosa Vakaviti', czech: false, weight: 0.7, script: 'latin' },
  { id: 'tpi', text: 'MI LAIKIM YU', name: 'Tok Pisin', native: 'Tok Pisin', czech: false, weight: 0.8, script: 'latin' },
  { id: 'chr', text: 'ᏥᎨᏳᎢ', name: 'Cherokee', native: 'ᏣᎳᎩ', czech: false, weight: 0.7, script: 'cherokee' },
  { id: 'nv', text: 'AYÓÓ ÁNÍÍNÍSHNÍ', name: 'Navajo', native: 'Diné bizaad', czech: false, weight: 0.6, script: 'latin' },
  { id: 'qu', text: 'KUYAYKIM', name: 'Quechua', native: 'Runasimi', czech: false, weight: 0.9, script: 'latin' },
  { id: 'gn', text: 'ROHAYHU', name: 'Guarani', native: "Avañe'ẽ", czech: false, weight: 0.9, script: 'latin' },
  { id: 'ht', text: 'MWEN RENMEN W', name: 'Haitian Creole', native: 'Kreyòl Ayisyen', czech: false, weight: 0.9, script: 'latin' },
  { id: 'pap', text: 'MI TA STIMA BO', name: 'Papiamento', native: 'Papiamentu', czech: false, weight: 0.6, script: 'latin' },
  { id: 'srn', text: 'MI LUBI YU', name: 'Sranan Tongo', native: 'Sranantongo', czech: false, weight: 0.5, script: 'latin' },
  { id: 'jam', text: 'MI LUV YU', name: 'Jamaican Patois', native: 'Patwa', czech: false, weight: 0.7, script: 'latin' },
  { id: 'ia', text: 'IO TE AMA', name: 'Interlingua', native: 'Interlingua', czech: false, weight: 0.6, script: 'latin' },
  { id: 'tok', text: 'MI OLIN SINA', name: 'Toki Pona', native: 'Toki Pona', czech: false, weight: 0.6, script: 'latin' },
];

export const CZECH_INDEX = 0;

/** Share of the whole bouquet written in Czech (MILUJI TĚ). */
export const CZECH_SHARE = 0.09;

/** Every non-Czech language is guaranteed at least this many appearances. */
export const MIN_WORDS_PER_LANGUAGE = 16;

export const NON_CZECH_WEIGHT_SUM = LANGUAGES.reduce(
  (sum, language, index) => (index === CZECH_INDEX ? sum : sum + language.weight),
  0,
);

/** Tiny deterministic PRNG so every visit builds the exact same flower. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a large shuffled "bag" of language indices whose proportions honour
 * the Czech dominance, the relative weights, and a minimum quota for every
 * single one of the 120 tongues. Drawing from the bag guarantees the whole
 * world is always represented by the time the petals are finished.
 */
export function buildLanguageBag(total: number, rng: () => number): number[] {
  const czechCount = Math.round(total * CZECH_SHARE);
  const otherTotal = total - czechCount;
  const indices: number[] = [];
  for (let i = 0; i < LANGUAGES.length; i++) if (i !== CZECH_INDEX) indices.push(i);

  const minEach = MIN_WORDS_PER_LANGUAGE;
  const extra = Math.max(0, otherTotal - minEach * indices.length);
  const exact = indices.map((i) => (extra * LANGUAGES[i].weight) / NON_CZECH_WEIGHT_SUM);
  const counts = exact.map((value) => Math.floor(value));
  let assigned = counts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((value, k) => ({ k, frac: value - Math.floor(value) }))
    .sort((a, b) => b.frac - a.frac || a.k - b.k);
  let ptr = 0;
  while (assigned < extra && order.length > 0) {
    counts[order[ptr % order.length].k]++;
    assigned++;
    ptr++;
  }

  const bag: number[] = [];
  for (let i = 0; i < czechCount; i++) bag.push(CZECH_INDEX);
  indices.forEach((languageIndex, k) => {
    for (let i = 0; i < minEach + counts[k]; i++) bag.push(languageIndex);
  });

  // Fisher–Yates shuffle so the bag can simply be drawn from the front.
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = bag[i];
    bag[i] = bag[j];
    bag[j] = tmp;
  }
  return bag;
}

/** Weighted pick among the non-Czech languages (used for the heart and stem). */
export function pickOtherLanguage(rng: () => number): number {
  const roll = rng() * NON_CZECH_WEIGHT_SUM;
  let acc = 0;
  for (let i = 1; i < LANGUAGES.length; i++) {
    acc += LANGUAGES[i].weight;
    if (roll <= acc) return i;
  }
  return LANGUAGES.length - 1;
}
