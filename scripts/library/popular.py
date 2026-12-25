"""Popular and traditional tunes in the public domain.
id | Spanish title | English title | origin (es/en) or composer | category | pattern on the accent-free title"""
RAW = r"""
twinkle|Estrellita, ¿dónde estás?|Twinkle, Twinkle, Little Star|Francia/France|kids|twinkle,? twinkle|estrellita (donde|del lugar)|ah,? ?vous dirai|brilha,? brilha
frere|Frère Jacques (Martinillo)|Frère Jacques|Francia/France|kids|frere jacques|martinillo|bruder jakob|brother john|fra martino
mary|María tenía un corderito|Mary Had a Little Lamb|Estados Unidos/United States|kids|mary had a little lamb|maria tenia un corder
london|El puente de Londres|London Bridge Is Falling Down|Inglaterra/England|kids|london bridge
macdonald|En la granja de mi tío|Old MacDonald Had a Farm|Estados Unidos/United States|kids|old mac ?donald|granja de mi tio
rowboat|Rema, rema en tu bote|Row, Row, Row Your Boat|Estados Unidos/United States|kids|row,? row,? row
hotcross|Hot Cross Buns|Hot Cross Buns|Inglaterra/England|kids|hot cross buns
yankee|Yankee Doodle|Yankee Doodle|Estados Unidos/United States|kids|yankee doodle
lightlyrow|Hänschen klein (Remando)|Lightly Row|Alemania/Germany|kids|lightly row|hanschen klein
clairlune|Au clair de la lune|Au clair de la lune|Francia/France|kids|au clair de la lune
alouette|Alouette|Alouette|Canadá/Canada|kids|\balouette\b(?!.*lark)
muffin|The Muffin Man|The Muffin Man|Inglaterra/England|kids|muffin man
popgoes|Pop Goes the Weasel|Pop Goes the Weasel|Inglaterra/England|kids|pop goes the wea
threemice|Tres ratones ciegos|Three Blind Mice|Inglaterra/England|kids|three blind mice
humpty|Humpty Dumpty|Humpty Dumpty|Inglaterra/England|kids|humpty dumpty
baabaa|Baa, Baa, Black Sheep|Baa, Baa, Black Sheep|Inglaterra/England|kids|baa,? baa
hickory|Hickory Dickory Dock|Hickory Dickory Dock|Inglaterra/England|kids|hickory,? dickory
ittsy|La araña pequeñita|Itsy Bitsy Spider|Estados Unidos/United States|kids|(itsy|incy).*spider|arana pequen
bingo|Bingo|Bingo|Inglaterra/England|kids|^b-?i-?n-?g-?o\b
happyknow|Si eres feliz|If You're Happy and You Know It|Tradicional/Traditional|kids|if you'?re happy
wheels|Las ruedas del autobús|The Wheels on the Bus|Estados Unidos/United States|kids|wheels on the bus
avignon|Sur le pont d'Avignon|Sur le pont d'Avignon|Francia/France|kids|pont d'? ?avignon
birthday|Cumpleaños feliz|Happy Birthday|Mildred y Patty Hill/Mildred and Patty Hill|kids|happy birthday(?! mr)|cumpleanos feliz|parabens (a|pra|para) voce|good morning to all
cucaracha|La cucaracha|La cucaracha|México/Mexico|world|cucaracha
bamba|La bamba|La bamba|México/Mexico|world|^la bamba
llorona|La llorona|La Llorona|México/Mexico|world|la llorona
sandunga|La sandunga|La Sandunga|México/Mexico|world|[sz]andunga
adelita|La Adelita|La Adelita|México/Mexico|world|\bla adelita
golondrina|La golondrina|La golondrina|Narciso Serradell/Narciso Serradell|world|la golondrina$|^la golondrina
paloma|La paloma|La Paloma|Sebastián Iradier/Sebastián Iradier|world|^la paloma|paloma.*yradier
overthewaves|Sobre las olas|Over the Waves|Juventino Rosas/Juventino Rosas|world|sobre las olas|over the waves
romance|Romance anónimo|Spanish Romance|España/Spain|world|romance (anonimo|d'? ?amou?r)|spanish romance|jeux interdits|romanza anonim
malaguena|Malagueña|Malagueña|España/Spain|world|^malaguena( salerosa)?$x
cantdells|El cant dels ocells|Song of the Birds|Cataluña/Catalonia|world|cant dels ocells|song of the birds
vito|El vito|El Vito|Andalucía/Andalusia|world|^el vito\b
asturias|Asturias, patria querida|Asturias, patria querida|Asturias/Asturias|world|patria querida
folia|La folía|La Folia|España/Spain|world|\bfoll?i[ae]s?\b(?! berg)
condor|El cóndor pasa|El cóndor pasa|Daniel Alomía Robles/Daniel Alomía Robles|skip|xxxx
guantanamera|Guantanamera|Guantanamera|Cuba/Cuba|skip|xxxx
cielito|Cielito lindo|Cielito lindo|México/Mexico|skip|xxxx
choclo|El choclo|El choclo|Ángel Villoldo/Ángel Villoldo|world|el choclo
cumparsita|La cumparsita|La cumparsita|Gerardo Matos Rodríguez/Gerardo Matos Rodríguez|skip|xxxx
porunacabeza|Por una cabeza|Por una cabeza|Carlos Gardel/Carlos Gardel|skip|xxxx
osolemio|'O sole mio|'O sole mio|Eduardo di Capua/Eduardo di Capua|world|sole mio
funiculi|Funiculì, funiculà|Funiculì, funiculà|Luigi Denza/Luigi Denza|world|funicul
santalucia|Santa Lucía|Santa Lucia|Nápoles/Naples|world|santa lucia(?! luntana)
surriento|Torna a Surriento|Come Back to Sorrento|Ernesto De Curtis/Ernesto De Curtis|world|sorrento|surriento
tarantella|Tarantela napolitana|Tarantella Napoletana|Nápoles/Naples|world|tarantell?a napol|^(italian )?tarantell?a$
bellaciao|Bella ciao|Bella ciao|Italia/Italy|world|bella ciao
carnivalvenice|El carnaval de Venecia|Carnival of Venice|Italia/Italy|world|carn[ia]v[ae]le? (of|di|de) veni
mattinata|Mattinata|Mattinata|Ruggero Leoncavallo/Ruggero Leoncavallo|world|mattinata
greensleeves|Greensleeves|Greensleeves|Inglaterra/England|folk|green ?sleeves|what child is this
scarborough|Scarborough Fair|Scarborough Fair|Inglaterra/England|folk|scarborough fair
danny|Londonderry Air (Danny Boy)|Londonderry Air (Danny Boy)|Irlanda/Ireland|folk|danny boy|londonderry air
auld|Auld Lang Syne|Auld Lang Syne|Escocia/Scotland|folk|auld lang syne|valsa da despedida
skyeboat|The Skye Boat Song|The Skye Boat Song|Escocia/Scotland|folk|skye boat
lochlomond|Loch Lomond|Loch Lomond|Escocia/Scotland|folk|loch lomond
bonnie|My Bonnie Lies over the Ocean|My Bonnie Lies over the Ocean|Escocia/Scotland|folk|my bonnie
scotlandbrave|Scotland the Brave|Scotland the Brave|Escocia/Scotland|folk|scotland the brave
annielaurie|Annie Laurie|Annie Laurie|Escocia/Scotland|folk|annie laurie
wildmountain|x|x|x/x|skip|xxxx
irishwasher|The Irish Washerwoman|The Irish Washerwoman|Irlanda/Ireland|folk|irish washerwom
kesh|The Kesh Jig|The Kesh Jig|Irlanda/Ireland|folk|\bkesh( jig)?\b
morrisons|Morrison's Jig|Morrison's Jig|Irlanda/Ireland|folk|morrison'?s jig
swallowtail|Swallowtail Jig|Swallowtail Jig|Irlanda/Ireland|folk|swallow ?tail
drowsy|Drowsy Maggie|Drowsy Maggie|Irlanda/Ireland|folk|drowsy maggie
cooley|x|x|x/x|skip|xxxx
butterfly|x|x|x/x|skip|xxxx
sallygardens|Down by the Salley Gardens|Down by the Salley Gardens|Irlanda/Ireland|folk|sall(e)?y gardens
starcounty|Star of the County Down|Star of the County Down|Irlanda/Ireland|folk|star of the county
whiskeyjar|Whiskey in the Jar|Whiskey in the Jar|Irlanda/Ireland|folk|whiske?y in the jar
mollymalone|Molly Malone|Molly Malone|Irlanda/Ireland|folk|molly malone|cockles and mussels
wearinggreen|The Wearing of the Green|The Wearing of the Green|Irlanda/Ireland|folk|wearin'?g? of the green
sibheag|Sí Bheag, Sí Mhór|Sí Bheag, Sí Mhór|Turlough O'Carolan/Turlough O'Carolan|folk|bh?eag,? s
garryowen|Garryowen|Garryowen|Irlanda/Ireland|folk|garr?y ?owen
harvesthome|The Harvest Home|The Harvest Home|Irlanda/Ireland|folk|^(the )?harvest home
soldiersjoy|Soldier's Joy|Soldier's Joy|Escocia/Scotland|folk|soldier'?s joy
devilsdream|The Devil's Dream|The Devil's Dream|Escocia/Scotland|folk|devil'?s dream
sailorhornpipe|Sailor's Hornpipe|Sailor's Hornpipe|Inglaterra/England|folk|sailor'?s hornpipe|college hornpipe
drunkensailor|Drunken Sailor|Drunken Sailor|Inglaterra/England|folk|drunken sailor
wellerman|Wellerman|Wellerman|Nueva Zelanda/New Zealand|folk|wellerman
shenandoah|Shenandoah|Shenandoah|Estados Unidos/United States|folk|shenandoah
risingsun|The House of the Rising Sun|The House of the Rising Sun|Estados Unidos/United States|folk|house of (the )?rising sun
amazing|Amazing Grace|Amazing Grace|John Newton/John Newton|spiritual|amazing.?grace
saints|When the Saints Go Marching In|When the Saints Go Marching In|Estados Unidos/United States|spiritual|when the saints|saints go marching
swinglow|Swing Low, Sweet Chariot|Swing Low, Sweet Chariot|Estados Unidos/United States|spiritual|swing low
kumbaya|Kumbaya|Kumbaya|Estados Unidos/United States|spiritual|kum ?ba ?yah?
godown|Go Down, Moses|Go Down, Moses|Estados Unidos/United States|spiritual|go down,? moses
nobodyknows|Nobody Knows the Trouble I've Seen|Nobody Knows the Trouble I've Seen|Estados Unidos/United States|spiritual|nobody knows
wayfaring|Wayfaring Stranger|Wayfaring Stranger|Estados Unidos/United States|spiritual|wayfaring stranger
simplegifts|Simple Gifts|Simple Gifts|Joseph Brackett/Joseph Brackett|spiritual|simple gifts
nearer|Más cerca, oh Dios, de Ti|Nearer, My God, to Thee|Lowell Mason/Lowell Mason|spiritual|nearer,? my god
bethou|Be Thou My Vision|Be Thou My Vision|Irlanda/Ireland|spiritual|be thou my vision|^slane
ohsusanna|Oh! Susanna|Oh! Susanna|Stephen Foster/Stephen Foster|folk|o?h?!?,? sus+an+ah?
camptown|Camptown Races|Camptown Races|Stephen Foster/Stephen Foster|folk|camptown
swanee|Old Folks at Home|Old Folks at Home|Stephen Foster/Stephen Foster|folk|old folks at home|swanee river
beautifuldreamer|Beautiful Dreamer|Beautiful Dreamer|Stephen Foster/Stephen Foster|folk|beautiful dreamer
hardtimes|Hard Times Come Again No More|Hard Times Come Again No More|Stephen Foster/Stephen Foster|folk|hard times come
jeanie|Jeanie with the Light Brown Hair|Jeanie with the Light Brown Hair|Stephen Foster/Stephen Foster|folk|jeanie with|light brown hair
clementine|Clementine|Oh My Darling, Clementine|Estados Unidos/United States|folk|clementine
redriver|Red River Valley|Red River Valley|Estados Unidos/United States|folk|red river valley
homerange|Home on the Range|Home on the Range|Daniel E. Kelley/Daniel E. Kelley|folk|home on the range
workrailroad|I've Been Working on the Railroad|I've Been Working on the Railroad|Estados Unidos/United States|folk|working on the railroad
aura|Aura Lee|Aura Lee|George R. Poulton/George R. Poulton|folk|aura lee
battlehymn|Battle Hymn of the Republic|Battle Hymn of the Republic|Estados Unidos/United States|folk|battle hymn|john brown'?s body
dixie|Dixie|Dixie|Daniel Emmett/Daniel Emmett|skip|xxxx
turkey|Turkey in the Straw|Turkey in the Straw|Estados Unidos/United States|folk|turkey in the straw
arkansas|Arkansas Traveler|Arkansas Traveler|Estados Unidos/United States|folk|arkansas travell?er
cripple|Cripple Creek|Cripple Creek|Estados Unidos/United States|folk|cripple creek
ashokan|Ashokan Farewell|Ashokan Farewell|x/x|skip|xxxx
buffalo|Buffalo Gals|Buffalo Gals|Estados Unidos/United States|folk|buffalo gals
polly|Polly Wolly Doodle|Polly Wolly Doodle|Estados Unidos/United States|folk|polly wolly
billyboy|Billy Boy|Billy Boy|Inglaterra/England|folk|^billy boy
sweethomeh|Home, Sweet Home|Home, Sweet Home|Henry Bishop/Henry Bishop|folk|home,? sweet home
lastrose|The Last Rose of Summer|The Last Rose of Summer|Irlanda/Ireland|folk|last rose of summer
minstrel|The Minstrel Boy|The Minstrel Boy|Irlanda/Ireland|folk|minstrel boy
britishgren|The British Grenadiers|The British Grenadiers|Inglaterra/England|folk|british grenadiers
early|Early One Morning|Early One Morning|Inglaterra/England|folk|early one morning
waterwide|The Water Is Wide|The Water Is Wide|Escocia/Scotland|folk|water is wide
ashgrove|The Ash Grove|The Ash Grove|Gales/Wales|folk|ash grove
menharlech|Men of Harlech|Men of Harlech|Gales/Wales|folk|men of harlech
suogan|Suo Gân|Suo Gân|Gales/Wales|folk|suo ga+n
allnight|All Through the Night|All Through the Night (Ar Hyd y Nos)|Gales/Wales|folk|all through the night|ar hyd y nos
marseillaise|La Marsellesa|La Marseillaise|Claude Joseph Rouget de Lisle/Claude Joseph Rouget de Lisle|anthem|marseill?aise|marsell?esa
godsave|God Save the King|God Save the King|Inglaterra/England|anthem|god save the (king|queen)|my country '?tis
starspangled|The Star-Spangled Banner|The Star-Spangled Banner|John Stafford Smith/John Stafford Smith|anthem|star.?spangled
rule|Rule, Britannia!|Rule, Britannia!|Thomas Arne/Thomas Arne|anthem|rule,? ?britannia
internationale|La Internacional|The Internationale|Pierre De Geyter/Pierre De Geyter|anthem|internation(ale|al)\b(?!.*(hornpipe|rag|march|suite))|la internacional
marchareal|Marcha real|Spanish Royal March|España/Spain|anthem|marcha real|himno de espana|spanish national anthem
deutschland|Himno alemán (Haydn)|German National Anthem (Haydn)|Joseph Haydn/Joseph Haydn|anthem|deutschlandlied|austria hymn|gott erhalte
mameli|Himno de Mameli|Il Canto degli Italiani|Michele Novaro/Michele Novaro|anthem|fratelli d'? ?italia|inno di mameli|canto degli italiani
mexican|Himno nacional mexicano|Mexican National Anthem|Jaime Nunó/Jaime Nunó|anthem|himno nacional mexicano|mexican national anthem
argentino|Himno nacional argentino|Argentine National Anthem|Blas Parera/Blas Parera|anthem|himno nacional argentino|argentin\w* national anthem
brasil|Himno nacional de Brasil|Brazilian National Anthem|Francisco Manuel da Silva/Francisco Manuel da Silva|anthem|hino nacional brasileiro|brazil\w* national anthem
ocanada|O Canada|O Canada|Calixa Lavallée/Calixa Lavallée|anthem|^o canada
hatikvah|Hatikvah|Hatikvah|Samuel Cohen/Samuel Cohen|anthem|hatikva
kimigayo|Kimigayo|Kimigayo|Japón/Japan|anthem|kimigayo
wilhelmus|Het Wilhelmus|Het Wilhelmus|Países Bajos/Netherlands|anthem|wilhelmus
reaper|Taps|Taps|Estados Unidos/United States|anthem|^taps\b
silent|Noche de paz|Silent Night|Franz Xaver Gruber/Franz Xaver Gruber|xmas|silent night|stille nacht|noche de paz|douce nuit|noite feliz|astro del ciel
jingle|Jingle Bells|Jingle Bells|James Lord Pierpont/James Lord Pierpont|xmas|jingle bells?(?! rock)
wewish|We Wish You a Merry Christmas|We Wish You a Merry Christmas|Inglaterra/England|xmas|we wish you a merry
deckhalls|Deck the Halls|Deck the Halls|Gales/Wales|xmas|deck the hall
joyworld|Joy to the World|Joy to the World|Lowell Mason/Lowell Mason|xmas|joy to the world
firstnoel|The First Noel|The First Noel|Inglaterra/England|xmas|first no(w)?el
adeste|Adeste fideles|O Come, All Ye Faithful|John Francis Wade/John Francis Wade|xmas|adeste|come,? all ye faithful
hark|Hark! The Herald Angels Sing|Hark! The Herald Angels Sing|Felix Mendelssohn/Felix Mendelssohn|xmas|hark!?,? the herald
godrest|God Rest Ye Merry, Gentlemen|God Rest Ye Merry, Gentlemen|Inglaterra/England|xmas|god rest y
threekings|We Three Kings|We Three Kings|John Henry Hopkins Jr./John Henry Hopkins Jr.|xmas|we three kings
wenceslas|Good King Wenceslas|Good King Wenceslas|Finlandia/Finland|xmas|king wenceslas|tempus adest
holly|The Holly and the Ivy|The Holly and the Ivy|Inglaterra/England|xmas|holly and the ivy
tannenbaum|O Tannenbaum|O Christmas Tree|Alemania/Germany|xmas|tannenbaum|o christmas tree|mon beau sapin
manger|Away in a Manger|Away in a Manger|William J. Kirkpatrick/William J. Kirkpatrick|xmas|away in a? ?manger
emmanuel|O Come, O Come, Emmanuel|O Come, O Come, Emmanuel|Francia/France|xmas|come,? emm?anuel|veni,? (veni )?emm?anuel
coventry|Coventry Carol|Coventry Carol|Inglaterra/England|xmas|coventry carol
angelsheard|Angels We Have Heard on High|Angels We Have Heard on High|Francia/France|xmas|angels we have heard|anges dans nos
holynight|Cantique de Noël|O Holy Night|Adolphe Adam/Adolphe Adam|xmas|o,? holy night|cantique de noel|minuit,? chretiens
dingdong|Ding Dong Merrily on High|Ding Dong Merrily on High|Francia/France|xmas|ding,? dong,? merrily
twelvedays|The Twelve Days of Christmas|The Twelve Days of Christmas|Inglaterra/England|xmas|(twelve|12) days of
bethlehem|O Little Town of Bethlehem|O Little Town of Bethlehem|Lewis Redner/Lewis Redner|xmas|little town of bethlehem
patapan|Patapan|Patapan|Francia/France|xmas|pat.?a.?pan
rosees|Es ist ein Ros entsprungen|Lo, How a Rose E'er Blooming|Alemania/Germany|xmas|how a rose|ros'? ent?sprung
carolbells|Carol of the Bells|Carol of the Bells|Mykola Leontovych/Mykola Leontovych|xmas|carol of the bells|shchedryk|clopotel de craciun
ukrainian|Campana sobre campana|Campana sobre campana|Andalucía/Andalusia|xmas|campana sobre campana
peces|Los peces en el río|Los peces en el río|España/Spain|xmas|los peces en el rio
tuscania|Tu scendi dalle stelle|Tu scendi dalle stelle|Alfonso de Ligorio/Alphonsus Liguori|xmas|scendi dalle stelle
huron|Dulce Jesús mío|Il est né, le divin enfant|Francia/France|xmas|il est ne
bringtorch|Un flambeau, Jeannette, Isabelle|Bring a Torch, Jeanette, Isabella|Francia/France|xmas|bring a torch|un flambeau
herecome|Here We Come A-wassailing|Here We Come A-wassailing|Inglaterra/England|xmas|wassail
uponhouse|Up on the Housetop|Up on the Housetop|Benjamin Hanby/Benjamin Hanby|xmas|up on the house
jollynick|Jolly Old Saint Nicholas|Jolly Old Saint Nicholas|Estados Unidos/United States|xmas|jolly old s
sussex|Sussex Carol|Sussex Carol|Inglaterra/England|xmas|sussex carol
korobeiniki|Korobéiniki|Korobeiniki|Rusia/Russia|world|korobeini?k|korobushk
kalinka|Kalinka|Kalinka|Ivan Larionov/Ivan Larionov|world|^kalinka
darkeyes|Ojos negros|Dark Eyes|Rusia/Russia|world|dark eyes|o[ct]c?h?i ch[eoy]r?n|ojos negros$
volga|Los remeros del Volga|Song of the Volga Boatmen|Rusia/Russia|world|volga boat
sakura|Sakura, sakura|Sakura, Sakura|Japón/Japan|world|^sakura,? ?(sakura)?\b(?!.*(card|no uta|haruno))
arirang|Arirang|Arirang|Corea/Korea|world|\barirang
jasmine|Flor de jazmín|Jasmine Flower (Mo Li Hua)|China/China|world|mo li hua|jasmine flower|molihua
havanagila|Hava Nagila|Hava Nagila|Tradicional judía/Jewish traditional|world|hava nagil|havah nagil
siyahamba|Siyahamba|Siyahamba|Sudáfrica/South Africa|skip|xxxx
waltzingm|Waltzing Matilda|Waltzing Matilda|Christina Macpherson/Christina Macpherson|world|waltzing matilda
aloha|Aloha 'Oe|Aloha 'Oe|Liliʻuokalani/Liliʻuokalani|world|aloha '?oe
augustin|O du lieber Augustin|O du lieber Augustin|Austria/Austria|kids|lieber augustin
lorelei|Die Lorelei|Die Lorelei|Friedrich Silcher/Friedrich Silcher|folk|\blorelei
gaudeamus|Gaudeamus igitur|Gaudeamus igitur|Alemania/Germany|folk|gaudeamus
vemkan|Vem kan segla|Vem kan segla förutan vind|Suecia/Sweden|world|vem kan segla
chopsticks|Chopsticks|Chopsticks|Euphemia Allen/Euphemia Allen|kids|^chopsticks
heartsoul|x|x|x/x|skip|xxxx
entertainer|The Entertainer|The Entertainer|Scott Joplin/Scott Joplin|ragtime|the entertainer
mapleleaf|Maple Leaf Rag|Maple Leaf Rag|Scott Joplin/Scott Joplin|ragtime|maple leaf rag
tigerrag|x|x|x/x|skip|xxxx
stlouis|x|x|x/x|skip|xxxx
bridal|Here Comes the Bride|Bridal Chorus|Richard Wagner/Richard Wagner|classic|bridal chorus|here comes the bride|treulich gefuhrt|wedding march.*(lohengrin|wagner)
"""
import re
WORKS = []
for l in RAW.strip().split('\n'):
    i, es, en, o, cat, *p = l.split('|')
    if cat == 'skip': continue
    WORKS.append(dict(id=i, es=es, en=en, origin=o.split('/'), cat=cat, re=re.compile('|'.join(p))))
