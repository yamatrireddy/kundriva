import type { Graha } from '../astro/ephemeris'
import { GRAHA_ABBR, GRAHA_NAMES, NAKSHATRAS, SIGNS } from '../names'
import { karanaName, LUNAR_MONTHS, RITUS, SAMVATSARAS, TITHIS, VARAS_EN, YOGAS } from '../panchang/names'

export const LANGUAGES = ['en', 'hi', 'te'] as const
export type Lang = (typeof LANGUAGES)[number]
export const LANGUAGE_LABELS: Record<Lang, string> = { en: 'English', hi: 'हिन्दी (Hindi)', te: 'తెలుగు (Telugu)' }

/** Hindu follows the regional convention in Settings, Telugu is amanta from Ugadi, and national is the civil Saka calendar of India. */
export const CALENDARS = ['hindu', 'telugu', 'national'] as const
export type CalendarId = (typeof CALENDARS)[number]

export interface Names {
  signs: readonly string[]
  nakshatras: readonly string[]
  grahas: Record<Graha, string>
  /** Short forms for the houses of a chart. */
  abbr: Record<Graha, string>
  /** 0-29, from the first day after new moon to the new moon. */
  tithis: readonly string[]
  yogas: readonly string[]
  /** 0-59 within the lunar month. */
  karana: (i: number) => string
  /** Sunday first. */
  weekdays: readonly string[]
  weekdaysShort: readonly string[]
  /** Chaitra first. */
  months: readonly string[]
  adhika: string
  /** The bright and the dark half of the month. */
  paksha: readonly [string, string]
  ritus: readonly string[]
  /** Uttarayana, Dakshinayana. */
  ayana: readonly [string, string]
  samvatsaras: readonly string[]
  /** January first. */
  civilMonths: readonly string[]
}

const grahas = (list: string): Record<Graha, string> => {
  const [Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu] = list.split(' ') as [string, string, string, string, string, string, string, string, string]
  return { Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu }
}
const words = (s: string) => s.trim().split(/\s*,\s*/)
/** First, moving and last karanas, in the order of the lunar month. */
const karanas = (first: string, moving: string[], last: string[]) => (i: number) => (i === 0 ? first : i >= 57 ? last[i - 57]! : moving[(i - 1) % 7]!)

const en: Names = {
  signs: SIGNS, nakshatras: NAKSHATRAS, grahas: GRAHA_NAMES, abbr: GRAHA_ABBR, tithis: TITHIS, yogas: YOGAS, karana: karanaName,
  weekdays: VARAS_EN, weekdaysShort: VARAS_EN.map((d) => d.slice(0, 3)), months: LUNAR_MONTHS, adhika: 'Adhika', paksha: ['Shukla', 'Krishna'],
  ritus: RITUS, ayana: ['Uttarayana', 'Dakshinayana'], samvatsaras: SAMVATSARAS,
  civilMonths: words('January, February, March, April, May, June, July, August, September, October, November, December'),
}

