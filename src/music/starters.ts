/** Where to begin: three short lists chosen by hand, each from easier to harder. They are versions of the library, checked in the tests. */
export interface Starter { id: string; name: [string, string]; why: [string, string]; versions: string[] }
export const STARTERS: Starter[] = [
  { id: "first", name: ["Mis primeras diez piezas", "My first ten pieces"], why: ["Melodías cortas con una sola mano. Casi todas te sonarán.", "Short tunes for one hand. You will know most of them."],
    versions: ["4c3ba270495f098e", "bf5024dc99f25642", "a01e1953930c207d", "2c9cd7f72819219e", "2843067408cad784", "d76cce2db46b91a0", "19367f83f8d2b527", "4c334ff863a9de15", "326aaf6fabe0036c", "2e0bfc060abf76ac"] },
  { id: "hands", name: ["Primeras obras a dos manos", "First pieces for both hands"], why: ["Melodía en la derecha y pocas notas en la izquierda.", "The tune in the right hand and few notes in the left."],
    versions: ["6e3a713297da9461", "721d9c271afdda9c", "f4d3d584b599c37f", "2de5cc735f9e5999", "90f0eca2d64709a9", "d76867eb3a44c765", "a1dbcc7d2fc10e8d", "6c01ac295020e13b", "4458070f3935ffed", "b78501c8619fdc05"] },
  { id: "chords", name: ["Aprender acordes acompañando", "Learn chords by accompanying"], why: ["La izquierda sostiene acordes enteros mientras la derecha canta.", "The left hand holds whole chords while the right one sings."],
    versions: ["66fa4bf28c991c2a", "42b3bd806aa5b283", "cdac332dc14a0b27", "4b53e714a42825c8", "2dac127f769b983f", "845473ec6f8127b6"] },
];
