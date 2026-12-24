import type { Graha } from '../astro/ephemeris'
import { BHAVA, KARAKA } from '../vedic/tables'
import { NAMES, type Lang } from './names'

/** Sentences of the chart analysis. Each language builds its own, because word order and endings differ. */
export interface Phrases {
  karaka: Record<Graha, string>
  /** Name and concerns of each house. */
  bhava: readonly (readonly [string, string])[]
  reading: (g: Graha, house: number, states: string[], dispositor: { graha: Graha; house: number } | null) => string
  state: { exalted: string; debilitated: string; own: string; retrograde: string; combust: string }
  mangal: {
    name: string; absent: string
    present: (hits: { from: 'lagna' | 'moon' | 'venus'; house: number }[], fromLagna: boolean) => string
    exalted: string; own: string; joined: string; aspected: string
  }
  kaalSarp: { name: string; types: readonly string[]; present: (type: string) => string; absent: string }
  mahapurusha: { names: readonly string[]; detail: (g: Graha, house: number, sign: number) => string }
  gajakesari: { name: string; detail: (house: number) => string }
  budhaditya: { name: string; present: (sign: number, combust: boolean) => string; absent: string }
  chandraMangal: { name: string; detail: (house: number) => string }
  kemadruma: { name: string; present: string; absent: (near: Graha[]) => string }
  grahan: { name: string; present: (g: Graha[]) => string; absent: string }
  gandmool: { name: string; detail: (nakshatra: number) => string }
}

const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
const E = NAMES.en
const en: Phrases = {
  karaka: KARAKA, bhava: BHAVA,
  reading: (g, h, states, d) => `${E.grahas[g]} signifies ${KARAKA[g]}. In the ${ordinal(h)} house (${BHAVA[h - 1]![0]} bhava) it works through ${BHAVA[h - 1]![1]}.` +
    `${states.length ? ` It is ${states.join('; ')}.` : ''}${d ? ` Its dispositor is ${E.grahas[d.graha]}, in the ${ordinal(d.house)} house.` : ''}`,
  state: {
    exalted: 'exalted, so its results come strongly', debilitated: 'debilitated, so its results ask for extra effort', own: 'in its own sign, so it acts with confidence',
    retrograde: 'retrograde, turning its energy inward', combust: 'combust, overshadowed by Surya',
  },
  mangal: {
    name: 'Mangal Dosha', absent: 'Mangal is outside houses 1, 2, 4, 7, 8 and 12 from the Lagna, Chandra and Shukra.',
    present: (hits, fromLagna) => `Mangal falls in the ${hits.map((h) => `${ordinal(h.house)} from ${{ lagna: 'the Lagna', moon: 'Chandra', venus: 'Shukra' }[h.from]}`).join(', ')}.${fromLagna ? '' : ' It does not arise from the Lagna, which most authorities weigh highest.'}`,
    exalted: 'Mangal is exalted', own: 'Mangal is in its own sign', joined: 'Mangal is joined by Guru', aspected: 'Mangal is aspected by Guru',
  },
  kaalSarp: {
    name: 'Kaal Sarp Dosha', types: ['Anant', 'Kulik', 'Vasuki', 'Shankhpal', 'Padma', 'Mahapadma', 'Takshak', 'Karkotak', 'Shankhachud', 'Ghatak', 'Vishdhar', 'Sheshnag'],
    present: (type) => `All seven planets lie on one side of the Rahu-Ketu axis (${type} type).`, absent: 'Planets lie on both sides of the Rahu-Ketu axis.',
  },
  mahapurusha: {
    names: ['Ruchaka Yoga', 'Bhadra Yoga', 'Hamsa Yoga', 'Malavya Yoga', 'Shasha Yoga'],
    detail: (g, h, s) => `${E.grahas[g]} is in the ${ordinal(h)} house in ${E.signs[s]}. This yoga needs it in its own or exaltation sign in a kendra.`,
  },
  gajakesari: { name: 'Gajakesari Yoga', detail: (h) => `Guru is in the ${ordinal(h)} from Chandra. A kendra (1, 4, 7, 10) forms this yoga.` },
  budhaditya: { name: 'Budhaditya Yoga', present: (s, c) => `Surya and Budha join in ${E.signs[s]}${c ? ', though Budha is combust' : ''}.`, absent: 'Surya and Budha are in different signs.' },
  chandraMangal: { name: 'Chandra-Mangal Yoga', detail: (h) => `Mangal is in the ${ordinal(h)} from Chandra. Conjunction or opposition forms this yoga.` },
  kemadruma: {
    name: 'Kemadruma Yoga', present: 'No planet other than Surya and the nodes is in the 2nd or 12th from Chandra.',
    absent: (near) => `Chandra is not isolated: ${near.map((g) => E.grahas[g]).join(', ')} in the 2nd or 12th from it.`,
  },
  grahan: { name: 'Grahan Dosha', present: (g) => `${g.map((x) => E.grahas[x]).join(' and ')} shares a sign with a lunar node.`, absent: 'Neither Surya nor Chandra shares a sign with Rahu or Ketu.' },
  gandmool: { name: 'Gand Mool Nakshatra', detail: (n) => `Chandra is in ${E.nakshatras[n]}.` },
}

