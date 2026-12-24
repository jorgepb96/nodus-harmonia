"""Composers whose work is in the public domain, with the pattern that finds them.

Cut-off: died in 1945 or earlier. Spain keeps 80 years after death for authors who died
before 7 December 1987, longer than the 70 of the rest of the EU; works must also have
been published before 1931, for the United States (see LATE for the exceptions).
"""
# name | born | died | pattern (on accent-free lower case)
RAW = """
Johann Sebastian Bach|1685|1750|(j\\.? ?s\\.?|johann s\\w*\\.?|sebastian) ?bach|\\bbwv
Carl Philipp Emanuel Bach|1714|1788|(c\\.? ?p\\.? ?e\\.?|emanuel) ?bach
Johann Christian Bach|1735|1782|(j\\.? ?c\\.?|christian) ?bach
Wilhelm Friedemann Bach|1710|1784|friedemann bach
Ludwig van Beethoven|1770|1827|beethoven
Wolfgang Amadeus Mozart|1756|1791|(?<!leopold )mozart
Leopold Mozart|1719|1787|leopold mozart
Frédéric Chopin|1810|1849|chopin
Franz Schubert|1797|1828|schubert
Robert Schumann|1810|1856|(?<!clara )schumann
Clara Schumann|1819|1896|clara (wieck )?schumann
Felix Mendelssohn|1809|1847|(?<!fanny )(?<!hensel )mendels+ohn
Fanny Mendelssohn|1805|1847|fanny (hensel|mendels)
Franz Liszt|1811|1886|liszt
Johannes Brahms|1833|1897|brahms
Claude Debussy|1862|1918|debussy
Erik Satie|1866|1925|satie
Maurice Ravel|1875|1937|\\bravel\\b
Gabriel Fauré|1845|1924|faure\\b
Camille Saint-Saëns|1835|1921|saint.?saens
Jules Massenet|1842|1912|massenet
Georges Bizet|1838|1875|bizet
Charles Gounod|1818|1893|gounod
Jacques Offenbach|1819|1880|offenbach
Léo Delibes|1836|1891|delibes
César Franck|1822|1890|cesar franck
Emmanuel Chabrier|1841|1894|chabrier
Cécile Chaminade|1857|1944|chaminade
Mel Bonis|1858|1937|mel(anie)? bonis
Lili Boulanger|1893|1918|lili boulanger
Pyotr Ilyich Tchaikovsky|1840|1893|t?s?chai?kow?v?sk|tschaikow|tchaikov|chaikovsk
Modest Mussorgsky|1839|1881|mus+or[gk]s?k
Nikolai Rimsky-Korsakov|1844|1908|rimsk
Alexander Borodin|1833|1887|borodin
Sergei Rachmaninoff|1873|1943|ra[ck]h?maninov?f?
Alexander Scriabin|1872|1915|s[ck]r[ij]abin
Anton Arensky|1861|1906|arensky
Anatoly Lyadov|1855|1914|l[iy]adov
Mikhail Glinka|1804|1857|glinka
Mily Balakirev|1837|1910|balakirev
Vladimir Rebikov|1866|1920|rebikov
Edvard Grieg|1843|1907|grieg
Christian Sinding|1856|1941|sinding
Carl Nielsen|1865|1931|carl nielsen
Antonín Dvořák|1841|1904|dvor(z|j)?ak
Bedřich Smetana|1824|1884|smetana
Zdeněk Fibich|1850|1900|fibich
Leoš Janáček|1854|1928|janacek
Béla Bartók|1881|1945|bartok
Isaac Albéniz|1860|1909|albeniz
Enrique Granados|1867|1916|granados
Francisco Tárrega|1852|1909|tarrega
Fernando Sor|1778|1839|fernando sor\\b
Antonio Soler|1729|1783|(antonio|padre) soler
Sebastián Iradier|1809|1865|[iy]radier
Federico Chueca|1846|1908|chueca
Ruperto Chapí|1851|1909|\\bchapi\\b
Tomás Bretón|1850|1923|tomas breton
Manuel Saumell|1818|1870|saumell
Ignacio Cervantes|1847|1905|ignacio cervantes
Juventino Rosas|1868|1894|juventino
Felipe Villanueva|1862|1893|felipe villanueva
Ernesto Nazareth|1863|1934|nazareth
Chiquinha Gonzaga|1847|1935|chiquinha
Ángel Villoldo|1861|1919|villoldo
Georg Friedrich Händel|1685|1759|h(ae|a)?e?ndel\\b
Antonio Vivaldi|1678|1741|vivaldi
Domenico Scarlatti|1685|1757|(domenico|d\\.?) ?scarlatti|^scarlatti
Alessandro Scarlatti|1660|1725|alessandro scarlatti
Johann Pachelbel|1653|1706|pachel?bel
Henry Purcell|1659|1695|purcell
Jean-Philippe Rameau|1683|1764|rameau
François Couperin|1668|1733|couperin
Jean-Baptiste Lully|1632|1687|\\blully
Louis-Claude Daquin|1694|1772|daquin
Georg Philipp Telemann|1681|1767|telemann
Christian Petzold|1677|1733|pet?zold
Marc-Antoine Charpentier|1643|1704|charpentier
Tomaso Albinoni|1671|1751|albinoni
Arcangelo Corelli|1653|1713|corelli
Alessandro Marcello|1673|1747|marcello
Giovanni Battista Pergolesi|1710|1736|pergolesi
Johann Krieger|1651|1735|krieger
Johann Jakob Froberger|1616|1667|froberger
Girolamo Frescobaldi|1583|1643|frescobaldi
John Dowland|1563|1626|dowland
William Byrd|1543|1623|\\bbyrd
Joseph Haydn|1732|1809|haydn
Muzio Clementi|1752|1832|clementi
Friedrich Kuhlau|1786|1832|kuhlau
Anton Diabelli|1781|1858|diabelli
Carl Czerny|1791|1857|czerny
Domenico Cimarosa|1749|1801|cimarosa
Christoph Willibald Gluck|1714|1787|\\bgluck\\b
Luigi Boccherini|1743|1805|boccherini
Daniel Gottlob Türk|1750|1813|\\bturk\\b
Johann Nepomuk Hummel|1778|1837|hummel
Jan Ladislav Dussek|1760|1812|dus+ek
John Field|1782|1837|john field
Johann Friedrich Burgmüller|1806|1874|bur?gmu(e)?ller
Stephen Heller|1813|1888|stephen heller
Cornelius Gurlitt|1820|1901|gurlitt
Charles-Louis Hanon|1819|1900|\\bhanon\\b
Ferdinand Beyer|1803|1863|ferdinand beyer
Jean-Baptiste Duvernoy|1802|1880|duvernoy
Louis Köhler|1820|1886|(louis|l\\.) ?ko(e)?hler
Carl Reinecke|1824|1910|reinecke
Theodor Kirchner|1823|1903|theodor kirchner
Albert Ellmenreich|1816|1905|ellmenreich
Fritz Spindler|1817|1905|fritz spindler
Heinrich Lichner|1829|1898|lichner
Theodor Oesten|1813|1870|oesten
Gustav Lange|1830|1889|gustav lange
Moritz Moszkowski|1854|1925|mos[zs]kows
Ignacy Jan Paderewski|1860|1941|paderewski
Tekla Bądarzewska|1834|1861|badarzewsk
Leopold Godowsky|1870|1938|godowsky
Edward MacDowell|1860|1908|macdowell
Louis Moreau Gottschalk|1829|1869|gottschalk
Scott Joplin|1868|1917|joplin
James Scott|1885|1938|^james scott$
Scott Hayden|1882|1915|scott hayden
Tom Turpin|1871|1922|turpin
George Botsford|1874|1949X|botsford
Charles L. Johnson|1876|1950X|charles l\\.? johnson
Stephen Foster|1826|1864|(stephen|s\\.?) ?(c\\.?|collins)? ?foster
John Philip Sousa|1854|1932|\\bsousa\\b
James Lord Pierpont|1822|1893|pierpont
Mykola Leontovych|1877|1921|leontov
Franz Xaver Gruber|1787|1863|gruber
Johann Strauss II|1825|1899|(johann|j\\.?) ?strau(ss|s|ß)|strauss (ii|jr|sohn)|^strauss$
Johann Strauss I|1804|1849|strauss (i|sr|vater)\\b
Richard Strauss|1864|1949X|richard strauss
Richard Wagner|1813|1883|wagner
Giuseppe Verdi|1813|1901|\\bverdi
Gioachino Rossini|1792|1868|rossini
Vincenzo Bellini|1801|1835|bellini
Gaetano Donizetti|1797|1848|donizet+i
Giacomo Puccini|1858|1924|puccini
Ruggero Leoncavallo|1857|1919|leoncavallo
Pietro Mascagni|1863|1945|mascagni
Niccolò Paganini|1782|1840|paganini
Luigi Denza|1846|1922|\\bdenza\\b
Eduardo di Capua|1865|1917|di capua
Ernesto De Curtis|1875|1937|de curtis
Ernesto Becucci|1845|1905|becucci
Vittorio Monti|1868|1922|\\bmonti\\b
Edward Elgar|1857|1934|elgar
Gustav Holst|1874|1934|holst
Frederick Delius|1862|1934|delius
Arthur Sullivan|1842|1900|(arthur|a\\.?) ?sullivan
Gustav Mahler|1860|1911|mahler
Hugo Wolf|1860|1903|hugo wolf
Max Reger|1873|1916|\\breger\\b
Anton Bruckner|1824|1896|bruckner
Engelbert Humperdinck|1854|1921|humperdinck
Franz von Suppé|1819|1895|\\bsuppe\\b
Julius Fučík|1872|1916|fucik
Emil Waldteufel|1837|1915|waldteufel
Ion Ivanovici|1845|1902|ivanovici
Josef Rheinberger|1839|1901|rheinberger
Niels Gade|1817|1890|niels gade|gade
George Gershwin|1898|1937|gershwin
Jelly Roll Morton|1890|1941|jelly.?roll
Turlough O'Carolan|1670|1738|carolan
Tielman Susato|1510|1570|susato
Thoinot Arbeau|1520|1595|arbeau
Komitas|1869|1935|komitas
Komitas|1869|1935|gomidas
Karol Szymanowski|1882|1937|szymanowski
Mikalojus Čiurlionis|1875|1911|ciurlionis
Amy Beach|1867|1944|amy (marcy )?beach
Nathaniel Dett|1882|1943|\\bdett\\b
Samuel Coleridge-Taylor|1875|1912|coleridge.?taylor
Jean-Jacques Rousseau|1712|1778|rousseau
Robert Burns|1759|1796|robert burns
Sarah Flower Adams|1805|1848|flower adams
Lowell Mason|1792|1872|lowell mason
John Newton|1725|1807|john newton
Louis Lefébure-Wély|1817|1869|lefebure
Jeremiah Clarke|1674|1707|jeremiah clarke
Jean-Joseph Mouret|1682|1738|mouret
Michael Praetorius|1571|1621|pr(ae|e)torius
Claudio Monteverdi|1567|1643|monteverdi
"""
import re, unicodedata
def norm(s):
    s = unicodedata.normalize('NFD', s.replace('ß', 'ss').replace('ł', 'l').replace('ø', 'o')).lower()
    return re.sub(r'\s+', ' ', ''.join(c for c in s if not unicodedata.combining(c)))
