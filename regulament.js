// Regulamentul oficial GoldLegacy — textul regulilor este păstrat din documentul furnizat.
const RULES = [{"id":"regula-1","title":"Introducere","body":["Info: Staff-ul GoldLegacy își rezervă dreptul de a sancționa persoanele toxice/cancer, totodată să-și selecteze jucătorii care doresc să rămână pe comunitatea GoldLegacy.","Exemplu: O persoana care face foarte multe fail-uri, care se considera superioară fata de alti, degradează alte persoane, etc."]},{"id":"regula-2","title":"Meta-gaming","body":["Metagaming este folosirea informațiilor aflate OOC în scopuri IC, mai jos aveți un exemplu pentru evitarea Metagaming-ului.","Îl suni pe prietenul tău pe discord, îi spui sa va intalniti in locația X, îi dai niște bani și nu ați vorbit IC."]},{"id":"regula-3","title":"Power-gaming (PG)","body":["Power-gaming reprezinta roleplay-ul supranatural sau forțarea unui jucător de pe comunitate într-un roleplay în care nu are șanse egale.","Conduci pe munți cu un ‘Lamborghini Aventador’.","Te trage poliția pe dreapta și îți arunci toate obiectele ilegale din inventar pentru nu a te lua la penitenciar."]},{"id":"regula-4","title":"Random Deathmatch (RDM)","body":["Random Deathmatch reprezinta practicarea unor actiuni NON-RP, adică omorarea/uciderea unui player random fără un motiv bun întemeiat."]},{"id":"regula-5","title":"Mixing (MX)","body":["Mixing reprezinta transmiterea informatiilor Out-of-character pe un canal In-Character sau invers (cand incurci un canal In-Character cu Out-of-character).","X ii spune lui Y ca vinde arme in Grove Street pe chat-ul global.","X spune pe chat-ul global al server-ului ca sunt taximetristi online."]},{"id":"regula-6","title":"Player-kill (PK)","body":["PLAYER-KILL reprezinta practicarea unei actiuni NON-RP, adică resetarea informațiilor aflate cu persoanele în acel RP. (În momentul în care mori și te respawnezi la spital uiti toate informațiile cu persoanele aflate în acel RP. )"]},{"id":"regula-7","title":"Revenge-kill (RK)","body":["Revenge Kill reprezinta uciderea sau tentativa de a ucide o persoana care te-a ucis cu puțin timp în urmă, intr-o maniera roleplay, doar pentru a te răzbuna. În momentul în care caracterul tau moare, se presupune că și-a pierdut memoria și nu își mai amintește persoana respectivă."]},{"id":"regula-8","title":"Character-kill (CK)","body":["Character Kill-ul reprezinta uciderea unui jucator. Dacă un jucător primește CK, acesta își va putea schimba identitatea/buletinul și nu va mai putea juca cu acel nume.","Pentru a acorda un CK, jucătorul care dorește sa o facă trebuie sa aibă un motiv foarte bun (de exemplu: un asociat de mafie se duce la poliție și da informații despre mafia în care este - respectivul poate primi CK dacă mafia află IC ce a făcut.  Totodată, roleplay-ul făcut pentru un CK trebuie sa fie complex.","În cazul în care comite infractiuni care echivalează închisoarea pe viață.","În cazul în care un jucător trădează o anumită grupare/organizație și ia legatura cu alta facțiune pentru a acorda informații despre respectiva grupare/organizație.","Pentru acordarea unui CK aveți nevoie de acordul unui membru High Staff."]},{"id":"regula-9","title":"Olympic-Swim (OS)","body":["Este interzisă fuga de poliție prin apa, inotand. Acest lucru este considerat Olympic Swim pentru ca nu poți inota la nesfarsit, in mod normal obosesti."]},{"id":"regula-10","title":"Chicken-Run (CR)","body":["Chicken-Run este atunci cand un jucator fuge dintr-o parte în alta astfel incat sa evite gloantele, ceea ce este non roleplay și interzis. Aceasta regula se aplica și în cazul unei batai in grup. Atunci cand are loc o bătaie în grup, nu aveti sa fugiti si sa loviti cu bata, topor, cutit, etc."]},{"id":"regula-11","title":"No-fear (NF)","body":["No-fear-ul prezinta actiunile unui jucator care alege sa nu simuleze frica atunci cand este necesar. Niste exemple sunt notate mai jos:","Ești într-o zona rau famata a orașului, niște persoane dubioase se țin după tine și într-o zona mai retrasa scot arma la tine si incep sa te ameninte cu ea iar tu în momentul acela începi sa îl iei la pumni.","Sari pe o rampă cu 80 km/h cu un autovehicul."]},{"id":"regula-12","title":"Cop-fear (CF)","body":["Cop fear este o ramura din regula No-fear și face referință la persoanele care nu au frica de polițiști. Mai pe înțelesul tuturor trebuie sa aveți un comportament civilizat și respectuos fata de polițiști indiferent dacă faceți parte dintr-o organizație sau nu. Niste exemple sunt notate mai jos:","Este strict interzis sa luati la misto un polițist indiferent de situatie.","Este strict interzis sa va împușcați / sa va bateti cu DIICOT-ul deoarece în mod normal ar trebui sa rolati frica cand ii vedeți și sa fugiti fără sa va mai uitati in spate sau sa va ridicati mainile si sa va predati. (Aceasta regula nu se aplica la jafuri de banca / în zonele rău famate în intervalul orar 20:00 - 08:00 și nu se mai aplica regula în cazul în care va aflați la locațiile ilegale de (Etnobotanice / Tigari / Marijuana / Cocaina / etc) sau în cazul în care va aflați la livrat.","Este strict interzis sa va opriti langa un politist aflat intr-o misiune sa ii (Puneti intrebari/sa privit/ sa reclamati etc..) daca veti face acest lucru se va considera cop fear! (aceasta regula se aplica si pentru medicii aflati in misiune)"]},{"id":"regula-13","title":"Drop & Kill (DK)","body":["Este strict interzis sa fortezi o persoana sa arunce toate bunurile de pe el, iar după să-l omori. Dacă l-ați forțat sa arunce trebuie sa il lasati în viața, iar daca vreti sa il omorati nu aveți voie sa il puneti sa arunce bunurile de pe el."]},{"id":"regula-14","title":"Rob & Kill","body":["Este strict interzis sa jefuiti o persoana, iar după să-l omori deoarece în realitate în cele mai multe cazuri cand un hot vrea sa te jefuiască nu o sa mai riste niciodată să te și omoare."]},{"id":"regula-15","title":"Kill & Rob (KR)","body":["Este strict interzis sa omorati/vedeți o persoana moarta si sa o jefuiti de tot ce deține pe cadavrul respectiv."]},{"id":"regula-16","title":"Pit Stop","body":["Pit Stop-ul este o manevra de oprire a mașinii prin intrarea în lateral sau în spatele masini pe care doriți sa o opriti.","Este strict interzis sa faceti manevra Pit Stop la o viteza mai mare de 250 km/h deoarece intr o situatie reala dacă faceți aceasta manevra ar fii șanse extrem de mari ca aceea persoana sa moara."]},{"id":"regula-17","title":"Condus Non-Roleplay (Oras)","body":["Este strict interzis sa depasiti viteza de 200 km/h în oraș fără un motiv bine întemeiat. Cateva exemple de motive bine întemeiate:","Esti urmarit de politie.","Viața ta este pusă în pericol de către un alt jucător.","Ești urmărit de niște persoane dubioase de mult timp."]},{"id":"regula-18","title":"Elicoptere","body":["Este strict interzis sa aterizati cu un elicopter pe străzi. Elicopterele de tip ‘Smurd/Poliție’ sunt o excepție la aceasta regula sau în cazul unei defecțiuni care necesita aterizare de urgență.","Este strict interzis sa aterizati cu un elicopter pe blocurile din Los Santos cu excepția blocurilor care dețin un Helipad.","Este strict interzis sa aterizati cu un elicopter pe case, indiferent de zona.","Sunteți nevoiți sa pastrati o altitudine mare fata de pamant."]},{"id":"regula-19","title":"Actiuni teroriste","body":["Este strict interzis sa faci roleplay de acest gen. Trebuie sa discuți despre fiecare detaliu cu un membru High Staff (Moderator+) și fiecare lucru pe care dorești să-l practici in actiunea respectiva. De asemenea dacă vi se oferă permisiunea unui membru High Staff va urmări toată acțiunea roleplay pe care urmează sa fie efectuata."]},{"id":"regula-20","title":"Evenimente organizate","body":["Orice adunare unde se strange o masa de oameni (petreceri, protest, conferinta de presa, car meeting, competiti, etc) este considerata un eveniment, iar deranjarea lui sau influentarea lui negativă va fi interzisă. (sanctiune: BAN PERMANENT (TROLL)"]},{"id":"regula-21","title":"Roleplay scarbos/dezgustator","body":["Abuzul sexual (violul), canibalismul, necrofilia, pedofilia sau alte tipuri de roleplay dezgustător sunt permise doar cu acordul OOC al ambelor parti implicate in actiune."]},{"id":"regula-22","title":"Haine interzise","body":["Este strict interzis sa va îmbrăcați cu haine de Polițist dacă nu faceți parte din factiunea respectiva.","Este strict interzis sa va îmbrăcați cu haine de Medici dacă nu faceți parte din facțiune.","Este strict interzis sa folositi haine/costume care luminează.","Este strict interzis sa folositi măști non-rp de la magazinul de haine. Mastile non-rp semnifica ca acestea îți acoperă toata vederea și nu ai cum sa vezi prin ea."]},{"id":"regula-23","title":"Nume interzise (In-Character)","body":["Nume celebre (Numele unei persoane cunoscute în întreaga lume, o anumita cultura sau doar o tara)","Nume nerealiste.","Nume pune pentru a starni amuzamentul (Tom Beron, Lin Jon Kur, Iamil Angura, etc)"]},{"id":"regula-24","title":"Regulament [/cara]","body":["În momentul în care dorești sa iei pe cineva în [/cara], ești obligat sa respecti următoarele reguli:","Este strict interzis sa alergi cu cineva în [/cara] indiferent dacă sunteți mai mulți ca faceti roleplay ca il carati.","Este permis sa iei pe cineva în [/cara] fără sa faci roleplay deoarece oricum se face o animație."]},{"id":"regula-25","title":"Ostatic","body":["Este interzis sa tineti pe cineva ostatic fără cereți ceva pe el mai mult de 2 ore. În cazul în care nu aveți cu cine sa vorbiți pentru înțelegere, aveți dreptul sa tineti ostaticul pana va răspunde cineva.","Este interzis sa cereti pe un ostatic o suma mai mare de $700.000.000 in bani sau bunuri.","Este interzis sa aveți pretenții mari precum pe baza la un ostatic ca un lider sau o întreagă organizație sa prezinte fortat o locație.","Este obligatoriu ca după o înțelegere/negocieri pe baza unui ostatic sa va tine de cuvant si sa nu fie o înșelăciune la mijloc. Este valabil pentru ambele părți implicate.","Este interzis sa aveți pretenții din partea din partea poliției precum sa plece toate echipajele, sa lase toți armele sau exagerari foarte mari.","Este interzis la jafuri de Banca / Bijuterii sa aveti ostatic.","Este interzis sa iei ostatic civil într-o bătaie cu poliția.","Este interzis sa iei un politist ostatic daca nu va aflati intr-un jaf"]},{"id":"regula-26","title":"Car Ram","body":["Car Ram-ul reprezinta busirea unui autovehicul într-un mod repetitiv fără a rola."]},{"id":"regula-27","title":"Car Surf","body":["Car Surf-ul reprezinta stationarea pe un vehicul în timp ce acesta se afla în mișcare."]},{"id":"regula-28","title":"Ninja Jack","body":["Ninja Jack-ul reprezinta furtul unui autovehicul fara a întreține un minim de roleplay."]},{"id":"regula-29","title":"Suferintele In-Character & Out-of-character","body":["Suferințele sunt strict interzise In-Character cât și cele Out-of-character.","Exemple:","Culcat slabule","Culcat","Sunteti slabi","Sit dog","La cotet","Tot culcati?","Ai incercat"]},{"id":"regula-30","title":"Bombardier","body":["Regula “bombardier” reprezinta intimidarea/jignirea/provacarea unui jucator fără un motiv bine intemeiat, căutarea de scandal cu toata lumea fara un anumit scop roleplay sau total aleatoriu."]},{"id":"regula-31","title":"Coruptie","body":["Corupția nu este permisă nici IC nici OOC. Aceasta regula a fost implementată pentru oamenii din departamentul de Poliție/Smurd. Cum poți sa faci corupție ca un Polițist?","Sa nu dai amenzi","Sa ieși din departament și să nu predai tot echipamentul obtinut din cadrul departamentului","Cum poți sa faci corupție ca un Medic?","Sa nu ajuti oameni răniți doar pentru ca îi recunosti si ai pica pe aceștia","Sa ieși din departament și să nu predai tot echipamentul obtinut din cadrul departamentului.","Instigarea la corupție este și ea sanctionabila, nu aveți voie sa instigati medici/polițiști la corupție."]},{"id":"regula-32","title":"Deschidere Out-of-character in In-Character","body":["Deschiderea OOC in IC reprezinta mentionarea termenilor OOC intr-un roleplay.","Exemple:","Esti ingeras?","Abia am intrat pe server frate, lasa-ma in pace.","Esti admin?","Permiti chineza?","[/me permiti chineza?]","[/me scrie pe foaie “Permiti chineza?”]","[/me face semne intrebandu-l daca e admin]","Esti admin?","Permiti Out-of-character?","Nu aveți voie sa folositi [/me] pentru a scrie anumite chestii Out-of-character.","Jucătorii care nu fac parte din echipa ‘Staff’ și nu sunt la un ticket, nu au dreptul de a aproba vorbitul in “chineza” sau mai pe scurt, Out-of-character. Doar un membru ‘Staff’ aflat la un ticket are permisiunea de a aproba vorbitul OOC. Asta nu înseamnă ca ar trebui sa va duceti la oameni aleatoriu si sa ii intrebi daca acestia permit chineza, o sa fiți sancționați pentru “Post Hunting”."]},{"id":"regula-33","title":"Post Hunting","body":["Aceasta regula este implementata special pentru oamenii care vaneaza intentionat anumiti jucătorii de pe comunitate cu scopul de a le face ticket sau de a ii sanctiona.","Exemplu:","Jucătorul X, sta și se uita dupa jucătorul Y încontinuu și la fiecare greșeală, jucătorul X apăsa tasta ‘HOME’ și îi face o reclamatie pe panel sau cu ajutorul unui ticket în joc. Acest lucru nu este permis dacă ești rău intenționat sa il sanctionezi pe acel jucător de mai multe ori sau faci in asa fel, in cat sa il instigi la a gresi."]},{"id":"regula-34","title":"Cop Bait","body":["Este strict interzis sa faci ‘Cop Bait’ la Poliție pentru a fii urmărit. Cop Bait-ul reprezinta faptul ca nu aveti voie sa stați pe lângă secția de poliție/unități de poliție pentru a îi atrage într-un roleplay (urmarire) fortat."]},{"id":"regula-35","title":"Scam","body":["Este strict interzis sa dai scam peste suma de 500.000.000$ unui alt jucator. Aceasta regula te protejează doar cand dorești sa faci un schimb de masini sau dorești sa vinzi o masina prin folosirea unui contract. Orice alta modalitate de a vinde masina nu este recomandata de către staff-ul Rush.","Dacă ești păcălit (scam-uit) cu mai mult de $500.000.000, poți face un ticket cu o filmare completă a situației. Cel care te-a păcălit va fi sancționat, dar NU îți putem da înapoi banii sau itemele.","**Pentru tranzacții peste $500.000.000, poți chema un admin să asiste.**","**Scam-urile sub $500.000.000 sunt considerate IC și se fac pe propriul risc.**","Cum arata un scam?","Dorești sa faci un schimb de masini cu X și X nu iti da masina după ce tu i-ai oferit mașina ta.","Cum nu arata un scam?","Dorești sa vinzi o masina pe bani murdari, obiecte ilegale etc și celalalt jucator nu iti mai ofera obiectul ilegal."]},{"id":"regula-36","title":"Jafuri Persoane","body":["-   Pe cayo jafurile sunt permise 24/7","-   Pe Sandy Jafurile sunt permise 24/7","Intervalul orar în care puteți jefuii pe grove este 21:00-07:00","Nu aveți voie sa jefuiti persoanele care fac job legal","Nu aveți voie sa jefuiti Polițiști / Medici ON Duty","Nu aveți voie sa fortati persoane sa scoată bani din contul bancar","Aveți dreptul de a jefuii absolut tot ce are o persoana în inventar.","Aveți dreptul de a jefuii absolut tot ce are in portbagaj / torpedo","Nu aveti voie sa sanctionati jucatorii de obiecte legale / prrovenite din job-uri legale!","Nu aveți voie sa fortati persoane sa scoată masini din garaj pentru a le controla, respectiv jefuii.","Nu aveți voie sa jefuiti arme de poliție.","Nu aveți voie sa jefuiti veste/medicale.","Nu aveți voie sa jefuiti aceeași persoana de mai multe ori într-un interval mai mic de 30 ore."]},{"id":"regula-37","title":"Jafuri Pacific","body":["Nu aveți voie sa dati jaf la Pacific în mai puțin de 8 persoane și mai mult de 16 persoane.","Nu aveți voie sa luați ostatici la jaf.","Nu aveți voie sa folositi Sticky Bomb / Molotov în interiorul băncii.","Nu aveți voie sa luați ostatici pentru a îi da la schimb pentru persoanele prinse la Jaf banca."]},{"id":"regula-38","title":"Jafuri Bijuterie","body":["Nu aveți voie sa dati jaf la bijuterie în mai puțin de 4 persoane și mai mult de 12 persoane.","Nu aveți voie sa luați ostatici la jaf.","Nu aveți voie sa folositi Sticky Bomb / Molotov în interiorul bijuteriei.","Nu aveți voie sa luați ostatici pentru a îi da la schimb pentru persoanele prinse la Jaf bijuterie."]},{"id":"regula-39","title":"Următoarea Secțiune Este Dedicată Insulei Cayo Perico","body":["Ai voie sa jefuiesti aceeași persoana odată la 15 minute.","Ai voie sa jefuiesti absolut tot de pe o persoana."]},{"id":"regula-40","title":"Ilegalitati pe Cayo Perico","body":["Nu aveți voie sa răpiți, împușcați la Aeroport cat timp nu este razie DIICOT."]},{"id":"regula-41","title":"Sfidare Staff","body":["Membru staff care a venit la ticketul vostru este complet raspunzator de deciziile pe care le ia. Nu aveti voie sa solicitati prezenta unui grad superior sau al altei persoane din staff, acest lucru se considera drept sfidare staff. Daca sanctiunea oferita de admin nu va convine, aveti obligatia de a face o reclamatie impotriva acestuia!"]},{"id":"regula-42","title":"Ticket In RolePlay","body":["Se considera Ticket In RolePlay atunci cand NU se produce un fail. Mai exact, pentru a nu primi sanctiune pentru “Ticket in RolePlay” acesta trebuie facut atunci cand apare un fail CARE A PRODUS DECESUL vostru pe server (RDM / HELI BLADE /  etc…) si nu numai. De exemplu daca faceti un accident, iar persoana in cauza face PG se da jos si va omoara aveti dreptul de a face un ticket."]},{"id":"regula-43","title":"Condus Non Roleplay","body":["Daca aterizati elicopterul in alte locatii decat celel mentionate in regulament, se va aplica sanctiunea intitulata “Condus Non Roleplay”"]},{"id":"regula-44","title":"Defaimare","body":["Distribuirea de poze, înregistrări sau informații personale despre membrii staff-ului sau alți jucători, care pot afecta imaginea acestora, este strict interzisă.","Această regulă se aplică indiferent dacă materialele provin din viața lor privată sau reprezintă informații complet confidențiale.","Sancțiune: Ban permanent, fără drept de apel."]},{"id":"regula-45","title":"Bunuri","body":["## Indiferent dacă ai achiziționat bunuri sau beneficii contra cost, în cazul în care încalci regulile de mai sus mafia ta este închisă (asemenea si gradulului staff) ca urmare a acestor încălcări, pierzi definitiv toate bunurile și beneficiile asociate facțiunii/staff, fără drept de ramburs sau transfer.","## Notă: Această regulă se aplică tuturor membrilor, inclusiv liderilor, fără excepție.","In cazul in care sunteti banati permanent daca ati incalcat regulamentul nu veti primi ramburs la ceea ce ati platit (staff/bunuri/mafii)"]}];