const H = NAMES.hi
const HI_NTH = ['पहले', 'दूसरे', 'तीसरे', 'चौथे', 'पाँचवें', 'छठे', 'सातवें', 'आठवें', 'नौवें', 'दसवें', 'ग्यारहवें', 'बारहवें']
const hiNth = (n: number) => HI_NTH[n - 1]!
const HI_KARAKA: Record<Graha, string> = {
  Sun: 'तेज, पिता और अधिकार', Moon: 'मन, माता और भावनात्मक सुख', Mars: 'साहस, ऊर्जा और भाई-बहन', Mercury: 'वाणी, बुद्धि और व्यापार', Jupiter: 'ज्ञान, संतान और सौभाग्य',
  Venus: 'संबंध, कला और सुख-सुविधा', Saturn: 'अनुशासन, श्रम और धैर्य', Rahu: 'महत्वाकांक्षा और अपरंपरागत कार्य', Ketu: 'वैराग्य और आध्यात्मिक दृष्टि',
}
const HI_BHAVA = [
  ['तनु', 'स्वयं, शरीर और स्वभाव'], ['धन', 'धन, परिवार और वाणी'], ['सहज', 'भाई-बहन, साहस और प्रयास'], ['सुख', 'घर, माता और संपत्ति'],
  ['पुत्र', 'संतान, विद्या और पुण्य'], ['अरि', 'स्वास्थ्य, ऋण और प्रतिद्वंद्वी'], ['युवती', 'विवाह और साझेदारी'], ['रंध्र', 'आयु, परिवर्तन और गूढ़ विषय'],
  ['धर्म', 'भाग्य, आस्था और गुरुजन'], ['कर्म', 'आजीविका और प्रतिष्ठा'], ['लाभ', 'लाभ, मित्र और आकांक्षाएँ'], ['व्यय', 'खर्च, एकांत और मोक्ष'],
] as const
const hi: Phrases = {
  karaka: HI_KARAKA, bhava: HI_BHAVA,
  reading: (g, h, states, d) => `${H.grahas[g]} इन विषयों का कारक है: ${HI_KARAKA[g]}। ${hiNth(h)} भाव (${HI_BHAVA[h - 1]![0]} भाव) में इसका प्रभाव इन क्षेत्रों पर रहता है: ${HI_BHAVA[h - 1]![1]}।` +
    `${states.map((s) => ` ${s}।`).join('')}${d ? ` इसका राशि स्वामी ${H.grahas[d.graha]} ${hiNth(d.house)} भाव में है।` : ''}`,
  state: {
    exalted: 'यह उच्च का है, इसलिए फल प्रबल मिलते हैं', debilitated: 'यह नीच का है, इसलिए फल के लिए अधिक प्रयास चाहिए', own: 'यह अपनी राशि में है, इसलिए सहजता से फल देता है',
    retrograde: 'यह वक्री है, इसलिए ऊर्जा भीतर की ओर रहती है', combust: 'यह अस्त है, सूर्य के तेज से ढका हुआ',
  },
  mangal: {
    name: 'मंगल दोष', absent: 'मंगल लग्न, चंद्र और शुक्र से 1, 2, 4, 7, 8 और 12वें भाव में नहीं है।',
    present: (hits, fromLagna) => `मंगल ${hits.map((h) => `${{ lagna: 'लग्न', moon: 'चंद्र', venus: 'शुक्र' }[h.from]} से ${hiNth(h.house)}`).join(', ')} भाव में है।${fromLagna ? '' : ' यह दोष लग्न से नहीं बनता, जिसे अधिकांश आचार्य सबसे अधिक महत्व देते हैं।'}`,
    exalted: 'मंगल उच्च का है', own: 'मंगल अपनी राशि में है', joined: 'मंगल गुरु के साथ है', aspected: 'मंगल पर गुरु की दृष्टि है',
  },
  kaalSarp: {
    name: 'काल सर्प दोष', types: ['अनंत', 'कुलिक', 'वासुकि', 'शंखपाल', 'पद्म', 'महापद्म', 'तक्षक', 'कर्कोटक', 'शंखचूड़', 'घातक', 'विषधर', 'शेषनाग'],
    present: (type) => `सातों ग्रह राहु-केतु अक्ष के एक ही ओर हैं (${type} प्रकार)।`, absent: 'ग्रह राहु-केतु अक्ष के दोनों ओर हैं।',
  },
  mahapurusha: {
    names: ['रुचक योग', 'भद्र योग', 'हंस योग', 'मालव्य योग', 'शश योग'],
    detail: (g, h, s) => `${H.grahas[g]} ${hiNth(h)} भाव में ${H.signs[s]} राशि में है। यह योग तब बनता है जब यह केंद्र में अपनी या उच्च राशि में हो।`,
  },
  gajakesari: { name: 'गजकेसरी योग', detail: (h) => `गुरु चंद्र से ${hiNth(h)} भाव में है। केंद्र (1, 4, 7, 10) में होने पर यह योग बनता है।` },
  budhaditya: { name: 'बुधादित्य योग', present: (s, c) => `सूर्य और बुध ${H.signs[s]} राशि में साथ हैं${c ? ', पर बुध अस्त है' : ''}।`, absent: 'सूर्य और बुध अलग-अलग राशियों में हैं।' },
  chandraMangal: { name: 'चंद्र-मंगल योग', detail: (h) => `मंगल चंद्र से ${hiNth(h)} भाव में है। युति या आमने-सामने होने पर यह योग बनता है।` },
  kemadruma: {
    name: 'केमद्रुम योग', present: 'चंद्र से दूसरे या बारहवें भाव में सूर्य, राहु और केतु के सिवा कोई ग्रह नहीं है।',
    absent: (near) => `चंद्र अकेला नहीं है। उससे दूसरे या बारहवें भाव में स्थित ग्रह: ${near.map((g) => H.grahas[g]).join(', ')}।`,
  },
  grahan: { name: 'ग्रहण दोष', present: (g) => `राहु या केतु के साथ एक ही राशि में: ${g.map((x) => H.grahas[x]).join(' और ')}।`, absent: 'सूर्य और चंद्र में से कोई भी राहु या केतु के साथ एक राशि में नहीं है।' },
  gandmool: { name: 'गंडमूल नक्षत्र', detail: (n) => `चंद्र ${H.nakshatras[n]} नक्षत्र में है।` },
}

