// Pure seat helpers shared by the reservation and seat-lock routes, kept here
// so the double-booking guard and seat-label formatting can be unit tested
// without a database.

// Real seating arrangement for Sky Lights 3D - Malabe (138 seats across rows H–A).
const SEAT_LAYOUT = [
  [null, 'H20', 'H19', 'H18', 'H17', 'H16', 'H15', 'H14', 'H13', 'H12', 'H11', 'H10', 'H9', 'H8', 'H7', 'H6', 'H5', 'H4', 'H3', 'H2', 'H1', null],
  [null, 'G20', 'G19', 'G18', 'G17', 'G16', 'G15', 'G14', 'G13', 'G12', 'G11', 'G10', 'G9', 'G8', 'G7', 'G6', 'G5', 'G4', 'G3', 'G2', 'G1', null],
  [null, 'F20', 'F19', 'F18', 'F17', 'F16', 'F15', 'F14', 'F13', 'F12', 'F11', 'F10', 'F9', 'F8', 'F7', 'F6', 'F5', 'F4', 'F3', 'F2', 'F1', null],
  [null, 'E20', 'E19', 'E18', 'E17', 'E16', 'E15', 'E14', 'E13', 'E12', 'E11', 'E10', 'E9', 'E8', 'E7', 'E6', 'E5', 'E4', 'E3', 'E2', 'E1', null],
  ['D22', 'D21', 'D20', 'D19', 'D18', 'D17', 'D16', 'D15', 'D14', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1'],
  ['C22', 'C21', 'C20', 'C19', 'C18', 'C17', 'C16', 'C15', 'C14', 'C13', 'C12', 'C11', 'C10', 'C9', 'C8', 'C7', 'C6', 'C5', 'C4', 'C3', 'C2', 'C1'],
  [null, null, 'B11', 'B10', 'B9', 'B8', 'B7', 'B6', 'B5', null, null, null, null, null, null, null, 'B4', 'B3', null, 'B2', 'B1', null],
  [null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, 'A3', 'A2', null, null, 'A1', null],
];

// Canonical "row-col" key for a seat coordinate.
const seatKey = coord => (Array.isArray(coord) ? `${coord[0]}-${coord[1]}` : String(coord));

// Returns the first requested seat that collides with an already-taken set
// (a Set of seat keys), or null when there is no conflict.
const findSeatConflict = (takenKeys, requestedCoords) => {
  for (const coord of requestedCoords || []) {
    if (takenKeys.has(seatKey(coord))) return seatKey(coord);
  }
  return null;
};

// Formats an array of [row, col] coordinates into human-readable seat labels
// (e.g. ["H20", "D22", "A1"]) using the real hall layout when no custom seat
// matrix is stored on the cinema.
const formatSeatLabels = (seats, cinema) => {
  const customSeats = Array.isArray(cinema && cinema.seats) ? cinema.seats : [];
  const useDefaultLayout =
    customSeats.length === 0 ||
    (customSeats.length === SEAT_LAYOUT.length &&
      Array.isArray(customSeats[0]) &&
      customSeats[0].length === SEAT_LAYOUT[0].length);

  return (Array.isArray(seats) ? seats : []).map(coord => {
    if (!Array.isArray(coord) || coord.length < 2) return String(coord);
    const [r, c] = coord;
    if (useDefaultLayout && SEAT_LAYOUT[r] && SEAT_LAYOUT[r][c]) {
      return SEAT_LAYOUT[r][c];
    }
    if (customSeats.length > 0) {
      return `${String.fromCharCode(65 + Math.max(0, customSeats.length - 1 - r))}${c + 1}`;
    }
    return `R${r + 1}C${c + 1}`;
  });
};

module.exports = { SEAT_LAYOUT, seatKey, findSeatConflict, formatSeatLabels };