const GROUPS = [
  { id: "roleplay", title: "Bazele Roleplay-ului", range: [0, 15], note: "Principii RP, interacțiuni și reguli fundamentale", short: "ROLEPLAY" },
  { id: "scenarii", title: "Condus & scenarii speciale", range: [15, 21], note: "Condus, elicoptere și situații speciale", short: "SCENARII" },
  { id: "conduita", title: "Conduită & interacțiuni", range: [21, 35], note: "Comportament, comunicare și tranzacții", short: "CONDUITĂ" },
  { id: "jafuri", title: "Jafuri & Cayo Perico", range: [35, 40], note: "Jafuri de persoane, bănci și insulă", short: "JAFURI" },
  { id: "staff", title: "Staff, proceduri & bunuri", range: [40, 45], note: "Ticket-uri, sancțiuni și bunuri", short: "STAFF" }
];


const SANCTION_GROUPS = [{"id":"jail","title":"Sancțiuni Jail","short":"JAIL","eyebrow":"RESTRICȚII DE JOC","icon":"🔒","note":"Sancțiuni exprimate în minute de jail sau respawn.","items":[{"title":"AFK (în RP / ON DUTY / zonă periculoasă)","sanction":"Respawn","detail":""},{"title":"Anunț CNN Non-RP","sanction":"120 min","detail":""},{"title":"Aroganțe la ticket","sanction":"240 min","detail":""},{"title":"Armă în zonă publică","sanction":"120 min","detail":""},{"title":"Bug Abuse","sanction":"600 min","detail":""},{"title":"Car Jack","sanction":"120 min","detail":""},{"title":"Car Ram","sanction":"180 min","detail":""},{"title":"Car Surf","sanction":"120 min","detail":""},{"title":"Cerere peste limita impusă în regulament pentru un ostatic","sanction":"180 min","detail":""},{"title":"Chicken Run","sanction":"120 min","detail":""},{"title":"Comportament de bombardier","sanction":"180 min","detail":""},{"title":"Condus Non-RP (Haotic Drive)","sanction":"180 min","detail":""},{"title":"Cop Bait","sanction":"300 min","detail":""},{"title":"Cop Fear","sanction":"300 min","detail":""},{"title":"Deathmatch (DM)","sanction":"240 min","detail":""},{"title":"Deranjare event","sanction":"120 min","detail":""},{"title":"Deranjare ticket","sanction":"120 min","detail":""},{"title":"Deschidere OOC în IC","sanction":"300 min","detail":""},{"title":"Disconnect în RP","sanction":"720 min","detail":""},{"title":"Disconnect la ticket","sanction":"720 min","detail":""},{"title":"Fail Roleplay","sanction":"180 min","detail":""},{"title":"Fake Cop","sanction":"240 min","detail":""},{"title":"Fake Gang","sanction":"240 min","detail":""},{"title":"Haine interzise","sanction":"145 min","detail":""},{"title":"Heli Blade","sanction":"145 min","detail":""},{"title":"ID Checking (tasta DEL)","sanction":"200 min","detail":""},{"title":"Ilegalități în zone publice","sanction":"200 min","detail":""},{"title":"Injurii la ticket","sanction":"180 min","detail":""},{"title":"Jaf (ca civil) fără ostatic","sanction":"120 min","detail":""},{"title":"Jaf sub numărul de persoane admis","sanction":"120 min","detail":""},{"title":"Jefuirea aceleiași persoane sub minutele admise","sanction":"120 min","detail":""},{"title":"Jefuirea în zone publice","sanction":"120 min","detail":""},{"title":"Jefuirea / omorârea în safezone","sanction":"120 min","detail":""},{"title":"Jefuirea / omorârea unui cadru medical","sanction":"240 min","detail":""},{"title":"Jefuirea unui cadru MAI","sanction":"240 min","detail":""},{"title":"Jefuirea persoanelor care nu au 5 ore","sanction":"120 min","detail":"+ ce au furat"},{"title":"Jefuirea sub 25 ore","sanction":"180 min","detail":""},{"title":"Jefuirea unei persoane de obiecte legale","sanction":"180 min","detail":""},{"title":"Jigniri OOC","sanction":"145 min","detail":""},{"title":"Meta-Gaming","sanction":"300 min","detail":""},{"title":"Minciuni la ticket","sanction":"120 min","detail":""},{"title":"Mixing","sanction":"240 min","detail":""},{"title":"Moduri interzise","sanction":"300 min","detail":"+ scoatera modului interzis (sau ban 3 zile)"},{"title":"Necooperare cu un membru Staff","sanction":"120 min","detail":""},{"title":"Nefilmare Turf","sanction":"600 min","detail":""},{"title":"Nerespectare reguli jaf","sanction":"120 min","detail":""},{"title":"Ninja Jack","sanction":"120 min","detail":""},{"title":"Non-Fear Roleplay","sanction":"300 min","detail":""},{"title":"Olympic Swim","sanction":"120 min","detail":""},{"title":"Pit Stop (folosire necorespunzătoare)","sanction":"120 min","detail":""},{"title":"Power-Gaming","sanction":"360 min","detail":""},{"title":"Provoking (provocare intenționată)","sanction":"120 min","detail":""},{"title":"Random Deathmatch (RDM)","sanction":"360 min","detail":""},{"title":"Refuz Roleplay","sanction":"360 min","detail":""},{"title":"Revenge Kill","sanction":"240 min","detail":""},{"title":"Rob and Kill / Kill and Rob / Drop and Kill","sanction":"120 min","detail":""},{"title":"Roleplay scârbos / dezgustător","sanction":"360 min","detail":""},{"title":"Scam","sanction":"600 min","detail":"Bunurile vor fi restituite."},{"title":"Sfidare Staff / Injurii Staff","sanction":"240 min","detail":""},{"title":"Sound Pad","sanction":"360 min","detail":""},{"title":"Stream Snipe","sanction":"600 min","detail":""},{"title":"Suferințe (IC & OOC)","sanction":"240 min","detail":""},{"title":"Ticket inutil","sanction":"120 min","detail":""},{"title":"Ticket în Roleplay","sanction":"120 min","detail":""},{"title":"Ținerea unui ostatic peste 60 de minute","sanction":"120 min","detail":""},{"title":"Troll","sanction":"720 min","detail":""},{"title":"Vehicle Deathmatch (VDM)","sanction":"240 min","detail":""}]},{"id":"mute","title":"Mute Chat","short":"MUTE","eyebrow":"RESTRICȚII CHAT","icon":"🔇","note":"Sancțiuni pentru comunicare și comportament în chat.","items":[{"title":"Mixing (IC pe OOC / OOC pe IC)","sanction":"120 min","detail":""},{"title":"Limbaj vulgar","sanction":"300 min","detail":""},{"title":"Free Chat","sanction":"80 min","detail":""},{"title":"Injurii la adresa serverului","sanction":"600 min","detail":""}]},{"id":"ck","title":"Sancțiune CK","short":"CK","eyebrow":"SANCȚIUNI DEFINITIVE","icon":"☠","note":"Sancțiuni grave, aplicate exclusiv în condițiile menționate.","items":[{"title":"Corupție","sanction":"CK","detail":""},{"title":"Atentat SINDICAT","sanction":"CK","detail":""},{"title":"Atentat Poliție + Medici în VAMĂ / Secția de Poliție","sanction":"CK","detail":""},{"title":"Nerespectare PK","sanction":"CK","detail":""},{"title":"Abuz de bug-uri (bunuri obținute prin duplicare)","sanction":"CK","detail":""},{"title":"Divulgarea sau vânzarea de bug-uri","sanction":"CK","detail":""},{"title":"Toxicitate","sanction":"CK","detail":"După gravitate, decis doar de persoane eligibile."},{"title":"Hack în timp ce face parte dintr-o mafie","sanction":"CK","detail":""}],"warning":"CK-ul este o sancțiune gravă. Se acordă doar de persoanele eligibile și doar cu dovadă concretă."},{"id":"ban","title":"Ban permanent / temporar","short":"BAN","eyebrow":"SUSPENDAREA ACCESULUI","icon":"⛔","note":"Durata și condițiile fiecărei sancțiuni sunt afișate separat.","items":[{"title":"Expose / defăimare","sanction":"Ban permanent","detail":"Fără drept de plată."},{"title":"Afaceri OOC / Tranzacții fictive","sanction":"Ban 14–30 zile","detail":"Cu drept de plată."},{"title":"Toxicitate","sanction":"Ban 3–7 zile","detail":"În funcție de context."},{"title":"Hack (No Clip, Godmode, Carry Vehicle etc.)","sanction":"Ban permanent","detail":"Cu drept de plată. Nu se aplică pentru Silent Aimbot / Magic Bullet."},{"title":"Refuz PC Check","sanction":"Ban permanent","detail":"Cu drept de plată."}]},{"id":"mentiuni","title":"Mențiuni finale","short":"NOTE","eyebrow":"APLICAREA REGULAMENTULUI","icon":"📌","note":"Prevederi generale privind aplicarea și escaladarea sancțiunilor.","items":[{"title":"Staff-ul își rezervă dreptul de a escalada sancțiunea în funcție de gravitate și recidivă.","sanction":"MENȚIUNE","detail":""},{"title":"Necunoașterea regulamentului nu constituie scuză.","sanction":"MENȚIUNE","detail":""},{"title":"Se acordă un singur warn per sancțiune.","sanction":"MENȚIUNE","detail":""},{"title":"Sub 3 fail-uri se aplică sancțiunea cea mai mare, iar peste 3 se aplică sancțiunea de TROLL.","sanction":"MENȚIUNE","detail":""},{"title":"Coordonator Staff+ are voie să sancționeze în propriul roleplay.","sanction":"MENȚIUNE","detail":""}]}];
const SANCTION_TOTAL = SANCTION_GROUPS.reduce((sum, group) => sum + group.items.length, 0);

