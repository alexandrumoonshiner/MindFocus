# Mind Focus v1.1

**Mind Project — Agency, intention, action and recovery**

Aplicație PWA independentă, în limba engleză, actualizată incremental conform MindFocus_v1.1_Cerinte_centralizate.docx (23 decembrie 2026), peste versiunea v1.0. Funcționează local după încărcarea inițială și nu necesită backend propriu. Datele nu sunt simulate în aplicație.

## Actualizare de la v1.0 (pentru PC și iPhone deja configurate)

1. În **v1.0**, sincronizează ambele dispozitive: PC → telefon → PC, astfel încât toate evenimentele să fie consolidate. Recomandat: creează și păstrează o copie criptată (Encrypted backup), cu fraza ei secretă.
2. Dezarhivează acest pachet și înlocuiește fișierele la rădăcina **aceluiași repository public de cod MindFocus**, cu commit într-o singură operațiune. Păstrează același URL, branch de publicare și scope. Repository-ul privat MindFocus-Data nu trebuie schimbat.
3. Așteaptă finalizarea publicării GitHub Pages. Cu internet disponibil, închide și redeschide aplicația pe fiecare dispozitiv; reîncarcă pagina dacă este nevoie. În meniul inferior **… → About** verifică explicit **Mind Focus v1.1**. Dacă încă apare v1.0, închide taburile/instanțele vechi și reîncearcă după publicare.
4. **Nu șterge datele site-ului și nu dezinstala PWA.** Se păstrează IndexedDB, identitatea PWA, vault-ul criptat al tokenului, istoricul și planul local. Migrarea promovează automat bundle-ul la schema 2, păstrând evenimentele v1 și ID-urile originale.
5. După ce **ambele** dispozitive au v1.1, sincronizează din … → Sync. Deblochează vault-ul cu aceeași data passphrase. Nu este necesar un token nou, repo nou sau import/export manual.
6. Nu reveni la v1.0 după primul Sync v1.1: v1.0 nu recunoaște schema 2. Păstrează backup-ul v1.0 și, la probleme, oprește Sync până la diagnostic; nu reseta datele locale.

## Noutăți v1.1

- Resident Timer în header, pe toate paginile: countdown pentru cele șapte sesiuni și Cool-off; cronometru crescător pentru Unaccounted. Atingerea lui revine în Control fără a întrerupe sesiunea.
- Control: Start / Focus; Switch / Between; Break / Rest; Reset pe tot ultimul rând. Sync se află în meniul inferior „…”. Footer-ul redundant a fost eliminat.
- **Between**: denumire liberă opțională, durată presetată sau Custom între 1 și 1440 de minute; ATL Conscious, fără relație cu Plan. Exemplu: Gym end to end = 210 min.
- **Session Check** la încheierea naturală sau anticipată: On Track, Partially On Track, Off Track și Reflection opțională. Later păstrează Unverified, cu editare din History. Timpii continuă autonom (inclusiv Cool-off și Unaccounted); la revenirea în aplicație se afișează verificările restante. Istoricul vechi nu declanșează solicitări automate.
- **History → Edit** pentru fiecare bloc de timp, inclusiv Unaccounted, Unintended și Cool-off. Confirmările și reflecțiile nu schimbă durata, clasificarea sau progresul. La Sync, notele rămân legate de intervalul original; exportul le include o singură dată pe perioadă.
- Semnal sonor la expirarea naturală: audio deblocat la gest, monitor independent de pagina curentă; fără semnal pentru Cool-off sau Unaccounted și fără recuperarea alarmelor după suspendare.
- Diagnostic Sync pe etape: repository, branch, citire, decriptare/validare, upload/conflict și rețea. Common Daily Recurrence rămâne în așteptare; Google Calendar nu face parte din această versiune.

## Instalare prin GitHub Pages

1. Creează un repository de cod, de exemplu `MindFocus`, distinct de repository-ul privat de date.
2. Dezarhivează pachetul. Încarcă **conținutul arhivei** la rădăcina repository-ului (fișierele `index.html`, `app.mjs`, `styles.css`, `sw.js`, manifestul, modulele, folderul `icons` și fișierul `.nojekyll`). Nu este necesar npm, build sau server Node pentru aplicație. Fișierele de test și documentația pot rămâne în repository.
3. În Settings → Pages, alege deploy din branch (de exemplu main), directorul /(root). Accesează URL-ul HTTPS oferit de GitHub Pages, nu fișierul local deschis direct.
4. PC: deschide URL-ul într-un browser modern; poți instala PWA din meniul browserului dacă este disponibil.
5. iPhone: deschide același URL în Safari → Share → Add to Home Screen; lansează de pe icon.

