/* Bridge — interface language.
   English by default; Lithuanian when the computer's language is Lithuanian.
   The texts in the code and in index.html are written in Lithuanian and translated here. */
(() => {
  const forced = (window.bridge && window.bridge.env && window.bridge.env.lang) || '';
  const LT = forced ? forced === 'lt' : (navigator.language || '').toLowerCase().startsWith('lt');

  const EN = {
    // 1.2
    'Vaizdo kokybė': 'Picture quality', 'Greitis': 'Speed', 'Balansas': 'Balanced', 'Kokybė': 'Quality',
    'Pokalbis': 'Chat', 'Siųsti failą': 'Send a file', 'Siųsti iškarpinę į kitą kompiuterį': 'Send your clipboard to the other computer',
    'Paimti kito kompiuterio iškarpinę': "Get the other computer's clipboard", 'Rašyk žinutę…': 'Type a message…',
    'Paleisk failą – jis bus nusiųstas į kitą kompiuterį': 'Drop a file to send it to the other computer',
    'Prisiminti slaptažodį šiame kompiuteryje': 'Remember the password on this computer',
    'Failas per didelis (daugiausia 500 MB)': 'The file is too big (500 MB at most)', 'Iškarpinė tuščia': 'The clipboard is empty',
    'Iškarpinė nusiųsta': 'Clipboard sent', 'Gauta iškarpinė – gali įklijuoti': 'Clipboard received – you can paste it',
    'Jungtis': 'Connect', 'Pašalinti': 'Remove', 'Slaptažodžio nepavyko atkurti – įvesk jį dar kartą': 'Could not read the saved password – type it again',
    // index.html
    'Jungiamasi prie tinklo…': 'Connecting to the network…',
    'Šis kompiuteris': 'This computer',
    'Duok šiuos duomenis tam, kas prisijungs prie šio kompiuterio.': 'Give these details to the person who will connect to this computer.',
    'Tavo ID': 'Your ID',
    'Slaptažodis': 'Password',
    'Naujas slaptažodis': 'New password',
    'Kopijuoti ID ir slaptažodį': 'Copy ID and password',
    'Leisti valdyti pelę ir klaviatūrą': 'Allow control of mouse and keyboard',
    'Nuolatinis slaptažodis (prisijungti kai manęs nėra)': 'Permanent password (connect when nobody is here)',
    'Išsaugoti': 'Save',
    'Paleisti kartu su kompiuteriu': 'Start with the computer',
    'Prisijungęs:': 'Connected:',
    'Atjungti': 'Disconnect',
    'Prisijungti prie kito kompiuterio': 'Connect to another computer',
    'Įvesk kito kompiuterio ID ir slaptažodį.': "Enter the other computer's ID and password.",
    'Kompiuterio ID': 'Computer ID',
    'Prisijungti': 'Connect',
    'Ryšys tarp kompiuterių šifruojamas (WebRTC). Niekam neduok slaptažodžio, jei nenori, kad galėtų valdyti tavo kompiuterį.':
      "The connection between computers is encrypted (WebRTC). Don't share your password with anyone you don't want controlling your computer.",
    'Valdymas įjungtas/išjungtas': 'Control on/off',
    'Ieškoti atnaujinimų': 'Check for updates',
    '⛶ Visas ekranas': '⛶ Full screen',
    'Bent 8 simboliai': 'At least 8 characters',
    'Paskutiniai': 'Recent',
    'Atsijungti': 'Disconnect',
    'Laukiama vaizdo…': 'Waiting for the picture…',
    // app.js
    'Išsaugotas — įvesk naują, jei nori pakeisti': 'Saved — type a new one to change it',
    'Sukurtas naujas slaptažodis': 'New password created',
    'Nukopijuota': 'Copied',
    'Nuolatinis slaptažodis išjungtas': 'Permanent password turned off',
    'Slaptažodis turi būti bent 8 simbolių': 'The password must be at least 8 characters',
    'Nuolatinis slaptažodis išsaugotas': 'Permanent password saved',
    'Atjungei vartotoją': 'You disconnected the user',
    'Pasiruošęs priimti prisijungimą': 'Ready for connections',
    'Atsijungta nuo tinklo, jungiamasi iš naujo…': 'Disconnected from the network, reconnecting…',
    'Nėra ryšio su tinklu. Bandoma iš naujo…': 'No network connection. Retrying…',
    '⚠️ Per daug neteisingų slaptažodžių — prisijungimai užblokuoti 1 min.': '⚠️ Too many wrong passwords — connections blocked for 1 min.',
    'Vartotojas atsijungė': 'The user disconnected',
    'Ryšys nutrūko': 'Connection lost',
    'Nežinomas kompiuteris': 'Unknown computer',
    'Nepavyko užfiksuoti ekrano: ': 'Could not capture the screen: ',
    'Kažkas prisijungęs prie šio kompiuterio': 'Someone is connected to this computer',
    'nerastas ekranas': 'screen not found',
    'Kompiuteris': 'Computer',
    'ID turi būti 9 skaitmenys': 'The ID must be 9 digits',
    'Tai šio kompiuterio ID': "That is this computer's ID",
    'Įvesk slaptažodį': 'Enter the password',
    'Jungiamasi…': 'Connecting…',
    'Kompiuteris neatsako. Patikrink ID ir ar ten įjungtas Bridge.': 'The computer does not answer. Check the ID and that Bridge is running there.',
    'Kompiuteris su tokiu ID neprisijungęs prie tinklo.': 'No computer with this ID is online.',
    'Ryšio klaida: ': 'Connection error: ',
    'Neteisingas slaptažodis.': 'Wrong password.',
    'Prie šio kompiuterio jau kažkas prisijungęs.': 'Someone is already connected to this computer.',
    'Per daug neteisingų bandymų. Palauk minutę.': 'Too many wrong attempts. Wait a minute.',
    'Kitas kompiuteris negali rodyti ekrano.': 'The other computer cannot share its screen.',
    'Prisijungti neleista.': 'Connection not allowed.',
    'Kitas kompiuteris nutraukė ryšį': 'The other computer ended the connection',
    'Kitas kompiuteris išjungė valdymą — tik peržiūra': 'The other computer turned off control — view only',
    '👁️ Tik peržiūra': '👁️ View only',
    '🖱️ Valdau': '🖱️ Controlling',
    '👁️ Žiūriu': '👁️ Viewing',
    'Atsijungei': 'You disconnected',
  };

  const t = (s) => (LT ? s : (EN[s] !== undefined ? EN[s] : s));
  t.LT = LT;
  t.idTaken = (sec) => LT ? `ID dar užimtas tinkle, bandoma vėl po ${sec} s…` : `ID is still taken on the network, retrying in ${sec} s…`;
  t.sending = (n) => LT ? `📤 Siunčiamas failas: ${n}…` : `📤 Sending ${n}…`;
  t.sent = (n) => LT ? `✓ Failas nusiųstas: ${n}` : `✓ Sent ${n}`;
  t.receiving = (n) => LT ? `📥 Gaunamas failas: ${n}…` : `📥 Receiving ${n}…`;
  t.received = (n) => LT ? `📁 Gautas failas: ${n} (spausk – parodyti)` : `📁 Received ${n} (click to show)`;
  t.joined = (name) => LT ? `🔴 ${name} prisijungė prie šio kompiuterio` : `🔴 ${name} connected to this computer`;
  t.copyText = (id, pw) => LT ? `Bridge ID: ${id}\nSlaptažodis: ${pw}` : `Bridge ID: ${id}\nPassword: ${pw}`;

  // Translate the static page (text, title and placeholder)
  function translatePage() {
    document.documentElement.lang = LT ? 'lt' : 'en';
    if (LT) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const raw = n.nodeValue, key = raw.trim();
      if (key && EN[key] !== undefined) n.nodeValue = raw.replace(key, EN[key]);
    }
    for (const el of document.querySelectorAll('[title],[placeholder]')) {
      for (const a of ['title', 'placeholder']) {
        const v = el.getAttribute(a);
        if (v && EN[v] !== undefined) el.setAttribute(a, EN[v]);
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', translatePage); else translatePage();

  window.t = t;
})();