const STAFF_SANCTION_GROUPS = [{"id":"av","title":"Avertisment (AV)","short":"AV","eyebrow":"ABATERI MINORE","icon":"🟢","note":"Se acordă pentru abateri minore sau ca indulgență la prima greșeală pentru membrii noi în Staff.","items":[{"title":"Lipsă poză Staff","sanction":"AV","detail":""},{"title":"Lipsă Bio","sanction":"AV","detail":""},{"title":"Game Activity OFF","sanction":"AV","detail":""},{"title":"Greșeală în RP","sanction":"AV","detail":"Se acordă și Admin Jail."},{"title":"Lipsă ID în nume","sanction":"AV","detail":""},{"title":"Numele din joc nu coincide cu cel de pe Discord","sanction":"AV","detail":""}]},{"id":"sw","title":"Staff Warn (SW)","short":"SW","eyebrow":"AVERTISMENT STAFF","icon":"🟡","note":"Abateri sancționate prin Staff Warn. Unele situații pot atrage două sau trei avertismente.","items":[{"title":"Spam pe /a sau /pm","sanction":"SW","detail":""},{"title":"Revive fără un motiv întemeiat","sanction":"SW","detail":"Necesită filmare."},{"title":"Întreruperea unei situații Roleplay","sanction":"SW","detail":""},{"title":"TP fără aprobare (/pm)","sanction":"SW","detail":""},{"title":"Sancțiune incorectă","sanction":"2/3 SW","detail":""},{"title":"Deranjarea unui ticket în desfășurare (pe Discord sau în joc)","sanction":"2/3 SW","detail":""},{"title":"Cleanup pe 0 secunde / sub 120s","sanction":"2/3 SW","detail":""},{"title":"Nerezolvarea unui ticket / părăsirea lui fără soluționare","sanction":"2/3 SW","detail":"Posibilitate de Down, în funcție de situație."},{"title":"Absență la ședință","sanction":"SW","detail":""},{"title":"Sancționarea fără ca reclamatul să vadă dovada","sanction":"SW","detail":""}]},{"id":"down","title":"DOWN","short":"DOWN","eyebrow":"RETROGRADARE","icon":"🟠","note":"Abateri care atrag Down. În funcție de gravitate, unele pot fi sancționate cu 2x Down sau OUT.","items":[{"title":"Abuz de grad minor","sanction":"DOWN","detail":""},{"title":"Nepurtarea îmbrăcămintei Staff la tickete","sanction":"DOWN","detail":""},{"title":"Rezolvarea ticketelor în batjocură","sanction":"DOWN","detail":""},{"title":"Lipsă dovadă pentru o sancțiune acordată","sanction":"DOWN","detail":"Până la 2x Down, în funcție de sancțiune."},{"title":"Sancționarea unui grad egal sau mai mare","sanction":"2x DOWN","detail":"Sau OUT, în funcție de situație."},{"title":"Rezolvarea incompletă a ticketelor pe Discord (fără dovadă atașată)","sanction":"DOWN","detail":""},{"title":"Cerșit UP","sanction":"DOWN","detail":""},{"title":"Ban pe motiv incorect","sanction":"DOWN","detail":""},{"title":"Acceptarea incorectă a aplicațiilor Staff","sanction":"DOWN","detail":"Acceptarea aplicațiilor este permisă doar de la gradul de Owner în sus."},{"title":"Lipsă sancțiune pe dovada de Ban","sanction":"DOWN","detail":""},{"title":"Oferirea de informații false jucătorilor","sanction":"DOWN","detail":"Sau OUT, în funcție de gravitate."},{"title":"Necunoașterea regulamentului","sanction":"DOWN","detail":"2x Down sau OUT, în funcție de gravitate."},{"title":"Luarea altor persoane (non-Staff) în /carry la tickete","sanction":"DOWN","detail":""},{"title":"Divulgarea numărului de tickete către alți membri Staff","sanction":"DOWN","detail":"Sau OUT, în funcție de gravitate."},{"title":"Anunț neconform regulilor impuse","sanction":"DOWN","detail":""},{"title":"Inactivitate la tickete pe joc","sanction":"DOWN","detail":""},{"title":"Refuzul de a prelua tickete când sunt multe în așteptare","sanction":"DOWN","detail":""},{"title":"Sancționarea unui membru Staff sub gradul permis","sanction":"DOWN","detail":"Grad minim permis: Head of Staff."},{"title":"Sancționarea în propriul Roleplay","sanction":"2x DOWN","detail":""},{"title":"Nerezolvarea unui ticket pe Discord","sanction":"DOWN","detail":"Predarea lui către alt membru Staff fără a-l duce la capăt."},{"title":"Tragerea la răspundere / luarea la mișto a unui grad mai mare","sanction":"2x DOWN","detail":""},{"title":"Limbaj inadecvat față de jucătorii serverului","sanction":"DOWN","detail":"Sau OUT, în funcție de gravitate."},{"title":"Deranjarea ședinței / intrarea pe podium fără a fi strigat","sanction":"DOWN","detail":""}]},{"id":"out","title":"OUT","short":"OUT","eyebrow":"ELIMINARE DIN STAFF","icon":"🔴","note":"Abateri care atrag eliminarea din echipa Staff. Unele situații includ și interdicție.","items":[{"title":"Comportament inadecvat","sanction":"OUT","detail":""},{"title":"On Duty în Roleplay","sanction":"OUT","detail":""},{"title":"Abuz de grad major","sanction":"OUT","detail":""},{"title":"PC-Check fără gradul necesar","sanction":"OUT","detail":""},{"title":"Afiliere cu hackeri","sanction":"OUT","detail":""},{"title":"Favorizări","sanction":"OUT","detail":""},{"title":"Răspunsul la propria reclamație","sanction":"OUT","detail":""},{"title":"Jocul pe alt server","sanction":"OUT","detail":"Plus interdicție."},{"title":"Reclamă la alt server","sanction":"OUT","detail":"Plus interdicție."},{"title":"Injurii la adresa Staff-ului","sanction":"OUT","detail":"Plus interdicție."},{"title":"Posthunt","sanction":"OUT","detail":"Căutarea intenționată de greșeli pentru a sancționa alți membri Staff."},{"title":"Divulgarea informațiilor din zona Staff","sanction":"OUT","detail":"Plus interdicție."},{"title":"Divulgarea informațiilor din cadrul Conducerii","sanction":"OUT","detail":""},{"title":"Neraportarea unui bug descoperit","sanction":"OUT","detail":""},{"title":"Nerespectarea gradelor superioare","sanction":"OUT","detail":""},{"title":"Aroganță față de membrii Staff (în special față de gradele mai mari)","sanction":"OUT","detail":""},{"title":"Luarea în batjocură a ticketelor (pe joc sau pe Discord)","sanction":"OUT","detail":""},{"title":"Tragerea la răspundere a unui grad superior","sanction":"OUT","detail":""},{"title":"Suferințe","sanction":"OUT","detail":""}]},{"id":"streameri","title":"Regulă pentru Streameri","short":"LIVE","eyebrow":"YOUTUBE / TIKTOK / INSTAGRAM","icon":"🎥","note":"Regulă aplicabilă creatorilor de conținut care transmit activitatea Staff în direct.","items":[{"title":"Rezolvarea ticketelor pe live (pe Discord sau în camerele Staff / Support)","sanction":"OUT","detail":"Puneți live-ul pe MUTE atunci când rezolvați un ticket sau intrați pe camerele Staff / Support, pentru a preveni divulgarea informațiilor interne."}]},{"id":"informatii","title":"Informații importante","short":"INFO","eyebrow":"PROCEDURI ȘI CLARIFICĂRI","icon":"📌","note":"Reguli și clarificări suplimentare privind activitatea, sancționarea și responsabilitățile Staff.","items":[{"title":"Fără Revoke pe motiv de împăcare","sanction":"REGULĂ","detail":"Nu se acordă revoke doar pentru că jucătorii s-au împăcat."},{"title":"Nu există „sparge gașca”.","sanction":"REGULĂ","detail":""},{"title":"Noclip pe Turf","sanction":"REGULĂ","detail":"Doar membrii cu gradul de PC Checker au voie să stea cu noclip pe turf."},{"title":"Unban Discord","sanction":"REGULĂ","detail":"Scoaterea ban-urilor de pe Discord se face exclusiv de către un Coordonator Server / Staff."},{"title":"Zero toleranță la suferințe","sanction":"OUT","detail":"Dacă după un Down continuați să vă plângeți sau să faceți scandal, fapta se consideră suferință și se sancționează cu OUT."},{"title":"Prioritate tickete","sanction":"PÂNĂ LA OUT","detail":"Refuzul de a rezolva tickete pe motivul „am roleplay, nu pot” se sancționează până la OUT."},{"title":"Acordare Revoke","sanction":"REGULĂ","detail":"Revoke-urile pot fi acordate doar de la gradul de Coordonator Staff+ în sus."}]}];
const STAFF_SANCTION_TOTAL = STAFF_SANCTION_GROUPS.reduce((sum, group) => sum + group.items.length, 0);