Nu a fost creat/publicat un repository în contul tău. Pachetul este gata pentru încărcare. Nu pune datele personale, parola sau tokenul în repository-ul de cod.

### Test local fără GitHub

În folderul dezarhivat:

```bash
python -m http.server 8765
```

Apoi deschide `http://localhost:8765/` (în același calculator). HTTPS sau localhost sunt necesare pentru service worker și Web Crypto. Browserul poate oferi instalarea în funcție de platformă.

## Fluxul de lucru

- **Control:** Intention la începutul zilei (15 min, în Plan); Start (5 min), Focus (15/25/45/60/90 min sau Custom, implicit 25), Switch (5/10/15/20 min sau Custom, implicit 15), Between (durată selectabilă, denumire liberă opțională), Break (5 min și exercițiu aleatoriu), Rest (15 min cu reflecție ulterioară), Reset (Until now / From now).
- **Plan:** Desired Achievements (Professional / Personal; text liber și progres manual; 100% în Closed, redeschidere prin editare), Daily Recurrence (listă editabilă pentru Switch), Shutdown (text liber, fără timer). Listele pornesc goale: adaugă propriile realizări și activități; nu există exemple fictive în date.
- **History:** date selectabile, Day/Week, cronologie, timeline Above & Below the Line, actualizări ale progresului, Export Day/Week în Markdown pentru Consultare. Atinge un segment sau o înregistrare pentru detalii.
- **Day Boxing implicit:** L–V Personal 07–09, Professional 09–17, Transition 17–18, Personal 18–23; weekend Personal; Free 23–07. Ajustabil din Settings; propunerile nu blochează nicio categorie.
- **Cool-off:** la expirarea naturală a fiecărui timer se deschide automat o fereastră neutră de maximum 5 minute. Are countdown în widgetul rezident, dar nu are semnal sonor. O nouă alegere o scurtează. Oprirea manuală nu generează Cool-off. După Cool-off, starea este BTL – Unaccounted.
- **Break:** text propriu obligatoriu; estimare opțională a duratei, atribuită numai golurilor Unaccounted deja existente. Exercițiul este ales o singură dată la pornire și persistă la redeschidere. Fără shuffle; poți opri dacă exercițiul nu e sigur. Adaptarea la mediu este permisă.
- Reset și Shutdown sunt puncte temporale, fără durată. Încheie o sesiune aflată în desfășurare doar la salvarea reflecției; modificări de progres, reflecție Rest și Sync nu au efect asupra timerelor.

## Configurare Sync (PC + iPhone)

Sincronizarea nu este live și nu presupune import/export manual la fiecare utilizare. **Nu utiliza repository-ul public de cod pentru date.**

1. Creează separat un repository **privat**, de exemplu `MindFocus-Data`. Inițializează-l cu un README astfel încât branch-ul `main` să existe.
2. În GitHub, creează un fine-grained personal access token cu acces limitat la acel repository și permisiunea **Contents: Read and write**. Alege o expirare adecvată. Nu folosi un token cu acces la toate repository-urile. Nu trimite tokenul în chat.
3. În Mind Focus, apăsă … → Sync sau … → Sync configuration. Completează owner, numele repository-ului, branch (implicit `main`), path (implicit `mindfocus-data.enc.json`), token și o frază secretă puternică (minimum 12 caractere; recomandat o frază lungă, păstrată separat).
4. Opțiunea de salvare păstrează tokenul **criptat** în browser. După reload/redeschidere, deblochezi cu fraza secretă; apoi Sync este un singur buton. Poți folosi Lock sau Forget credentials.
5. La primul Sync, confirmă explicit crearea fișierului criptat. Aplicația verifică faptul că repository-ul de date este privat. La al doilea dispozitiv configurează aceleași owner/repo/branch/path și **aceeași frază secretă**; tokenul poate fi separat, cu aceleași permisiuni minime. Apasă Sync.
6. După activități pe PC, apasă Sync pe PC; apoi pe iPhone pentru a prelua. Similar în sens invers. Când ambele dispozitive au modificări, sincronizează fiecare și, dacă este nevoie, apasă încă o dată Sync pe primul.
7. Pentru două inițieri cu timestamp distinct, cea mai nouă întrerupe secvența anterioară, indiferent de dispozitiv. La egalitate, prima determinabilă câștigă; dacă ceasurile/ordinea nu sunt comparabile, departajarea este deterministă și evenimentele concurente se păstrează pentru audit. Folosește setarea automată a orei și același fus orar de raportare pe ambele dispozitive.

