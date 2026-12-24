import type { VargaNumber } from '../vedic/vargas'
import { VARGAS } from '../vedic/vargas'
import type { SadeSatiPhase } from '../vedic/analysis'
import type { Dignity } from '../vedic/kundali'
import type { Lang } from './names'

/** Headings and field names of the Kundali, its PDF report and the Panchang: English, Hindi, Telugu. */
const TABLE = {
  kundali: ['Kundali', 'कुंडली', 'జాతక చక్రం'],
  reportTitle: ['Vedic Kundali', 'वैदिक कुंडली', 'వైదిక జాతకం'],
  planetsAndBhavas: ['Planets and bhavas', 'ग्रह और भाव', 'గ్రహాలు, భావాలు'],
  divisional: ['Divisional charts', 'वर्ग कुंडलियाँ', 'వర్గ చక్రాలు'],
  divisionalOne: ['Divisional chart', 'वर्ग कुंडली', 'వర్గ చక్రం'],
  analysis: ['Analysis', 'विश्लेषण', 'విశ్లేషణ'],
  sadeSati: ['Sade Sati', 'साढ़ेसाती', 'ఏలినాటి శని'],
  simpleWords: ['In simple words', 'सरल शब्दों में', 'సులభమైన మాటల్లో'],
  risingSign: ['Rising sign (Lagna)', 'लग्न राशि', 'లగ్న రాశి'],
  sunSign: ['Sun sign (Surya)', 'सूर्य राशि', 'సూర్య రాశి'],
  moonSignCard: ['Moon sign (Chandra)', 'चंद्र राशि', 'చంద్ర రాశి'],
  star: ['star', 'नक्षत्र', 'నక్షత్రం'],
  birthStar: ['birth star', 'जन्म नक्षत्र', 'జన్మ నక్షత్రం'],
  rashiChart: ['Rashi chart (D1)', 'राशि कुंडली (D1)', 'రాశి చక్రం (D1)'],
  birthDetails: ['Birth details', 'जन्म विवरण', 'జన్మ వివరాలు'],
  birthPanchang: ['Birth Panchang', 'जन्म पंचांग', 'జన్మ పంచాంగం'],
  lagna: ['Lagna', 'लग्न', 'లగ్నం'],
  lagnaNakshatra: ['Lagna nakshatra', 'लग्न नक्षत्र', 'లగ్న నక్షత్రం'],
  moonSign: ['Moon sign', 'चंद्र राशि', 'చంద్ర రాశి'],
  birthNakshatra: ['Birth nakshatra', 'जन्म नक्षत्र', 'జన్మ నక్షత్రం'],
  tithi: ['Tithi', 'तिथि', 'తిథి'],
  nakshatra: ['Nakshatra', 'नक्षत्र', 'నక్షత్రం'],
  yoga: ['Yoga', 'योग', 'యోగం'],
  karana: ['Karana', 'करण', 'కరణం'],
  vara: ['Vara', 'वार', 'వారం'],
  month: ['Month', 'मास', 'మాసం'],
  paksha: ['Paksha', 'पक्ष', 'పక్షం'],
  vikram: ['Vikram Samvat', 'विक्रम संवत', 'విక్రమ సంవత్'],
  shaka: ['Shaka Samvat', 'शक संवत', 'శాలివాహన శకం'],
  samvatsara: ['Samvatsara (southern)', 'संवत्सर (दक्षिण)', 'సంవత్సరం'],
  ritu: ['Ritu', 'ऋतु', 'ఋతువు'],
  ayana: ['Ayana', 'अयन', 'అయనం'],
  national: ['Indian national calendar', 'भारतीय राष्ट्रीय पंचांग', 'భారత జాతీయ పంచాంగం'],
  born: ['Born', 'जन्म', 'జననం'],
  place: ['Place', 'स्थान', 'ప్రదేశం'],
  utc: ['UTC time', 'UTC समय', 'UTC సమయం'],
  ayanamsa: ['Ayanamsa', 'अयनांश', 'అయనాంశ'],
  node: ['Lunar node', 'राहु-केतु', 'రాహు-కేతు'],
  mean: ['Mean', 'मध्यम', 'మధ్యమ'],
  true: ['True', 'स्पष्ट', 'స్పష్ట'],
  positions: ['Graha positions', 'ग्रह स्थिति', 'గ్రహ స్థితులు'],
  graha: ['Graha', 'ग्रह', 'గ్రహం'],
  rashi: ['Rashi', 'राशि', 'రాశి'],
  degree: ['Degree', 'अंश', 'డిగ్రీ'],
  house: ['House', 'भाव', 'భావం'],
  pada: ['Pada', 'चरण', 'పాదం'],
  lord: ['Lord', 'स्वामी', 'అధిపతి'],
  state: ['State', 'अवस्था', 'స్థితి'],
  bhavas: ['Bhavas', 'भाव', 'భావాలు'],
  bhava: ['Bhava', 'भाव', 'భావం'],
  concerns: ['Concerns', 'विषय', 'విషయాలు'],
  midpoint: ['Sripati midpoint', 'श्रीपति भाव मध्य', 'శ్రీపతి భావ మధ్యం'],
  occupants: ['Occupants', 'स्थित ग्रह', 'ఉన్న గ్రహాలు'],
  empty: ['Empty', 'रिक्त', 'ఖాళీ'],
  bhavaNote: [
    'Occupants use whole-sign houses. Sripati midpoints are shown for reference.', 'स्थित ग्रह पूर्ण राशि भाव के अनुसार हैं। श्रीपति भाव मध्य केवल संदर्भ के लिए है।',
    'గ్రహాల స్థానం పూర్ణ రాశి భావాల ప్రకారం ఉంది. శ్రీపతి భావ మధ్యం కేవలం సూచన కోసం.',
  ],
  doshas: ['Doshas', 'दोष', 'దోషాలు'],
  yogas: ['Yogas', 'योग', 'యోగాలు'],
  present: ['Present', 'है', 'ఉంది'],
  notPresent: ['Not present', 'नहीं है', 'లేదు'],
  mitigating: ['a traditional mitigating factor', 'परंपरा में दोष कम करने वाला कारण', 'సంప్రదాయం ప్రకారం దోషాన్ని తగ్గించే అంశం'],
  byPlanet: ['Planet by planet', 'प्रत्येक ग्रह का फल', 'ఒక్కొక్క గ్రహ ఫలం'],
  saturnOverMoon: ['Saturn over the natal Moon', 'जन्म के चंद्र पर शनि', 'జన్మ చంద్రునిపై శని'],
  phase: ['Phase', 'चरण', 'దశ'],
  from: ['From', 'से', 'నుండి'],
  to: ['To', 'तक', 'వరకు'],
  now: ['Now', 'अभी', 'ఇప్పుడు'],
  sadeSatiNote: [
    'A phase can appear more than once when Saturn turns retrograde and crosses back.', 'शनि के वक्री होकर लौटने पर कोई चरण एक से अधिक बार आ सकता है।',
    'శని వక్రించి తిరిగి వచ్చినప్పుడు ఒక దశ ఒకటి కంటే ఎక్కువ సార్లు రావచ్చు.',
  ],
  noSadeSati: ['No Sade Sati phase falls in the calculated period.', 'गणना की अवधि में साढ़ेसाती नहीं आती।', 'లెక్కించిన కాలంలో ఏలినాటి శని లేదు.'],
  dasha: ['Vimshottari Dasha', 'विंशोत्तरी दशा', 'వింశోత్తరి దశ'],
  mahadasha: ['Mahadasha', 'महादशा', 'మహాదశ'],
  status: ['Status', 'स्थिति', 'స్థితి'],
  detail: ['Detail', 'विवरण', 'వివరం'],
  sunrise: ['Sunrise', 'सूर्योदय', 'సూర్యోదయం'],
  sunset: ['Sunset', 'सूर्यास्त', 'సూర్యాస్తమయం'],
  moonrise: ['Moonrise', 'चंद्रोदय', 'చంద్రోదయం'],
  moonset: ['Moonset', 'चंद्रास्त', 'చంద్రాస్తమయం'],
  sunIn: ['Sun in', 'सूर्य राशि', 'సూర్య రాశి'],
  moonIn: ['Moon in', 'चंद्र राशि', 'చంద్ర రాశి'],
  sunAndMoon: ['Sun and Moon', 'सूर्य और चंद्र', 'సూర్య చంద్రులు'],
  calendar: ['Calendar', 'पंचांग', 'పంచాంగం'],
  festivals: ['Festivals', 'पर्व', 'పండుగలు'],
  good: ['Favourable periods', 'शुभ मुहूर्त', 'శుభ సమయాలు'],
  avoid: ['Periods to avoid', 'अशुभ समय', 'అశుభ సమయాలు'],
  brahma: ['Brahma Muhurta', 'ब्रह्म मुहूर्त', 'బ్రహ్మ ముహూర్తం'],
  abhijit: ['Abhijit Muhurta', 'अभिजित मुहूर्त', 'అభిజిత్ ముహూర్తం'],
  rahuKaal: ['Rahu Kaal', 'राहु काल', 'రాహు కాలం'],
  yamaganda: ['Yamaganda', 'यमगंड', 'యమగండం'],
  gulika: ['Gulika', 'गुलिक काल', 'గుళిక కాలం'],
  noRise: ['None before next sunrise', 'अगले सूर्योदय तक नहीं', 'తదుపరి సూర్యోదయం వరకు లేదు'],
  reportNote: [
    'Produced on this computer by Kundriva. Astrology is a traditional belief system. This report is for reflection and is not medical, legal or financial advice.',
    'यह रिपोर्ट इसी कंप्यूटर पर Kundriva द्वारा बनाई गई है। ज्योतिष एक पारंपरिक मान्यता है। यह रिपोर्ट चिंतन के लिए है और चिकित्सा, कानूनी या वित्तीय सलाह नहीं है।',
    'ఈ నివేదిక ఈ కంప్యూటర్‌లోనే Kundriva తయారు చేసింది. జ్యోతిషం ఒక సంప్రదాయ విశ్వాసం. ఈ నివేదిక ఆలోచన కోసం మాత్రమే; ఇది వైద్య, న్యాయ లేదా ఆర్థిక సలహా కాదు.',
  ],
} as const satisfies Record<string, readonly [string, string, string]>