const HI_TITHIS = words('प्रतिपदा, द्वितीया, तृतीया, चतुर्थी, पंचमी, षष्ठी, सप्तमी, अष्टमी, नवमी, दशमी, एकादशी, द्वादशी, त्रयोदशी, चतुर्दशी')
const hi: Names = {
  signs: words('मेष, वृषभ, मिथुन, कर्क, सिंह, कन्या, तुला, वृश्चिक, धनु, मकर, कुंभ, मीन'),
  nakshatras: words(`अश्विनी, भरणी, कृत्तिका, रोहिणी, मृगशिरा, आर्द्रा, पुनर्वसु, पुष्य, आश्लेषा,
    मघा, पूर्वाफाल्गुनी, उत्तराफाल्गुनी, हस्त, चित्रा, स्वाति, विशाखा, अनुराधा, ज्येष्ठा,
    मूल, पूर्वाषाढ़ा, उत्तराषाढ़ा, श्रवण, धनिष्ठा, शतभिषा, पूर्वाभाद्रपद, उत्तराभाद्रपद, रेवती`),
  grahas: grahas('सूर्य चंद्र मंगल बुध गुरु शुक्र शनि राहु केतु'),
  abbr: grahas('सू चं मं बु गु शु श रा के'),
  tithis: [...HI_TITHIS.map((t) => `शुक्ल ${t}`), 'पूर्णिमा', ...HI_TITHIS.map((t) => `कृष्ण ${t}`), 'अमावस्या'],
  yogas: words(`विष्कंभ, प्रीति, आयुष्मान, सौभाग्य, शोभन, अतिगंड, सुकर्मा, धृति, शूल, गंड, वृद्धि, ध्रुव, व्याघात, हर्षण,
    वज्र, सिद्धि, व्यतिपात, वरीयान, परिघ, शिव, सिद्ध, साध्य, शुभ, शुक्ल, ब्रह्म, इंद्र, वैधृति`),
  karana: karanas('किंस्तुघ्न', words('बव, बालव, कौलव, तैतिल, गर, वणिज, विष्टि (भद्रा)'), words('शकुनि, चतुष्पद, नाग')),
  weekdays: words('रविवार, सोमवार, मंगलवार, बुधवार, गुरुवार, शुक्रवार, शनिवार'),
  weekdaysShort: words('रवि, सोम, मंगल, बुध, गुरु, शुक्र, शनि'),
  months: words('चैत्र, वैशाख, ज्येष्ठ, आषाढ़, श्रावण, भाद्रपद, आश्विन, कार्तिक, मार्गशीर्ष, पौष, माघ, फाल्गुन'),
  adhika: 'अधिक', paksha: ['शुक्ल', 'कृष्ण'],
  ritus: words('वसंत, ग्रीष्म, वर्षा, शरद, हेमंत, शिशिर'),
  ayana: ['उत्तरायण', 'दक्षिणायन'],
  samvatsaras: words(`प्रभव, विभव, शुक्ल, प्रमोद, प्रजापति, अंगिरा, श्रीमुख, भाव, युवा, धाता, ईश्वर, बहुधान्य, प्रमाथी, विक्रम, वृष,
    चित्रभानु, स्वभानु, तारण, पार्थिव, व्यय, सर्वजित, सर्वधारी, विरोधी, विकृति, खर, नंदन, विजय, जय, मन्मथ, दुर्मुख,
    हेविलंबी, विलंबी, विकारी, शार्वरी, प्लव, शुभकृत, शोभकृत, क्रोधी, विश्वावसु, पराभव, प्लवंग, कीलक, सौम्य, साधारण, विरोधकृत,
    परिधावी, प्रमादी, आनंद, राक्षस, नल, पिंगल, कालयुक्त, सिद्धार्थी, रौद्र, दुर्मति, दुंदुभि, रुधिरोद्गारी, रक्ताक्षी, क्रोधन, अक्षय`),
  civilMonths: words('जनवरी, फ़रवरी, मार्च, अप्रैल, मई, जून, जुलाई, अगस्त, सितंबर, अक्टूबर, नवंबर, दिसंबर'),
}

