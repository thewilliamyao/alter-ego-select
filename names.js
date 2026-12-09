/* Alter ego names, from the Alter Egos Show Sheet's "Alter Ego Name" column (Nov 28, checked again Nov 29), and from William
   since: Dec 3 "kurt is Acid Rain", "ryan is Vessel", "nora is now ENNØIA / ἔννοια (Prounounced - En noyah)" (the Greek is
   where the name comes from; the plate shows ENNØIA), "hew is Chairman Hew but the Chairman looks like the attachment"
   (his picture: the h with a stroke through it, ħ; the plate is in capitals, so it shows the capital, Ħ) and "Nenna's alter
   ego is NeoNoir", corrected Dec 4: "it's actually NneoNnoir" (the plate shows NNEONNOIR), Dec 7 "Rafia is Daisy
   Chainbreaker" (the plate shows DAISY CHAINBREAKER) and Dec 9 "change eshan's name to The Algorithm" (the plate shows THE
   ALGORITHM). Every page shows these instead of the real names. A fighter without one keeps its real name (since Dec 9:
   Tiffany and Galt). Keyed by the fighter's media folder (roster.js `dir`);
   spelled the way each person wrote it.
   How the announcer says them is in tools/announcer.py (SAY). */
window.ALTER_EGO_NAMES = {
  nujum: 'the harbinger',
  ian: '9114',
  rafia: 'Daisy Chainbreaker',
  nnenna: 'NneoNnoir',
  gwen: 'Balladeer of Cups',
  ceren: 'Cherry Pie',
  noora: 'ENNØIA',
  betty: 'Dr. Betty & Coriander',
  william: 'Golden Boy',
  max: 'Dr. Dell',
  ryan: 'Vessel',
  kurt: 'Acid Rain',
  lingwu: "Let's Start Again",
  seeha: 'Seo',
  hew: 'Cħairman Hew',
  eshaan: 'The Algorithm',
};

/* The show order (Dec 8), and with it every fighter's number ("No.05" on the name plates). Act 1: the harbinger, Let's Start
   Again, Vessel, Dr. Dell, Golden Boy; Act 2: Seo, Chairman Hew, Dr. Betty & Coriander, Eshaan (The Algorithm since Dec 9),
   Cherry Pie; Act 3: ENNØIA,
   NneoNnoir, Acid Rain, Daisy Chainbreaker, 9114. The fighters who aren't in it come after, in their roster order (16 Tiffany,
   17 Gwen, 18 Galt), and a fighter added later and not listed gets the next number. Only the numbers follow it: the cards keep
   their places (media/roster.js's order). Keyed like the names. */
window.ALTER_EGO_SHOW_ORDER = ['nujum', 'lingwu', 'ryan', 'max', 'william', 'seeha', 'hew', 'betty', 'eshaan', 'ceren',
  'noora', 'nnenna', 'kurt', 'rafia', 'ian', 'tiffany', 'gwen', 'galt'];
(() => {   // renumber media/roster.js's fighters (every page loads it just before this file)
  const order = window.ALTER_EGO_SHOW_ORDER, fighters = (window.ALTER_EGO_MEDIA || {}).fighters || [];
  let next = order.length;
  for (const f of fighters) { const i = order.indexOf(f.dir); f.no = i >= 0 ? i + 1 : ++next; }
})();