export type LabelKey = keyof typeof TABLE
const column: Record<Lang, 0 | 1 | 2> = { en: 0, hi: 1, te: 2 }
export const label = (lang: Lang, key: LabelKey): string => TABLE[key][column[lang]]
/** `label` for one language. */
export const labels = (lang: Lang) => (key: LabelKey) => label(lang, key)

const DIGNITY: Record<Lang, Record<Exclude<Dignity, null>, string>> = {
  en: { exalted: 'exalted', debilitated: 'debilitated', moolatrikona: 'moolatrikona', own: 'own' },
  hi: { exalted: 'उच्च', debilitated: 'नीच', moolatrikona: 'मूलत्रिकोण', own: 'स्वराशि' },
  te: { exalted: 'ఉచ్ఛ', debilitated: 'నీచ', moolatrikona: 'మూలత్రికోణం', own: 'స్వక్షేత్రం' },
}
export const dignityName = (lang: Lang, d: Exclude<Dignity, null>) => DIGNITY[lang][d]
export const retrogradeName = (lang: Lang) => ({ en: 'retrograde', hi: 'वक्री', te: 'వక్రం' })[lang]
export const combustName = (lang: Lang) => ({ en: 'combust', hi: 'अस्त', te: 'అస్తంగతం' })[lang]