COMPOSERS = []
for l in RAW.strip().split('\n'):
    n, b, d, *p = l.split('|')
    if d.endswith('X'): continue  # recognised, but died after the cut-off
    COMPOSERS.append((n, int(b), int(d), re.compile('|'.join(p))))
def find(text):
    """The composer named first in the text, longest name on a tie."""
    best = None
    for n, b, d, p in COMPOSERS:
        m = p.search(text)
        if m and (best is None or (m.start(), -m.end()) < best[0]): best = ((m.start(), -m.end()), n, b, d)
    return best and best[1:]
# Published after 1930, or first published in a protected edition.
LATE = re.compile(r'mikrokosmos|revised|1945|contrasts|concerto for orchestra|corelli variations|theme of corelli|paganini rhapsody|rhapsody on a theme|op\.? ?4[2-5]\b.*rach|summertime|porgy|girl crazy|i got rhythm|symphonic dance|the crave|\bcrave\b|spring waltz|mariage|giazotto|canon rock|rhapsody in blue.*193')
# Things that are not the work itself, or name something with rights of its own.
BAD = re.compile(r"mash|christl|kempff|horowitz|volodos|cziffra|hamelin|keveren|\bfaber\b|bastien|animals|tetris|jerry ?c|simon (and|&) garf|pentatonix|jon schmidt|lola astan|kyle landry|evgeny|kissin|richter|tiersen|einaudi|yiruma|lang lang|august burns|trans.?siberian|mannheim|home alone|medley|\bremix|\bost\b|soundtrack|anime|disney|pixar|minecraft|undertale|pokemon|zelda|mario|nintendo|sonic|star wars|harry potter|game of thrones|your lie in april|piano tiles|piano guys|lindsey|maroon|coldplay|taylor swift|beatles|billie|adele|\bbts\b|jazz version|in the style|inspired|homage|hommage|tribute|based on|parody|meme|megalovania|my own|test|practice|exercise for|homework|assignment|harmoni[sz]ation|analysis|analyse|worksheet|quiz|trap\b|dubstep|rap\b|cover\b|\bvs\.?\b|fanfic|theme from|movie|film|tv\b|sia\b|untitled|feat\.?|ft\.|transpos|unfinished|incomplete|\bwip\b|draft|beta\b|sketch|fragment|excerpt from my|remaster|troll|april fool|cursed|impossible|black midi|ear rape|2 pianos|two pianos|4 hands|four hands|4 mains|duet|quartet|trio\b.*violin|duo\b|for violin|for flute|for cello|guitar tab|ukulele|recorder")
