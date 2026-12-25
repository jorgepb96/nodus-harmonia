"""Well-known works, so their versions gather under one clean title.
Composer: id | Spanish title | English title | catalogue | pattern (accent-free, lower case)."""
import re
RAW = r"""
# Johann Sebastian Bach
wtc846|Preludio y fuga en do mayor|Prelude and Fugue in C major|BWV 846|bwv ?846|prelude (i|1|no\.? ?1)?\b.*c major|preludio.*do mayor|prelude in c$
wtc847|Preludio y fuga en do menor|Prelude and Fugue in C minor|BWV 847|bwv ?847
min114|Minueto en sol mayor (atrib. Petzold)|Minuet in G major (attr. Petzold)|BWV Anh. 114|anh\.? ?114|(minuet|menuet|minueto).*(g$|g maj|sol m|in g\b(?!.*minor))
min115|Minueto en sol menor (atrib. Petzold)|Minuet in G minor (attr. Petzold)|BWV Anh. 115|(anh\.? ?|bwv )115|(minuet|menuet).*g min
muse126|Musette en re mayor|Musette in D major|BWV Anh. 126|musette
toccata565|Tocata y fuga en re menor|Toccata and Fugue in D minor|BWV 565|bwv ?565|toccata (and|&|e|y|und) fug
air1068|Aria de la Suite n.º 3|Air on the G String|BWV 1068|air (on|in|sur|from)|g.?string|bwv ?1068|\bair\b.*suite|aria.*suite
jesu147|Jesús, alegría de los hombres|Jesu, Joy of Man's Desiring|BWV 147|jesu,? ?joy|bwv ?147|jesus.*alegr|jesus bleibet
sheep208|Las ovejas pueden pacer seguras|Sheep May Safely Graze|BWV 208|sheep may
wachet|Wachet auf|Wachet auf (Sleepers, Wake)|BWV 645|wachet|sleepers
badinerie|Badinerie|Badinerie|BWV 1067|badinerie
cello1007|Preludio de la Suite para chelo n.º 1|Cello Suite No. 1, Prelude|BWV 1007|bwv ?1007|cello suite (no\.? ?)?1
prel999|Preludio en do menor|Prelude in C minor|BWV 999|bwv ?999
gold988|Variaciones Goldberg|Goldberg Variations|BWV 988|goldberg|bwv ?988
inv772|Invención n.º 1 en do mayor|Invention No. 1 in C major|BWV 772|bwv ?772|(two.?part |2.?part )?invention.*(\b1\b|in c maj)
inv775|Invención n.º 4 en re menor|Invention No. 4 in D minor|BWV 775|bwv ?775|invention.*(\b4\b|in d min)
inv779|Invención n.º 8 en fa mayor|Invention No. 8 in F major|BWV 779|bwv ?779|invention.*(\b8\b|in f maj)
inv784|Invención n.º 13 en la menor|Invention No. 13 in A minor|BWV 784|bwv ?784|invention.*(\b13\b|in a min)
fugueg578|Fuga en sol menor|Fugue in G minor ("Little")|BWV 578|bwv ?578|(little|bach) fugue in g
chaconne|Chacona en re menor|Chaconne in D minor|BWV 1004|chaconne|ciaccona
bourree996|Bourrée en mi menor|Bourrée in E minor|BWV 996|bwv ?996|bourree.*e min
siciliano1031|Siciliana|Siciliano|BWV 1031|sicilian
adagio974|Adagio (según Marcello)|Adagio (after Marcello)|BWV 974|bwv ?974
italian971|Concierto italiano|Italian Concerto|BWV 971|bwv ?971|italian concerto
arioso|Arioso|Arioso|BWV 156|arioso
# Ludwig van Beethoven
elise|Para Elisa|Für Elise|WoO 59|(f(u|ue)r|for|para) elis|\belise\b
ode|Himno a la alegría|Ode to Joy|Op. 125|ode to joy|(himno|oda) a la alegria|hymne? a la joie|ode an die freude|ode a la joie|symphony (no\.? ?)?9
moon1|Claro de luna, 1.er movimiento|Moonlight Sonata, 1st movement|Op. 27 n.º 2|(moonlight|mondschein|claro de luna|clair de lune|op\.? ?27).*(1st|first|adagio|\bi\b|movement 1)|^(beethoven\W+)?(the )?(moonlight|mondschein) ?sonat[ae]n?( (by|-).*|\W*beethoven.*)?$|sonat[ea] (no\.? ?|n ?)?14\W*(moonlight|"moonlight")?\W*(1st.*)?$
moon2|Claro de luna, 2.º movimiento|Moonlight Sonata, 2nd movement|Op. 27 n.º 2|(moonlight|op\.? ?27).*(2nd|second|allegretto)
moon3|Claro de luna, 3.er movimiento|Moonlight Sonata, 3rd movement|Op. 27 n.º 2|(moonlight|op\.? ?27|no\.? ?14).*(3rd|third|presto|iii)
path1|Sonata Patética, 1.er movimiento|Pathétique Sonata, 1st movement|Op. 13|(pathetique|op\.? ?13\b).*(1st|first|grave|movement 1|mov\.? 1)
path2|Sonata Patética, 2.º movimiento|Pathétique Sonata, 2nd movement|Op. 13|(pathetique|op\.? ?13\b).*(2nd|second|adagio|movement 2|ii\b)|adagio cantabile
path3|Sonata Patética, 3.er movimiento|Pathétique Sonata, 3rd movement|Op. 13|(pathetique|op\.? ?13\b).*(3rd|third|rondo)
sym5|Sinfonía n.º 5|Symphony No. 5|Op. 67|(symphony|sinfonia|symphonie)\W*(no\.? ?|n\W*)?5|5th symphony|fifth symphony|symphony no 5
sym7|Sinfonía n.º 7, Allegretto|Symphony No. 7, Allegretto|Op. 92|(symphony|sinfonia|symphonie)\W*(no\.? ?|n\W*)?7|7th symphony
sym6|Sinfonía Pastoral|Pastoral Symphony|Op. 68|pastoral
turkish|Marcha turca|Turkish March|Op. 113|turkish march|ruins of athens|marcha turca
ming2|Minueto en sol mayor|Minuet in G major|WoO 10 n.º 2|minuet|menuet
ecoss|Escocesa en sol mayor|Écossaise in G major|WoO 23|ecossais
sonatg|Sonatina en sol mayor|Sonatina in G major|Anh. 5|sonatina.*\bg\b
sonatf|Sonatina en fa mayor|Sonatina in F major|Anh. 5|sonatina.*\bf\b
op49|Sonata en sol mayor|Sonata in G major|Op. 49 n.º 2|op\.? ?49.*2|sonat\w+ no\.? ?20
tempest3|La tempestad, 3.er movimiento|Tempest Sonata, 3rd movement|Op. 31 n.º 2|tempest
appass|Appassionata|Appassionata|Op. 57|appassionata
waldst|Waldstein|Waldstein Sonata|Op. 53|waldstein
rage|Rondó a capriccio («La furia por la monedita perdida»)|Rage Over a Lost Penny|Op. 129|lost penny|op\.? ?129
# Wolfgang Amadeus Mozart
turca|Rondó alla turca|Rondo alla Turca|K. 331|(alla|marcha|marche) ?tur[ck]|turkish|turca\b|turque
k331|Sonata n.º 11, 1.er movimiento|Sonata No. 11, 1st movement|K. 331|(331|no\.? ?11).*(1st|andante|theme|variat)
k545|Sonata fácil, 1.er movimiento|Sonata facile, 1st movement|K. 545|545.*(alleg|1st|first|mov\w* (i|1)\b)|(alleg|1st|first).*545|sonat\w+ (no\.? ?|n\W*)?16(?!.*(2nd|3rd|andante|rondo))|(k\W*545)\W*$|sonata facile
k5452|Sonata fácil, 2.º movimiento|Sonata facile, 2nd movement|K. 545|545.*(2nd|andante|ii\b|mov\w* 2)
k5453|Sonata fácil, 3.er movimiento|Sonata facile, 3rd movement|K. 545|545.*(3rd|rondo|iii\b|mov\w* 3)
nachtm|Pequeña serenata nocturna|Eine kleine Nachtmusik|K. 525|nachtmusik|serenata nocturna|little night|525
lacrimosa|Lacrimosa del Réquiem|Lacrimosa from the Requiem|K. 626|lacr[iy]mosa
fant397|Fantasía en re menor|Fantasia in D minor|K. 397|397|fantas\w+ in d
sym40|Sinfonía n.º 40|Symphony No. 40|K. 550|(symphony|sinfonia)\W*(no\.? ?|n\W*)?40|k\W*550
twink265|Doce variaciones «Ah, vous dirai-je, maman»|Twelve Variations on "Ah vous dirai-je, maman"|K. 265|265|variations.*(twinkle|maman)|(twinkle|maman).*variation
ave618|Ave verum corpus|Ave verum corpus|K. 618|ave verum
minf|Minueto en fa mayor|Minuet in F major|K. 2|\(?k\W*2\)?\b|minuet in f
ming1|Minueto en sol mayor|Minuet in G major|K. 1|minuet in g
allegb|Allegro en si bemol mayor|Allegro in B-flat major|K. 3|allegro in b
papageno|La flauta mágica: Papageno|The Magic Flute: Papageno|K. 620|papageno|magic flute|zauberfl|flauta magica
figaro|Las bodas de Fígaro|The Marriage of Figaro|K. 492|figaro
clar622|Concierto para clarinete, Adagio|Clarinet Concerto, Adagio|K. 622|clarinet concerto
pc21|Concierto n.º 21, Andante|Piano Concerto No. 21, Andante|K. 467|concerto.*21|elvira|467
# Frédéric Chopin
noc92|Nocturno en mi bemol mayor|Nocturne in E-flat major|Op. 9 n.º 2|nocturne.*9\W*(,|n\w*\.?|#)?\W*2\b|op\W*9\W*(no?\W*)?2|nocturne.*e.?flat
noc91|Nocturno en si bemol menor|Nocturne in B-flat minor|Op. 9 n.º 1|nocturne.*9\W*(no?\.?|#)?\W*1\b
noc20|Nocturno en do sostenido menor, póstumo|Nocturne in C-sharp minor, posthumous|B. 49|nocturne.*(c.?(sharp|#)|no\.? ?20|posth|do# )
noc48|Nocturno en do menor|Nocturne in C minor|Op. 48 n.º 1|nocturne.*(48|in c min)
noc272|Nocturno en re bemol mayor|Nocturne in D-flat major|Op. 27 n.º 2|nocturne.*(27|d.?flat)
noc551|Nocturno en fa menor|Nocturne in F minor|Op. 55 n.º 1|nocturne.*(55|in f min)
walam|Vals en la menor, póstumo|Waltz in A minor, posthumous|B. 150|(waltz|valse|vals|walzer).*(a.?min|b\.? ?150|la m)
wal641|Vals del minuto|Minute Waltz|Op. 64 n.º 1|minute waltz|64\W*(no?\.?)?\W*1\b|petit chien
wal642|Vals en do sostenido menor|Waltz in C-sharp minor|Op. 64 n.º 2|64\W*(no?\.?)?\W*2\b|(waltz|valse).*c.?(sharp|#)
wal692|Vals en si menor|Waltz in B minor|Op. 69 n.º 2|69\W*(no?\.?)?\W*2\b|(waltz|valse).*\bb.?min
wal691|Vals del adiós|Farewell Waltz|Op. 69 n.º 1|69\W*(no?\.?)?\W*1\b|adieu
pre284|Preludio en mi menor|Prelude in E minor|Op. 28 n.º 4|28\W*(no?\.?|#)?\W*4\b|prelude.*(e.?min|no\.? ?4\b)
pre287|Preludio en la mayor|Prelude in A major|Op. 28 n.º 7|28\W*(no?\.?|#)?\W*7\b|prelude.*(a.?maj|no\.? ?7\b)
pre2820|Preludio en do menor|Prelude in C minor|Op. 28 n.º 20|28\W*(no?\.?|#)?\W*20\b|prelude.*(in c.?min|no\.? ?20)
pre2815|Preludio «La gota de lluvia»|Raindrop Prelude|Op. 28 n.º 15|raindrop|28\W*(no?\.?|#)?\W*15\b
pre286|Preludio en si menor|Prelude in B minor|Op. 28 n.º 6|28\W*(no?\.?|#)?\W*6\b
balg|Balada n.º 1 en sol menor|Ballade No. 1 in G minor|Op. 23|ballade.*(\b1\b|23|g min)|op\W*23\b
fantimp|Fantasía-impromptu|Fantaisie-Impromptu|Op. 66|fanta\w+.?impromptu|op\W*66
et103|Estudio «Tristeza»|Étude "Tristesse"|Op. 10 n.º 3|tristesse|10\W*(no?\.?)?\W*3\b
et1012|Estudio revolucionario|Revolutionary Étude|Op. 10 n.º 12|revolution|10\W*(no?\.?)?\W*12\b
et104|Estudio «Torrente»|"Torrent" Étude|Op. 10 n.º 4|torrent|10\W*(no?\.?)?\W*4\b
et105|Estudio de las teclas negras|"Black Key" Étude|Op. 10 n.º 5|black key|10\W*(no?\.?)?\W*5\b
et2511|Estudio «Viento de invierno»|"Winter Wind" Étude|Op. 25 n.º 11|winter wind|25\W*(no?\.?)?\W*11\b
et251|Estudio «Arpa eólica»|"Aeolian Harp" Étude|Op. 25 n.º 1|aeolian|25\W*(no?\.?)?\W*1\b
funeral|Marcha fúnebre|Funeral March|Op. 35|funeral|funebre
polher|Polonesa heroica|Heroic Polonaise|Op. 53|heroi[cq]|polonaise.*53
polmil|Polonesa militar|Military Polonaise|Op. 40 n.º 1|military|polonaise.*40
polg|Polonesa en sol menor|Polonaise in G minor|B. 1|polonaise.*g.?min
maz684|Mazurca en la menor|Mazurka in A minor|Op. 68 n.º 2|mazurka.*(68|a.?min)
maz71|Mazurca en si bemol mayor|Mazurka in B-flat major|Op. 7 n.º 1|mazurka.*7\W*(no?\.?)?\W*1\b
# Claude Debussy
clair|Claro de luna|Clair de lune|L. 75|clair ?de ?lune|claire? de lune|claro de luna
arab1|Arabesco n.º 1|Arabesque No. 1|L. 66|arabesque(?!.*2)|premiere arab
reverie|Ensueño|Rêverie|L. 68|reverie
cheveux|La muchacha de los cabellos de lino|The Girl with the Flaxen Hair|L. 117|cheveux|flaxen|fille aux
golliw|Golliwogg's Cakewalk|Golliwogg's Cakewalk|L. 113|golliwog
cathed|La catedral sumergida|The Sunken Cathedral|L. 117|cathedrale|sunken
negre|Le petit nègre|Le petit nègre|L. 114|petit negre|little neg
gradus|Doctor Gradus ad Parnassum|Doctor Gradus ad Parnassum|L. 113|gradus
passep|Passepied|Passepied|L. 75|passepied
jardins|Jardines bajo la lluvia|Gardens in the Rain|L. 100|jardins sous
# Erik Satie
gym1|Gymnopédie n.º 1|Gymnopédie No. 1||gymnop\w+\W*(no?\.?|n\W*|#)?\W*(1|i\b)|^(erik satie\W*)?gymnop\w+$|1\w* gymnop
gym2|Gymnopédie n.º 2|Gymnopédie No. 2||gymnop\w+\W*(no?\.?|#)?\W*2
gym3|Gymnopédie n.º 3|Gymnopédie No. 3||gymnop\w+\W*(no?\.?|#)?\W*3
gno1|Gnossienne n.º 1|Gnossienne No. 1||gno\w+\W*(no?\.?|n\W*|#)?\W*(1|i\b)
gno3|Gnossienne n.º 3|Gnossienne No. 3||gno\w+\W*(no?\.?|#)?\W*3
gno5|Gnossienne n.º 5|Gnossienne No. 5||gno\w+\W*(no?\.?|#)?\W*5
gno4|Gnossienne n.º 4|Gnossienne No. 4||gno\w+\W*(no?\.?|#)?\W*4
gno2|Gnossienne n.º 2|Gnossienne No. 2||gno\w+\W*(no?\.?|#)?\W*2
vexat|Vejaciones|Vexations||vexation
jeteveux|Je te veux|Je te veux||je te veux
# Franz Schubert
stand|Serenata (Ständchen)|Serenade (Ständchen)|D. 957|standchen|serenad
avem|Ave Maria|Ave Maria|D. 839|ave ?maria
mm3|Momento musical n.º 3|Moment musical No. 3|D. 780|moment\w* musica\w+.*3|d\W*780.*3
imp903|Impromptu en sol bemol mayor|Impromptu in G-flat major|D. 899 n.º 3|impromptu.*(90\W*(no?\.?)?\W*3|g.?flat)|899\W*(no?\.?)?\W*3
imp902|Impromptu en mi bemol mayor|Impromptu in E-flat major|D. 899 n.º 2|impromptu.*(90\W*(no?\.?)?\W*2|e.?flat)|899\W*(no?\.?)?\W*2
imp904|Impromptu en la bemol mayor|Impromptu in A-flat major|D. 899 n.º 4|impromptu.*(90\W*(no?\.?)?\W*4|a.?flat)|899\W*(no?\.?)?\W*4
marmil|Marcha militar|Marche militaire|D. 733|mar\w+ milita
trucha|La trucha|The Trout|D. 550|forell|trout|trucha
erlk|El rey de los elfos|Erlkönig|D. 328|erlk
trio2|Trío n.º 2, Andante con moto|Piano Trio No. 2, Andante con moto|D. 929|trio.*(e.?flat|2)
sym8|Sinfonía inacabada|Unfinished Symphony|D. 759|unfinished|inacabad
# Robert Schumann
traum|Ensoñación|Träumerei|Op. 15 n.º 7|traumerei|ensonacion
vfl|De tierras y gentes lejanas|Of Foreign Lands and Peoples|Op. 15 n.º 1|fremden|foreign land|lejan
happyf|El alegre campesino|The Happy Farmer|Op. 68 n.º 10|happy farmer|frohlicher landmann|merry (farmer|peasant)|alegre campes|campesino alegre
wildr|El jinete salvaje|The Wild Rider|Op. 68 n.º 8|wild(er)? (rider|reiter|horse)|jinete
melo|Melodía|Melody|Op. 68 n.º 1|melod(y|ie|ia)
soldm|Marcha de los soldados|Soldiers' March|Op. 68 n.º 2|sold(i|a)\w+
sicil|Siciliana|Sicilienne|Op. 68 n.º 11|sicil
firstl|Primera pérdida|First Loss|Op. 68 n.º 16|first loss|erster verlust
arabs|Arabeske|Arabeske|Op. 18|arabesk
# Johannes Brahms
wieg|Canción de cuna|Lullaby (Wiegenlied)|Op. 49 n.º 4|lullaby|wiegenlied|cancion de cuna|cradle|nana\b
hung5|Danza húngara n.º 5|Hungarian Dance No. 5|WoO 1|hung\w+ dan\w+\W*(no?\.?|n\W*|#)?\W*5|danza hungara.*5
hung1|Danza húngara n.º 1|Hungarian Dance No. 1|WoO 1|hung\w+ dan\w+\W*(no?\.?|#)?\W*1
wal3915|Vals en la bemol mayor|Waltz in A-flat major|Op. 39 n.º 15|(39|waltz|walzer).*15|waltz in a.?flat
int1182|Intermezzo en la mayor|Intermezzo in A major|Op. 118 n.º 2|118\W*(no?\.?)?\W*2|intermezzo.*a maj
int1171|Intermezzo en mi bemol mayor|Intermezzo in E-flat major|Op. 117 n.º 1|117\W*(no?\.?)?\W*1|intermezzo.*e.?flat
rhap792|Rapsodia en sol menor|Rhapsody in G minor|Op. 79 n.º 2|79\W*(no?\.?)?\W*2|rhapsod\w+.*g min
rhap791|Rapsodia en si menor|Rhapsody in B minor|Op. 79 n.º 1|b minor rhapsody|79\W*(no?\.?)?\W*1|rhapsod\w+.*b min
# Franz Liszt
liebe3|Sueño de amor n.º 3|Liebestraum No. 3|S. 541|liebest|nocturne n3|reve d'? ?amour|sueno de amor
hr2|Rapsodia húngara n.º 2|Hungarian Rhapsody No. 2|S. 244|hung\w+ rh?ap\w+\W*(no?\.?|n\W*)?\W*(2|ii)\b|rapsodia hungara.*2
campan|La Campanella|La Campanella|S. 141|campanella
conso3|Consolación n.º 3|Consolation No. 3|S. 172|consolation
mazeppa|Mazeppa|Mazeppa|S. 139|mazeppa
sospiro|Un sospiro|Un sospiro|S. 144|sospiro
# Pyotr Ilyich Tchaikovsky
swan|El lago de los cisnes|Swan Lake|Op. 20|swan ?lake|lago (de|dos)|lac des cygnes|schwanensee
sugar|Danza del hada de azúcar|Dance of the Sugar Plum Fairy|Op. 71|sugar.?plum|hada
flowers|Vals de las flores|Waltz of the Flowers|Op. 71|waltz of the flower|vals de las flores
nutmarch|Marcha de El cascanueces|Nutcracker March|Op. 71|nutcracker|cascanueces|march.*wooden|trepak|russian dance
barca|Junio: barcarola|June: Barcarolle|Op. 37a n.º 6|june|barcarol|junio
autumn|Octubre: canción de otoño|October: Autumn Song|Op. 37a n.º 10|october|autumn song|octubre
tpc1|Concierto n.º 1|Piano Concerto No. 1|Op. 23|concerto.*1|concerto para piano
oldfr|Vieja canción francesa|Old French Song|Op. 39 n.º 16|old french
sickd|La muñeca enferma|The Sick Doll|Op. 39 n.º 7|sick doll|doll'?s (illness|sick)|muneca enferma
sweetd|Dulce ensueño|Sweet Dreams|Op. 39 n.º 21|sweet (day)?dream|douce reverie
romeo|Romeo y Julieta|Romeo and Juliet||romeo
ov1812|Obertura 1812|1812 Overture|Op. 49|1812
# Edvard Grieg
halls|En la gruta del rey de la montaña|In the Hall of the Mountain King|Op. 46|mountain king|rey de la montana|bergkonig|gruta
morning|La mañana|Morning Mood|Op. 46|morning|morgen|la manana
anitra|Danza de Anitra|Anitra's Dance|Op. 46|anitra
solveig|Canción de Solveig|Solveig's Song|Op. 55|solve[ij]g
arietta|Arietta|Arietta|Op. 12 n.º 1|arietta
wedd|Día de boda en Troldhaugen|Wedding Day at Troldhaugen|Op. 65 n.º 6|troldh
gpc|Concierto en la menor|Piano Concerto in A minor|Op. 16|concerto
waltz12|Vals en la menor|Waltz in A minor|Op. 12 n.º 2|\bwaltz|walzer
# Sergei Rachmaninoff
prcis|Preludio en do sostenido menor|Prelude in C-sharp minor|Op. 3 n.º 2|3\W*(no?\.?)?\W*2\b|c.?(sharp|#) min
prg|Preludio en sol menor|Prelude in G minor|Op. 23 n.º 5|23\W*(no?\.?)?\W*5\b|g min
rpc2|Concierto n.º 2|Piano Concerto No. 2|Op. 18|concerto.*2
vocal|Vocalise|Vocalise|Op. 34 n.º 14|vocalise
italp|Polca italiana|Italian Polka||italian polka
mm4|Momento musical n.º 4|Moment musical No. 4|Op. 16 n.º 4|16\W*(no?\.?)?\W*4\b
eleg|Elegía|Élégie|Op. 3 n.º 1|eleg
# Johann Pachelbel
canon|Canon en re mayor|Canon in D major|P. 37|can+on|kanon
# Antonio Vivaldi
spring|La primavera|Spring|RV 269|spring|primavera|printemps|rv ?269
summer|El verano|Summer|RV 315|summer|verano|\bete\b|rv ?315
autumnv|El otoño|Autumn|RV 293|autumn|otono|automne|rv ?293
winter|El invierno|Winter|RV 297|winter|invierno|hiver|rv ?297
# Georg Friedrich Händel
sarab|Sarabande en re menor|Sarabande in D minor|HWV 437|saraband
hallel|Aleluya|Hallelujah Chorus|HWV 56|hallelu|aleluy
passac|Passacaglia (arr. Halvorsen)|Passacaglia (arr. Halvorsen)|HWV 432|passaca
largo|Largo («Ombra mai fu»)|Largo ("Ombra mai fu")|HWV 40|largo|ombra
lascia|Lascia ch'io pianga|Lascia ch'io pianga|HWV 7|lascia
hornp|Música acuática: Hornpipe|Water Music: Hornpipe|HWV 349|hornpipe|water music
blacks|El herrero armonioso|The Harmonious Blacksmith|HWV 430|blacksmith
queens|La llegada de la reina de Saba|Arrival of the Queen of Sheba|HWV 67|sheba
conq|See, the Conqu'ring Hero Comes|See, the Conqu'ring Hero Comes|HWV 63|conqu'?e?ring hero
# Joseph Haydn
surpr|Sinfonía «La sorpresa»|Surprise Symphony|Hob. I:94|surprise|sorpresa|paukenschlag
hob34|Sonata en mi menor|Sonata in E minor|Hob. XVI:34|e minor.*34|xvi\W*34
hob35|Sonata en do mayor|Sonata in C major|Hob. XVI:35|xvi\W*35
hob37|Sonata en re mayor|Sonata in D major|Hob. XVI:37|xvi\W*37
serhay|Serenata|Serenade||serenad
# Muzio Clementi
cl361|Sonatina en do mayor|Sonatina in C major|Op. 36 n.º 1|36\W*(,|no?\.?)?\W*(nr?\W*)?1\b|sonatina (no?\.?)? ?1
cl362|Sonatina en sol mayor|Sonatina in G major|Op. 36 n.º 2|36\W*(,|no?\.?)?\W*2\b
cl363|Sonatina en do mayor|Sonatina in C major|Op. 36 n.º 3|36\W*(,|no?\.?)?\W*3\b
# Friedrich Kuhlau
ku201|Sonatina en do mayor|Sonatina in C major|Op. 20 n.º 1|20\W*(no?\.?|nr\.?)?\W*1\b
# Johann Friedrich Burgmüller
arabq|Arabesca|Arabesque|Op. 100 n.º 2|arabesq|\bno?\W*2\b
ballad|Balada|Ballade|Op. 100 n.º 15|ballad
petite|Pequeña reunión|A Small Gathering|Op. 100 n.º 4|petite re
courant|La corriente límpida|The Clear Stream|Op. 100 n.º 7|courant|stream
# Scott Joplin
easyw|The Easy Winners|The Easy Winners||easy winners
solace|Solace|Solace||solace
pineap|Pine Apple Rag|Pine Apple Rag||pine ?apple
elite|Elite Syncopations|Elite Syncopations||elite
magnet|Magnetic Rag|Magnetic Rag||magnetic
gladio|Gladiolus Rag|Gladiolus Rag||gladiol
bethen|Bethena|Bethena||bethena
# Modest Mussorgsky
promen|Cuadros de una exposición: Promenade|Pictures at an Exhibition: Promenade||promenade
kiev|Cuadros: La gran puerta de Kiev|Pictures: The Great Gate of Kiev||kie[vw]
castle|Cuadros: El viejo castillo|Pictures: The Old Castle||old castle|vecchio
# Nikolai Rimsky-Korsakov
bumble|El vuelo del moscardón|Flight of the Bumblebee||bumble|moscardon|hummelflug|bourdon
schehe|Scheherezade|Scheherazade|Op. 35|sch?eh
# Maurice Ravel
pavane|Pavana para una infanta difunta|Pavane pour une infante défunte|M. 19|pavane
bolero|Bolero|Boléro|M. 81|bolero
jeuxd|Juegos de agua|Jeux d'eau|M. 30|jeux d
# Gabriel Fauré
dolly1|Dolly: Berceuse|Dolly: Berceuse|Op. 56 n.º 1|berceuse
pavf|Pavana|Pavane|Op. 50|pavane
apres|Después de un sueño|Après un rêve|Op. 7 n.º 1|apres un
# Camille Saint-Saëns
cygne|El cisne|The Swan||cygne|swan|cisne
aquar|Acuario|Aquarium||aquari
danmac|Danza macabra|Danse macabre|Op. 40|danse mac|macabr
# Georges Bizet
haban|Habanera de Carmen|Habanera from Carmen||habanera|oiseau rebelle
carmov|Obertura de Carmen|Carmen Overture||carmen|toreador
# Jacques Offenbach
cancan|Can-can|Can-Can||can.?can|galop inf|orphee
barcaro|Barcarola|Barcarolle||barcar
# Edward Elgar
salut|Saludo de amor|Salut d'amour|Op. 12|salut
nimrod|Nimrod|Nimrod|Op. 36|nimrod
pomp|Pompa y circunstancia n.º 1|Pomp and Circumstance No. 1|Op. 39|pomp(?!.*4)|land of hope
# Gustav Holst
jupit|Júpiter|Jupiter|Op. 32|jupiter
marsh|Marte|Mars|Op. 32|\bmars\b
# Johann Strauss II
donau|El Danubio azul|The Blue Danube|Op. 314|danub|donau
radet|Marcha Radetzky (J. Strauss padre)|Radetzky March (J. Strauss I)|Op. 228|radetz
# Richard Wagner
valky|La cabalgata de las valquirias|Ride of the Valkyries|WWV 86B|valkyr|walkur|valquir
# Giuseppe Verdi
donnam|La donna è mobile|La donna è mobile||donna
brindi|Brindis de La traviata|Brindisi from La traviata||brindisi|libiam
nabucco|Va, pensiero|Va, pensiero||pensiero|nabucco|hebrew slave
anvil|Coro de los gitanos|Anvil Chorus||anvil
# Gioachino Rossini
tell|Obertura de Guillermo Tell|William Tell Overture||tell\b
barber|El barbero de Sevilla|The Barber of Seville||barber|barbier|una voce
# Giacomo Puccini
babbino|O mio babbino caro|O mio babbino caro||babbino
# Felix Mendelssohn
wedmar|Marcha nupcial|Wedding March|Op. 61|wedding|nupcial|hochzeits
vgond6|Canción de góndola veneciana|Venetian Gondola Song|Op. 19b n.º 6|gondol|gondel
swwo191|Canción sin palabras n.º 1|Song Without Words No. 1|Op. 19b n.º 1|without words\W*\(?(no?\.?)?\W*1\b
springs|Canción de primavera|Spring Song|Op. 62 n.º 6|spring song
# Antonín Dvořák
humor|Humoresca|Humoresque|Op. 101 n.º 7|humores[qk]
newwor|Sinfonía del Nuevo Mundo|New World Symphony|Op. 95|new world|nuevo mundo|\blargo
motherd|Canciones que mi madre me enseñó|Songs My Mother Taught Me|Op. 55 n.º 4|mother taught
# Jean-Philippe Rameau
sauvag|Los salvajes|Les Sauvages||sauvage
tambr|Tambourin|Tambourin||tambourin
poule|La gallina|La Poule||poule|hen\b
# Carl Philipp Emanuel Bach
solf|Solfeggietto|Solfeggietto|H. 220|solfeg
# Henry Purcell
rondeau|Rondó de Abdelazer|Rondeau from Abdelazer|Z. 570|rondeau|abdelazer
queenm|Música para el funeral de la reina María|Music for the Funeral of Queen Mary|Z. 860|queen mary
dido|Lamento de Dido|Dido's Lament|Z. 626|dido|laid in earth
trumpt|Trumpet Tune|Trumpet Tune||trumpet tune
# Alexander Borodin
polov|Danzas polovtsianas|Polovtsian Dances||polov
# Bedřich Smetana
moldau|El Moldava|The Moldau||moldau|vltava|moldav
# Mily Balakirev
islam|Islamey|Islamey|Op. 18|islamey
# Charles Gounod
avemg|Ave Maria (Bach/Gounod)|Ave Maria (Bach/Gounod)||ave maria
funmar|Marcha fúnebre de una marioneta|Funeral March of a Marionette||marionet
# Isaac Albéniz
asturl|Asturias (Leyenda)|Asturias (Leyenda)|Op. 47 n.º 5|asturias|leyenda
# Charles-Louis Hanon
# Alexander Scriabin
sc812|Estudio en re sostenido menor|Étude in D-sharp minor|Op. 8 n.º 12|8\W*(no?\.?)?\W*12
sc425|Estudio en do sostenido menor|Étude in C-sharp minor|Op. 42 n.º 5|42\W*(no?\.?)?\W*5
sc21|Estudio en do sostenido menor|Étude in C-sharp minor|Op. 2 n.º 1|\b2\W*(no?\.?)?\W*1\b
# Vittorio Monti
czard|Csárdás|Csárdás||cs?z?ard
# Jean-Joseph Mouret
# Louis-Claude Daquin
coucou|El cuco|Le coucou||coucou|cuckoo
# Marc-Antoine Charpentier
tedeum|Preludio del Te Deum|Te Deum, Prelude|H. 146|te deum
# George Gershwin
swaneeg|Swanee|Swanee||swanee
# Pietro Mascagni
cavall|Intermezzo de Cavalleria rusticana|Intermezzo from Cavalleria rusticana||cavall
# Francisco Tárrega
granv|Gran vals|Gran Vals||gran vals
recuerd|Recuerdos de la Alhambra|Recuerdos de la Alhambra||alhambra
lagrima|Lágrima|Lágrima||lagrima
# Ángel Villoldo
# Alessandro Marcello
# Luigi Boccherini
bocmin|Minueto|Minuet|Op. 11 n.º 5|menuet|minuet
# Ion Ivanovici
donauw|Olas del Danubio|Waves of the Danube||danub|donau
# Christoph Willibald Gluck
euryd|Che farò senza Euridice|Che farò senza Euridice||che faro
blessed|Danza de los espíritus bienaventurados|Dance of the Blessed Spirits||blessed spirit
# Mikhail Glinka
lark|La alondra|The Lark||lark|alouette
"""
CLASSICS = {}
cur = None
for l in RAW.strip().split('\n'):
    if l.startswith('# '): cur = l[2:].strip(); CLASSICS.setdefault(cur, []); continue
    i, es, en, cat, *p = l.split('|')
    CLASSICS[cur].append(dict(id=i, es=es, en=en, cat=cat, re=re.compile('|'.join(p))))