const PHASES: Record<SadeSatiPhase['phase'], readonly [string, string, string]> = {
  'Rising (12th from Moon)': ['Rising (12th from Moon)', 'प्रथम चरण (चंद्र से बारहवाँ)', 'మొదటి దశ (చంద్రుని నుండి 12వ రాశి)'],
  'Peak (over the Moon)': ['Peak (over the Moon)', 'द्वितीय चरण (चंद्र पर)', 'రెండవ దశ (చంద్రునిపై)'],
  'Setting (2nd from Moon)': ['Setting (2nd from Moon)', 'तृतीय चरण (चंद्र से दूसरा)', 'మూడవ దశ (చంద్రుని నుండి 2వ రాశి)'],
}
export const phaseName = (lang: Lang, p: SadeSatiPhase['phase']) => PHASES[p][column[lang]]

const VARGA_NAMES: Record<'hi' | 'te', Record<VargaNumber, readonly [string, string]>> = {
  hi: {
    1: ['राशि', 'संपूर्ण जीवन'], 2: ['होरा', 'धन'], 3: ['द्रेष्काण', 'भाई-बहन'], 4: ['चतुर्थांश', 'संपत्ति'], 7: ['सप्तांश', 'संतान'], 9: ['नवांश', 'विवाह और धर्म'], 10: ['दशांश', 'आजीविका'], 12: ['द्वादशांश', 'माता-पिता'],
    16: ['षोडशांश', 'वाहन और सुख'], 20: ['विंशांश', 'साधना'], 24: ['चतुर्विंशांश', 'शिक्षा'], 27: ['सप्तविंशांश', 'बल'], 30: ['त्रिंशांश', 'कष्ट'], 40: ['खवेदांश', 'मातृ पक्ष'], 45: ['अक्षवेदांश', 'पितृ पक्ष'], 60: ['षष्ट्यंश', 'पूर्व कर्म'],
  },
  te: {
    1: ['రాశి', 'మొత్తం జీవితం'], 2: ['హోర', 'ధనం'], 3: ['ద్రేక్కాణం', 'తోబుట్టువులు'], 4: ['చతుర్థాంశ', 'ఆస్తి'], 7: ['సప్తాంశ', 'సంతానం'], 9: ['నవాంశ', 'వివాహం, ధర్మం'], 10: ['దశాంశ', 'వృత్తి'], 12: ['ద్వాదశాంశ', 'తల్లిదండ్రులు'],
    16: ['షోడశాంశ', 'వాహనాలు, సుఖాలు'], 20: ['వింశాంశ', 'సాధన'], 24: ['చతుర్వింశాంశ', 'విద్య'], 27: ['సప్తవింశాంశ', 'బలం'], 30: ['త్రింశాంశ', 'కష్టాలు'], 40: ['ఖవేదాంశ', 'మాతృ వంశం'], 45: ['అక్షవేదాంశ', 'పితృ వంశం'], 60: ['షష్ట్యంశ', 'పూర్వ కర్మ'],
  },
}
export function vargaName(lang: Lang, d: VargaNumber): { name: string; topic: string } {
  if (lang === 'en') return VARGAS.find((v) => v.d === d)!
  const [name, topic] = VARGA_NAMES[lang][d]
  return { name, topic }
}
