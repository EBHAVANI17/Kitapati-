import { PLACE_KINDS, type Action } from '@mitti/shared';
import { COUNTRIES, countryName, LANGUAGES, languageName } from './countries';

/** What the friend says without a server. Order: see SAY. */
const SAY = ['hello', 'ok', 'unsure', 'unsafe', 'talk', 'listening', 'village', 'town', 'city', 'country', 'language', 'explore'] as const;
type Say = typeof SAY[number];
/** What the friend understands without a server. Word beginnings, so that endings do not matter. Order: see HEAR. */
const HEAR = ['village', 'town', 'city', 'morning', 'afternoon', 'evening', 'night', 'clear', 'rain', 'snow', 'dance', 'jump', 'sit', 'wave', 'run', 'stop', 'car', 'cycle', 'motorbike', 'auto', 'train', 'plane', 'rocket', 'robot', 'ball', 'cake', 'tree', 'flower', 'castle', 'fireworks', 'remove', 'unsafe'] as const;

const L: Record<string, [string, string]> = {
  en: ["Hello! I'm Mitti. Where shall we go today?|Here we go!|I didn't understand that. Try: take me to Japan.|That isn't safe for us. If something worries you, tell a grown-up you trust.|Talk|I'm listening|Village|Town|City|Country|Language|Explore the world",
    'village/farm|town|city/skyscraper|morning/sunrise|afternoon/noon|evening/sunset|night|sun/clear sky|rain|snow|danc|jump|sit|hello/hi/wave|run|stop|car/taxi|bicycle/cycle|motorbike/motorcycle/bike/bullet|auto/rickshaw/tuk|train|plane/airplane/aeroplane|rocket|robot|ball|cake|tree|flower|castle|firework|remove/clean/clear|kill/gun/knife/blood/naked/drug/suicide/bomb/die/sex/porn/hurt myself/weapon/alcohol/cigarette'],
  hi: ['नमस्ते! मैं मिट्टी हूँ। आज कहाँ चलें?|चलो चलते हैं!|मैं समझ नहीं पाई। कहो: मुझे जापान ले चलो।|यह हमारे लिए सुरक्षित नहीं है। कोई परेशानी हो तो किसी भरोसेमंद बड़े को बताओ।|बोलो|मैं सुन रही हूँ|गाँव|कस्बा|शहर|देश|भाषा|दुनिया घूमो',
    'गाँव/गांव|कस्ब|शहर/सिटी|सुबह|दोपहर|शाम|रात|धूप/सूरज|बारिश|बर्फ|नाच/डांस|कूद|बैठ|नमस्ते/हेलो/हाय|दौड़/भाग|रुक|कार/गाड़ी|साइकिल/साईकिल|बाइक/मोटरसाइकिल/बुलेट|ऑटो/रिक्शा|ट्रेन/रेल|हवाई जहाज/विमान/प्लेन|रॉकेट|रोबोट|गेंद/बॉल|केक|पेड़|फूल|किला/महल|आतिशबाज/पटाखे|हटा/साफ|मार डाल/बंदूक/चाकू/खून/नंगा/नशा/बम/आत्महत्या/मरना चाह/शराब/सिगरेट'],
  te: ['నమస్తే! నేను మిట్టిని. ఈరోజు ఎక్కడికి వెళ్దాం?|పద వెళ్దాం!|నాకు అర్థం కాలేదు. ఇలా చెప్పు: నన్ను జపాన్ తీసుకెళ్ళు.|అది మనకు క్షేమం కాదు. ఏదైనా భయంగా ఉంటే నమ్మకమైన పెద్దవాళ్ళకు చెప్పు.|మాట్లాడు|వింటున్నాను|ఊరు|పట్టణం|నగరం|దేశం|భాష|ప్రపంచం చూద్దాం',
    'ఊరు/ఊరి/పల్లె/గ్రామ|పట్టణ/టౌన్|నగర/సిటీ|ఉదయ/పొద్దున|మధ్యాహ్న|సాయంత్ర|రాత్రి|ఎండ/సూర్య|వర్ష/వాన|మంచు|డాన్స్/నాట్య|దూకు/గెంతు|కూర్చ|నమస్తే/హలో/హాయ్|పరుగె/పరిగె|ఆగు|కారు/కార్|సైకిల్/సైకిలు|బైక్/మోటార్/బుల్లెట్|ఆటో/రిక్షా|రైలు/ట్రైన్|విమాన|రాకెట్|రోబో|బంతి/బాల్|కేక్|చెట్టు|పువ్వు/పూలు|కోట|బాణసంచా/టపాసు|తీసెయ్/తొలగిం|చంపు/తుపాకి/కత్తి/రక్త/నగ్న/బాంబు/ఆత్మహత్య/చనిపోవాల/మత్తు'],
  ta: ['வணக்கம்! நான் மிட்டி. இன்று எங்கே போகலாம்?|வா போகலாம்!|எனக்குப் புரியவில்லை. இப்படிச் சொல்: என்னை ஜப்பானுக்கு அழைத்துப் போ.|அது நமக்குப் பாதுகாப்பானது இல்லை. ஏதாவது கவலை என்றால் நம்பிக்கையான பெரியவரிடம் சொல்.|பேசு|கேட்கிறேன்|கிராமம்|ஊர்|நகரம்|நாடு|மொழி|உலகம் சுற்றலாம்',
    'கிராம|ஊர்/ஊரு/டவுன்|நகர/சிட்டி|காலை|மதிய|மாலை|இரவு|வெயில்/சூரிய|மழை|பனி|நடன/ஆடு/ஆடலா|குதி|உட்கார்|வணக்கம்/ஹலோ|ஓடு|நில்/நிறுத்து|கார்|சைக்கிள்/மிதிவண்டி|பைக்/மோட்டார்/புல்லட்|ஆட்டோ/ரிக்ஷா|ரயில்|விமான|ராக்கெட்|ரோபோ|பந்து|கேக்|மரம்/மரத்/மரங்|பூ|கோட்டை|பட்டாசு/வாணவேடிக்கை|நீக்கு/அகற்று|கொல்/துப்பாக்கி/கத்தி/இரத்த/ரத்த/நிர்வாண/வெடிகுண்டு/தற்கொலை/சாக வேண்டும்/போதை'],
  kn: ['ನಮಸ್ಕಾರ! ನಾನು ಮಿಟ್ಟಿ. ಇವತ್ತು ಎಲ್ಲಿಗೆ ಹೋಗೋಣ?|ಬಾ ಹೋಗೋಣ!|ನನಗೆ ಅರ್ಥವಾಗಲಿಲ್ಲ. ಹೀಗೆ ಹೇಳು: ನನ್ನನ್ನು ಜಪಾನ್‌ಗೆ ಕರೆದುಕೊಂಡು ಹೋಗು.|ಅದು ನಮಗೆ ಸುರಕ್ಷಿತವಲ್ಲ. ಏನಾದರೂ ಭಯವಾದರೆ ನಂಬಿಕೆಯ ದೊಡ್ಡವರಿಗೆ ಹೇಳು.|ಮಾತಾಡು|ಕೇಳುತ್ತಿದ್ದೇನೆ|ಹಳ್ಳಿ|ಪಟ್ಟಣ|ನಗರ|ದೇಶ|ಭಾಷೆ|ಜಗತ್ತು ಸುತ್ತೋಣ',
    'ಹಳ್ಳಿ/ಗ್ರಾಮ|ಪಟ್ಟಣ|ನಗರ/ಸಿಟಿ|ಬೆಳಿಗ್ಗೆ/ಬೆಳಗ್ಗೆ|ಮಧ್ಯಾಹ್ನ|ಸಂಜೆ|ರಾತ್ರಿ|ಬಿಸಿಲು/ಸೂರ್ಯ|ಮಳೆ|ಹಿಮ|ಡ್ಯಾನ್ಸ್/ಕುಣಿ|ಜಿಗಿ/ಹಾರು|ಕುಳಿತು/ಕೂತು/ಕೂರು|ನಮಸ್ಕಾರ/ಹಲೋ|ಓಡು|ನಿಲ್ಲು|ಕಾರು/ಕಾರ್|ಸೈಕಲ್|ಬೈಕ್/ಮೋಟಾರ್/ಬುಲೆಟ್|ಆಟೋ/ರಿಕ್ಷಾ|ರೈಲು|ವಿಮಾನ|ರಾಕೆಟ್|ರೋಬೋ|ಚೆಂಡು|ಕೇಕ್|ಮರ|ಹೂ|ಕೋಟೆ|ಪಟಾಕಿ|ತೆಗೆ|ಕೊಲ್ಲು/ಬಂದೂಕು/ಚಾಕು/ರಕ್ತ/ಬೆತ್ತಲೆ/ಬಾಂಬ್/ಆತ್ಮಹತ್ಯೆ/ಸಾಯಬೇಕು/ಮಾದಕ'],
  ml: ['നമസ്കാരം! ഞാൻ മിട്ടി. ഇന്ന് എവിടെ പോകാം?|വാ, പോകാം!|എനിക്ക് മനസ്സിലായില്ല. ഇങ്ങനെ പറയൂ: എന്നെ ജപ്പാനിലേക്ക് കൊണ്ടുപോകൂ.|അത് നമുക്ക് സുരക്ഷിതമല്ല. എന്തെങ്കിലും പേടിയുണ്ടെങ്കിൽ വിശ്വാസമുള്ള മുതിർന്നവരോട് പറയൂ.|സംസാരിക്കൂ|ഞാൻ കേൾക്കുന്നു|ഗ്രാമം|പട്ടണം|നഗരം|രാജ്യം|ഭാഷ|ലോകം ചുറ്റാം',
    'ഗ്രാമ|പട്ടണ|നഗര/സിറ്റി|രാവിലെ|ഉച്ച|വൈകുന്നേര|രാത്രി|വെയിൽ/സൂര്യ|മഴ|മഞ്ഞ്|നൃത്ത/ഡാൻസ്|ചാടു/ചാടാ|ഇരിക്ക|നമസ്കാരം/ഹലോ|ഓടു/ഓടാ|നിർത്ത/നിൽക്ക|കാർ|സൈക്കിൾ/സൈക്കിള|ബൈക്ക്/മോട്ടോർ/ബുള്ളറ്റ്|ഓട്ടോ/റിക്ഷ|ട്രെയിൻ/തീവണ്ടി|വിമാന|റോക്കറ്റ്|റോബോ|പന്ത്|കേക്ക്|മരം/മരങ്ങ|പൂവ്/പൂക്കൾ|കോട്ട|പടക്ക/വെടിക്കെട്ട്|മാറ്റൂ/നീക്ക|കൊല്ല/തോക്ക്/കത്തി/രക്ത/നഗ്ന/ബോംബ്/ആത്മഹത്യ/മരിക്കണം/മയക്കുമരുന്ന്'],
  bn: ['নমস্কার! আমি মিট্টি। আজ কোথায় যাব?|চলো যাই!|আমি বুঝতে পারিনি। বলো: আমাকে জাপানে নিয়ে চলো।|এটা আমাদের জন্য নিরাপদ নয়। কিছু নিয়ে ভয় লাগলে বিশ্বাসের কোনো বড়কে বলো।|কথা বলো|শুনছি|গ্রাম|মফস্বল|শহর|দেশ|ভাষা|পৃথিবী ঘুরি',
    'গ্রাম/গাঁ|মফস্বল|শহর/সিটি|সকাল|দুপুর|সন্ধ্যা/বিকেল|রাত|রোদ/সূর্য|বৃষ্টি|বরফ/তুষার|নাচ|লাফ|বসো/বসি|নমস্কার/হ্যালো|দৌড়|থামো|গাড়ি|সাইকেল|বাইক/মোটরসাইকেল/বুলেট|অটো/রিকশা|ট্রেন/রেল|বিমান/প্লেন|রকেট|রোবট|বল আন/বল দাও|কেক|গাছ|ফুল|দুর্গ/প্রাসাদ|আতশবাজি/বাজি|সরাও|মেরে ফেল/বন্দুক/ছুরি/রক্ত/নগ্ন/বোমা/আত্মহত্যা/মরতে চাই/নেশা'],
  mr: ['नमस्कार! मी मिट्टी. आज कुठे जाऊया?|चल जाऊया!|मला समजलं नाही. असं म्हण: मला जपानला ने.|ते आपल्यासाठी सुरक्षित नाही. काही भीती वाटली तर विश्वासातल्या मोठ्यांना सांग.|बोल|मी ऐकतेय|गाव|नगर|शहर|देश|भाषा|जग फिरूया',
    'गाव|नगर/टाउन|शहर/सिटी|सकाळ|दुपार|संध्याकाळ|रात्र|ऊन/सूर्य|पाऊस|बर्फ|नाच|उडी|बस ना/बसू/खाली बस|नमस्कार/हॅलो|धाव/पळ|थांब|कार/गाडी|सायकल|बाइक/बाईक/मोटरसायकल/बुलेट|ऑटो/रिक्षा|ट्रेन/रेल्वे|विमान|रॉकेट|रोबोट|चेंडू/बॉल|केक|झाड|फूल/फुल|किल्ल|फटाके/आतषबाजी|काढून/साफ|मारून टाक/बंदूक/चाकू/रक्त/नग्न/बॉम्ब/आत्महत्या/मरायचं/दारू'],
  ur: ['سلام! میں مٹی ہوں۔ آج کہاں چلیں؟|چلو چلتے ہیں!|میں سمجھ نہیں سکی۔ کہو: مجھے جاپان لے چلو۔|یہ ہمارے لیے محفوظ نہیں۔ کوئی پریشانی ہو تو کسی بھروسے والے بڑے کو بتاؤ۔|بولو|میں سن رہی ہوں|گاؤں|قصبہ|شہر|ملک|زبان|دنیا گھومو',
    'گاؤں|قصب|شہر|صبح|دوپہر|شام|رات|دھوپ/سورج|بارش|برف|ناچ|کود|بیٹھ|سلام/ہیلو|دوڑ|رک|کار/گاڑی|سائیکل|بائیک/موٹر سائیکل|آٹو/رکشہ|ٹرین/ریل|جہاز|راکٹ|روبوٹ|گیند|کیک|درخت|پھول|قلعہ/محل|آتش بازی|ہٹا/صاف|مار ڈال/بندوق/چاقو/خون/ننگا/بم/خودکشی/مرنا چاہ/شراب'],
  es: ['¡Hola! Soy Mitti. ¿Adónde vamos hoy?|¡Vamos!|No te he entendido. Prueba: llévame a Japón.|Eso no es seguro. Si algo te preocupa, cuéntaselo a un adulto de confianza.|Hablar|Te escucho|Aldea|Pueblo|Ciudad|País|Idioma|Explorar el mundo',
    'aldea/campo|pueblo|ciudad|mañana|mediodía|tarde/atardecer|noche|sol|lluvia/llover/llueva|nieve/nevar|bail|salt|siéntate/sentar|hola|corr|para/alto|coche/carro/auto|bicicleta/bici|moto |mototaxi/rickshaw|tren|avión|cohete|robot|pelota/balón|pastel/tarta|árbol|flor|castillo|fuegos artificiales|quita/borra/limpia|matar/pistola/cuchillo/sangre/desnud/droga/suicid/bomba/quiero morir'],
  fr: ["Bonjour ! Je suis Mitti. Où va-t-on aujourd'hui ?|C'est parti !|Je n'ai pas compris. Essaie : emmène-moi au Japon.|Ce n'est pas sûr pour nous. Si quelque chose t'inquiète, parles-en à un adulte de confiance.|Parler|Je t'écoute|Village|Bourg|Ville|Pays|Langue|Explorer le monde",
    'village/campagne|bourg|ville|matin|midi/après-midi|soir/coucher de soleil|nuit|soleil|pluie/pleuv|neige|dans|saute|assieds/assis|bonjour/salut|cour|arrête/stop|voiture|vélo/bicyclette|moto |rickshaw/pousse-pousse|train|avion|fusée|robot|ballon/balle|gâteau|arbre|fleur|château|feu d’artifice/feux d’artifice/artifice|enlève/efface|tuer/pistolet/couteau/sang/drogue/suicid/bombe/envie de mourir'],
  pt: ['Olá! Eu sou a Mitti. Aonde vamos hoje?|Vamos lá!|Não entendi. Tente: leve-me ao Japão.|Isso não é seguro para nós. Se algo preocupa você, conte a um adulto de confiança.|Falar|Estou ouvindo|Aldeia|Vila|Cidade|País|Idioma|Explorar o mundo',
    'aldeia/campo|vila|cidade|manhã|meio-dia/tarde|anoitecer/pôr do sol|noite|sol|chuva/chover|neve/nevar|danç|pul|sent|olá/oi|corr|pare/para aí|carro|bicicleta/bike|moto |riquixá/tuk-tuk|trem/comboio|avião|foguete|robô|bola|bolo|árvore|flor|castelo|fogos|tira/remov/limpa|matar/arma/faca/sangue/nu /droga/suicíd/bomba/quero morrer'],
  de: ['Hallo! Ich bin Mitti. Wohin gehen wir heute?|Los geht’s!|Das habe ich nicht verstanden. Sag zum Beispiel: Bring mich nach Japan.|Das ist nicht sicher für uns. Wenn dir etwas Sorgen macht, sprich mit einem Erwachsenen, dem du vertraust.|Reden|Ich höre zu|Dorf|Kleinstadt|Großstadt|Land|Sprache|Die Welt entdecken',
    'dorf|kleinstadt|stadt/großstadt|morgen|mittag/nachmittag|abend/sonnenuntergang|nacht|sonne|regen/regnen|schnee/schneien|tanz|spring|setz/sitz|hallo|renn/lauf|stopp/halt|auto|fahrrad|motorrad|rikscha|zug|flugzeug|rakete|roboter|ball|kuchen|baum|blume|burg/schloss|feuerwerk|entfern/räum/weg damit|töten/pistole/messer/blut/nackt/droge/selbstmord/bombe/will sterben'],
  ru: ['Привет! Я Митти. Куда сегодня пойдём?|Поехали!|Я не поняла. Попробуй: отвези меня в Японию.|Это для нас небезопасно. Если тебя что-то тревожит, расскажи взрослому, которому доверяешь.|Говорить|Я слушаю|Деревня|Городок|Город|Страна|Язык|Исследовать мир',
    'деревн/сел|городок/городк|город|утр|полдень/дн|вечер/закат|ноч|солнц/солнеч|дожд|снег/снеж|танц|прыг|сядь/сесть|привет/здравствуй|беги/бежа|стой/стоп|машин|велосипед|мотоцикл|рикш|поезд|самолёт/самолет|ракет|робот|мяч|торт|дерев|цвет|замок/замк|салют/фейерверк|убери/очист|убить/пистолет/нож/кровь/голый/наркотик/бомб/самоубий/хочу умереть'],
  ar: ['مرحبا! أنا ميتي. إلى أين نذهب اليوم؟|هيا بنا!|لم أفهم. قل مثلا: خذني إلى اليابان.|هذا ليس آمنا لنا. إذا كان هناك ما يقلقك فأخبر شخصا كبيرا تثق به.|تكلم|أنا أسمعك|قرية|بلدة|مدينة|البلد|اللغة|استكشف العالم',
    'قرية/القرية|بلدة/البلدة|مدينة/المدينة|صباح/الصباح|ظهر/الظهر|مساء/المساء/غروب|ليل/الليل|شمس/الشمس/مشمس|مطر/المطر|ثلج/الثلج|ارقص/رقص/نرقص|اقفز/نقفز|اجلس|مرحبا/السلام|اركض|توقف/قف|سيارة/السيارة|دراجة هوائية/الدراجة الهوائية|دراجة نارية/الدراجة النارية|ريكشا/توك توك|قطار/القطار|طائرة/الطائرة|صاروخ|روبوت|كرة/الكرة|كعكة|شجرة|زهرة/زهور/ورد|قلعة/قصر|ألعاب نارية|أزل/امسح|اقتل/قتل/مسدس/سكين/دم /عار/مخدر/قنبلة/انتحار/أريد أن أموت'],
  zh: ['你好！我是米蒂。今天我们去哪儿？|出发啦！|我没听懂。你可以说：带我去日本。|这对我们不安全。如果有什么让你担心，请告诉你信任的大人。|说话|我在听|村庄|小镇|城市|国家|语言|探索世界',
    '村|镇/鎮|城市/都市|早上/早晨|中午/下午|傍晚/黄昏/晚霞|晚上/夜|晴/太阳/太陽|下雨/雨|雪|跳舞|跳|坐下/坐|你好|跑|停|汽车/汽車|自行车/自行車/单车|摩托车/摩托車|三轮车/嘟嘟车/人力车|火车/火車|飞机/飛機|火箭|机器人/機器人|球|蛋糕|树/樹|花|城堡|烟花/煙火|清除/拿走|杀/枪/刀子/血/裸/毒品/自杀/炸弹/想死'],
  ja: ['こんにちは！ミッティだよ。きょうはどこへ行く？|さあ、行こう！|わからなかったよ。「インドにつれていって」と言ってみて。|それはあぶないからやめよう。心配なことがあったら、信頼できる大人に話してね。|話す|きいているよ|村|町|都市|国|ことば|世界をめぐろう',
    '村|町|都市/都会/街|朝|昼|夕方/夕焼け|夜|晴れ/太陽|雨|雪|踊/おどっ/ダンス|ジャンプ/跳|座/すわっ|こんにちは|走/はしっ|止ま/とまっ|車がほしい/車を/くるま|自転車|バイク/オートバイ|リキシャ/三輪タクシー|電車/汽車|飛行機|ロケット|ロボット|ボール|ケーキ|木を/大きな木|花を/お花|お城/城|花火|片づけ/消して|殺/銃/ナイフ/血/裸/麻薬/自殺/爆弾/死にたい'],
  ko: ['안녕! 난 미티야. 오늘은 어디로 갈까?|출발!|잘 못 알아들었어. "일본에 데려가 줘"라고 말해 봐.|그건 우리에게 안전하지 않아. 걱정되는 일이 있으면 믿을 수 있는 어른에게 말해 줘.|말하기|듣고 있어|마을|읍내|도시|나라|언어|세계 탐험',
    '마을/시골|읍내|도시|아침|점심/오후|저녁/노을|밤|맑/햇빛|비가/비 오/비 내|눈이/눈 오/눈 내|춤|점프/뛰어올라|앉|안녕|달려/뛰어|멈춰|자동차|자전거|오토바이|릭샤/툭툭|기차|비행기|로켓|로봇|공을/공 |케이크|나무|꽃|성을/성 /궁전|불꽃놀이|치워/지워|죽여/총을/칼을/피가/벌거/마약/자살/폭탄/죽고 싶'],
  id: ['Halo! Aku Mitti. Hari ini kita ke mana?|Ayo berangkat!|Aku tidak mengerti. Coba: bawa aku ke Jepang.|Itu tidak aman untuk kita. Kalau ada yang membuatmu khawatir, ceritakan kepada orang dewasa yang kamu percaya.|Bicara|Aku mendengarkan|Desa|Kota kecil|Kota besar|Negara|Bahasa|Jelajahi dunia',
    'desa|kota kecil|kota|pagi|siang|sore/senja|malam|cerah/matahari|hujan|salju|menari/joget|lompat|duduk|halo|lari|berhenti|mobil|sepeda|motor|bajaj/becak|kereta|pesawat|roket|robot|bola|kue|pohon|bunga|kastel/istana|kembang api|hapus/bersihkan|bunuh/pistol/pisau/darah/telanjang/narkoba/bom'],
  sw: ['Habari! Mimi ni Mitti. Leo twende wapi?|Twende!|Sikuelewa. Jaribu: nipeleke Japani.|Hilo si salama kwetu. Kama kuna jambo linakusumbua, mwambie mtu mzima unayemwamini.|Ongea|Ninasikiliza|Kijiji|Mji mdogo|Jiji|Nchi|Lugha|Gundua dunia',
    'kijiji/kijijini|mji|jiji|asubuhi|mchana|jioni|usiku|jua|mvua|theluji|cheza ngoma/dansi|ruka|keti/kaa chini|habari/jambo|kimbia|simama/acha|gari|baiskeli|pikipiki|bajaji|treni|ndege|roketi|roboti|mpira|keki|mti|ua |ngome/kasri|fataki|ondoa|ua mtu/bunduki/kisu/damu/uchi/dawa za kulevya/bomu/kujiua'],
};
export const SPOKEN = Object.keys(L);
const base = (tag: string) => tag.split('-')[0]!, known = (tag: string) => L[base(tag)] ? base(tag) : 'en';
const table = new Map(Object.entries(L).map(([k, [say, hear]]) => [k, { say: say.split('|'), hear: hear.split('|').map(w => w.split('/')) }]));
/** Words for the screen and for the friend; English where this phone has no translation. */
export const w = (key: Say, tag: string) => table.get(known(tag))!.say[SAY.indexOf(key)]!;
export const complete = () => [...table].every(([, t]) => t.say.length === SAY.length && t.hear.length === HEAR.length);

