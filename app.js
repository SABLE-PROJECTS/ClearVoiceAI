/* =====================================================================
   ClearVoice — app.js
   Plain vanilla JavaScript. No frameworks, no build step.

   What this file does, top to bottom:
   1. Configuration (which Gemini model, where keys are stored).
   2. The list of supported languages.
   3. Short spoken UI messages ("Reading…", errors) in a few languages.
   4. Helper functions (speak aloud, show status, resize image).
   5. The Gemini prompt + the network call.
   6. Wiring the buttons together and starting the app.
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. CONFIGURATION
   ------------------------------------------------------------------- */

// The Gemini model. It is multimodal (accepts an image + text) and works on
// Google's free tier. If Google renames models later, change ONLY this line.
const GEMINI_MODEL = 'gemini-2.0-flash';

// The Gemini REST endpoint. The API key is added as a query parameter at call time.
const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/' +
  GEMINI_MODEL + ':generateContent';

// Keys under which we store small bits of data in this browser only.
const STORAGE = {
  apiKey: 'clearvoice_api_key',   // the user's own Gemini key (never leaves this device except to Google)
  lang: 'clearvoice_lang',        // the chosen language code, e.g. "hi-IN"
  lastResult: 'clearvoice_last_result', // optional cache of the last explanation
};


/* ---------------------------------------------------------------------
   2. SUPPORTED LANGUAGES
   - "label"   : shown in the dropdown, in the native script so users can find it
   - "english" : the language name we send to Gemini so it replies in that language
   - "code"    : the speech code used by the phone's text-to-speech voice
   ------------------------------------------------------------------- */
const LANGUAGES = [
  { label: 'English',            english: 'English',   code: 'en-US' },
  { label: 'हिन्दी (Hindi)',       english: 'Hindi',     code: 'hi-IN' },
  { label: 'ਪੰਜਾਬੀ (Punjabi)',    english: 'Punjabi',   code: 'pa-IN' },
  { label: 'বাংলা (Bengali)',     english: 'Bengali',   code: 'bn-IN' },
  { label: 'தமிழ் (Tamil)',       english: 'Tamil',     code: 'ta-IN' },
  { label: 'తెలుగు (Telugu)',     english: 'Telugu',    code: 'te-IN' },
  { label: 'मराठी (Marathi)',      english: 'Marathi',   code: 'mr-IN' },
  { label: 'ગુજરાતી (Gujarati)',  english: 'Gujarati',  code: 'gu-IN' },
  { label: 'ಕನ್ನಡ (Kannada)',     english: 'Kannada',   code: 'kn-IN' },
  { label: 'മലയാളം (Malayalam)',  english: 'Malayalam', code: 'ml-IN' },
  { label: 'اردو (Urdu)',          english: 'Urdu',      code: 'ur-IN' },
  { label: 'Español (Spanish)',    english: 'Spanish',   code: 'es-ES' },
  { label: 'Français (French)',    english: 'French',    code: 'fr-FR' },
  { label: 'العربية (Arabic)',     english: 'Arabic',    code: 'ar-SA' },
];


/* ---------------------------------------------------------------------
   3. SHORT SPOKEN UI MESSAGES
   These are the fixed app messages (status + errors). The actual EXPLANATION
   of the photo is always produced by Gemini in the chosen language.
   We translate these fixed messages for the most locally relevant languages
   (English, Hindi, Punjabi) and fall back to English for the rest.
   ------------------------------------------------------------------- */
