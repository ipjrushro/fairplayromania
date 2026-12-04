# GoldLegacy Roleplay – Site & Control Center

## Ce include
- Site-ul public GoldLegacy și regulamentul premium.
- `/admin.html` – Control Center pentru Staff și Conducere.
- Autentificare prin Discord OAuth folosind Supabase Auth.
- Verificare de acces pe server pentru fiecare cerere administrativă.
- 14 grade GoldLegacy cu ierarhie distinctă și niveluri de acces.
- Maparea ID-urilor rolurilor Discord administrată direct din Control Center.
- Override de grad din site: `Discord`, `Site` sau `Dezactivat`.
- Jurnal de audit pentru schimbările administrative, mapări și sincronizări.

## Ierarhia GoldLegacy

**Staff**
1. Staff Member
2. Helper în Teste
3. Helper Avansat
4. Moderator
5. Administrator
6. Head of Staff
7. Owner
8. Manager Staff
9. Technical Support

**Conducere**
10. Coordonator Staff
11. Coordinator Server
12. Co-Fondator
13. Fondator
14. Fondator Comunitate

Pragul Conducerii este **Coordonator Staff inclusiv**. Gradele sunt folosite la compararea ierarhică: un membru din Conducere poate administra doar membri cu grad inferior propriului grad. Atribuirile manuale egale sau superioare nu sunt permise.

## 1. Supabase – setup / migrare
1. Deschide Supabase Dashboard > SQL Editor.
2. Rulează integral `supabase/setup.sql`.
3. Scriptul este reexecutabil: adaugă coloanele noi, creează tabela de setări și inserează maparea inițială furnizată de GoldLegacy doar dacă nu există deja o mapare.
4. Păstrează RLS activ. Tabelele administrative sunt accesate de server prin `SUPABASE_SERVICE_ROLE_KEY`.

Tabela `GoldLegacy_admin_settings` stochează ID-urile rolurilor Discord. Aceste ID-uri se pot modifica ulterior din **Control Center > Roluri & permisiuni**, fără editarea Environment-ului Render.

## 2. Render – variabile Environment

Adaugă sau păstrează:

| Variabilă | Ce reprezintă |
|---|---|
| `SUPABASE_URL` | URL-ul proiectului Supabase |
| `SUPABASE_ANON_KEY` | cheia anon/publishable Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | cheia privată service_role – doar pe server |
| `DISCORD_BOT_TOKEN` | tokenul privat al botului Discord |
| `DISCORD_GUILD_ID` | ID-ul serverului Discord GoldLegacy |
| `GoldLegacy_BOOTSTRAP_DISCORD_IDS` | opțional, ID-uri personale Discord pentru acces de recuperare de urgență |

**Nu mai este necesară variabila `DISCORD_ROLE_MAP_JSON`.** Maparea celor 14 roluri este deja precompletată în SQL și se gestionează din site. `DISCORD_BOT_TOKEN` și `DISCORD_GUILD_ID` rămân în Render, deoarece sunt necesare apelurilor server-la-server către Discord.

## 3. Bot Discord
- Invită botul în serverul GoldLegacy.
- În Discord Developer Portal > Bot, activează `Server Members Intent`.
- Verifică tokenul și ID-ul serverului.
- Nu publica tokenul botului și nu îl trimite în conversații.

## 4. OAuth Discord în Supabase
- Authentication > Providers > Discord: activează și completează Client ID + Client Secret.
- Authentication > URL Configuration: setează domeniul site-ului și permite ruta `/admin.html` ca redirect.
- Discord Developer Portal > OAuth2: folosește callback URL-ul afișat de Supabase.

## 5. Primul acces
- După rularea SQL-ului și configurarea botului, un membru care deține unul dintre rolurile mapate se poate autentifica prin Discord.
- Gradul `Coordonator Staff` sau orice grad deasupra oferă acces la administrare.
- Nu este necesar un Discord User ID de bootstrap în configurarea normală.
- `GoldLegacy_BOOTSTRAP_DISCORD_IDS` rămâne opțional, exclusiv ca mecanism de recuperare.

## 6. Administrarea din site

### Roluri & permisiuni
În Control Center > Roluri & permisiuni se pot edita ID-urile Discord pentru fiecare dintre cele 14 grade. ID-urile de rol nu sunt secrete. Fiecare rol Discord trebuie să aibă un ID unic. După modificarea mapării, apasă „Sincronizează Discord” în Management Staff.

### Management Staff
Un membru trebuie să se autentifice o dată pe site prin Discord pentru a apărea în director. Conducerea poate alege:
- **Discord** – gradul efectiv urmează cel mai înalt rol Discord mapat.
- **Site** – gradul ales manual în panou are prioritate față de Discord.
- **Dezactivat** – blochează accesul la Control Center chiar dacă utilizatorul are un rol Discord mapat.