const nav = document.getElementById("rulesNav");
const sections = document.getElementById("rulesSections");
const search = document.getElementById("rulesSearch");
const clearSearch = document.getElementById("clearSearch");
const noRules = document.getElementById("noRules");
const resultsCount = document.getElementById("resultsCount");
const progressText = document.getElementById("progressText");
const progressBar = document.getElementById("progressBar");
const expandAll = document.getElementById("expandAll");
const collapseAll = document.getElementById("collapseAll");
const resetSearch = document.getElementById("resetSearch");
const backToTop = document.getElementById("backToTop");
const readingProgress = document.getElementById("readingProgress");
const generalView = document.getElementById("generalRulesView");
const sanctionsView = document.getElementById("sanctionsView");
const sanctionsNav = document.getElementById("sanctionsNav");
const sanctionSections = document.getElementById("sanctionSections");
const sanctionsResultsCount = document.getElementById("sanctionsResultsCount");
const sanctionsEmpty = document.getElementById("sanctionsEmpty");
const staffSanctionsView = document.getElementById("staffSanctionsView");
const staffSanctionsNav = document.getElementById("staffSanctionsNav");
const staffSanctionSections = document.getElementById("staffSanctionSections");
const staffSanctionsResultsCount = document.getElementById("staffSanctionsResultsCount");
const staffSanctionsEmpty = document.getElementById("staffSanctionsEmpty");
const modeButtons = [...document.querySelectorAll("[data-rules-mode]")];
const searchLabel = document.getElementById("rulesSearchLabel");
const searchHint = document.getElementById("rulesSearchHint");
let currentMode = "general";

