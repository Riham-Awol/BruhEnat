# Her Solution 💜

**Confidential GBV reporting, support services and AI guidance for women in Ethiopia.**

The design uses soft butter yellow, baby pink and warm neutrals, and works on phones (from 320px wide), tablets and desktops. The calculator disguise stays plain on purpose.

Hackathon track: *Reporting GBV & Accessing Support*
> How can technology help women safely report gender-based violence and get the support they need?

Her Solution is a mobile web app that can be installed on a phone like a regular app. With it, a woman can:
- **ask for guidance** in her own language, by typing or by voice;
- **report confidentially**, for herself or for someone else;
- **keep tamper-evident evidence**;
- **find services** and **follow up on her case**, all without revealing who she is.

Caseworkers handle cases on a separate dashboard. AI helps them see first who is in the most danger.

## What makes it unique

| | Feature | Why it matters |
|---|---|---|
| 🔒 | **Evidence vault** | An encrypted incident diary (dates, notes, photos) that stays on her phone and is locked with her own password. Each entry gets a **SHA-256 fingerprint**, so a lawyer or court can see it wasn't edited later. Exports to a printable timeline / PDF. |
| 🤖 | **AI case triage** | Claude reads each new report and returns a risk level, the danger signs (threats to kill, strangulation, weapons…), which services to refer to, and next steps. **The survivor's name and phone are never sent to the AI.** A rule-based risk score works instantly even without AI. |
| 🗣️ | **Voice in, voice out** | 🎤 dictate the report or a question; 🔊 listen to the AI's answers. Built for women who can't read or write easily. |
| 🚶‍♀️ | **Safe walk** | A check-in timer. If she doesn't tap "I'm safe" in time, the SOS alert starts by itself. |
| 👀 | **Witness reporting** | Neighbours, teachers and family can report on her behalf. |
| 🛡️ | **Safety plan builder** | Guided questions produce a printable plan. Nothing is saved. |
| 🔍 | **Pattern Lens: "Is this abuse?"** | She pastes or dictates a message he sent. AI highlights the exact words that are warning signs (threats, threats to kill, isolation, stalking, controlling money, blaming, the apology cycle…) and explains each one in her language, with a danger level and next steps. It can save the message to her vault as evidence. **Escalation meter:** her own vault diary (each incident has a severity from 1 to 5) is turned into a 12-week chart that warns when the violence is getting more frequent or more severe, the strongest predictor of lethal violence. Works offline with built-in rules. |
| ✍️ | **Tell it once** | Survivors are often asked to retell the trauma at the police, the hospital, the lawyer and the court. She speaks or writes her story once; AI combines it with her vault diary into a factual, first-person statement (timeline, injuries, threats, witnesses) **in her language and in English**, ready to print and sign. It uses only facts she gave and nothing is stored on the server. |
| 🤫 | **Silent alarm** | Typing a *secret PIN* on the calculator, or writing a *code word* in the chat, sends a live alert with her GPS location to the responder dashboard. Nothing changes on screen, so an abuser watching sees nothing. Alerts sent offline go out as soon as she is online again. |
| 🚨 | **Live responder feed** | The dashboard shows SOS alerts in real time with a sound, a map link, the trigger and her chosen name/number, plus *acknowledge* and *resolve* buttons. |
| 🌱 | **My healing journey** | A gentle step-by-step path: get safe → medical care → talk to someone → keep evidence → report & legal help → heal. Each step explains *what to expect* and links to the right service. Ticking off a step gives a small celebration. |
| 🌷 | **Calm corner** | Guided breathing circle (in 4, hold 4, out 6), 5-4-3-2-1 grounding and a daily kind word, for psychosocial support that works offline. |
| 📍 | **Help near me** | Sorts services by distance from her location and links to directions. |
| 🧮 | **Pink calculator disguise** | The app looks like (and installs as) a cute pink "Calculator", icon included, until her PIN is typed. Also: **quick exit**, the vault locks itself when she leaves the app, and "erase all data". |

### And the core of the track

- **Confidential reporting:**
  - anonymous by default;
  - reports are encrypted on the server (AES-256-GCM);
  - she gets a case ID and access code to follow up;
  - with no internet, reports wait on the phone and send automatically later.
- **Connecting to services:**
  - a service directory (health, legal, counselling, shelter, protection, police) with one-tap calling;
  - she chooses which help she wants in the report form;
  - secure two-way messaging between survivor and caseworker.
- **AI assistant:**
  - trauma-informed, safety-first, and answers in Amharic, Afaan Oromoo, Tigrinya or English;
  - recommends only services from the app's directory, so it never invents phone numbers;
  - falls back to built-in guidance when offline.