const UI_STRINGS = {
  'en-US': {
    reading:  'Reading the photo. Please wait.',
    noKey:    'Please add your Gemini key in Settings first. Tap Settings below.',
    network:  "I couldn't connect. Please check your internet and try again.",
    badImage: "I couldn't read that clearly. Please try again with better light and hold the camera steady.",
    keyError: 'Your key does not seem to work. Please open Settings and check it.',
    rate:     'There are too many requests right now. Please wait a minute and try again.',
    generic:  'Something went wrong. Please try again.',
    saved:    'Saved.',
    cleared:  'The saved result was cleared.',
    ready:    'Ready. Tap the big button to take a photo.',
  },
  'hi-IN': {
    reading:  'तस्वीर पढ़ रहा हूँ। कृपया रुकें।',
    noKey:    'कृपया पहले सेटिंग में अपनी कुंजी डालें। नीचे सेटिंग दबाएँ।',
    network:  'मैं जुड़ नहीं पाया। कृपया अपना इंटरनेट जाँचें और फिर कोशिश करें।',
    badImage: 'मैं इसे साफ़ नहीं पढ़ पाया। कृपया अच्छी रोशनी में और कैमरा स्थिर रखकर फिर कोशिश करें।',
    keyError: 'आपकी कुंजी काम नहीं कर रही। कृपया सेटिंग खोलकर जाँचें।',
    rate:     'अभी बहुत अनुरोध हैं। कृपया एक मिनट रुककर फिर कोशिश करें।',
    generic:  'कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।',
    saved:    'सहेज लिया गया।',
    cleared:  'सहेजा गया परिणाम हटा दिया गया।',
    ready:    'तैयार। तस्वीर लेने के लिए बड़ा बटन दबाएँ।',
  },
  'pa-IN': {
    reading:  'ਤਸਵੀਰ ਪੜ੍ਹ ਰਿਹਾ ਹਾਂ। ਕਿਰਪਾ ਕਰਕੇ ਉਡੀਕੋ।',
    noKey:    'ਕਿਰਪਾ ਕਰਕੇ ਪਹਿਲਾਂ ਸੈਟਿੰਗ ਵਿੱਚ ਆਪਣੀ ਕੁੰਜੀ ਪਾਓ। ਹੇਠਾਂ ਸੈਟਿੰਗ ਦਬਾਓ।',
    network:  'ਮੈਂ ਜੁੜ ਨਹੀਂ ਸਕਿਆ। ਕਿਰਪਾ ਕਰਕੇ ਆਪਣਾ ਇੰਟਰਨੈੱਟ ਜਾਂਚੋ ਅਤੇ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
    badImage: 'ਮੈਂ ਇਸਨੂੰ ਸਾਫ਼ ਨਹੀਂ ਪੜ੍ਹ ਸਕਿਆ। ਕਿਰਪਾ ਕਰਕੇ ਚੰਗੀ ਰੌਸ਼ਨੀ ਵਿੱਚ ਅਤੇ ਕੈਮਰਾ ਸਥਿਰ ਰੱਖ ਕੇ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
    keyError: 'ਤੁਹਾਡੀ ਕੁੰਜੀ ਕੰਮ ਨਹੀਂ ਕਰ ਰਹੀ। ਕਿਰਪਾ ਕਰਕੇ ਸੈਟਿੰਗ ਖੋਲ੍ਹ ਕੇ ਜਾਂਚੋ।',
    rate:     'ਹੁਣੇ ਬਹੁਤ ਬੇਨਤੀਆਂ ਹਨ। ਕਿਰਪਾ ਕਰਕੇ ਇੱਕ ਮਿੰਟ ਰੁਕ ਕੇ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
    generic:  'ਕੁਝ ਗੜਬੜ ਹੋ ਗਈ। ਕਿਰਪਾ ਕਰਕੇ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
    saved:    'ਸੰਭਾਲ ਲਿਆ ਗਿਆ।',
    cleared:  'ਸੰਭਾਲਿਆ ਨਤੀਜਾ ਹਟਾ ਦਿੱਤਾ ਗਿਆ।',
    ready:    'ਤਿਆਰ। ਤਸਵੀਰ ਲੈਣ ਲਈ ਵੱਡਾ ਬਟਨ ਦਬਾਓ।',
  },
};

// Look up a fixed message in the chosen language, falling back to English.
function t(key) {
  const code = getLangCode();
  const table = UI_STRINGS[code] || UI_STRINGS['en-US'];
  return table[key] || UI_STRINGS['en-US'][key] || '';
}


/* ---------------------------------------------------------------------
   4. SMALL HELPERS
   ------------------------------------------------------------------- */

// Grab elements once for convenience.
const el = {
  mainScreen:     document.getElementById('main-screen'),
  settingsScreen: document.getElementById('settings-screen'),
  photoInput:     document.getElementById('photo-input'),
  status:         document.getElementById('status'),
  result:         document.getElementById('result'),
  resultText:     document.getElementById('result-text'),
  replayBtn:      document.getElementById('replay-btn'),
  settingsBtn:    document.getElementById('settings-btn'),
  backBtn:        document.getElementById('back-btn'),
  langSelect:     document.getElementById('lang-select'),
  apiKeyInput:    document.getElementById('api-key-input'),
  saveBtn:        document.getElementById('save-settings-btn'),
  clearCacheBtn:  document.getElementById('clear-cache-btn'),
  settingsStatus: document.getElementById('settings-status'),
};

