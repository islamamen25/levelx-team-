/**
 * Cities and areas inside each governorate, for checkout's second address list.
 *
 * Written as "Arabic|English", keyed by `Governorate.value`. The Arabic name is the value:
 * it is what goes into `orders.city` whichever language the customer ordered in, because
 * the people reading it are the store and the courier. Renaming one only means customers
 * who saved the old name see it as a typed-in area.
 *
 * The big cities are split into the neighbourhoods people actually use; everywhere else it
 * is the markaz or city. No list like this is ever complete, so checkout always offers
 * "another area" with a free text box, and the API accepts any name.
 */
const AREAS: Record<string, string[]> = {
  Cairo: [
    "مدينة نصر|Nasr City", "مصر الجديدة|Heliopolis", "النزهة|El Nozha", "شيراتون|Sheraton",
    "ألماظة|Almaza", "جسر السويس|Gesr El Suez", "عين شمس|Ain Shams", "المطرية|El Matareya",
    "عزبة النخل|Ezbet El Nakhl", "المرج|El Marg", "مدينة السلام|El Salam City",
    "الأميرية|El Amiriya", "الزيتون|El Zeitoun", "حدائق القبة|Hadayek El Kobba",
    "الزاوية الحمراء|El Zawya El Hamra", "الشرابية|El Sharabiya", "شبرا|Shubra",
    "روض الفرج|Rod El Farag", "الساحل|El Sahel", "بولاق أبو العلا|Boulaq Abu El Ela",
    "وسط البلد|Downtown", "قصر النيل|Qasr El Nil", "جاردن سيتي|Garden City",
    "الزمالك|Zamalek", "عابدين|Abdeen", "الأزبكية|El Azbakeya", "الموسكي|El Mosky",
    "باب الشعرية|Bab El Shaariya", "الظاهر|El Zaher", "الوايلي|El Weili",
    "العباسية|El Abbasiya", "الجمالية|El Gamaliya", "الدرب الأحمر|El Darb El Ahmar",
    "الخليفة|El Khalifa", "السيدة زينب|El Sayeda Zeinab", "مصر القديمة|Old Cairo",
    "المنيل|El Manial", "منشأة ناصر|Manshiyat Naser", "المقطم|El Mokattam",
    "البساتين|El Basatin", "دار السلام|Dar El Salam", "المعادي|Maadi",
    "زهراء المعادي|Zahraa El Maadi", "طرة|Tora", "المعصرة|El Maasara",
    "حدائق حلوان|Hadayek Helwan", "حلوان|Helwan", "15 مايو|15th of May City",
    "التبين|El Tebbin", "القطامية|Katameya", "القاهرة الجديدة|New Cairo",
    "التجمع الأول|First Settlement", "التجمع الخامس|Fifth Settlement", "الرحاب|El Rehab",
    "مدينتي|Madinaty", "المستقبل سيتي|Mostakbal City", "الشروق|El Shorouk",
    "بدر|Badr City", "العاصمة الإدارية الجديدة|New Administrative Capital",
  ],
  Giza: [
    "الدقي|Dokki", "المهندسين|Mohandessin", "العجوزة|Agouza", "الكيت كات|Kit Kat",
    "إمبابة|Imbaba", "الوراق|El Warraq", "أرض اللواء|Ard El Lewa",
    "بولاق الدكرور|Boulaq El Dakrour", "صفط اللبن|Saft El Laban", "الجيزة|Giza (centre)",
    "العمرانية|El Omraniya", "المنيب|El Moneib", "الطالبية|El Talbiya", "فيصل|Faisal",
    "الهرم|El Haram", "حدائق الأهرام|Hadayek El Ahram", "6 أكتوبر|6th of October City",
    "حدائق أكتوبر|Hadayek October", "أكتوبر الجديدة|New October", "الشيخ زايد|Sheikh Zayed",
    "كرداسة|Kerdasa", "أبو رواش|Abu Rawash", "المنصورية|El Mansouriya", "أوسيم|Awsim",
    "منشأة القناطر|Manshaat El Qanater", "أبو النمرس|Abu El Nomros",
    "الحوامدية|El Hawamdiya", "البدرشين|El Badrashein", "العياط|El Ayyat", "الصف|El Saff",
    "أطفيح|Atfih", "الواحات البحرية|El Wahat El Bahariya",
  ],
  Alexandria: [
    "أبو قير|Abu Qir", "المعمورة|El Maamoura", "المنتزه|Montaza", "المندرة|El Mandara",
    "العصافرة|El Asafra", "ميامي|Miami", "سيدي بشر|Sidi Bishr", "خورشيد|Khorshid",
    "العوايد|El Awayed", "السيوف|El Seyouf", "فيكتوريا|Victoria", "لوران|Laurent",
    "سان ستيفانو|San Stefano", "زيزينيا|Zizinia", "جليم|Glim", "باكوس|Bacchus",
    "فلمنج|Fleming", "بولكلي|Bolkly", "ستانلي|Stanley", "رشدي|Roushdy",
    "كفر عبده|Kafr Abdo", "سموحة|Smouha", "سيدي جابر|Sidi Gaber", "كليوباترا|Cleopatra",
    "سبورتنج|Sporting", "الإبراهيمية|El Ibrahimiya", "كامب شيزار|Camp Caesar",
    "الشاطبي|El Shatby", "الحضرة|El Hadara", "باب شرق|Bab Sharq", "محطة الرمل|Raml Station",
    "المنشية|El Mansheya", "العطارين|El Attarin", "محرم بك|Moharam Bek", "كرموز|Karmoz",
    "اللبان|El Labban", "الجمرك|El Gomrok", "بحري|Bahary", "مينا البصل|Mina El Basal",
    "القباري|El Qabbary", "الورديان|El Wardian", "المكس|El Max", "الدخيلة|El Dekheila",
    "العجمي|El Agamy", "البيطاش|El Bitash", "الهانوفيل|Hannoville", "العامرية|El Amreya",
    "كينج مريوط|King Mariout", "برج العرب|Borg El Arab",
    "برج العرب الجديدة|New Borg El Arab",
  ],
  Qalyubia: [
    "بنها|Banha", "شبرا الخيمة|Shubra El Kheima", "مسطرد|Mostorod", "الخصوص|El Khusus",
    "قليوب|Qalyub", "القناطر الخيرية|El Qanater El Khayreya", "العبور|Obour",
    "العبور الجديدة|New Obour", "الخانكة|El Khanka", "أبو زعبل|Abu Zaabal",
    "شبين القناطر|Shibin El Qanater", "طوخ|Tukh", "قها|Qaha", "كفر شكر|Kafr Shukr",
  ],
  Dakahlia: [
    "المنصورة|Mansoura", "المنصورة الجديدة|New Mansoura", "طلخا|Talkha", "نبروه|Nabaroh",
    "بلقاس|Bilqas", "شربين|Shirbin", "جمصة|Gamasa", "ميت غمر|Mit Ghamr", "أجا|Aga",
    "السنبلاوين|El Senbellawein", "تمي الأمديد|Timay El Imdid", "دكرنس|Dekernes",
    "بني عبيد|Beni Ebeid", "منية النصر|Minyet El Nasr", "محلة دمنة|Mahallat Dimna",
    "ميت سلسيل|Mit Salsil", "الكردي|El Kurdi", "الجمالية|El Gamaliya",
    "المنزلة|El Manzala", "المطرية|El Matareya",
  ],
  Sharqia: [
    "الزقازيق|Zagazig", "العاشر من رمضان|10th of Ramadan City", "بلبيس|Bilbeis",
    "منيا القمح|Minya El Qamh", "مشتول السوق|Mashtool El Souk", "القنايات|El Qanayat",
    "أبو حماد|Abu Hammad", "القرين|El Qurein", "ههيا|Hihya", "الإبراهيمية|El Ibrahimiya",
    "ديرب نجم|Diyarb Negm", "أبو كبير|Abu Kebir", "فاقوس|Faqous",
    "الصالحية الجديدة|New Salhia", "كفر صقر|Kafr Saqr", "أولاد صقر|Awlad Saqr",
    "الحسينية|El Husseiniya", "صان الحجر|San El Hagar", "منشأة أبو عمر|Manshaat Abu Omar",
  ],
  Gharbia: [
    "طنطا|Tanta", "المحلة الكبرى|El Mahalla El Kubra", "كفر الزيات|Kafr El Zayat",
    "زفتى|Zefta", "السنطة|El Santa", "سمنود|Samanoud", "قطور|Kotoor", "بسيون|Basyoun",
  ],
  Monufia: [
    "شبين الكوم|Shibin El Kom", "مدينة السادات|Sadat City", "منوف|Menouf",
    "سرس الليان|Sers El Lyan", "أشمون|Ashmoun", "الباجور|El Bagour", "قويسنا|Quesna",
    "بركة السبع|Birket El Sab", "تلا|Tala", "الشهداء|El Shohada",
  ],
  Beheira: [
    "دمنهور|Damanhur", "كفر الدوار|Kafr El Dawwar", "رشيد|Rosetta", "إدكو|Edku",
    "المحمودية|El Mahmoudia", "الرحمانية|El Rahmaniya", "شبراخيت|Shubrakhit",
    "إيتاي البارود|Itay El Barud", "كوم حمادة|Kom Hamada", "الدلنجات|El Delengat",
    "حوش عيسى|Hosh Essa", "أبو حمص|Abu Hummus", "أبو المطامير|Abu El Matamir",
    "بدر|Badr", "النوبارية الجديدة|New Nubaria", "وادي النطرون|Wadi El Natrun",
  ],
  KafrElSheikh: [
    "كفر الشيخ|Kafr El Sheikh", "دسوق|Desouk", "فوه|Fuwa", "مطوبس|Metoubes", "قلين|Qallin",
    "سيدي سالم|Sidi Salem", "سيدي غازي|Sidi Ghazi", "الرياض|El Reyad", "بيلا|Biyala",
    "الحامول|El Hamool", "بلطيم|Baltim", "برج البرلس|Borg El Burullus",
  ],
  Damietta: [
    "دمياط|Damietta", "دمياط الجديدة|New Damietta", "رأس البر|Ras El Bar",
    "عزبة البرج|Ezbet El Borg", "كفر البطيخ|Kafr El Batikh", "كفر سعد|Kafr Saad",
    "ميت أبو غالب|Mit Abu Ghalib", "فارسكور|Faraskur", "الروضة|El Rawda",
    "الزرقا|El Zarqa", "السرو|El Serw",
  ],
  PortSaid: [
    "حي الشرق|El Sharq", "حي العرب|El Arab", "حي المناخ|El Manakh", "حي الزهور|El Zohour",
    "حي الضواحي|El Dawahy", "حي الجنوب|El Ganoub", "بورفؤاد|Port Fouad",
  ],
  Ismailia: [
    "الإسماعيلية|Ismailia", "فايد|Fayed", "أبو صوير|Abu Suwir", "التل الكبير|Tell El Kebir",
    "القصاصين|El Qassasin", "القنطرة شرق|El Qantara East", "القنطرة غرب|El Qantara West",
  ],
  Suez: [
    "حي السويس|Suez (centre)", "حي الأربعين|El Arbaeen", "حي فيصل|Faisal", "حي عتاقة|Ataka",
    "حي الجناين|El Ganayen", "العين السخنة|Ain Sokhna",
  ],
  Faiyum: [
    "الفيوم|Faiyum", "الفيوم الجديدة|New Faiyum", "سنورس|Sinnuris", "طامية|Tamiya",
    "إطسا|Itsa", "إبشواي|Ibsheway", "يوسف الصديق|Yousef El Seddik",
  ],
  BeniSuef: [
    "بني سويف|Beni Suef", "بني سويف الجديدة|New Beni Suef", "الواسطى|El Wasta",
    "ناصر|Nasser", "إهناسيا|Ihnasiya", "ببا|Biba", "سمسطا|Sumusta", "الفشن|El Fashn",
  ],
  Minya: [
    "المنيا|Minya", "المنيا الجديدة|New Minya", "العدوة|El Idwa", "مغاغة|Maghagha",
    "بني مزار|Beni Mazar", "مطاي|Matay", "سمالوط|Samalut", "أبو قرقاص|Abu Qirqas",
    "ملوي|Mallawi", "دير مواس|Deir Mawas",
  ],
  Asyut: [
    "أسيوط|Asyut", "أسيوط الجديدة|New Asyut", "ديروط|Dairut", "القوصية|El Qusiya",
    "منفلوط|Manfalut", "أبنوب|Abnub", "الفتح|El Fath", "ساحل سليم|Sahil Salim",
    "البداري|El Badari", "أبو تيج|Abu Tig", "صدفا|Sidfa", "الغنايم|El Ghanayem",
  ],
  Sohag: [
    "سوهاج|Sohag", "سوهاج الجديدة|New Sohag", "الكوثر|El Kawthar", "أخميم|Akhmim",
    "أخميم الجديدة|New Akhmim", "طما|Tima", "طهطا|Tahta", "جهينة|Juhayna",
    "المراغة|El Maragha", "ساقلتة|Saqultah", "المنشأة|El Mansha", "العسيرات|El Usayrat",
    "جرجا|Girga", "دار السلام|Dar El Salam", "البلينا|El Balyana",
  ],
  Qena: [
    "قنا|Qena", "قنا الجديدة|New Qena", "أبو تشت|Abu Tisht", "فرشوط|Farshut",
    "نجع حمادي|Nag Hammadi", "دشنا|Dishna", "الوقف|El Waqf", "قفط|Qift", "قوص|Qus",
    "نقادة|Naqada",
  ],
  Luxor: [
    "الأقصر|Luxor", "طيبة الجديدة|New Tiba", "الزينية|El Zayniya", "البياضية|El Bayadiya",
    "القرنة|El Qurna", "أرمنت|Armant", "الطود|El Tod", "إسنا|Esna",
  ],
  Aswan: [
    "أسوان|Aswan", "أسوان الجديدة|New Aswan", "دراو|Daraw", "كوم أمبو|Kom Ombo",
    "نصر النوبة|Nasr El Nuba", "كلابشة|Kalabsha", "إدفو|Edfu", "الرديسية|El Radisiya",
    "البصيلية|El Basiliya", "السباعية|El Sebaiya", "أبو سمبل|Abu Simbel",
    "توشكى الجديدة|New Toshka",
  ],
  RedSea: [
    "الغردقة|Hurghada", "الجونة|El Gouna", "سهل حشيش|Sahl Hasheesh", "مكادي|Makadi Bay",
    "رأس غارب|Ras Gharib", "سفاجا|Safaga", "القصير|El Quseir", "مرسى علم|Marsa Alam",
    "شلاتين|Shalateen", "حلايب|Halaib",
  ],
  NewValley: [
    "الخارجة|El Kharga", "الداخلة|El Dakhla", "الفرافرة|Farafra", "باريس|Baris",
    "بلاط|Balat",
  ],
  Matrouh: [
    "مرسى مطروح|Marsa Matrouh", "الساحل الشمالي|North Coast", "الحمام|El Hamam",
    "العلمين|El Alamein", "العلمين الجديدة|New Alamein", "مارينا|Marina",
    "الضبعة|El Dabaa", "رأس الحكمة|Ras El Hekma", "النجيلة|El Negaila",
    "سيدي براني|Sidi Barrani", "السلوم|Sallum", "سيوة|Siwa",
  ],
  NorthSinai: [
    "العريش|Arish", "بئر العبد|Bir El Abd", "الشيخ زويد|Sheikh Zuweid", "رفح|Rafah",
    "الحسنة|El Hassana", "نخل|Nakhl",
  ],
  SouthSinai: [
    "الطور|El Tor", "شرم الشيخ|Sharm El Sheikh", "دهب|Dahab", "نويبع|Nuweiba", "طابا|Taba",
    "سانت كاترين|Saint Catherine", "رأس سدر|Ras Sidr", "أبو زنيمة|Abu Zenima",
    "أبو رديس|Abu Radis",
  ],
};

export interface Area {
  value: string;
  label: string;
}

/** The areas of one governorate, named and sorted in the reader's language. */
export function areasOf(governorate: string, locale: string): Area[] {
  const areas = (AREAS[governorate] ?? []).map((entry) => {
    const [ar, en] = entry.split("|");
    return { value: ar, label: locale === "ar" ? ar : en };
  });
  return areas.sort((a, b) => a.label.localeCompare(b.label, locale, { numeric: true }));
}