const escapeHTML = value => String(value).replace(/[&<>"']/g, ch => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[ch]));
const ruleGroup = index => GROUPS.find(group => index >= group.range[0] && index < group.range[1]);
const pad = value => String(value).padStart(2, "0");
const normalizeSearch = value => String(value).toLocaleLowerCase("ro").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function renderBody(lines) {
  const output = [];
  let bullets = [];
  const flushBullets = () => {
    if (!bullets.length) return;
    output.push(`<ul class="rule-list">${bullets.map(line => `<li>${formatInline(line.replace(/^[-\s]+/, ""))}</li>`).join("")}</ul>`);
    bullets = [];
  };
  lines.forEach(line => {
    if (/^\s*-\s*/.test(line)) { bullets.push(line); return; }
    flushBullets();
    const cleaned = line.replace(/^##\s*/, "");
    const questionLine = cleaned.length < 95 && /\?$/.test(cleaned) && !/[.!]$/.test(cleaned);
    const labelMatch = cleaned.match(/^(Info|Exemplu|Exemple|Sancțiune|Cum arata un scam\?|Cum nu arata un scam\?):\s*(.*)$/i);
    const strongLine = /^\*\*.*\*\*$/.test(cleaned);
    if (labelMatch) {
      output.push(`<p class="rule-paragraph rule-labeled"><span>${escapeHTML(labelMatch[1])}</span> ${formatInline(labelMatch[2])}</p>`);
    } else if (questionLine) {
      output.push(`<p class="rule-subheading">${formatInline(cleaned)}</p>`);
    } else if (strongLine) {
      output.push(`<p class="rule-callout">${formatInline(cleaned)}</p>`);
    } else {
      output.push(`<p class="rule-paragraph">${formatInline(cleaned)}</p>`);
    }
  });
  flushBullets();
  return output.join("");
}

function formatInline(value) {
  const safe = escapeHTML(value);
  return safe.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
}

function renderSanctionNavigation() {
  sanctionsNav.innerHTML = SANCTION_GROUPS.map((group, index) => `
    <a class="sanction-nav-link ${index === 0 ? 'active' : ''}" href="#sanctiuni-${group.id}" data-sanction-link="sanctiuni-${group.id}">
      <span class="sanction-nav-icon">${group.icon}</span>
      <span><b>${escapeHTML(group.title)}</b><small>${group.items.length} poziții</small></span>
      <i aria-hidden="true">↗</i>
    </a>`).join("");
}

function renderSanctionSections() {
  sanctionSections.innerHTML = SANCTION_GROUPS.map((group, groupIndex) => `
    <section class="sanction-group" id="sanctiuni-${group.id}" data-sanction-group="${group.id}">
      <header class="sanction-group-heading">
        <div class="sanction-group-icon">${group.icon}</div>
        <div class="sanction-group-heading-copy">
          <span>${pad(groupIndex + 1)} / ${escapeHTML(group.eyebrow)}</span>
          <h3>${escapeHTML(group.title)}</h3>
          <p>${escapeHTML(group.note)}</p>
        </div>
        <div class="sanction-group-count"><b>${pad(group.items.length)}</b><small>POZIȚII</small></div>
      </header>
      ${group.warning ? `<div class="sanction-warning"><span>!</span><p>${escapeHTML(group.warning)}</p></div>` : ""}
      <div class="sanction-list">${group.items.map((item, index) => {
        const searchable = normalizeSearch(`${group.title} ${item.title} ${item.sanction} ${item.detail || ""}`);
        const badgeClass = item.sanction === "CK" ? "is-ck" : item.sanction.toLowerCase().includes("ban") ? "is-ban" : item.sanction === "Respawn" ? "is-respawn" : item.sanction === "MENȚIUNE" ? "is-note" : "is-jail";
        return `<article class="sanction-entry" data-sanction-entry data-search="${escapeHTML(searchable)}">
          <span class="sanction-entry-number">${pad(index + 1)}</span>
          <div class="sanction-entry-copy"><strong>${escapeHTML(item.title)}</strong>${item.detail ? `<small>${escapeHTML(item.detail)}</small>` : ""}</div>
          <span class="sanction-value ${badgeClass}">${escapeHTML(item.sanction)}</span>
        </article>`;
      }).join("")}</div>
    </section>`).join("");
}


function renderStaffSanctionNavigation() {
  staffSanctionsNav.innerHTML = STAFF_SANCTION_GROUPS.map((group, index) => `
    <a class="sanction-nav-link staff-sanction-nav-link" href="#staff-sanctiuni-${group.id}" data-staff-sanction-link="staff-sanctiuni-${group.id}">
      <span class="sanction-nav-icon">${group.icon}</span>
      <span><b>${escapeHTML(group.title)}</b><small>${group.items.length} poziții</small></span>
      <i aria-hidden="true">↗</i>
    </a>`).join("");
}

function renderStaffSanctionSections() {
  staffSanctionSections.innerHTML = STAFF_SANCTION_GROUPS.map((group, groupIndex) => `
    <section class="sanction-group staff-sanction-group" id="staff-sanctiuni-${group.id}" data-staff-sanction-group="${group.id}">
      <header class="sanction-group-heading">
        <div class="sanction-group-icon">${group.icon}</div>
        <div class="sanction-group-heading-copy">
          <span>${pad(groupIndex + 1)} / ${escapeHTML(group.eyebrow)}</span>
          <h3>${escapeHTML(group.title)}</h3>
          <p>${escapeHTML(group.note)}</p>
        </div>
        <div class="sanction-group-count"><b>${pad(group.items.length)}</b><small>POZIȚII</small></div>
      </header>
      <div class="sanction-list">${group.items.map((item, index) => {
        const searchable = normalizeSearch(`${group.title} ${item.title} ${item.sanction} ${item.detail || ""}`);
        const badgeClass = item.sanction === "OUT" || item.sanction.includes("OUT") ? "is-ban" : item.sanction.includes("DOWN") ? "is-ck" : item.sanction.includes("SW") ? "is-respawn" : item.sanction === "AV" ? "is-jail" : "is-note";
        return `<article class="sanction-entry staff-sanction-entry" data-staff-sanction-entry data-search="${escapeHTML(searchable)}">
          <span class="sanction-entry-number">${pad(index + 1)}</span>
          <div class="sanction-entry-copy"><strong>${escapeHTML(item.title)}</strong>${item.detail ? `<small>${escapeHTML(item.detail)}</small>` : ""}</div>
          <span class="sanction-value ${badgeClass}">${escapeHTML(item.sanction)}</span>
        </article>`;
      }).join("")}</div>
    </section>`).join("");
}

function renderNavigation() {
  nav.innerHTML = GROUPS.map((group, groupIndex) => {
    const entries = RULES.map((rule, index) => ({ rule, index }))
      .filter(item => item.index >= group.range[0] && item.index < group.range[1]);
    return `<div class="nav-group ${groupIndex === 0 ? "" : "collapsed"}" data-nav-group="${group.id}">
      <button class="nav-group-toggle" type="button" aria-expanded="${groupIndex === 0 ? "true" : "false"}">
        <span class="nav-group-num">${pad(groupIndex + 1)}</span>
        <span class="nav-group-meta"><b>${escapeHTML(group.title)}</b><small>${entries.length} reguli</small></span>
        <span class="nav-chevron" aria-hidden="true"></span>
      </button>
      <div class="nav-group-items">${entries.map(({ rule, index }) => `<a href="#${rule.id}" data-rule-link="${rule.id}"><span>${pad(index + 1)}</span><b>${escapeHTML(rule.title)}</b></a>`).join("")}</div>
    </div>`;
  }).join("");
}

function renderSections() {
  sections.innerHTML = GROUPS.map((group, groupIndex) => {
    const entries = RULES.map((rule, index) => ({ rule, index }))
      .filter(item => item.index >= group.range[0] && item.index < group.range[1]);
    return `<section class="rule-group" id="category-${group.id}" data-group="${group.id}">
      <header class="rule-group-heading">
        <div class="group-index">${pad(groupIndex + 1)}</div>
        <div class="group-heading-copy"><span>CAPITOLUL ${pad(groupIndex + 1)} <i>／</i> ${escapeHTML(group.short)}</span><h3>${escapeHTML(group.title)}</h3><p>${escapeHTML(group.note)}</p></div>
        <div class="group-total"><b>${pad(entries.length)}</b><span>REGULI</span></div>
      </header>
      <div class="rule-cards">${entries.map(({ rule, index }) => `<details class="rule-card" id="${rule.id}" data-rule-index="${index + 1}" data-search="${escapeHTML((rule.title + " " + rule.body.join(" ")).toLocaleLowerCase("ro"))}">
        <summary class="rule-summary">
          <span class="rule-number">${pad(index + 1)}</span>
          <span class="rule-title-wrap"><span class="rule-overline">REGULA ${pad(index + 1)}</span><span class="rule-title">${escapeHTML(rule.title)}</span></span>
          <span class="rule-card-action"><span class="action-label">VEZI DETALII</span><span class="rule-chevron" aria-hidden="true"></span></span>
        </summary>
        <div class="rule-detail"><div class="rule-detail-inner"><div class="rule-copy">${renderBody(rule.body)}</div>
          <div class="rule-detail-footer"><span>GoldLegacy <i>／</i> ${escapeHTML(group.short)}</span><button class="copy-rule" type="button" data-copy-rule="${rule.id}"><span aria-hidden="true">⧉</span> Copiază linkul</button></div>
        </div></div>
      </details>`).join("")}</div>
    </section>`;
  }).join("");
}

renderNavigation();
renderSections();
renderSanctionNavigation();
renderSanctionSections();
renderStaffSanctionNavigation();
renderStaffSanctionSections();

function updateProgress() {
  const opened = document.querySelectorAll(".rule-card[open]").length;
  progressText.textContent = `${opened} / ${RULES.length}`;
  progressBar.style.width = `${(opened / RULES.length) * 100}%`;
}

document.querySelectorAll(".nav-group-toggle").forEach(button => button.addEventListener("click", () => {
  const group = button.closest(".nav-group");
  const collapsed = group.classList.toggle("collapsed");
  button.setAttribute("aria-expanded", String(!collapsed));
}));

document.querySelectorAll(".rule-card").forEach(card => card.addEventListener("toggle", updateProgress));

document.querySelectorAll("[data-rule-link]").forEach(link => link.addEventListener("click", event => {
  const card = document.getElementById(link.dataset.ruleLink);
  if (!card) return;
  card.open = true;
  const group = link.closest(".nav-group");
  if (group) {
    group.classList.remove("collapsed");
    group.querySelector(".nav-group-toggle").setAttribute("aria-expanded", "true");
  }
  updateProgress();
}));

function applyGeneralSearch(query) {
  const cards = [...document.querySelectorAll(".rule-card")];
  let visible = 0;
  cards.forEach(card => {
    const match = !query || normalizeSearch(card.dataset.search).includes(query);
    card.hidden = !match;
    if (match) {
      visible++;
      if (query) card.open = true;
    }
  });
  document.querySelectorAll(".rule-group").forEach(group => {
    group.hidden = !group.querySelector(".rule-card:not([hidden])");
  });
  document.querySelectorAll("[data-rule-link]").forEach(link => {
    const card = document.getElementById(link.dataset.ruleLink);
    link.hidden = !card || card.hidden;
  });
  document.querySelectorAll(".nav-group").forEach(group => {
    const hasVisible = !!group.querySelector("[data-rule-link]:not([hidden])");
    group.hidden = !hasVisible;
    if (query && hasVisible) {
      group.classList.remove("collapsed");
      group.querySelector(".nav-group-toggle").setAttribute("aria-expanded", "true");
    }
  });
  resultsCount.textContent = query ? `${visible} ${visible === 1 ? "rezultat" : "rezultate"}` : `${visible} reguli afișate`;
  noRules.hidden = visible !== 0;
  updateProgress();
}

function applySanctionSearch(query) {
  let visible = 0;
  document.querySelectorAll("[data-sanction-entry]").forEach(entry => {
    const match = !query || entry.dataset.search.includes(query);
    entry.hidden = !match;
    if (match) visible++;
  });
  document.querySelectorAll(".sanction-group").forEach(group => {
    group.hidden = !group.querySelector("[data-sanction-entry]:not([hidden])");
  });
  sanctionsNav.querySelectorAll("[data-sanction-link]").forEach(link => {
    const target = document.getElementById(link.dataset.sanctionLink);
    link.hidden = !target || target.hidden;
    link.classList.toggle("active", !!target && !target.hidden && target.id === location.hash.slice(1));
  });
  sanctionsResultsCount.textContent = query ? `${visible} ${visible === 1 ? "rezultat" : "rezultate"}` : `${visible} sancțiuni și mențiuni`;
  sanctionsEmpty.hidden = visible !== 0;
}


function applyStaffSanctionSearch(query) {
  let visible = 0;
  document.querySelectorAll("[data-staff-sanction-entry]").forEach(entry => {
    const match = !query || entry.dataset.search.includes(query);
    entry.hidden = !match;
    if (match) visible++;
  });
  document.querySelectorAll("[data-staff-sanction-group]").forEach(group => {
    group.hidden = !group.querySelector("[data-staff-sanction-entry]:not([hidden])");
  });
  staffSanctionsNav.querySelectorAll("[data-staff-sanction-link]").forEach(link => {
    const target = document.getElementById(link.dataset.staffSanctionLink);
    link.hidden = !target || target.hidden;
    link.classList.toggle("active", !!target && !target.hidden && target.id === location.hash.slice(1));
  });
  staffSanctionsResultsCount.textContent = query ? `${visible} ${visible === 1 ? "rezultat" : "rezultate"}` : `${visible} reguli și note`;
  staffSanctionsEmpty.hidden = visible !== 0;
}

function applySearch() {
  const query = normalizeSearch(search.value.trim());
  clearSearch.hidden = !query;
  if (currentMode === "sanctions") applySanctionSearch(query);
  else if (currentMode === "staff-sanctions") applyStaffSanctionSearch(query);
  else applyGeneralSearch(query);
}

function setMode(mode) {
  currentMode = ["general", "sanctions", "staff-sanctions"].includes(mode) ? mode : "general";
  const general = currentMode === "general";
  const sanctions = currentMode === "sanctions";
  const staffSanctions = currentMode === "staff-sanctions";
  generalView.hidden = !general;
  sanctionsView.hidden = !sanctions;
  staffSanctionsView.hidden = !staffSanctions;
  modeButtons.forEach(button => {
    const active = button.dataset.rulesMode === currentMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  searchLabel.textContent = general ? "Caută în regulament" : staffSanctions ? "Caută în sancțiunile Staff" : "Caută în sancțiuni";
  searchHint.textContent = general
    ? "Găsește rapid o regulă, o prescurtare sau un cuvânt-cheie."
    : staffSanctions
      ? "Caută o abatere Staff, un tip de sancțiune sau o procedură internă."
      : "Caută o abatere, o durată sau o categorie de sancțiune.";
  search.placeholder = general
    ? "Ex: metagaming, jaf, cop-fear..."
    : staffSanctions
      ? "Ex: lipsă dovadă, posthunt, DOWN, OUT..."
      : "Ex: Meta-Gaming, 300 min, CK, ban...";
  document.getElementById("expandAll").parentElement.hidden = !general;
  const query = normalizeSearch(search.value.trim());
  if (general) applyGeneralSearch(query);
  else if (sanctions) applySanctionSearch(query);
  else applyStaffSanctionSearch(query);
  window.scrollTo({ top: document.querySelector(".rules-mode-switch").offsetTop - 90, behavior: "smooth" });
}

modeButtons.forEach(button => button.addEventListener("click", () => setMode(button.dataset.rulesMode)));
sanctionsNav.addEventListener("click", event => {
  const link = event.target.closest("[data-sanction-link]");
  if (!link) return;
  sanctionsNav.querySelectorAll("[data-sanction-link]").forEach(item => item.classList.toggle("active", item === link));
});
staffSanctionsNav.addEventListener("click", event => {
  const link = event.target.closest("[data-staff-sanction-link]");
  if (!link) return;
  staffSanctionsNav.querySelectorAll("[data-staff-sanction-link]").forEach(item => item.classList.toggle("active", item === link));
});

search.addEventListener("input", applySearch);
clearSearch.addEventListener("click", () => { search.value = ""; applySearch(); search.focus(); });
resetSearch.addEventListener("click", () => { search.value = ""; applySearch(); search.focus(); });
document.getElementById("resetSearchSanctions").addEventListener("click", () => { search.value = ""; applySearch(); search.focus(); });
document.getElementById("resetSearchStaffSanctions").addEventListener("click", () => { search.value = ""; applySearch(); search.focus(); });

document.addEventListener("keydown", event => {
  if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault(); search.focus();
  }
  if (event.key === "Escape" && document.activeElement === search) {
    search.value = ""; applySearch(); search.blur();
  }
});

expandAll.addEventListener("click", () => {
  document.querySelectorAll(".rule-card:not([hidden])").forEach(card => { card.open = true; });
  updateProgress();
});
collapseAll.addEventListener("click", () => {
  document.querySelectorAll(".rule-card:not([hidden])").forEach(card => { card.open = false; });
  updateProgress();
});

document.addEventListener("click", async event => {
  const button = event.target.closest("[data-copy-rule]");
  if (!button) return;
  const url = `${window.location.origin}${window.location.pathname}#${button.dataset.copyRule}`;
  const original = button.innerHTML;
  try {
    await navigator.clipboard.writeText(url);
    button.innerHTML = `<span aria-hidden="true">✓</span> Link copiat`;
    button.classList.add("copied");
  } catch {
    const helper = document.createElement("textarea");
    helper.value = url; helper.style.position = "fixed"; helper.style.opacity = "0";
    document.body.appendChild(helper); helper.select();
    const copied = document.execCommand("copy"); helper.remove();
    button.innerHTML = copied ? `<span aria-hidden="true">✓</span> Link copiat` : "Nu s-a putut copia";
    button.classList.toggle("copied", copied);
  }
  window.setTimeout(() => { button.innerHTML = original; button.classList.remove("copied"); }, 1800);
});

const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    document.querySelectorAll("[data-rule-link]").forEach(link => link.classList.toggle("active", link.hash === `#${entry.target.id}`));
    const group = ruleGroup(Number(entry.target.dataset.ruleIndex) - 1);
    if (group) {
      const navGroup = document.querySelector(`[data-nav-group="${group.id}"]`);
      document.querySelectorAll(".nav-group").forEach(item => item.classList.toggle("current", item === navGroup));
    }
  });
}, { rootMargin: "-18% 0px -70% 0px" });
document.querySelectorAll(".rule-card").forEach(card => observer.observe(card));

