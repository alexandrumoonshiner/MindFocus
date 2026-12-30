# Mind Focus 2.0.1

În Control, apasă pe ribbonul Anchor pentru editare sau Reconnect 5 minute când proiectul este deschis și timerul este inactiv. În History → Mind Park → Link to Plan poți asocia un gând unui Achievement deschis sau unei Recurrence active. Resolved directly închide punctual gândul preluat într-un Achievement și păstrează legătura. Actualizarea de la 2.0 folosește aceeași schemă de date.

## Publicare pe GitHub Pages

1. În versiunea curentă, fă Sync pe PC → telefon → PC. Din … → Encrypted backup păstrează o copie criptată, mai ales dacă ai modificări locale pe fiecare dispozitiv.
2. Extrage arhiva. Încarcă fișierele și directoarele în rădăcina repository-ului de cod MindFocus. Păstrează același URL, director de publicare și profil de browser. Pachetul funcționează direct pe GitHub Pages.
3. După publicare închide toate instanțele vechi. Redeschide aplicația online și verifică … → About → Mind Focus v2.0.1 pe fiecare dispozitiv. Pentru o versiune veche încă afișată, închide toate taburile, reîncarcă online și verifică publicarea.
4. Verifică Plan și History pe ambele dispozitive. Păstrează datele site-ului și instalarea PWA. Migrarea promovează automat jurnalul la schema 4. Evenimentele și identificatorii din schemele 1, 2 și 3 se păstrează. Vault-ul, parola și repository-ul privat de date rămân cele existente.
5. După ce ambele dispozitive arată v2.0.1, fă Sync manual PC → telefon → PC. Odată sincronizată schema 4, versiunile anterioare v2.0 vor refuza citirea noului jurnal. La o eroare păstrează copiile locale și backup-ul. Evită resetarea și revenirea la codul anterior peste datele migrate.

## Cum folosești actualizarea

- **Anchor.** Control sau Plan → Choose anchor. Alege proiectul și numărul de minute pentru data curentă. Poți elimina alegerea prin No anchor. Barele măsoară Start + Focus înregistrate azi pentru proiect și progresul declarat în Plan. O schimbare a ancorei ia în calcul și sesiunile deja lucrate azi la proiectul ales. Reconnect pornește Start 5 minute. Ancora se vede și în Plan și History. La miezul nopții începe o zi nouă, fără întreruperea sesiunii.
- **Fast Entry.** Din Start, Focus sau Switch alege + Fast Entry. Scrie doar titlul și alege durata când este cazul. În Plan → Fast Entry → Edit, alege Achievement sau Recurrence și completează formularul. Activitatea rămâne asociată prin ID. Cronologia păstrează titlul inițial și modul folosit.
- **Mind Park.** În Control, pe durata oricărei activități temporizate, apasă Mind Park. Ora se fixează la deschidere. Scrie textul și confirmă cu − Negative sau + Positive. Cancel abandonează captura. Enter trece la rând nou în câmpurile narative.
- **History.** Selectează Day sau Week. Linia roșie deschide gândul. Dacă mai multe linii se suprapun, găsești fiecare intrare în lista Mind Park. Filtrează după Open, Closed sau Transferred. Browse all dates extinde lista la întregul jurnal. Numărătoarea perioadei urmărește data capturii. Numărul gândurilor închise ca zgomot în perioada selectată folosește data închiderii.
- **Revizuire.** Save păstrează starea și memorează contextul și remarca. Noise și Resolved directly sunt opțiuni distincte de închidere. Orice închidere directă fără o rezolvare specificată se face prin Noise. Remarca este opțională. Add to Plan deschide formularul complet. Prima atingere a 100% închide gândul asociat unui Achievement. Pentru Recurrence contează prima sesiune Switch finalizată natural, începută după transfer. Dacă același gând reapare, înregistrează o captură nouă și leag-o de o recurență activă existentă.
- **Reflecții.** Ziua se încheie automat. Pentru ieri sau orice zi mai veche deschide History → Day → Edit reflections. Vei găsi trei întrebări, un singur câmp liber și Save. Notele individuale sunt accesibile prin Edit reflection lângă fiecare realizare. Înregistrările vechi Shutdown rămân în istoric. Dacă anterior au existat mai multe reflecții generale într-o zi, editorul le prezintă împreună.
- **Sunet.** Cursorul de lângă ceas controlează local volumul tic-tacului, inclusiv marcajul mai grav la fiecare cinci minute de Focus. ON/OFF controlează doar tic-tacul. Semnalul final își păstrează volumul independent. Browserul și sistemul pot suspenda sunetul în fundal.
- **Consultare.** Export Day/Week include și ancora, timpii, reflecția generală și intrările Mind Park, cu starea curentă și rezultatul cunoscut la export. Sunt incluse și gândurile personale, în clar, în fișierul Markdown. Verifică-l înainte de a-l partaja. Sync și backup-ul folosesc în continuare criptarea. Analiza comună cu MindCapture este o etapă separată.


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



## Teste

Cu Node 24, rulează npm test. Raportul și pașii pentru verificarea pe dispozitive sunt în TEST_REPORT.md.