Un manager poate modifica doar membri cu grad inferior propriului grad și nu își poate modifica singur permisiunile.

## 7. Deploy
1. Înlocuiește fișierele patch-ului în proiectul GitHub sau folosește arhiva completă.
2. Confirmă că Render folosește Node.js 18 sau mai nou.
3. Rulează SQL-ul înainte de deploy sau imediat după.
4. Setează variabilele private din Render.
5. Fă commit + push și deschide `https://domeniul-tău.ro/admin.html`.

## Securitate
- `SUPABASE_SERVICE_ROLE_KEY` și `DISCORD_BOT_TOKEN` nu sunt trimise în browser.
- Endpoint-urile administrative verifică sesiunea Supabase și gradul efectiv pe server.
- RLS este activ pe tabelele administrative, fără politici pentru `anon`/`authenticated`.
- Maparea rolurilor poate fi editată numai de un cont cu grad de Conducere.
- Schimbările de acces și mapare sunt înregistrate în jurnalul de audit.


## 8. Magazin sincronizat automat din Discord

Pagina publică `/magazin` afișează mesajele din cele cinci canale GoldLegacy:
- Oferte Speciale: `1576743521187135578`
- Diverse: `1576743581904015510`
- Grade Staff: `1576743652158607581`
- ID-uri: `1576743740955955330`
- Pachete OP: `1577529920530419796`

Sincronizarea folosește Discord Gateway prin `discord.js`:
- Import inițial al întregului istoric din toate cele cinci canale.
- Actualizare imediată la mesaj nou sau editat.
- Eliminarea mesajului din site la ștergere în Discord.
- Reconciliere completă la fiecare 6 ore pentru recuperarea evenimentelor ratate în timpul opririlor.
- Atașamentele Discord acceptate sunt arhivate în bucket-ul public `GoldLegacy-shop-media`, pentru a evita expirarea adreselor CDN semnate.

### Migrare Supabase
Rulează integral `supabase/GoldLegacy_shop_setup.sql` în Supabase SQL Editor înainte de redeploy. Tabelele nu sunt accesibile direct din browser; citirea și scrierea sunt făcute de server prin `SUPABASE_SERVICE_ROLE_KEY`.

### Discord Developer Portal
În Bot > Privileged Gateway Intents, activează **Message Content Intent**. Discord cere acest intent pentru ca aplicația să primească `content`, `embeds`, `attachments` și alte câmpuri de mesaj. Referință: https://discord.com/developers/docs/events/gateway#message-content-intent.

Botul trebuie să fie în serverul GoldLegacy și să aibă, în fiecare din cele cinci canale, permisiunile `View Channel` și `Read Message History`. Nu este necesară o variabilă nouă în Render: se reutilizează `DISCORD_BOT_TOKEN` și `DISCORD_GUILD_ID` existente.

### Deploy
Render instalează automat dependența `discord.js` din `package.json` la deploy. Versiunea `14.28.1` acceptă Node.js 18 sau mai nou. După instalarea SQL, fă commit + push și redeploy. Pagina este disponibilă la `/magazin`.

## Tema vizuală (galben auriu + roșu)
- `gl-theme.css` și `gl-theme.js` sunt încărcate ultimele pe TOATE paginile (site + admin) și conțin paleta și animațiile noi.
- Culorile principale se schimbă din variabilele de la începutul `gl-theme.css` (`--gl-gold`, `--gl-red`, `--gl-grad`).
- Animațiile se dezactivează automat pentru utilizatorii cu „Reduce motion”.

## Aplicații Staff GoldLegacy și notificări Discord

- Formularele Helper, Helper Avansat și Moderator au întrebări distincte; răspunsurile sunt salvate în `staff_applications.payload` și afișate integral în Control Center → Aplicații Staff.
- Decizia Acceptă/Respinge trimite automat candidatului un mesaj privat Discord. Dacă DM-ul eșuează, Control Center afișează eroarea și permite `Retrimite DM`.
- Rulează `supabase/GoldLegacy_staff_applications_notifications.sql` în Supabase SQL Editor pentru coloanele de verdict/notificare și setările recrutării.
- În Render → Environment trebuie să existe `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` și `SUPABASE_SERVICE_ROLE_KEY`. Botul trebuie să fie membru în serverul Discord. Candidatul trebuie să permită mesajele private de la membrii serverului; dacă le blochează, notificarea va apărea ca eșuată și poate fi retrimisă după remediere.
- Acceptarea aplicației nu acordă automat gradul Staff. Candidatul primește instrucțiunile de testare din mesajul privat.
