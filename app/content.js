// Educational content, quiz, risk-check questions and helplines.
// Content is in English for now; translate with native speakers and a GBV expert.

const LEARN = [
  { title: 'What is gender-based violence (GBV)?',
    body: 'Harm done to someone because of their gender. It can be physical, sexual, emotional/psychological or economic, and it can happen at home, school, work, online or in the street.' },
  { title: 'Types of GBV',
    body: '• Physical: hitting, choking, burning.<br>• Sexual: rape, unwanted touching, forced marriage.<br>• Emotional: threats, insults, isolating you from family.<br>• Economic: taking your money, stopping you from working or studying.<br>• Harmful practices: child marriage, FGM, abduction.<br>• Digital: sharing private photos, stalking through your phone.' },
  { title: 'Your rights',
    body: 'Everyone has the right to live free from violence. Ethiopian law criminalises rape, abduction, child marriage, FGM and domestic violence. You have the right to report, to receive medical care, and to get legal support.' },
  { title: 'Warning signs in a relationship',
    body: 'Checking your phone, controlling who you see, extreme jealousy, threats to hurt you or themselves, controlling money, blaming you for their anger. Abuse often gets worse over time.' },
  { title: 'How to help a friend',
    body: 'Listen without judging. Believe them. Do not force them to leave — it can be dangerous. Help them make a safety plan and share hotline numbers. Respect their decisions.' },
  { title: 'After sexual assault',
    body: 'Go somewhere safe. Seek medical care within 72 hours — emergency contraception and HIV prevention (PEP) work best early. If you can, keep clothes unwashed for evidence. It is never your fault.' },
];

const QUIZ = [
  { q: 'Is it abuse if a partner controls all your money and stops you from working?',
    options: ['No, that is normal', 'Yes — it is economic abuse'], answer: 1 },
  { q: 'How soon should someone get medical care after sexual assault for PEP to work best?',
    options: ['Within 72 hours', 'Within 2 weeks', 'It does not matter'], answer: 0 },
  { q: 'A friend tells you they are being abused. What is the best first step?',
    options: ['Tell them to leave immediately', 'Listen and believe them', 'Confront the abuser'], answer: 1 },
  { q: 'Is marriage under 18 legal in Ethiopia?',
    options: ['Yes', 'No — the legal age is 18'], answer: 1 },
];

// Weighted questions adapted from common danger-assessment tools. Higher weight = stronger risk indicator.
const RISK_QUESTIONS = [
  { q: 'Has the violence become more frequent or more severe recently?', w: 3 },
  { q: 'Has the person ever choked or strangled you?', w: 4 },
  { q: 'Has the person threatened to kill you or your children?', w: 4 },
  { q: 'Does the person own or have access to a weapon?', w: 3 },
  { q: 'Have you recently left, or tried to leave, the relationship?', w: 2 },
  { q: 'Is the person constantly jealous or controlling who you see?', w: 2 },
  { q: 'Have you been forced to have sex?', w: 3 },
  { q: 'Are you pregnant, or were you hurt while pregnant?', w: 2 },
  { q: 'Does the person check your phone or track where you go?', w: 1 },
  { q: 'Do you feel afraid to go home?', w: 3 },
];


// Conversation starters for the AI assistant.
const STARTERS = {
  en: ['I was sexually assaulted', 'My husband hits me', 'I need free legal help', 'I want to talk to someone', 'How do I report safely?'],
  am: ['ጾታዊ ጥቃት ደርሶብኛል', 'ባሌ ይመታኛል', 'ነጻ የሕግ እርዳታ እፈልጋለሁ', 'የማናግረው ሰው እፈልጋለሁ'],
  om: ['Gudeedamuun narra ga\'e', 'Abbaan manaa koo na rukuta', 'Gargaarsa seeraa bilisaa barbaada'],
};

// Offline guidance used when there is no internet or the AI server is unavailable.
// Rules are matched in order by keyword; `services` are ids from services.json.
const OFFLINE_GUIDE = [
  { keys: ['danger', 'kill', 'right now', 'help me', 'አደጋ', 'ይገድለኛል', 'hatattama'],
    answer: 'If you are in danger right now, call the police on 991 or use the SOS tab. If you can, go to a public place or a trusted neighbour.',
    services: ['police'] },
  { keys: ['rape', 'sexual', 'assault', 'forced', 'ጾታዊ', 'አስገድዶ', 'gudeed'],
    answer: 'I am so sorry this happened. It is not your fault.\n\n1. Go to a health facility as soon as you can, ideally within 72 hours. They can give medicine to prevent HIV (PEP) and pregnancy, and treat injuries.\n2. If you can, keep the clothes you wore and do not wash, so evidence is kept. You can get care even if you do not want to go to the police.\n3. When you are ready, a counsellor and free legal aid can support you.',
    services: ['onestop', 'counselling', 'legal'] },
  { keys: ['hit', 'beat', 'husband', 'partner', 'ይመታ', 'ባሌ', 'rukut', 'abbaan manaa'],
    answer: 'What is happening to you is violence, and you do not deserve it. Some options:\n• Get injuries checked and documented at a health facility. This helps if you decide to take legal action later.\n• Free legal aid can explain protection, divorce, custody and property rights.\n• A shelter can give you a safe place if home is not safe.\n• Make a safety plan: keep ID, money and important numbers somewhere you can reach quickly.\nYou can also report confidentially in the Report tab.',
    services: ['legal', 'shelter', 'onestop', 'counselling'] },
  { keys: ['legal', 'law', 'lawyer', 'court', 'divorce', 'ሕግ', 'ጠበቃ', 'seera'],
    answer: 'Free legal aid services can give advice, help you file a case and represent you in court. Rape, abduction, child marriage, FGM and domestic violence are crimes under Ethiopian law.',
    services: ['legal', 'police'] },
  { keys: ['talk', 'sad', 'scared', 'alone', 'counsel', 'ማናግር', 'ፍርሃት', 'haasa'],
    answer: 'It takes courage to reach out. Talking to a trained counsellor can help with fear, sleep problems and sadness after violence. It is free and confidential.',
    services: ['counselling'] },
  { keys: ['report', 'police', 'ሪፖርት', 'ፖሊስ', 'gabaas'],
    answer: 'You can report in two ways:\n• Confidentially here, in the Report tab. You can stay anonymous and get a case ID to follow up. A caseworker can connect you to services.\n• To the police (991). You can ask a legal aid worker or caseworker to go with you.',
    services: ['police', 'womenoffice'] },
  { keys: ['marriage', 'child', 'fgm', 'girl', 'ጋብቻ', 'ግርዛት', 'heeruma'],
    answer: 'Marriage under 18 and FGM are illegal in Ethiopia. The woreda Women & Social Affairs office and the police can intervene, even before it happens. You can report anonymously in the Report tab.',
    services: ['womenoffice', 'police'] },
];
const OFFLINE_DEFAULT = 'I can help you find medical care, legal aid, counselling, a safe place to stay, or police. Tell me a little about what you need, or open the Services tab. If you are in danger now, call 991.';