**Securitate.** GitHub primește exclusiv un plic criptat AES-256-GCM (IV aleatoriu de 96 biți, salt aleatoriu, PBKDF2-SHA-256, 600.000 iterații, parametri versionați); tokenul se transmite numai ca autorizație HTTP către API-ul GitHub. Fraza secretă nu pleacă din browser. Verificarea autenticității și a schemei precede merge-ul. Actualizările folosesc SHA și retry limitat la conflicte. Nici codul, nici testele nu conțin credențiale reale. Repository-ul GitHub păstrează istoricul versiunilor criptate și metadate tehnice de commit; nu este un seif anonim și nu ascunde activitatea de sincronizare.

**Persistență.** Datele locale ale activităților sunt în IndexedDB, necriptate de aplicație (vault-ul credențialelor este separat și criptat). Protejează dispozitivele și profilul browserului. Ștergerea datelor browserului sau dezinstalarea poate pierde datele nesincronizate. Sync, sau … → Encrypted backup, oferă o copie recuperabilă. Restore backup unește evenimentele autentificate, fără să șteargă datele locale. Pierderea frazei secrete poate face copia criptată inaccesibilă. Nu există trimitere automată către GPT, analytics sau fonturi/scripturi externe. Consultarea exportă Markdown **necriptat**, local, numai când o alegi.

## Cum se calculează History

Timpul se derivă din evenimente și timestampuri absolute, nu din numărul de tick-uri din JavaScript. O sesiune este decupată la prima activitate nouă validă, oprire manuală sau expirare naturală. Golurile devin Unaccounted, nu se consideră automat evitare. Istoricul zilei curente nu include viitorul. În mod implicit, golurile 23:00–07:00 sunt excluse din totaluri; sesiuni și estimări declarate rămân accesibile. Comutatorul full day afișează și include golurile nocturne. Intervalele care trec de miezul nopții sunt separate după data locală. Nu se impune un scor, iar widgetul Unaccounted afișează exclusiv durata intervalului neatribuit curent, nu totalul zilei și nu un scor.

Închiderea/suspendarea PWA nu extinde o sesiune. La redeschidere, expirarea și Cool-off se reconstruiesc automat din timestamp. **Semnalul audio la expirare nu poate fi garantat în fundal, cu ecranul blocat sau aplicația suspendată**; în prim-plan se încearcă un semnal scurt, când browserul permite audio. Session Check se deschide la finalul fiecărei sesiuni noi sau, dacă aplicația era suspendată, la revenire. Rest integrează întrebarea despre activitate în același formular. Confirmarea amânată și reflecțiile se pot edita din History.

## Structura proiectului

| Fișier | Rol |
|---|---|
| index.html, styles.css, app.mjs | Interfața responsive și fluxurile funcționale |
| core.mjs | Model de evenimente, proiecția cronologiei, progresului, Day Boxing și export |
| storage.mjs | IndexedDB, salvare tranzacțională, notificare între taburile locale |
| crypto.mjs | Plic criptat autentificat, vault, backup |
| sync.mjs | GitHub API, verificare privată, SHA, merge și retry |
| manifest.webmanifest, sw.js, icons | Instalare și cache offline |
| tests | Teste Node și scenariu browser pentru verificare ulterioară |

## Testare

În folderul aplicației, `npm test` (Node 24+) execută testele de motor, migrare, criptare, merge, client GitHub simulat, structură PWA și interacțiunile UI într-un DOM simulat. Nu sunt necesare dependențe externe pentru aceste teste.

Testul E2E opțional necesită Playwright și Chromium:

```bash
npm install
npx playwright install chromium
# Cu serverul local python pornit pe portul 8765:
npm run test:browser
```

Poți folosi `CHROMIUM_PATH` dacă browserul este deja instalat și `BASE_URL` pentru serverul de test. Testul creează date fictive într-un profil temporar și simulează GitHub (nu folosește repository-ul tău). Vezi TEST_REPORT.md pentru limita verificărilor și checklistul de validare reală.

Referințe tehnice:
- https://docs.github.com/en/rest/repos/contents
- https://docs.github.com/en/rest/using-the-rest-api/using-cors-and-jsonp-to-make-cross-origin-requests
- https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
- https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey
- https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API
