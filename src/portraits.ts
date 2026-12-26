/** Portraits for the profiles: only old paintings and drawings in the public domain, from Wikimedia Commons, no photographs. Cut to a square in public/library/portraits. */
import type { ProfilePortrait } from "../shared/profiles";
export interface Portrait { /** Under the picture. */ short: string; name: string; artist: string; page: string }
const from = (short: string, name: string, artist: string, file: string): Portrait => ({ short, name, artist, page: `https://commons.wikimedia.org/wiki/File:${file}` });
export const PORTRAITS: Record<ProfilePortrait, Portrait> = {
  jacquet: from("É. Jacquet", "Élisabeth Jacquet de La Guerre", "François de Troy", "Elisabeth_Jacquet_de_La_Guerre-full.jpg"),
  martines: from("Martines", "Marianna Martines", "Anton von Maron", "Marianna_Martines,_Pupil_of_P._Metastasio;_born_in_Vienna,_4th_day_of_May_1744,_Member_Academia_Filarmonica.jpg"),
  nannerl: from("M. A. Mozart", "Maria Anna Mozart", "Johann Nepomuk della Croce", "Maria_%22Nannerl%22_Anna_Mozart_(cropped).jpg"),
  colbran: from("Colbran", "Isabella Colbran", "Johann Heinrich Schmidt", "Isabella_Colbran.jpg"),
  szymanowska: from("Szymanowska", "Maria Szymanowska", "Walenty Wańkowicz", "Wa%C5%84kowicz_Maria_Szymanowska.jpg"),
  farrenc: from("Farrenc", "Louise Farrenc", "Luigi Rubio", "Louise_Farrenc_painting.jpg"),
  fanny: from("F. Hensel", "Fanny Mendelssohn Hensel", "Moritz Daniel Oppenheim", "Fanny_Hensel_1842.jpg"),
  clara: from("C. Schumann", "Clara Schumann", "Franz von Lenbach", "Franz_von_Lenbach_-_Clara_Schumann_(Pastell_1878).jpg"),
  bach: from("Bach", "Johann Sebastian Bach", "Elias Gottlob Haussmann", "Johann_Sebastian_Bach.jpg"),
  haydn: from("Haydn", "Joseph Haydn", "Thomas Hardy", "Joseph_Haydn,_portrait_by_Thomas_Hardy.jpg"),
  mozart: from("Mozart", "Wolfgang Amadeus Mozart", "Johann Nepomuk della Croce", "The_Mozart_Family_-_Wolfgang_Amadeus_Mozart_headshot.jpg"),
  beethoven: from("Beethoven", "Ludwig van Beethoven", "Joseph Karl Stieler", "Joseph_Karl_Stieler%27s_Beethoven_mit_dem_Manuskript_der_Missa_solemnis.jpg"),
  schubert: from("Schubert", "Franz Schubert", "Wilhelm August Rieder", "Franz_Schubert_by_Wilhelm_August_Rieder_1875.jpg"),
  chopin: from("Chopin", "Frédéric Chopin", "Eugène Delacroix", "Eug%C3%A8ne_Ferdinand_Victor_Delacroix_043.jpg"),
  liszt: from("Liszt", "Franz Liszt", "Henri Lehmann", "Liszt_(Lehmann_portrait).jpg"),
  tchaikovsky: from("Tchaikovsky", "Pyotr Ilyich Tchaikovsky", "Nikolai Kuznetsov", "Portr%C3%A4t_des_Komponisten_Pjotr_I._Tschaikowski_(1840-1893).jpg"),
};
export const portraitFile = (x: ProfilePortrait) => `library/portraits/${x}.webp`;