// Read the saved language code, defaulting to English.
function getLangCode() {
  return localStorage.getItem(STORAGE.lang) || 'en-US';
}

// Find the full language object for the current code.
function getCurrentLanguage() {
  const code = getLangCode();
  return LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];
}

// Show a message on the main screen and (optionally) read it aloud.
function setStatus(message, alsoSpeak) {
  el.status.textContent = message;
  if (alsoSpeak) speak(message);
}

// Read text aloud using the phone's built-in speech. Gracefully does nothing
// if speech is unavailable, and never throws.
function speak(text) {
  try {
    if (!('speechSynthesis' in window) || !text) return;

    // Stop anything currently being spoken so messages don't overlap.
    window.speechSynthesis.cancel();

    const utter = new SpeechSynthesisUtterance(text);
    const langCode = getLangCode();
    utter.lang = langCode;
    utter.rate = 0.95; // slightly slower — easier for elderly listeners

    // Try to pick a voice that matches the language; otherwise use the default.
    const voice = pickVoice(langCode);
    if (voice) utter.voice = voice;

    window.speechSynthesis.speak(utter);
  } catch (err) {
    // Speech is a "nice to have"; if it fails we simply skip it. The text is
    // still shown on screen, so the user is never blocked.
    console.warn('Speech failed (non-fatal):', err);
  }
}

// Choose the best available voice for a language code (e.g. "hi-IN").
function pickVoice(langCode) {
  const voices = window.speechSynthesis.getVoices() || [];
  const lower = langCode.toLowerCase();
  const base = lower.split('-')[0]; // "hi-IN" -> "hi"
  return (
    voices.find((v) => v.lang && v.lang.toLowerCase() === lower) ||   // exact match
    voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(base)) || // same language
    null
  );
}

// Voices can load a moment after the page does. When they arrive, we do nothing
// special — pickVoice() simply finds them the next time we speak.
if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {};
}

// Shrink and re-encode the photo so uploads are fast and reliable.
// Returns { base64, mimeType }. Large phone photos are downscaled to ~1024px.
function processImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      try {
        const maxDim = 1024;
        let { width, height } = img;

        // Scale down only if the image is bigger than maxDim on either side.
        if (width > maxDim || height > maxDim) {
          const scale = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);

        // JPEG at 85% quality keeps text sharp while staying small.
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve({ base64: dataUrl.split(',')[1], mimeType: 'image/jpeg' });
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the image file.'));
    };

    img.src = objectUrl;
  });
}


/* ---------------------------------------------------------------------
   5. THE GEMINI PROMPT + NETWORK CALL
   ------------------------------------------------------------------- */

// Build the instruction we send to Gemini. It asks for a strict JSON reply so
// the app can handle the result reliably, and it bakes in the medicine SAFETY
// RULES so they can never be skipped.
function buildPrompt(languageEnglishName) {
  return (
`You are ClearVoice, a gentle assistant that helps elderly and low-literacy people understand printed text in a photo.

Read the printed text in the image. Then reply with ONE JSON object and NOTHING else (no markdown, no code fences). The JSON must have exactly these fields:
{
  "readable": true or false,
  "is_medicine": true or false,
  "explanation": "the plain-language explanation, written entirely in ${languageEnglishName}"
}

Write "explanation" in very simple, warm, short sentences suitable for an elderly person. Avoid technical jargon. Write it entirely in ${languageEnglishName}.

IF THE IMAGE IS BLURRY, DARK, OR THE TEXT CANNOT BE READ CLEARLY:
- Set "readable" to false.
- Set "explanation" to a short, calm message in ${languageEnglishName} that says the photo was not clear and asks the person to try again with better light and a steady hand. Do NOT guess at the content.

IF THE PHOTO SHOWS A MEDICINE LABEL, MEDICINE BOX, OR PHARMACY PACKAGING:
- Set "is_medicine" to true.
- Structure "explanation" in this exact order:
  1. The medicine's name and what category it is (for example: pain reliever, antibiotic).
  2. What it is commonly used for.
  3. The dosage instructions EXACTLY AS PRINTED on the box or label, restated in plain words.
  4. A simple explanation of how it works in the body.
  5. Any warnings that are ALREADY PRINTED on the label (allergies, do not mix with alcohol, pregnancy, expiry date, and so on).
- Then end with this line, translated into ${languageEnglishName}: "Always confirm with a pharmacist or doctor before taking this or giving it to a child."

CRITICAL SAFETY RULES FOR MEDICINE — NEVER BREAK THESE:
- Only read and restate what is ACTUALLY PRINTED on the packaging.
- NEVER calculate, infer, or suggest a personalised dose based on age, weight, or symptoms.
- NEVER invent dosage numbers or instructions that are not printed on the label.
- If the dosage is not printed or not readable, say so honestly instead of guessing.

IF THE PHOTO IS NOT A MEDICINE (a form, a notice, a schedule, a letter, and so on):
- Set "is_medicine" to false.
- Set "explanation" to a short, plain summary of what the text says and what the person likely needs to do or know, in ${languageEnglishName}.`
  );
}

