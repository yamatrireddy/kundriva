import type { CalendarId, Lang } from '../i18n/names'

/** The moment of the day at which the tithi has to be running. */
export type Moment = 'sunrise' | 'forenoon' | 'noon' | 'afternoon' | 'dusk' | 'midnight'
type Labels = Record<Lang, string>
interface Base { id: string; name: Labels; in: readonly CalendarId[] }
/** `month` counts amanta months from Chaitra, and `tithi` runs from 0 to 29. */
export interface TithiFestival extends Base { month: number; tithi: number; at: Moment }
export interface DateFestival extends Base { date: string }

const l = (en: string, hi: string, te: string): Labels => ({ en, hi, te })
const both = ['hindu', 'telugu'] as const
const t = (id: string, month: number, tithi: number, at: Moment, name: Labels, where: readonly CalendarId[] = both): TithiFestival => ({ id, month, tithi, at, name, in: where })

/** Widely kept days that depend on one tithi. Local customs can move them by a day. */
export const TITHI_FESTIVALS: readonly TithiFestival[] = [
  t('newYear', 0, 0, 'sunrise', l('Hindu New Year, Navratri begins', 'नव संवत्सर, चैत्र नवरात्रि', 'ఉగాది'), ['hindu']),
  t('ugadi', 0, 0, 'sunrise', l('Ugadi', 'उगादि', 'ఉగాది'), ['telugu']),
  t('ramNavami', 0, 8, 'noon', l('Rama Navami', 'राम नवमी', 'శ్రీరామ నవమి')),
  t('hanuman', 0, 14, 'sunrise', l('Hanuman Jayanti', 'हनुमान जयंती', 'హనుమాన్ విజయోత్సవం')),
  t('akshaya', 1, 2, 'noon', l('Akshaya Tritiya', 'अक्षय तृतीया', 'అక్షయ తృతీయ')),
  t('ashadhiEkadashi', 3, 10, 'sunrise', l('Devshayani Ekadashi', 'देवशयनी एकादशी', 'తొలి ఏకాదశి'), ['hindu']),
  t('toliEkadashi', 3, 10, 'sunrise', l('Toli Ekadashi', 'देवशयनी एकादशी', 'తొలి ఏకాదశి'), ['telugu']),
  t('guruPurnima', 3, 14, 'sunrise', l('Guru Purnima', 'गुरु पूर्णिमा', 'గురు పౌర్ణమి')),
  t('nagPanchami', 4, 4, 'sunrise', l('Naga Panchami', 'नाग पंचमी', 'నాగ పంచమి')),
  t('rakhi', 4, 14, 'sunrise', l('Raksha Bandhan', 'रक्षाबंधन', 'రాఖీ పౌర్ణమి')),
  t('janmashtami', 4, 22, 'sunrise', l('Krishna Janmashtami', 'कृष्ण जन्माष्टमी', 'కృష్ణాష్టమి')),
  t('ganesh', 5, 3, 'noon', l('Ganesh Chaturthi', 'गणेश चतुर्थी', 'వినాయక చవితి')),
  t('navratri', 6, 0, 'sunrise', l('Navratri begins', 'शारदीय नवरात्रि आरंभ', 'శరన్నవరాత్రులు ప్రారంభం')),
  t('dussehra', 6, 9, 'afternoon', l('Dussehra', 'दशहरा', 'విజయదశమి (దసరా)')),
  t('karwaChauth', 6, 18, 'dusk', l('Karwa Chauth', 'करवा चौथ', 'కర్వా చౌత్'), ['hindu']),
  t('dhanteras', 6, 27, 'dusk', l('Dhanteras', 'धनतेरस', 'ధన త్రయోదశి')),
  t('diwali', 6, 29, 'dusk', l('Diwali', 'दीपावली', 'దీపావళి')),
  t('nagulaChavithi', 7, 3, 'noon', l('Nagula Chavithi', 'नागुला चविति', 'నాగుల చవితి'), ['telugu']),
  t('chhath', 7, 5, 'dusk', l('Chhath Puja', 'छठ पूजा', 'ఛఠ్ పూజ'), ['hindu']),
  t('kartikPurnima', 7, 14, 'sunrise', l('Kartika Purnima', 'कार्तिक पूर्णिमा', 'కార్తీక పౌర్ణమి')),
  t('vasant', 10, 4, 'forenoon', l('Vasant Panchami', 'वसंत पंचमी', 'వసంత పంచమి')),
  t('rathaSaptami', 10, 6, 'sunrise', l('Ratha Saptami', 'रथ सप्तमी', 'రథ సప్తమి')),
  t('shivaratri', 10, 28, 'midnight', l('Maha Shivaratri', 'महाशिवरात्रि', 'మహా శివరాత్రి')),
]

/** Days with a rule of their own, worked out in `index.ts`. */
export const OTHER_FESTIVALS = {
  holi: { id: 'holi', name: l('Holi', 'होली', 'హోలీ'), in: both },
  varalakshmi: { id: 'varalakshmi', name: l('Varalakshmi Vratam', 'वरलक्ष्मी व्रत', 'వరలక్ష్మీ వ్రతం'), in: ['telugu'] },
  bhogi: { id: 'bhogi', name: l('Bhogi', 'भोगी', 'భోగి'), in: ['telugu'] },
  lohri: { id: 'lohri', name: l('Lohri', 'लोहड़ी', 'లోహ్రి'), in: ['hindu'] },
  sankranti: { id: 'sankranti', name: l('Makar Sankranti', 'मकर संक्रांति', 'మకర సంక్రాంతి'), in: both },
  kanuma: { id: 'kanuma', name: l('Kanuma', 'कनुमा', 'కనుమ'), in: ['telugu'] },
} as const satisfies Record<string, Base>

const d = (id: string, date: string, name: Labels): DateFestival => ({ id, date, name, in: ['national'] })
/** National days with a fixed civil date. The Saka new year is added in `index.ts`. */
export const NATIONAL_DAYS: readonly DateFestival[] = [
  d('republic', '01-26', l('Republic Day', 'गणतंत्र दिवस', 'గణతంత్ర దినోత్సవం')),
  d('independence', '08-15', l('Independence Day', 'स्वतंत्रता दिवस', 'స్వాతంత్ర్య దినోత్సవం')),
  d('gandhi', '10-02', l('Gandhi Jayanti', 'गांधी जयंती', 'గాంధీ జయంతి')),
]
export const SAKA_NEW_YEAR = l('Saka New Year', 'शक नववर्ष', 'శక నూతన సంవత్సరం')