- **SOS:**
  - shake the phone or hold the button;
  - sends an SMS with her GPS location to trusted contacts and gives a one-tap call to police (991);
  - records audio as evidence;
  - a realistic fake incoming call (caller name, ringtone and vibration, an in-call timer, and the **real recorded voice** of her mom, sister or a friend, recorded in advance, saying "come home now") to escape a situation. During the call, the *audio* button **secretly records** what is happening around her; the recording goes into her encrypted evidence vault with a fingerprint.

## Deploy to Vercel

1. Push this repo to GitHub. On [vercel.com/new](https://vercel.com/new), **import** the repo and click **Deploy**. No build settings are needed: `vercel.json` handles them.
2. In **Project → Storage**, add **Upstash for Redis** from the Marketplace (the free tier is enough) and connect it to the project. This sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Without it, reports are only kept in memory and will be lost.
3. In **Project → Settings → Environment Variables**, add:

   | Name | Value |
   |---|---|
   | `REPORT_KEY` | 64 hex characters. Generate one with `openssl rand -hex 32`. **Keep it safe: losing it makes existing reports unreadable.** |
   | `CASEWORKER_TOKEN` | A long password for the caseworker dashboard. |
   | `ANTHROPIC_API_KEY` | Your Claude API key. This turns on the AI assistant and AI triage. |

4. **Redeploy.** The app is at `https://<project>.vercel.app` and the caseworker dashboard at `/dashboard`. If anything is missing from setup, the dashboard shows a yellow warning.

## Run locally

```bash
npm install
ANTHROPIC_API_KEY=sk-ant-... npm start     # without a key, offline guidance is used
```

Open <http://localhost:8080>. The app opens as a calculator: type `1234` then `=`. The dashboard token is printed in the terminal.

## Demo script (6 minutes)

1. Type `1234=` on the calculator. In **Ask**, tap 🎤 and say "my husband hits me". Then tap 🔊 to hear the answer.
2. **More → Evidence vault**: set a password and add an incident with a photo. Show the fingerprint, then **Export**.
3. **Report**:
   - choose *"I'm reporting for someone else"*;
   - write "he threatened to kill her with a knife";
   - tick *still happening* and *Safe place*, then *Attach evidence fingerprints*;
   - send it and note the case ID and code.
4. **Dashboard**: the case is at the top, marked **CRITICAL**. Click **Run AI triage** to show the summary, danger signs and suggested referrals. Set the status to *referred* and send a message.
5. Back on the phone, open **My cases** to see the message and reply.
6. **Silent alarm**: in *More → Silent alarm*, set the PIN `5555`. Go back to the calculator and type `5555=`. It still looks like a calculator, but the dashboard beeps and shows 🤫 *Silent: secret PIN* with a map link.
7. **Pattern Lens** (Home → *Is this abuse?*): paste *"Where were you? Don't talk to your sister again. If you leave I will kill you."* and see each warning sign highlighted, plus the danger level. Add a few vault incidents with rising severity and the escalation meter turns red.
8. **Tell it once**: dictate a few sentences, then tap *Write my statement* to get a printable statement in Amharic + English.
9. **Home**: tick a step in *My healing journey* (hearts appear 💗) and tap the breathing circle.
10. **SOS → Safe walk**: start a timer and show that the alert starts on its own if she doesn't check in. Then show **Quick exit**.

## Before real-world use

- **Service directory:** `app/services.json` has **sample** entries. Only police (991) and ambulance (907) are real. Replace the rest with services your team has confirmed with partners; the AI only recommends what is in that file.
- **Translations:** Amharic and Afaan Oromoo are drafts. Have native speakers and a GBV specialist review them.
- **Voice:** voice typing and read-aloud depend on the browser. Amharic and Oromo voices are not available on every phone.
- **Production:**
  - give each caseworker their own account, with audit logs;
  - rotate keys using a key management service;
  - define data retention and consent text;
  - build a native Android version so shake-to-SOS works in the background.

## Project layout

```
app/                  static PWA (served by Vercel)
  index.html          screens: Ask, Report, Services, SOS, More
  app.js              chat, reporting + offline outbox, case follow-up, services, SOS, disguise
  features.js         evidence vault, safe walk, voice, safety plan
  extras.js           home, silent alarm, healing journey, calm corner, nearest help
  insight.js          Pattern Lens, escalation meter, Tell it once
  fakecall.js         realistic fake incoming call (ringtone, in-call screen, optional voice)
  voicerec.js         recorded caller voice + secret in-call evidence recording
  content.js          learning content, quiz, risk check, offline AI guidance
  services.json       service directory (also used by the AI)
  i18n.js             translations (en / am / om)
  dashboard.html      caseworker dashboard
lib/handler.js        API: encrypted reports, messaging, AI chat + triage, Redis/file storage
api/index.js          Vercel serverless entry
server/server.js      local dev server
vercel.json           Vercel config
```