function updateScrollUI() {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const progress = scrollable > 0 ? window.scrollY / scrollable : 0;
  readingProgress.style.width = `${Math.min(100, Math.max(0, progress * 100))}%`;
  backToTop.classList.toggle("visible", window.scrollY > 560);
}
window.addEventListener("scroll", updateScrollUI, { passive: true });
backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
updateProgress();
updateScrollUI();

if (window.location.hash) {
  const target = document.querySelector(window.location.hash);
  if (target?.classList.contains("rule-card")) {
    target.open = true;
    const group = ruleGroup(Number(target.dataset.ruleIndex) - 1);
    const navGroup = group && document.querySelector(`[data-nav-group="${group.id}"]`);
    if (navGroup) {
      navGroup.classList.remove("collapsed");
      navGroup.querySelector(".nav-group-toggle").setAttribute("aria-expanded", "true");
    }
    updateProgress();
    requestAnimationFrame(() => target.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
}

// Motion layer: subtle 3D tilt and scroll reveals, disabled for reduced-motion users.
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
if (!motionPreference.matches) {
  const heroVisual = document.querySelector('.hero-visual');
  if (heroVisual) {
    heroVisual.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      const rect = heroVisual.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      heroVisual.style.setProperty('--hero-rx', `${(-y * 14).toFixed(2)}deg`);
      heroVisual.style.setProperty('--hero-ry', `${(x * 18).toFixed(2)}deg`);
    });
    heroVisual.addEventListener('pointerleave', () => {
      heroVisual.style.setProperty('--hero-rx', '0deg');
      heroVisual.style.setProperty('--hero-ry', '0deg');
    });
  }

  document.querySelectorAll('.rule-card').forEach(card => {
    card.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || window.innerWidth < 900) return;
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      card.style.setProperty('--glow-x', `${(x * 100).toFixed(1)}%`);
      card.style.setProperty('--glow-y', `${(y * 100).toFixed(1)}%`);
      card.style.setProperty('--card-rx', `${((.5 - y) * 2.2).toFixed(2)}deg`);
      card.style.setProperty('--card-ry', `${((x - .5) * 2.6).toFixed(2)}deg`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--card-rx', '0deg');
      card.style.setProperty('--card-ry', '0deg');
    });
  });

  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: .08, rootMargin: '0px 0px -5% 0px' });
    document.querySelectorAll('.rule-group').forEach(group => {
      group.classList.add('reveal-on-scroll');
      revealObserver.observe(group);
    });
  }
}

