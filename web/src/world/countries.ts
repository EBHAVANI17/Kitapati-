/** Every country the world can show: how it builds, its climate and its main language. Names come from the phone itself, in any language. */
export type Style = 'southasia' | 'eastasia' | 'southeast' | 'arab' | 'central' | 'africa' | 'mediterranean' | 'europe' | 'nordic' | 'slavic' | 'latin' | 'america' | 'oceania';
/** h: hot and green, d: dry, t: four seasons, c: cold winters. */
export type Climate = 'h' | 'd' | 't' | 'c';
export interface Country { code: string; lang: string; climate: Climate; style: Style }

const ROWS: Record<Style, string> = {
  southasia: 'IN hi h,PK ur d,BD bn h,LK si h,NP ne t,BT dz c,MV dv h,AF fa d',
  eastasia: 'CN zh t,JP ja t,KR ko t,KP ko t,MN mn c,TW zh-TW h,HK zh-HK h,MO zh-HK h',
  southeast: 'TH th h,VN vi h,LA lo h,KH km h,MM my h,MY ms h,SG en h,ID id h,PH fil h,BN ms h,TL pt h',
  arab: 'SA ar d,AE ar d,QA ar d,KW ar d,BH ar d,OM ar d,YE ar d,IQ ar d,SY ar d,JO ar d,LB ar d,PS ar d,IL he d,IR fa d,EG ar d,LY ar d,TN ar d,DZ ar d,MA ar d,MR ar d,SD ar d,DJ ar d,EH ar d',
  central: 'TR tr t,AZ az t,UZ uz d,KZ kk c,KG ky c,TJ tg c,TM tk d',
  africa: 'NG en h,GH en h,KE sw h,TZ sw h,UG en h,RW rw h,BI rn h,ET am h,ER ti d,SO so d,SS en h,CD fr h,CG fr h,GA fr h,CM fr h,CF fr h,TD fr d,NE fr d,ML fr d,BF fr d,SN fr h,GM en h,GW pt h,GN fr h,SL en h,LR en h,CI fr h,TG fr h,BJ fr h,GQ es h,ST pt h,AO pt h,ZM en h,ZW en h,MW en h,MZ pt h,BW en d,NA en d,ZA en t,LS en t,SZ en h,MG mg h,MU en h,SC en h,KM fr h,CV pt d',
  mediterranean: 'ES es t,PT pt-PT t,IT it t,GR el t,MT mt t,CY el t,VA it t,SM it t,AD ca t,MC fr t,HR hr t,SI sl t,AL sq t,ME sr t',
  europe: 'FR fr t,DE de t,GB en t,IE en t,NL nl t,BE nl t,LU fr t,CH de t,AT de t,LI de t',
  nordic: 'SE sv c,NO nb c,DK da t,FI fi c,IS is c,EE et c,LV lv c,LT lt c,GL kl c',
  slavic: 'RU ru c,UA uk c,BY be c,PL pl t,CZ cs t,SK sk t,HU hu t,RO ro t,MD ro t,BG bg t,RS sr t,BA bs t,MK mk t,XK sq t,GE ka t,AM hy t',
  latin: 'MX es d,GT es h,HN es h,SV es h,NI es h,CR es h,PA es h,CO es h,VE es h,EC es h,PE es h,BO es t,PY es h,UY es t,AR es t,CL es t,BR pt-BR h,CU es h,DO es h,PR es h,HT fr h,JM en h,TT en h,BB en h,BS en h,BZ en h,GY en h,SR nl h,AG en h,DM en h,GD en h,KN en h,LC en h,VC en h',
  america: 'US en t,CA en c',
  oceania: 'AU en d,NZ en t,PG en h,FJ en h,SB en h,VU en h,WS sm h,TO to h,KI en h,TV en h,NR en h,PW en h,FM en h,MH en h',
};
export const COUNTRIES: readonly Country[] = (Object.entries(ROWS) as [Style, string][]).flatMap(([style, rows]) => rows.split(',').map(r => { const [code, lang, climate] = r.split(' ') as [string, string, Climate]; return { code, lang, climate, style }; }));
const byCode = new Map(COUNTRIES.map(c => [c.code, c]));
export const country = (code: string) => byCode.get(code);
const SOUTH = new Set('AR AU BO BR BW CL FJ LS MG MZ NA NZ PE PY SZ UY ZA ZM ZW'.split(' '));
/** Snow lies in cold countries in their own winter. */
export const snowy = (c: Country, date: Date) => { const m = (date.getMonth() + (SOUTH.has(c.code) ? 6 : 0)) % 12; return c.climate === 'c' && (m === 11 || m < 3); };

/** Languages offered for talking, by their own names. */
export const LANGUAGES = [...new Set(['en', 'hi', 'te', 'ta', 'kn', 'ml', 'bn', 'mr', 'gu', 'pa', 'or', 'as', 'ur', ...COUNTRIES.map(c => c.lang), 'zu', 'xh', 'af', 'yo', 'ig', 'ha', 'cy', 'ga', 'eu', 'gl', 'jv', 'su', 'mi', 'ht', 'qu', 'gn'])];
const cache = new Map<string, Intl.DisplayNames>();
const names = (lang: string, type: 'region' | 'language') => { const k = type + lang; let d = cache.get(k); if (!d) { try { d = new Intl.DisplayNames([lang, 'en'], { type }); } catch { d = new Intl.DisplayNames(['en'], { type }); } cache.set(k, d); } return d; };
export const countryName = (code: string, lang: string) => names(lang, 'region').of(code) ?? code;
export const languageName = (tag: string, lang = tag) => { const n = names(lang, 'language').of(tag) ?? tag; return n.charAt(0).toLocaleUpperCase(lang) + n.slice(1); };
export const flag = (code: string) => String.fromCodePoint(...[...code].map(c => 0x1f1a5 + c.charCodeAt(0)));
