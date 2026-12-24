"""More traditional and popular tunes, added to the library by extend_library.py.
Only anonymous traditional music, or authors who died in 1945 or earlier with works published before 1931.
id | Spanish title | English title | origin (es/en) or composer | category | pattern on the whole accent-free title"""
RAW = r"""
skiptomylou|Skip to My Lou|Skip to My Lou|Estados Unidos/United States|kids|skip to my lou
mulberry|Here We Go Round the Mulberry Bush|Here We Go Round the Mulberry Bush|Inglaterra/England|kids|.*mulberry bush.*
farmerdell|The Farmer in the Dell|The Farmer in the Dell|Alemania y Estados Unidos/Germany and United States|kids|(the )?farmer in the dell
tenbottles|Ten Green Bottles|Ten Green Bottles|Inglaterra/England|kids|ten green bottles
aikendrum|Aiken Drum|Aiken Drum|Escocia/Scotland|kids|aiken drum
oranges|Oranges and Lemons|Oranges and Lemons|Inglaterra/England|kids|oranges (and|&) lemons
lavender|Lavender's Blue|Lavender's Blue|Inglaterra/England|kids|lavender'?s blue.*
girlsboys|Girls and Boys, Come Out to Play|Girls and Boys, Come Out to Play|Inglaterra/England|kids|(girls and boys|boys and girls),? come out to play
jackjill|Jack and Jill|Jack and Jill|Inglaterra/England|skip|jack (and|&) jill
kittens|Three Little Kittens|Three Little Kittens|Inglaterra/England|kids|(the )?three little kittens
rhody|Go Tell Aunt Rhody|Go Tell Aunt Rhody|Estados Unidos/United States|kids|go tell aunt rhod(y|ie)
bobbyshaftoe|Bobby Shaftoe|Bobby Shafto|Inglaterra/England|kids|bobby shaftoe?
grandoldduke|The Grand Old Duke of York|The Grand Old Duke of York|Inglaterra/England|kids|(the )?grand old duke of york
hush|Hush, Little Baby|Hush, Little Baby|Estados Unidos/United States|kids|hush,? little baby
rockabye|Rock-a-bye Baby|Rock-a-bye Baby|Estados Unidos/United States|kids|rock.?a.?bye,? baby
prettyhorses|All the Pretty Little Horses|All the Pretty Little Horses|Estados Unidos/United States|kids|all the pretty (little )?horses
sheeplittle|Little Bo-Peep|Little Bo-Peep|Inglaterra/England|kids|little bo.?peep
singsixpence|Sing a Song of Sixpence|Sing a Song of Sixpence|Inglaterra/England|kids|sing a song of sixpence
oldkingcole|Old King Cole|Old King Cole|Inglaterra/England|kids|old king cole
thisoldman|This Old Man|This Old Man|Inglaterra/England|kids|this old man
sheround|She'll Be Coming 'Round the Mountain|She'll Be Coming 'Round the Mountain|Estados Unidos/United States|kids|she'?ll be com+in[g']? '?(a)?round the mountain.*
alleenten|Todos mis patitos (Alle meine Entchen)|All My Little Ducklings (Alle meine Entchen)|Alemania/Germany|kids|alle meine entchen
fuchs|Fuchs, du hast die Gans gestohlen|Fox, You Stole the Goose|Alemania/Germany|kids|fuchs,? du hast die gans gestohlen
summsumm|Summ, summ, summ|Buzz, Buzz, Buzz (Summ, summ, summ)|Alemania/Germany|kids|summ,? summ,? summ.*
hanselgretel|Hänsel y Gretel (canción infantil)|Hansel and Gretel (nursery song)|Alemania/Germany|kids|hansel und gretel( verliefen.*)?
kuckuck|Kuckuck, Kuckuck, ruft's aus dem Wald|Cuckoo, Cuckoo, Calls from the Wood|Alemania/Germany|kids|kuckuck,? kuckuck.*
schlafkindlein|Schlaf, Kindlein, schlaf|Sleep, Baby, Sleep|Alemania/Germany|kids|schlaf,? kindlein,? schlaf
bruderchen|Brüderchen, komm tanz mit mir|Brother, Come and Dance with Me|Alemania/Germany|kids|bru?e?derchen,? komm tanz.*
maus|Auf der Mauer, auf der Lauer|Auf der Mauer, auf der Lauer|Alemania/Germany|kids|auf der mauer,? auf der lauer
backebacke|Backe, backe Kuchen|Bake, Bake a Cake (Backe, backe Kuchen)|Alemania/Germany|kids|backe,? backe,? kuchen
laterne|Laterne, Laterne|Lantern, Lantern|Alemania/Germany|kids|laterne,? laterne.*
dreichinesen|Drei Chinesen mit dem Kontrabass|Three Chinese Men with a Double Bass|Alemania/Germany|skip|xx
mondaufgegangen|La luna ha salido (Der Mond ist aufgegangen)|The Moon Has Risen (Der Mond ist aufgegangen)|Johann Abraham Peter Schulz/Johann Abraham Peter Schulz|folk|der mond ist aufgegangen
gutermond|Guter Mond, du gehst so stille|Good Moon, You Go So Quietly|Alemania/Germany|folk|guter mond,? du gehst so stille
adenacht|Ade zur guten Nacht|Farewell, Good Night|Alemania/Germany|folk|ade,? zur guten nacht
gedankenfrei|Los pensamientos son libres (Die Gedanken sind frei)|Thoughts Are Free (Die Gedanken sind frei)|Alemania/Germany|folk|die gedanken sind frei
muss|Muss i denn|Muss i denn|Friedrich Silcher/Friedrich Silcher|folk|mus+ i denn.*
kleinvogel|Alle Vögel sind schon da|All the Birds Are Back|Alemania/Germany|kids|alle vogel sind schon da
winterade|Winter, ade|Farewell, Winter|Alemania/Germany|kids|winter,? ade.*
maikommen|Der Mai ist gekommen|May Has Come|Justus Wilhelm Lyra/Justus Wilhelm Lyra|folk|der mai ist gekommen
heidenroslein|Heidenröslein (Werner)|Rose on the Heath (Werner)|Heinrich Werner/Heinrich Werner|folk|sah ein knab.*
steigermarsch|Steigerlied|Miners' March (Steigerlied)|Alemania/Germany|folk|(steigermarsch|steigerlied|gluck auf.*)
savez|Savez-vous planter les choux|Do You Know How to Plant Cabbages|Francia/France|kids|savez.?vous planter les choux.*
dagobert|El buen rey Dagoberto|Good King Dagobert|Francia/France|kids|le bon roi dagobert
furet|Il court, il court, le furet|The Ferret Runs|Francia/France|kids|il court,? il court,? le furet
bergere|Il pleut, bergère|It Is Raining, Shepherdess|Francia/France|kids|il pleut,? (il pleut,? )?bergere
cadet|Cadet Rousselle|Cadet Rousselle|Francia/France|kids|cadet rous+el+e?
petitnavire|Il était un petit navire|There Was a Little Ship|Francia/France|kids|il etait un petit navire
malbrough|Mambrú se fue a la guerra|Marlbrough Has Left for the War|Francia/France|kids|(malbrou?gh?.*|marlbrou?gh?.*|mambru.*)
claire|À la claire fontaine|By the Clear Fountain|Francia/France|folk|a la claire fontaine
aviron|V'là l'bon vent|V'là l'bon vent|Canadá/Canada|folk|v'?la l'?bon vent.*
loup|J'ai vu le loup, le renard et la belette|I Saw the Wolf, the Fox and the Weasel|Francia/France|folk|j'?ai vu le loup.*
temps|Aux marches du palais|On the Palace Steps|Francia/France|folk|aux marches du palais
chevaliers|Chevaliers de la table ronde|Knights of the Round Table|Francia/France|folk|chevaliers de la table ronde
filsrochelle|Les filles de La Rochelle|The Girls of La Rochelle|Francia/France|folk|les filles de la rochelle
lorraine|En passant par la Lorraine|Passing Through Lorraine|Francia/France|folk|en passant par la lorraine
pollitos|Los pollitos dicen|The Little Chicks Say|Ismael Parraguez/Ismael Parraguez|kids|(los )?pollitos( dicen)?
elefantes|Un elefante se balanceaba|One Elephant Went Balancing|España/Spain|kids|un elefante se balanceaba.*
cucu|Cucú, cantaba la rana|Cuckoo, Sang the Frog|España/Spain|kids|cu ?cu,? cantaba la rana|cucu
arroz|Arroz con leche|Rice Pudding|España/Spain|kids|arroz con leche
cochinito|El patio de mi casa|The Patio of My House|España/Spain|kids|el patio de mi casa
tengomuneca|Tengo una muñeca vestida de azul|I Have a Doll Dressed in Blue|España/Spain|kids|tengo una muneca.*
barquito|Había una vez un barquito chiquitito|There Was Once a Tiny Little Boat|España/Spain|kids|(habia una vez )?un barquito chiquitito
asserrin|Aserrín, aserrán|Aserrín, aserrán|España/Spain|kids|aserrin.*
sanseren|San Serenín|San Serenín|España/Spain|kids|san sereni?n.*
tresovejas|Tengo, tengo, tengo|I Have, I Have, I Have|España/Spain|kids|tengo,? tengo,? tengo.*
cielitolindo|Cielito lindo|Cielito lindo|Quirino Mendoza y Cortés/Quirino Mendoza y Cortés|skip|xx
mananitas|Las mañanitas|Las mañanitas|México/Mexico|world|(las )?mananitas( mexicanas)?
decolores|De colores|De colores|España y México/Spain and Mexico|world|de colores
llorona2|La Llorona|La Llorona|México/Mexico|world|la llorona
bambera|La Bamba|La Bamba|México/Mexico|world|la bamba
tarara|La Tarara|La Tarara|España/Spain|world|la tarara
cuatromuleros|Los cuatro muleros|The Four Muleteers|España/Spain|world|(los )?cuatro muleros
anda|Anda, jaleo|Anda, jaleo|España/Spain|world|anda,? jaleo
aycarmela|¡Ay, Carmela!|¡Ay, Carmela!|España/Spain|world|!?ay,? carmela!?|el paso del ebro|viva la quinta brigada
eresalta|Eres alta y delgada|You Are Tall and Slender|España/Spain|world|eres alta y delgada
trehojitas|Tres hojitas, madre|Three Little Leaves, Mother|España/Spain|world|tres hojitas.*
yaseval|Ya se van los pastores|The Shepherds Are Leaving|España/Spain|world|ya se van los pastores
danzaprima|Danza prima|Danza prima|España (Asturias)/Spain (Asturias)|world|(music )?danza prima
riego|Himno de Riego|Himno de Riego|José Melchor Gomis/José Melchor Gomis|anthem|himno de riego
segadors|Els Segadors|Els Segadors|Cataluña/Catalonia|anthem|els segadors
gernikako|Gernikako arbola|Gernikako arbola|José María Iparraguirre/José María Iparraguirre|anthem|gernikako arbola
santaespina|La Santa Espina|La Santa Espina|Enric Morera/Enric Morera|skip|xx
muineira|Muiñeira de Chantada|Muiñeira de Chantada|España (Galicia)/Spain (Galicia)|world|mu[in]+eira( de chantada)?
bendita|El pueblo gitano|x|x/x|skip|xx
ohshenandoah|Down by the Riverside|Down by the Riverside|Estados Unidos/United States|spiritual|down by the riverside
motherless|Sometimes I Feel like a Motherless Child|Sometimes I Feel like a Motherless Child|Estados Unidos/United States|spiritual|sometimes i feel like a motherless child
jericho|Joshua Fought the Battle of Jericho|Joshua Fought the Battle of Jericho|Estados Unidos/United States|spiritual|joshua (fought|fit) the battle.*
steal|Steal Away|Steal Away|Estados Unidos/United States|spiritual|steal away( to jesus)?
deepriver|Deep River|Deep River|Estados Unidos/United States|spiritual|deep river
balm|There Is a Balm in Gilead|There Is a Balm in Gilead|Estados Unidos/United States|spiritual|(there is a )?balm in gilead
riverpray|Down in the River to Pray|Down in the River to Pray|Estados Unidos/United States|spiritual|down (in|to) the (river|valley) to pray
michaelrow|Michael, Row the Boat Ashore|Michael, Row the Boat Ashore|Estados Unidos/United States|spiritual|michael,? row (the|your) boat ashore
notbemoved|I Shall Not Be Moved|I Shall Not Be Moved|Estados Unidos/United States|spiritual|i shall not be moved
thislittle|This Little Light of Mine|This Little Light of Mine|Estados Unidos/United States|skip|xx
peaceriver|I've Got Peace like a River|I've Got Peace like a River|Estados Unidos/United States|spiritual|i'?ve got peace like a river
wereyouthere|Were You There|Were You There|Estados Unidos/United States|spiritual|were you there.*
wondrous|What Wondrous Love Is This|What Wondrous Love Is This|Estados Unidos/United States|spiritual|(what )?wondrous love( is this)?
comefount|Come, Thou Fount of Every Blessing|Come, Thou Fount of Every Blessing|Estados Unidos/United States|spiritual|come,? thou fount.*
johnnymarch|When Johnny Comes Marching Home|When Johnny Comes Marching Home|Patrick Gilmore/Patrick Gilmore|folk|when johnny comes marching home( again)?
yellowrose|The Yellow Rose of Texas|The Yellow Rose of Texas|Estados Unidos/United States|folk|(the )?yellow rose of texas
tomdooley|Tom Dooley|Tom Dooley|Estados Unidos/United States|folk|tom dooley
oldjoe|Old Joe Clark|Old Joe Clark|Estados Unidos/United States|folk|(music )?old joe clark
cumberland|Cumberland Gap|Cumberland Gap|Estados Unidos/United States|folk|cumberland gap
stjames|St. James Infirmary|St. James Infirmary|Estados Unidos/United States|folk|(st\.?|saint) james infirmary( blues)?
banksohio|Banks of the Ohio|Banks of the Ohio|Estados Unidos/United States|folk|(the )?banks of the ohio
johnhenry|John Henry|John Henry|Estados Unidos/United States|folk|john henry
streetslaredo|Streets of Laredo|Streets of Laredo|Estados Unidos/United States|folk|(the )?streets of laredo
downvalley|Down in the Valley|Down in the Valley|Estados Unidos/United States|folk|down in the valley
blackcolor|Black Is the Color|Black Is the Color|Estados Unidos/United States|skip|xx
onsmoky|On Top of Old Smoky|On Top of Old Smoky|Estados Unidos/United States|folk|on top of old smok(e)?y
crawdad|Crawdad Song|Crawdad Song|Estados Unidos/United States|folk|(the )?crawdad( song| hole)?
lizajane|Little Liza Jane|Little Liza Jane|Estados Unidos/United States|folk|(music )?(little )?liza jane
goldenslippers|Golden Slippers|Golden Slippers|James A. Bland/James A. Bland|folk|(oh,? dem )?golden slippers
grandfather|My Grandfather's Clock|My Grandfather's Clock|Henry Clay Work/Henry Clay Work|folk|(my )?grandfather'?s clock
oldblack|My Old Kentucky Home|My Old Kentucky Home|Stephen Foster/Stephen Foster|skip|xx
americabeaut|America the Beautiful|America the Beautiful|Samuel A. Ward/Samuel A. Ward|anthem|america,? the beautiful
wildirish|My Wild Irish Rose|My Wild Irish Rose|Chauncey Olcott/Chauncey Olcott|folk|(chauncey olcott )?my wild irish rose
irisheyes|When Irish Eyes Are Smiling|When Irish Eyes Are Smiling|Ernest Ball/Ernest Ball|folk|(music )?when irish eyes are smiling
afterball|After the Ball|After the Ball|Charles K. Harris/Charles K. Harris|folk|after the ball
daisybell|Daisy Bell (Bicycle Built for Two)|Daisy Bell (Bicycle Built for Two)|Harry Dacre/Harry Dacre|folk|daisy bell.*|(a )?bicycle built for two
ballgame|Take Me Out to the Ball Game|Take Me Out to the Ball Game|Albert Von Tilzer/Albert Von Tilzer|skip|xx
blowman|Blow the Man Down|Blow the Man Down|Inglaterra/England|folk|blow the man down
sloopjohn|Sloop John B.|Sloop John B.|Bahamas/Bahamas|folk|(the )?(wreck of the )?sloop john b\.?
leaveher|Leave Her, Johnny|Leave Her, Johnny|Inglaterra/England|folk|leave her,? johnny.*
southaustralia|South Australia|South Australia|Inglaterra y Australia/England and Australia|folk|south australia
spanishladies|Spanish Ladies|Spanish Ladies|Inglaterra/England|folk|spanish ladies
haulaway|Haul Away, Joe|Haul Away, Joe|Inglaterra/England|folk|haul away,? joe
riogrande|Rio Grande|Rio Grande|Inglaterra/England|folk|(away,? )?rio grande
wellerman2|Wellerman|Wellerman|Nueva Zelanda/New Zealand|folk|(the )?(soon may the )?wellerman( come)?|wellerman.*(shanty)?
irishrover|The Irish Rover|The Irish Rover|Irlanda/Ireland|folk|(the )?irish rover
wildrover|The Wild Rover|The Wild Rover|Irlanda/Ireland|folk|(the )?wild rover
rockyroad|The Rocky Road to Dublin|The Rocky Road to Dublin|Irlanda/Ireland|folk|(the )?rocky road to dublin
foggydew|The Foggy Dew|The Foggy Dew|Irlanda/Ireland|folk|(music )?(the )?foggy dew
blackvelvet|The Black Velvet Band|The Black Velvet Band|Irlanda/Ireland|folk|(music )?(the )?black velvet band
partingglass|The Parting Glass|The Parting Glass|Irlanda y Escocia/Ireland and Scotland|folk|(the )?parting glass
carrick|Carrickfergus|Carrickfergus|Irlanda/Ireland|folk|carrickfergus
siuil|Siúil a Rún|Siúil a Rún|Irlanda/Ireland|folk|siui?l,? a ruin|siui?l,? a run
endearing|Believe Me, if All Those Endearing Young Charms|Believe Me, if All Those Endearing Young Charms|Irlanda/Ireland|folk|(believe me,? )?(if )?all those endearing young charms
tellma|I'll Tell Me Ma|I'll Tell Me Ma|Irlanda/Ireland|folk|i'?ll tell me ma.*
leavingliv|The Leaving of Liverpool|The Leaving of Liverpool|Inglaterra/England|folk|(the )?leaving of liverpool
brianboru|Brian Boru's March|Brian Boru's March|Irlanda/Ireland|folk|brian boru'?s march
southwind|The South Wind|The South Wind|Irlanda/Ireland|folk|(the )?south wind
offcalifornia|Off to California|Off to California|Irlanda/Ireland|folk|off to california
haste|Haste to the Wedding|Haste to the Wedding|Inglaterra e Irlanda/England and Ireland|folk|haste to the wedding
offshegoes|Off She Goes|Off She Goes|Irlanda/Ireland|folk|off she goes
cliffsmoher|The Cliffs of Moher|The Cliffs of Moher|Irlanda/Ireland|folk|(the )?cliffs of moher
banish|Banish Misfortune|Banish Misfortune|Irlanda/Ireland|folk|banish misfortune
saddlepony|Saddle the Pony|Saddle the Pony|Irlanda/Ireland|folk|saddle the pony
blarney|The Blarney Pilgrim|The Blarney Pilgrim|Irlanda/Ireland|folk|(the )?blarney pilgrim
bluehill|The Boys of Bluehill|The Boys of Bluehill|Irlanda/Ireland|folk|(the )?boys of blue ?hill
edinburghfl|The Flowers of Edinburgh|The Flowers of Edinburgh|Escocia/Scotland|folk|(the )?flowers of edinburgh
missmcleod|Miss McLeod's Reel|Miss McLeod's Reel|Escocia/Scotland|folk|miss mc ?leod'?s( reel)?
cooleys|Out on the Ocean|Out on the Ocean|Irlanda/Ireland|skip|out on the ocean
fathero|Father O'Flynn|Father O'Flynn|Irlanda/Ireland|folk|father o'? ?flynn
dawning|The Dawning of the Day|The Dawning of the Day|Irlanda/Ireland|folk|(the )?dawning of the day
silverspear|The Silver Spear|The Silver Spear|Irlanda/Ireland|folk|(the )?silver spear
bluebells|The Bluebells of Scotland|The Bluebells of Scotland|Escocia/Scotland|folk|(the )?blue ?bells of scotland
banksbraes|Ye Banks and Braes|Ye Banks and Braes|Escocia/Scotland|folk|ye banks (and|&) braes.*
flowersforest|The Flowers of the Forest|The Flowers of the Forest|Escocia/Scotland|folk|(the )?flowers? of the forest
charlie|Will Ye No Come Back Again?|Will Ye No Come Back Again?|Escocia/Scotland|folk|will ye n[oa]'? come back again\??
comin|Comin' thro' the Rye|Comin' thro' the Rye|Escocia/Scotland|folk|com[ie]n[g']? thr.* the rye
campbells|The Campbells Are Coming|The Campbells Are Coming|Escocia/Scotland|folk|(the )?campbells are com[ie]n[g']?
barbara|Barbara Allen|Barbara Allen|Inglaterra y Escocia/England and Scotland|folk|barbara allen
calonlan|Calon Lân|Calon Lân|John Hughes/John Hughes|skip|calon lan
sumer|Sumer is icumen in|Sumer is icumen in|Inglaterra, siglo XIII/England, 13th century|folk|sumer is i-?cumen in
packington|Over the Hills and Far Away|Over the Hills and Far Away|Inglaterra/England|folk|(music )?over the hills (and |& )?far away
tamlin|The Keel Row|The Keel Row|Inglaterra/England|folk|(the )?keel row
donanobis|Dona nobis pacem (canon)|Dona nobis pacem (round)|Tradicional/Traditional|spiritual|dona nobis pacem.*
himnoalegre|Shalom chaverim|Shalom chaverim|Tradicional judía/Jewish traditional|world|shalom (c?haver(im|ot)|xaverim)
hevenu|Hevenu shalom aleichem|Hevenu shalom aleichem|Tradicional judía/Jewish traditional|world|hevenu shalom( aleic?hem)?
dreydl|Hanukkah, Oh Hanukkah|Hanukkah, Oh Hanukkah|Tradicional judía/Jewish traditional|world|(c?hanuk+ah?,? o,?h? c?hanuk+ah?)
tumbalalaika|Tumbalalaika|Tumbalalaika|Tradicional judía/Jewish traditional|skip|tum.?balalaika
durme|Durme, durme|Durme, durme|Tradicional sefardí/Sephardic traditional|world|durme,? durme.*
misirlou|Misirlou|Misirlou|Mediterráneo oriental/Eastern Mediterranean|skip|xx
uskudar|Üsküdar'a gider iken (Kâtibim)|Üsküdar'a gider iken (Kâtibim)|Turquía/Turkey|world|uskudar.*|katibim
troika|Aquí va la troika veloz|Along the Road Runs the Troika|Rusia/Russia|world|(vot )?mchi?t?sya troika.*|troika
stenkarazin|Stenka Razin|Stenka Razin|Rusia/Russia|world|stenka razin|volga,? volga
birch|El abedul (Vo pole beryoza stoyala)|The Birch Tree|Rusia/Russia|world|(the )?birch tree|vo pole ber[yi]?oz[ay].*
yolochka|V lesu rodilas yolochka|A Fir Tree Was Born in the Forest|Leonid Beckman/Leonid Beckman|xmas|v lesu rodilas.*
sakkijarvi|Säkkijärven polkka|Säkkijärvi Polka|Finlandia/Finland|world|sak+ijarven polk+a.*
ievan|Ievan polkka|Ievan Polkka|Finlandia/Finland|skip|ievan polk+a
utivarhage|Uti vår hage|Out in Our Meadow|Suecia/Sweden|world|uti var hage.*
kristallen|Kristallen den fina|The Fine Crystal|Suecia/Sweden|world|kristallen den fina
rolandskv|Roland og Magnus kongen|Roland and King Magnus|Noruega/Norway|skip|xx
perspelmann|Per Spelmann|Per Spelmann|Noruega/Norway|world|per spelmann
sukiyaki|Akatombo|x|x/x|skip|xx
takeda|Nana de Takeda|Takeda Lullaby|Japón/Japan|world|takeda( no)? (lullaby|komoriuta)
edolullaby|Nana de Edo|Edo Lullaby|Japón/Japan|world|edo (lullaby|komoriuta|no komoriuta)
kojo|La luna sobre el castillo en ruinas|Moon over the Ruined Castle|Rentarō Taki/Rentarō Taki|world|(ko?u?jo no tsuki.*|moon over the ruined castle)
fengyang|Canción de Fengyang|Fengyang Flower Drum Song|China/China|world|feng ?yang.*
leron|Leron, Leron Sinta|Leron, Leron Sinta|Filipinas/Philippines|world|leron,? leron,? sinta
bahaykubo|Bahay Kubo|Bahay Kubo|Filipinas/Philippines|world|bahay kubo
rasasayang|Rasa Sayang|Rasa Sayang|Malasia e Indonesia/Malaysia and Indonesia|skip|rasa sayang.*
pokarekare|Pokarekare Ana|Pokarekare Ana|Nueva Zelanda/New Zealand|world|pokarekare ana
clickgo|Click Go the Shears|Click Go the Shears|Australia/Australia|world|click,? go the shears
botany|Botany Bay|Botany Bay|Australia/Australia|world|botany bay
silverbirch|Land of the Silver Birch|Land of the Silver Birch|Canadá/Canada|world|land of the silver birch
gypsyfr|Ciuri, ciuri|Ciuri, ciuri|Italia (Sicilia)/Italy (Sicily)|world|(s?ciuri,? ?s?ciuri)
belladellalba|Quel mazzolin di fiori|That Little Bunch of Flowers|Italia/Italy|world|quel mazzolin di fiori
girotondo|Giro giro tondo|Ring a Ring o' Roses (Giro giro tondo)|Italia/Italy|kids|giro,? ?giro,? ?tondo
rosie|Ring a Ring o' Roses|Ring a Ring o' Roses|Inglaterra/England|kids|ring.?a.?(round.?the.?rosie?s?|ring.?o.?.?roses)|ring around the rosie?s?
tarantellasic|Tarantella siciliana|Sicilian Tarantella|Italia/Italy|world|tarantella siciliana
vienslaguno|La Mère Michel|Mother Michel|Francia/France|kids|(c'?est )?la mere michel.*
sinterklaas|Zie ginds komt de stoomboot|See, the Steamboat Is Coming|Países Bajos/Netherlands|xmas|zie(,)? ginds komt de stoomboot
threeships|I Saw Three Ships|I Saw Three Ships|Inglaterra/England|xmas|i saw three ships.*
goodmen|Good Christian Men, Rejoice (In dulci jubilo)|Good Christian Men, Rejoice (In dulci jubilo)|Alemania/Germany|xmas|good christian men,? rejoice|in dulci jubilo
whatchild|What Child Is This?|What Child Is This?|Inglaterra/England|xmas|what child is this\??
upontell|Go, Tell It on the Mountain|Go, Tell It on the Mountain|Estados Unidos/United States|xmas|go,? tell it on the mountains?
clearmid|It Came upon the Midnight Clear|It Came upon the Midnight Clear|Richard Storrs Willis/Richard Storrs Willis|xmas|it came up ?on (a|the) midnight clear
shepherds|While Shepherds Watched Their Flocks|While Shepherds Watched Their Flocks|Inglaterra/England|xmas|while shepherds watched.*
wexford|The Wexford Carol|The Wexford Carol|Irlanda/Ireland|xmas|(the )?wexford carol
gabriel|Gabriel's Message (Birjina gaztettobat zegoen)|Gabriel's Message (Birjina gaztettobat zegoen)|País Vasco/Basque Country|xmas|gabriel'?s message.*
fumfum|Fum, fum, fum|Fum, Fum, Fum|Cataluña/Catalonia|xmas|fum,? fum,? fum
nanita|A la nanita nana|A la nanita nana|José Ramón Gomis/José Ramón Gomis|xmas|a la nanita nana.*
yavienen|Ya vienen los reyes|The Kings Are Coming|España/Spain|xmas|ya vienen los reyes.*
gatatumba|Gatatumba|Gatatumba|España/Spain|xmas|gatatumba
burritosab|Hacia Belén va una burra|To Bethlehem Goes a Donkey|España/Spain|xmas|hacia belen va una burra.*
vistealegre|Alegría, alegría, alegría|Joy, Joy, Joy|España/Spain|xmas|alegria,? alegria,? alegria
marimorena|Ande, ande, ande, la Marimorena|La Marimorena|España/Spain|xmas|.*marimorena.*
froliche|O du fröhliche|O du fröhliche (O Sanctissima)|Italia (Sicilia)/Italy (Sicily)|xmas|o,? du frohe?liche.*|o sanctissima
leise|Leise rieselt der Schnee|Softly Falls the Snow|Eduard Ebel/Eduard Ebel|xmas|leise riesel?t der schnee
schneeflock|Schneeflöckchen, Weißröckchen|Little Snowflake, White Petticoat|Alemania/Germany|xmas|schneef.*wei.*
ihrkinder|Ihr Kinderlein, kommet|O Come, Little Children|Johann Abraham Peter Schulz/Johann Abraham Peter Schulz|xmas|ihr kinderlein,? kommet.*|o come,? little children
morgenkommt|Morgen kommt der Weihnachtsmann|Tomorrow Santa Claus Is Coming|Alemania/Germany|xmas|morgen kommt der weihnachtsmann
morgenkinder|Morgen, Kinder, wird's was geben|Tomorrow, Children, Something Will Happen|Alemania/Germany|xmas|morgen,? kinder,? wird'?s was geben
klingglock|Kling, Glöckchen, klingelingeling|Ring, Little Bell|Alemania/Germany|xmas|kling,? glockchen.*
susser|Süßer die Glocken nie klingen|Never Do Bells Sound Sweeter|Alemania/Germany|xmas|su(ss|s|b)er die glocken.*
marchrois|La Marche des Rois|March of the Kings|Francia/France|xmas|(la )?marche des rois.*
nouvelet|Noël nouvelet|Noël nouvelet|Francia/France|xmas|noel nouvelet
entre|Entre le bœuf et l'âne gris|Between the Ox and the Grey Donkey|Francia/France|xmas|entre le b(oe|œ)uf.*
gdysie|Dzisiaj w Betlejem|Today in Bethlehem|Polonia/Poland|xmas|dzisiaj w betlejem
lulajze|Lulajże, Jezuniu|Lullaby, Little Jesus|Polonia/Poland|xmas|lula(j|i)?.?.?e?,? jezuniu
narodil|Narodil se Kristus Pán|Christ the Lord Is Born|Chequia/Czechia|xmas|narodil se kristus pan.*
pasli|Nesem vám noviny|Come, All Ye Shepherds|Chequia/Czechia|xmas|nesem vam noviny.*|kommet,? ihr hirten|come,? all ye shepherds
hestlaat|Et barn er født i Betlehem|A Child Is Born in Bethlehem|Dinamarca/Denmark|xmas|et barn er f(o|ø)dt i betlehem
jagvet|Det är en ros utsprungen|x|x/x|skip|xx
marsbattle|John Brown's Body|John Brown's Body|Estados Unidos/United States|skip|xx
brabanconne|La Brabançonne|La Brabançonne (Belgium)|François van Campenhout/François van Campenhout|anthem|(la |de )?braban[cs]onne.*
maamme|Maamme (Finlandia)|Maamme (Finland)|Fredrik Pacius/Fredrik Pacius|anthem|maamme.*|vart land.*
dugamla|Du gamla, du fria (Suecia)|Du gamla, du fria (Sweden)|Suecia/Sweden|anthem|du gamla,? du fria.*
javielsker|Ja, vi elsker (Noruega)|Ja, vi elsker (Norway)|Rikard Nordraak/Rikard Nordraak|anthem|ja,? vi elsker.*
portuguesa|A Portuguesa (Portugal)|A Portuguesa (Portugal)|Alfredo Keil/Alfredo Keil|anthem|a portuguesa.*
bayamesa|La Bayamesa (Cuba)|La Bayamesa (Cuba)|Perucho Figueredo/Perucho Figueredo|anthem|.*la bayamesa.*
lupang|Lupang Hinirang (Filipinas)|Lupang Hinirang (Philippines)|Julián Felipe/Julián Felipe|anthem|lupang hinirang.*
mazurek|Mazurek Dąbrowskiego (Polonia)|Poland Is Not Yet Lost (Poland)|Polonia/Poland|anthem|mazurek dabrowskiego|poland is not yet lost|polish national anthem
schweizer|Salmo suizo (Suiza)|Swiss Psalm (Switzerland)|Alberich Zwyssig/Alberich Zwyssig|anthem|schweizerpsalm|swiss psalm|swiss national anthem
kde|Kde domov můj (Chequia)|Kde domov můj (Czechia)|František Škroup/František Škroup|anthem|kde domov muj.*|czech national anthem
himnusz|Himnusz (Hungría)|Himnusz (Hungary)|Ferenc Erkel/Ferenc Erkel|anthem|himnusz.*|hungarian national anthem
soldadito|Funkulelé|x|x/x|skip|xx
lastpost|The Last Post|The Last Post|Reino Unido/United Kingdom|folk|(the )?last post
bandiera|Bandiera rossa|Bandiera rossa|Italia/Italy|skip|bandiera rossa
warszaw|A las barricadas (Warszawianka)|Whirlwinds of Danger (Warszawianka)|Józef Pławiński/Józef Pławiński|world|a las barricadas|warszawianka.*|varshavianka
flohwalzer|Flohwalzer (El vals de la pulga)|Flea Waltz (Flohwalzer)|Tradicional/Traditional|kids|flohwalzer|(der )?floh ?walzer|flea waltz
cancan|x|x|x/x|skip|xx
"""
import re
MORE = []
for l in RAW.strip().split('\n'):
    i, es, en, o, cat, *p = l.split('|')
    if cat == 'skip': continue
    MORE.append(dict(id=i, es=es, en=en, origin=o.split('/'), cat=cat, re=re.compile(r'^(?:' + '|'.join(p) + r')$')))
