# Bruh Enat — GBV Safety & Awareness App (hackathon prototype)

A mobile-first app for preventing gender-based violence. It sends emergency alerts, teaches people about GBV, and helps catch danger early.

## Run it

```bash
cd app && python3 -m http.server 8000
```

Open `http://localhost:8000` on your phone. Use HTTPS for a real demo (motion sensors, GPS and the microphone only work over HTTPS). Netlify, Vercel or GitHub Pages work. The app opens as a **calculator**: type `1234` then `=` to get in.

## Features

| Feature | Challenge track | What it does |
|---|---|---|
| **Shake to alert** | Early intervention | 4 hard shakes within 2 s start the SOS. Single bumps and dropped phones (free-fall, then impact) are ignored to cut false alarms. |
| **Hold-to-SOS + cancel countdown** | Early intervention | Hold the button 1.2 s, then a 5 s countdown with "I'm safe — cancel" (the length can be changed). |
| **SMS with GPS location** | Early intervention | Pre-fills an SMS to trusted contacts with a Google Maps link to where you are. |
| **One-tap call to police (991)** | Early intervention | Works offline. |
| **Audio evidence recording** | Support | Records up to 5 minutes once the alert fires. The file is saved on the device. |
| **Calculator disguise + PIN** | Safety | An abuser who checks the phone only sees a calculator. |
| **Quick exit** | Safety | Hides the app at once and opens Google. |
| **Fake incoming call** | Prevention | A believable excuse to leave a dangerous situation. |
| **Learn + quiz** | Education | Types of GBV, rights, warning signs, how to help a friend, what to do after an assault. |
| **Private risk check** | Risk identification | A weighted danger-assessment checklist that gives a low/medium/high result with advice. Nothing leaves the phone. |
| **Multilingual** | Multilingual | English, Amharic and Afaan Oromoo (drafts that need native review). |
| **Works offline (PWA)** | Accessibility | A service worker caches the app, so it runs with no data connection. |

## Be honest with the judges about these limits

1. **Alerting police directly** needs a partnership or API with the police or a 24/7 dispatch centre. This prototype pre-fills the SMS and the 991 call. `window.BE_ALERT_ENDPOINT` is the hook for posting alerts to a responder dashboard.
2. **A web app can only detect shakes while it is open on screen.** For background detection with the screen off, and for sending SMS automatically with no tap, build the production version natively (Android foreground service + `SmsManager`, or Flutter/React Native).
3. **"AI" shake detection:** the current detector uses rules (thresholds, jolt counting, free-fall filtering). Next step: record real shake and non-shake data (walking, running, riding a bajaj) and train a small on-device model, e.g. TensorFlow Lite.

## Roadmap ideas

- **AI chat assistant** in Amharic, Afaan Oromoo and Tigrinya that answers questions about rights and services, with answers checked against trusted sources.
- **Service map** of one-stop centres, shelters, legal aid and health posts.
- **Anonymous reporting** for witnesses, with a moderation dashboard for NGOs.
- **Check-in timer**: "If I don't check in by 9 pm, alert my contacts."
- **Voice trigger** using a code word.
- **Feature phone / USSD + SMS version**, for users who don't have smartphones.
- **Encrypted cloud backup of evidence**, so it survives if the phone is taken.

## Files

- `app/index.html` — screens
- `app/app.js` — SOS flow, shake detection, disguise, contacts, quiz, risk check
- `app/content.js` — educational content, quiz, risk questions, helplines
- `app/i18n.js` — translations
- `app/sw.js`, `app/manifest.json` — offline / installable PWA

⚠️ Before any public use, have educational content and helpline numbers checked by a local GBV organisation.
