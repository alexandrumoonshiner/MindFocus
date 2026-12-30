# Mind Focus 2.0.1 · Validare

În Control, apasă pe ribbonul Anchor pentru editare sau Reconnect 5 minute când proiectul este deschis și timerul este inactiv. În History → Mind Park → Link to Plan poți asocia un gând unui Achievement deschis sau unei Recurrence active. Resolved directly închide punctual gândul preluat într-un Achievement și păstrează legătura. Actualizarea de la 2.0 folosește aceeași schemă de date.

Node 24.24.0, npm test. 43 de teste reușite, zero erori. Jurnalul rulării este inclus în tests/results.txt. Timpul și datele din scenarii sunt simulate.

Verificări automate
- Jurnal v1–v3, schemă v4, validare, schimbări concurente, restaurare din date criptate, migrare și sincronizare criptată cu GitHub simulat. Testul reproduce schimburile PC → telefon → PC cu date fictive.
- Anchor, decupare la miezul nopții, durată efectivă, progres manual, Fast Entry, ambele tipuri de clasificare.
- Mind Park în șapte moduri, captura înainte de miezul nopții salvată după, stare, rezolvare, vizualizare și export. Prima finalizare a unei acțiuni, întreruperea unui Switch și reutilizarea recurenței.
- Control, Plan, History, editare, polaritate, preluare în Plan și editare de notițe într-o simulare DOM. Web Audio simulat pentru bucla de fundal, tonalitate, fază, volum și secvența finală. Integritatea resurselor din cache și verificări sintactice ale modulelor.

Testul Playwright de browser a fost blocat la lansare. Lipsește executabilul Chromium din mediul disponibil. Rămân de confirmat pe dispozitive aspectul, tastatura virtuală, redarea efectivă, încărcarea offline, migrarea IndexedDB în browser și sincronizarea prin GitHub real.

## Probe recomandate după publicare

1. Confirmă v2.0.1 și datele vechi pe ambele dispozitive, inclusiv o reflecție anterioară. Verifică o copie de rezervă criptată.
2. Alege o ancoră de zece minute. Pornește Reconnect, întrerupe la două minute și verifică timpul efectiv și progresul manual în cele trei pagini.
3. Pornește Focus de șase minute prin Fast Entry. Ascultă în alt tab marcajul la 05:00 și semnalul la 06:00. Reglează volumul. Repetă cu OFF.
4. În timpul sesiunii, deschide Mind Park, scrie două rânduri și salvează după 20 de secunde. Verifică timpul deschiderii, marcajul, contorul și activitatea. Închide o intrare ca Noise și alta ca Resolved directly. Creează un Achievement din al treilea gând și setează 100%. Testează și o Recurrence prin Switch.
5. În Plan, clasifică intrarea rapidă. În History, editează o zi trecută și o reflecție pe realizare. Verifică exportul zilnic și săptămânal. Compară identitatea și starea capturilor după Sync între dispozitive.
6. După încărcarea online, redeschide fără internet și verifică accesul la Plan și History.

Pentru testul opțional de browser, instalează dependențele package.json și Chromium Playwright, pornește un server static pe 8765, apoi rulează npm run test:browser. Testul folosește profiluri de test și API GitHub simulat.