const TE_TITHIS = words('పాడ్యమి, విదియ, తదియ, చవితి, పంచమి, షష్ఠి, సప్తమి, అష్టమి, నవమి, దశమి, ఏకాదశి, ద్వాదశి, త్రయోదశి, చతుర్దశి')
const te: Names = {
  signs: words('మేషం, వృషభం, మిథునం, కర్కాటకం, సింహం, కన్య, తుల, వృశ్చికం, ధనుస్సు, మకరం, కుంభం, మీనం'),
  nakshatras: words(`అశ్విని, భరణి, కృత్తిక, రోహిణి, మృగశిర, ఆరుద్ర, పునర్వసు, పుష్యమి, ఆశ్లేష,
    మఖ, పుబ్బ, ఉత్తర, హస్త, చిత్త, స్వాతి, విశాఖ, అనూరాధ, జ్యేష్ఠ,
    మూల, పూర్వాషాఢ, ఉత్తరాషాఢ, శ్రవణం, ధనిష్ఠ, శతభిషం, పూర్వాభాద్ర, ఉత్తరాభాద్ర, రేవతి`),
  grahas: grahas('సూర్యుడు చంద్రుడు కుజుడు బుధుడు గురువు శుక్రుడు శని రాహువు కేతువు'),
  abbr: grahas('ర చం కు బు గు శు శ రా కే'),
  tithis: [...TE_TITHIS.map((t) => `శుక్ల ${t}`), 'పౌర్ణమి', ...TE_TITHIS.map((t) => `బహుళ ${t}`), 'అమావాస్య'],
  yogas: words(`విష్కంభం, ప్రీతి, ఆయుష్మాన్, సౌభాగ్యం, శోభనం, అతిగండం, సుకర్మ, ధృతి, శూలం, గండం, వృద్ధి, ధ్రువం, వ్యాఘాతం, హర్షణం,
    వజ్రం, సిద్ధి, వ్యతీపాతం, వరీయాన్, పరిఘ, శివం, సిద్ధం, సాధ్యం, శుభం, శుక్లం, బ్రహ్మం, ఐంద్రం, వైధృతి`),
  karana: karanas('కింస్తుఘ్నం', words('బవ, బాలవ, కౌలవ, తైతిల, గరజి, వణిజ, విష్టి (భద్ర)'), words('శకుని, చతుష్పాత్, నాగవం')),
  weekdays: words('ఆదివారం, సోమవారం, మంగళవారం, బుధవారం, గురువారం, శుక్రవారం, శనివారం'),
  weekdaysShort: words('ఆది, సోమ, మంగళ, బుధ, గురు, శుక్ర, శని'),
  months: words('చైత్రం, వైశాఖం, జ్యేష్ఠం, ఆషాఢం, శ్రావణం, భాద్రపదం, ఆశ్వయుజం, కార్తీకం, మార్గశిరం, పుష్యం, మాఘం, ఫాల్గుణం'),
  adhika: 'అధిక', paksha: ['శుక్ల', 'బహుళ'],
  ritus: words('వసంత, గ్రీష్మ, వర్ష, శరద్, హేమంత, శిశిర'),
  ayana: ['ఉత్తరాయణం', 'దక్షిణాయనం'],
  samvatsaras: words(`ప్రభవ, విభవ, శుక్ల, ప్రమోదూత, ప్రజోత్పత్తి, అంగీరస, శ్రీముఖ, భావ, యువ, ధాత, ఈశ్వర, బహుధాన్య, ప్రమాథి, విక్రమ, వృష,
    చిత్రభాను, స్వభాను, తారణ, పార్థివ, వ్యయ, సర్వజిత్తు, సర్వధారి, విరోధి, వికృతి, ఖర, నందన, విజయ, జయ, మన్మథ, దుర్ముఖి,
    హేవిళంబి, విళంబి, వికారి, శార్వరి, ప్లవ, శుభకృతు, శోభకృతు, క్రోధి, విశ్వావసు, పరాభవ, ప్లవంగ, కీలక, సౌమ్య, సాధారణ, విరోధికృతు,
    పరీధావి, ప్రమాదీచ, ఆనంద, రాక్షస, నల, పింగళ, కాళయుక్తి, సిద్ధార్థి, రౌద్రి, దుర్మతి, దుందుభి, రుధిరోద్గారి, రక్తాక్షి, క్రోధన, అక్షయ`),
  civilMonths: words('జనవరి, ఫిబ్రవరి, మార్చి, ఏప్రిల్, మే, జూన్, జూలై, ఆగస్టు, సెప్టెంబర్, అక్టోబర్, నవంబర్, డిసెంబర్'),
}

export const NAMES: Record<Lang, Names> = { en, hi, te }

/** The national calendar calls the ninth month Agrahayana. */
export const nationalMonth = (lang: Lang, index: number) => (index === 8 && lang !== 'te' ? { en: 'Agrahayana', hi: 'अग्रहायण' }[lang] : NAMES[lang].months[index]!)

export const monthName = (n: Names, index: number, isAdhika: boolean) => `${isAdhika ? `${n.adhika} ` : ''}${n.months[index]}`