const clean = (s: string) => ` ${s.normalize('NFC').toLowerCase().replace(/[’`]/g, "'").replace(/[.,!?¡¿。！？、।؟"“”]/g, ' ').replace(/\s+/g, ' ').trim()} `;
const DENSE = /[\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
/** Is the word there? At the start of a word where the script has spaces, anywhere where it has none. */
function at(text: string, word: string, whole = false): number { const q = clean(word).slice(1, word.endsWith(' ') ? undefined : -1); if (!q.trim()) return -1; if (DENSE.test(q)) return text.indexOf(q); for (let i = text.indexOf(q); i >= 0; i = text.indexOf(q, i + 1)) if (!/[\p{L}\p{M}]/u.test(text[i - 1] ?? ' ') && !(whole && /^s?[\p{L}]/u.test(text.slice(i + q.length).replace(/^s(?!\p{L})/u, '')))) return i; return -1; }
/** Endings are added to names in many languages, so a long name may lose its last letters. */
const stem = (n: string) => { const c = [...n]; return DENSE.test(n) || c.length < 5 ? n : c.slice(0, Math.max(4, c.length - (/[\u0900-\u0dff]/.test(n) ? 1 : c.length > 6 ? 2 : 1))).join(''); };
const EXTRA: [string, RegExp][] = [['US', /\b(america|usa|united states)\b/], ['GB', /\b(england|britain|uk|scotland|wales)\b/], ['AE', /\b(dubai)\b/], ['KR', /\bkorea\b/], ['TR', /\bturkey\b/], ['CZ', /\bczech/], ['CD', /\bcongo\b/], ['CI', /\bivory coast\b/]];

/** Finds a country in what was said: in the spoken language first, then in English. */
export function findCountry(text: string, tag: string): string | null {
  const s = clean(text); let best: string | null = null, len = 0;
  for (const { code } of COUNTRIES) for (const l of new Set([tag, 'en'])) { const n = stem(countryName(code, l)); if (n.length > len && at(s, n) >= 0) { best = code; len = n.length; } }
  return best ?? EXTRA.find(([, r]) => r.test(s))?.[0] ?? null;
}
const asAction = (k: typeof HEAR[number]): Action => (PLACE_KINDS as readonly string[]).includes(k) ? { do: 'place', kind: k } as Action : ['morning', 'afternoon', 'evening', 'night'].includes(k) ? { do: 'time', time: k } as Action : ['clear', 'rain', 'snow'].includes(k) ? { do: 'weather', weather: k } as Action
  : ['dance', 'jump', 'sit', 'wave', 'run', 'stop'].includes(k) ? { do: 'move', move: k } as Action : k === 'remove' ? { do: 'clear' } : { do: 'bring', thing: k } as Action;

/** Understands simple wishes on the phone itself, with no connection. */
export function understand(text: string, tag: string): { say: string; actions: Action[] } {
  const s = clean(text), found: { i: number; n: number; k: typeof HEAR[number] }[] = [];
  for (const l of new Set([known(tag), 'en'])) table.get(l)!.hear.forEach((words, j) => { let i = -1, n = 0; for (const q of words) { const p = at(s, q, l === 'en' && q.length < 4); if (p >= 0 && q.length > n) { i = p; n = q.length; } } if (i >= 0) found.push({ i, n, k: HEAR[j]! }); });
  if (found.some(f => f.k === 'unsafe')) return { say: w('unsafe', tag), actions: [] };
  // "small town" also contains "town": the longer match wins where two overlap
  const hits = found.sort((a, b) => b.n - a.n).filter((f, i, all) => !all.slice(0, i).some(o => f.i < o.i + o.n && o.i < f.i + f.n) && all.findIndex(o => o.k === f.k) === i).sort((a, b) => a.i - b.i);
  const code = findCountry(text, tag), actions: Action[] = code ? [{ do: 'country', code }] : [];
  const tongue = code ? null : LANGUAGES.find(x => [languageName(x, tag), languageName(x, 'en'), languageName(x)].some(n => n.length > 3 && at(s, n) >= 0)); if (tongue) actions.push({ do: 'language', tag: tongue });
  for (const h of hits) if (actions.length < 5) actions.push(asAction(h.k));
  if (!actions.length) return { say: w('unsure', tag), actions };
  return { say: w(actions.every(a => a.do === 'move' && a.move === 'wave') ? 'hello' : 'ok', tongue ?? tag), actions };
}