const T = NAMES.te
const teNth = (n: number) => `${n}వ`
const TE_KARAKA: Record<Graha, string> = {
  Sun: 'తేజస్సు, తండ్రి, అధికారం', Moon: 'మనస్సు, తల్లి, మానసిక సుఖం', Mars: 'ధైర్యం, శక్తి, తోబుట్టువులు', Mercury: 'వాక్కు, బుద్ధి, వ్యాపారం', Jupiter: 'జ్ఞానం, సంతానం, అదృష్టం',
  Venus: 'అనుబంధాలు, కళలు, సుఖాలు', Saturn: 'క్రమశిక్షణ, శ్రమ, ఓర్పు', Rahu: 'ఆశయాలు, సంప్రదాయేతర మార్గాలు', Ketu: 'వైరాగ్యం, ఆధ్యాత్మిక దృష్టి',
}
const TE_BHAVA = [
  ['తను', 'తాను, శరీరం, స్వభావం'], ['ధన', 'ధనం, కుటుంబం, వాక్కు'], ['సహజ', 'తోబుట్టువులు, ధైర్యం, ప్రయత్నం'], ['సుఖ', 'ఇల్లు, తల్లి, ఆస్తి'],
  ['పుత్ర', 'సంతానం, విద్య, పుణ్యం'], ['అరి', 'ఆరోగ్యం, రుణాలు, పోటీదారులు'], ['యువతి', 'వివాహం, భాగస్వామ్యం'], ['రంధ్ర', 'ఆయుష్షు, మార్పులు, గూఢ విషయాలు'],
  ['ధర్మ', 'అదృష్టం, విశ్వాసం, గురువులు'], ['కర్మ', 'వృత్తి, గౌరవం'], ['లాభ', 'లాభాలు, స్నేహితులు, ఆకాంక్షలు'], ['వ్యయ', 'ఖర్చులు, ఏకాంతం, మోక్షం'],
] as const
const te: Phrases = {
  karaka: TE_KARAKA, bhava: TE_BHAVA,
  reading: (g, h, states, d) => `${T.grahas[g]} వీటికి కారకుడు: ${TE_KARAKA[g]}. ${teNth(h)} భావంలో (${TE_BHAVA[h - 1]![0]} భావం) ఉండటం వల్ల ప్రభావం వీటిపై ఉంటుంది: ${TE_BHAVA[h - 1]![1]}.` +
    `${states.map((s) => ` ${s}.`).join('')}${d ? ` ఈ రాశి అధిపతి ${T.grahas[d.graha]} ${teNth(d.house)} భావంలో ఉన్నాడు.` : ''}`,
  state: {
    exalted: 'ఉచ్ఛ స్థితిలో ఉన్నందున ఫలితాలు బలంగా ఉంటాయి', debilitated: 'నీచ స్థితిలో ఉన్నందున ఫలితాలకు ఎక్కువ ప్రయత్నం అవసరం', own: 'స్వక్షేత్రంలో ఉన్నందున సహజంగా ఫలితాలు ఇస్తాడు',
    retrograde: 'వక్రగతిలో ఉన్నందున శక్తి అంతర్ముఖంగా ఉంటుంది', combust: 'అస్తంగతుడై సూర్యుని తేజస్సులో మరుగున ఉన్నాడు',
  },
  mangal: {
    name: 'కుజ దోషం', absent: 'లగ్నం, చంద్రుడు, శుక్రుని నుండి 1, 2, 4, 7, 8, 12 భావాలలో కుజుడు లేడు.',
    present: (hits, fromLagna) => `కుజుడు ${hits.map((h) => `${{ lagna: 'లగ్నం', moon: 'చంద్రుని', venus: 'శుక్రుని' }[h.from]} నుండి ${teNth(h.house)}`).join(', ')} భావంలో ఉన్నాడు.${fromLagna ? '' : ' ఈ దోషం లగ్నం నుండి ఏర్పడలేదు; చాలా మంది పండితులు లగ్నానికే ఎక్కువ ప్రాధాన్యం ఇస్తారు.'}`,
    exalted: 'కుజుడు ఉచ్ఛలో ఉన్నాడు', own: 'కుజుడు స్వక్షేత్రంలో ఉన్నాడు', joined: 'కుజుడు గురువుతో కలిసి ఉన్నాడు', aspected: 'కుజునిపై గురు దృష్టి ఉంది',
  },
  kaalSarp: {
    name: 'కాల సర్ప దోషం', types: ['అనంత', 'కుళిక', 'వాసుకి', 'శంఖపాల', 'పద్మ', 'మహాపద్మ', 'తక్షక', 'కర్కోటక', 'శంఖచూడ', 'ఘాతక', 'విషధర', 'శేషనాగ'],
    present: (type) => `ఏడు గ్రహాలు రాహు-కేతు అక్షానికి ఒకే వైపు ఉన్నాయి (${type} రకం).`, absent: 'గ్రహాలు రాహు-కేతు అక్షానికి రెండు వైపులా ఉన్నాయి.',
  },
  mahapurusha: {
    names: ['రుచక యోగం', 'భద్ర యోగం', 'హంస యోగం', 'మాళవ్య యోగం', 'శశ యోగం'],
    detail: (g, h, s) => `${T.grahas[g]} ${teNth(h)} భావంలో ఉన్నాడు; రాశి ${T.signs[s]}. కేంద్రంలో స్వక్షేత్రం లేదా ఉచ్ఛ రాశిలో ఉంటే ఈ యోగం ఏర్పడుతుంది.`,
  },
  gajakesari: { name: 'గజకేసరి యోగం', detail: (h) => `గురువు చంద్రుని నుండి ${teNth(h)} భావంలో ఉన్నాడు. కేంద్రంలో (1, 4, 7, 10) ఉంటే ఈ యోగం ఏర్పడుతుంది.` },
  budhaditya: { name: 'బుధాదిత్య యోగం', present: (s, c) => `సూర్యుడు, బుధుడు ఒకే రాశిలో ఉన్నారు: ${T.signs[s]}${c ? '. కానీ బుధుడు అస్తంగతుడు' : ''}.`, absent: 'సూర్యుడు, బుధుడు వేర్వేరు రాశులలో ఉన్నారు.' },
  chandraMangal: { name: 'చంద్ర-మంగళ యోగం', detail: (h) => `కుజుడు చంద్రుని నుండి ${teNth(h)} భావంలో ఉన్నాడు. కలిసి ఉన్నా, ఎదురెదురుగా ఉన్నా ఈ యోగం ఏర్పడుతుంది.` },
  kemadruma: {
    name: 'కేమద్రుమ యోగం', present: 'చంద్రుని నుండి 2 లేదా 12వ భావంలో సూర్యుడు, రాహువు, కేతువు తప్ప ఏ గ్రహమూ లేదు.',
    absent: (near) => `చంద్రుడు ఒంటరిగా లేడు. 2 లేదా 12వ భావంలో ఉన్న గ్రహాలు: ${near.map((g) => T.grahas[g]).join(', ')}.`,
  },
  grahan: { name: 'గ్రహణ దోషం', present: (g) => `రాహువు లేదా కేతువుతో ఒకే రాశిలో ఉన్నవి: ${g.map((x) => T.grahas[x]).join(', ')}.`, absent: 'సూర్యుడు గానీ చంద్రుడు గానీ రాహు కేతువులతో ఒకే రాశిలో లేరు.' },
  gandmool: { name: 'గండమూల నక్షత్రం', detail: (n) => `చంద్రుని నక్షత్రం: ${T.nakshatras[n]}.` },
}

export const PHRASES: Record<Lang, Phrases> = { en, hi, te }
