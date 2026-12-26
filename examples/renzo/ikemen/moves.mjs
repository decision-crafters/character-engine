// Local coordinate system: 320x240. Collision boxes use unscaled sprite coordinates.
export const moves = [
  {
    id: 200,
    button: 'x',
    name: 'Jab',
    frames: [25, 35, 39, 42, 45, 47, 49, 51, 53, 56, 60, 63, 66, 88, 0],
    active: [5, 8],
    damage: 42,
  },
  {
    id: 210,
    button: 'y',
    name: 'Cross',
    frames: [0, 87, 65, 67, 68, 69, 70, 71, 72, 74, 76, 78, 80, 82, 84, 86, 88, 0],
    active: [7, 11],
    right: true,
    damage: 68,
  },
  {
    id: 220,
    button: 'z',
    name: 'Body blow',
    frames: [0, 135, 140, 143, 146, 148, 150, 152, 154, 156, 158, 160, 162, 164, 166, 168, 170, 135, 0],
    active: [8, 12],
    damage: 72,
  },
  {
    id: 1000,
    button: 'a',
    name: 'Sun Flare',
    tide: 'Tide Shot',
    frames: [
      0, -35, -37, -39, -41, -42, -43, -44, -45, -46, -47, 39, 42, 45, 47, 49, 50, 51, 52, 53, 54, 55,
      57, 60, 62, 65, 87, 0,
    ],
    cast: 15,
    damage: 82,
  },
  {
    id: 1100,
    button: 'b',
    name: 'Blaze Step',
    tide: 'Flash Step',
    frames: [0, 20, 30, 33, 35, 37, 39, 40, 42, 44, 46, 48, 49, 51, 53, 54, 56, 59, 62, 65, 87, 89, 0],
    active: [10, 14],
    damage: 87,
  },
  {
    id: 1200,
    button: 'c',
    name: 'Solar Rise',
    tide: 'Riptide',
    frames: [
      0, 168, 170, 172, 174, 176, 178, 181, 184, 185, 186, 187, 188, 189, 190, 191, 192, 193, 194, 196,
      199, 203, 206, 209, 212, 215, 218, 221, 223, 225, 228, 231, 234, 237, 240, 0,
    ],
    active: [10, 18],
    right: true,
    damage: 112,
  },
];
export const common = new Map();
function assign(ids, poses) {
  for (const id of ids) common.set(id, poses);
}
assign([0], [0, 3, 6, 9, 12, 15, 18, 20, 18, 15, 12, 9, 6, 3]);
assign([5, 6, 190, 192, 195], [0, 4, 7, 9]);
assign(
  [191],
  Array.from({ length: 20 }, (_, i) => 428 + i),
);
assign([10, 40], [416, 418, 420, 421]);
assign([11], [421, 422]);
assign([12, 47], [423, 424, 425, 426, 427]);
const walk = Array.from({ length: 16 }, (_, i) => 400 + i);
assign([20, 100], walk);
assign([21, 105], walk.toReversed());
assign([41, 42, 43, 44], [-66, -69, -72, -75, -78, -80]);
assign([45, 46], [-83, -86, -89, -92, -95, -98]);
assign([110, 111, 115], [-72, -75, -78, -81, -83, -85]);
assign([121], [419, 420, 421]);
assign([120, 122], [88, 91, 94, 98]);
assign([131, 151], [421, 422]);
assign([130, 132, 150, 152], [99, 101, 103, 105, 107, 109]);
assign([141], [422, 423]);
assign([140, 142], [98, 95, 92, 89, 0]);
assign([170, 175, 5300, 5500], [120, 124, 128, 132]);
assign([180, 181, 182, 183], [0, -151, -154, -158, -161, -164, -167, -170, -173, -176, -178, -180]);
assign(
  [5000, 5001, 5002, 5010, 5011, 5012, 5020, 5021, 5022, 5030, 5035, 5040, 5070],
  [-1, -3, -5, -7, -9],
);
assign(
  [5005, 5006, 5007, 5015, 5016, 5017, 5025, 5026, 5027, 5200, 5210],
  [-12, -16, -20, -24, -28, -31],
);
assign([5050, 5051, 5052, 5060, 5061, 5062, 5071], [-103, -108, -113, -118, -123, -128]);
assign([5080, 5090, 5100, 5101], [-126, -130, -134, -138, -142]);
assign([5110, 5150, 5160, 5170], [-145]);
assign([5120], [-144, -139, -134, -129, -124, -119, -114, -109, -104, 0]);

export function attacks(tide) {
  return moves.map((m) => ({
    id: m.id,
    name: (tide && m.tide) || m.name,
    button: m.button,
    damage: m.damage,
    cancelFrom: m.id === 210 ? [200] : m.id >= 1000 ? [200, 210, 220] : [],
    special: m.id >= 1000,
    low: m.id === 220,
    knockback: m.id === 200 ? -2.4 : undefined,
    shot: m.cast
      ? { action: 1001, tick: m.cast, speed: tide ? 6 : 4.7, y: tide ? -55 : -72 }
      : undefined,
    dash: m.id === 1100 ? (tide ? 10 : 8) : undefined,
    launch: m.id === 1200 ? { tick: 11, x: 1.6, y: tide ? -5.8 : -6.5, gravity: 0.58 } : undefined,
  }));
}
