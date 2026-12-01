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

const HELPLINES = [
  { name: 'Police', number: '991' },
  { name: 'Ambulance', number: '907' },
  { name: 'Fire / emergency', number: '939' },
  // TODO: add verified GBV hotlines, one-stop centres and legal-aid numbers for your region.
];