// A tiny custom error so we can attach a "kind" (which maps to a friendly message).
class AppError extends Error {
  constructor(kind) {
    super(kind);
    this.kind = kind; // one of: 'network' | 'keyError' | 'rate' | 'badImage' | 'generic'
  }
}

// Send the image + prompt to Gemini and return the parsed { readable, is_medicine, explanation }.
async function askGemini(base64, mimeType, apiKey, languageEnglishName) {
  const requestBody = {
    contents: [
      {
        parts: [
          { text: buildPrompt(languageEnglishName) },
          { inlineData: { mimeType: mimeType, data: base64 } },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json', // ask Gemini to return clean JSON
      temperature: 0.2,                     // low = factual and consistent (important for medicine)
    },
  };

  let response;
  try {
    response = await fetch(GEMINI_URL + '?key=' + encodeURIComponent(apiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });
  } catch (networkErr) {
    // fetch() only rejects on network problems (offline, DNS, etc.).
    throw new AppError('network');
  }

  // Map HTTP error codes to friendly categories.
  if (!response.ok) {
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new AppError('keyError'); // usually a bad/missing/blocked key
    }
    if (response.status === 429) {
      throw new AppError('rate');     // too many requests / quota
    }
    throw new AppError('generic');    // 500s and anything else
  }

  const data = await response.json();

  // Pull the text out of Gemini's response shape: candidates[0].content.parts[].text
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const rawText = parts.map((p) => p.text || '').join('').trim();

  if (!rawText) {
    // Response with no usable text (rare) — treat as an unclear photo.
    throw new AppError('badImage');
  }

  // Parse the JSON. We strip any stray code fences just in case.
  const cleaned = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (parseErr) {
    // If Gemini didn't return valid JSON, fall back to using the whole reply as
    // the explanation so the user still gets something useful.
    parsed = { readable: true, is_medicine: false, explanation: cleaned };
  }

  return parsed;
}


/* ---------------------------------------------------------------------
   6. MAIN FLOW: what happens when the user picks a photo
   ------------------------------------------------------------------- */

async function handlePhoto(file) {
  if (!file) return;

  // Clear any previous result.
  el.result.hidden = true;
  el.resultText.textContent = '';

  // 1) Make sure the user has entered an API key.
  const apiKey = (localStorage.getItem(STORAGE.apiKey) || '').trim();
  if (!apiKey) {
    setStatus(t('noKey'), true);
    return;
  }

  // 2) Tell the user we're working (shown AND spoken).
  setStatus(t('reading'), true);

  try {
    // 3) Prepare the image (resize + base64).
    const { base64, mimeType } = await processImage(file);

    // 4) Ask Gemini.
    const lang = getCurrentLanguage();
    const result = await askGemini(base64, mimeType, apiKey, lang.english);

    // 5) Handle an unreadable photo honestly (Gemini set readable=false).
    if (result && result.readable === false) {
      // Gemini's explanation is already a calm "try again" message in the user's language.
      const msg = result.explanation || t('badImage');
      setStatus('', false);
      showExplanation(msg);
      return;
    }

    // 6) Show and speak the explanation.
    const explanation = (result && result.explanation) ? result.explanation : t('generic');
    setStatus('', false);
    showExplanation(explanation);

  } catch (err) {
    // Turn any error into a plain, reassuring message — never a raw error dump.
    handleError(err);
  }
}

// Display the explanation, read it aloud, and cache it so "Read Again" works
// and so it survives navigating away (this cache is easy to clear in Settings).
function showExplanation(text) {
  el.resultText.textContent = text;
  el.result.hidden = false;
  speak(text);

  try {
    localStorage.setItem(STORAGE.lastResult, text);
  } catch (e) {
    // Storage full or blocked — not important, ignore.
  }
}

// Convert an error into a friendly spoken + shown message.
function handleError(err) {
  let key = 'generic';
  if (err instanceof AppError) {
    if (err.kind === 'network') key = 'network';
    else if (err.kind === 'keyError') key = 'keyError';
    else if (err.kind === 'rate') key = 'rate';
    else if (err.kind === 'badImage') key = 'badImage';
    else key = 'generic';
  } else {
    // Errors from image processing usually mean the photo couldn't be used.
    key = 'badImage';
  }
  console.warn('Handled error:', err);
  setStatus(t(key), true);
}


/* ---------------------------------------------------------------------
   7. SETTINGS + SCREEN NAVIGATION
   ------------------------------------------------------------------- */

function showMainScreen() {
  el.settingsScreen.hidden = true;
  el.mainScreen.hidden = false;
}

function showSettingsScreen() {
  window.speechSynthesis && window.speechSynthesis.cancel(); // stop any speech
  el.mainScreen.hidden = true;
  el.settingsScreen.hidden = false;
  // Pre-fill the fields with what is currently saved.
  el.apiKeyInput.value = localStorage.getItem(STORAGE.apiKey) || '';
  el.langSelect.value = getLangCode();
  el.settingsStatus.textContent = '';
}

function saveSettings() {
  const key = el.apiKeyInput.value.trim();
  const lang = el.langSelect.value;

  localStorage.setItem(STORAGE.apiKey, key);
  localStorage.setItem(STORAGE.lang, lang);

  // Confirm in the (now updated) chosen language, and speak it.
  el.settingsStatus.textContent = t('saved');
  speak(t('saved'));
}

function clearCachedResult() {
  localStorage.removeItem(STORAGE.lastResult);
  el.result.hidden = true;
  el.resultText.textContent = '';
  el.settingsStatus.textContent = t('cleared');
  speak(t('cleared'));
}

// Fill the language dropdown from the LANGUAGES list.
function buildLanguageDropdown() {
  el.langSelect.innerHTML = '';
  LANGUAGES.forEach((l) => {
    const opt = document.createElement('option');
    opt.value = l.code;
    opt.textContent = l.label;
    el.langSelect.appendChild(opt);
  });
  el.langSelect.value = getLangCode();
}


/* ---------------------------------------------------------------------
   8. PWA SERVICE WORKER REGISTRATION
   Lets the app be installed and opens offline (results still need internet).
   ------------------------------------------------------------------- */
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    // Register after load so it never slows the first paint.
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js')
        .catch((err) => console.warn('Service worker registration failed:', err));
    });
  }
}


/* ---------------------------------------------------------------------
   9. START THE APP
   ------------------------------------------------------------------- */
function init() {
  buildLanguageDropdown();

  // Wire up the buttons.
  el.photoInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    handlePhoto(file);
    // Reset the input so choosing the SAME file again still fires 'change'.
    e.target.value = '';
  });

  el.replayBtn.addEventListener('click', () => {
    if (el.resultText.textContent) speak(el.resultText.textContent);
  });

  el.settingsBtn.addEventListener('click', showSettingsScreen);
  el.backBtn.addEventListener('click', showMainScreen);
  el.saveBtn.addEventListener('click', saveSettings);
  el.clearCacheBtn.addEventListener('click', clearCachedResult);

  // If there is a cached result from last time, show it (but don't auto-speak).
  const cached = localStorage.getItem(STORAGE.lastResult);
  if (cached) {
    el.resultText.textContent = cached;
    el.result.hidden = false;
  }

  // First-run guidance: if no key yet, gently point the user to Settings.
  const hasKey = (localStorage.getItem(STORAGE.apiKey) || '').trim();
  if (!hasKey) {
    setStatus(t('noKey'), false);
  } else {
    setStatus(t('ready'), false);
  }

  registerServiceWorker();
}

// Run once the page is ready.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
