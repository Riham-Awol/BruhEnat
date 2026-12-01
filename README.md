# Bruh Enat — Confidential GBV Reporting & Support

**Hackathon track: Reporting GBV & Accessing Support**
> How can technology help women safely report gender-based violence and get the support they need?

Bruh Enat is a mobile-first web app (PWA). It lets a survivor **ask for guidance**, **report confidentially**, **find services** and **follow up on her case** without exposing who she is. Caseworkers handle the cases from a separate dashboard.

## How it answers the challenge

| Challenge point | What we built |
|---|---|
| **Secure & confidential reporting** | • Anonymous by default, with no account or name needed.<br>• Reports are **encrypted at rest** (AES-256-GCM).<br>• The survivor gets a **case ID + access code** to follow up from any device.<br>• If there is no internet, the report waits on the phone and **sends automatically** once she is back online.<br>• If she does give contact details, she chooses a safe time and whether calls are OK or SMS only. |
| **Connecting survivors to services** | • **Service directory** filtered by Health, Legal, Counselling, Shelter, Protection and Police, with one-tap call.<br>• The report form asks **what help she wants**, so caseworkers can refer her straight away.<br>• **Two-way secure messaging** between caseworker and survivor, linked to the case ID.<br>• A caseworker dashboard shows urgent cases first and lets caseworkers set case status. |
| **AI assistant that guides women** | • A **Claude-powered** chat that answers in the user's language (Amharic, Afaan Oromoo, Tigrinya, English).<br>• It is trauma-informed and safety-first. After sexual assault it stresses the **72-hour window** for PEP and emergency contraception.<br>• It recommends **only services from the verified directory**, so it can't make up phone numbers.<br>• **Offline fallback:** built-in guidance works with no internet or no AI. |
| **Safety by design** | • Calculator disguise with a PIN.<br>• Quick-exit button.<br>• The chat is never stored.<br>• "Erase all data from this phone" button.<br>• Shake-to-SOS, plus GPS SMS to trusted contacts and police (991).<br>• Private risk check. |

## Run it

```bash
cd server
npm install
ANTHROPIC_API_KEY=sk-ant-... npm start      # without a key the AI uses offline guidance
```

- Survivor app: <http://localhost:8080>. It opens as a calculator: type `1234` then `=`.
- Caseworker dashboard: <http://localhost:8080/dashboard.html>. The login token is printed when the server starts and saved in `server/data/.caseworker_token`.

| Env var | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Turns on the AI assistant. The model is `claude-opus-5-5` at low effort, with server-side refusal fallback. |
| `REPORT_KEY` | 64 hex chars used to encrypt reports. Auto-generated into `server/data/` if missing. |
| `CASEWORKER_TOKEN` | Dashboard password. Auto-generated if missing. |
| `PORT` | Default 8080. |

To demo on real phones, deploy with HTTPS (Render, Railway, Fly.io, etc.). Phones block GPS, motion sensors and the microphone on plain HTTP.

## Demo script (3 minutes)

1. Open the calculator, type `1234=`. Tap **"I was sexually assaulted"** in **Ask**. The AI explains the 72-hour window and points her to a one-stop centre.
2. Go to **Report** and submit an anonymous report, ticking "still happening" and the help she needs. She gets a case ID and code.
3. On the **dashboard**, the case shows at the top as URGENT. Set it to "referred" and send a message.
4. Back on the phone, open **My cases**. She sees the caseworker's reply and answers.
5. Show **Services**, **Quick exit** and **shake-to-SOS**.

## Before real-world use

- **Service directory:** `app/services.json` contains **sample** entries. Only the police and ambulance numbers are real. Replace the rest with services your team has confirmed with partners (NGOs, one-stop centres, Women & Social Affairs offices).
- **Translations:** the Amharic and Afaan Oromoo text are drafts. Have native speakers and a GBV specialist review them.
- **Production security:**
  - use a real database and a key management service (KMS);
  - give each caseworker their own account, with audit logs;
  - use HTTPS only;
  - set a data-retention policy and a consent text.
- **Shake-to-SOS:** in a web app this only works while the app is open. A native Android build would be needed for background detection and SMS sent with no tap.

## Project layout

```
app/                 survivor PWA (static files)
  index.html         screens: Ask, Report, Services, SOS, More
  app.js             chat, reporting + offline outbox, case follow-up, services, SOS, disguise
  content.js         learn content, quiz, risk check, offline AI guidance
  services.json      service directory (shared with the AI prompt)
  i18n.js            translations
  dashboard.html     caseworker dashboard
server/server.js     API: encrypted reports, case messaging, AI chat, static hosting
```
