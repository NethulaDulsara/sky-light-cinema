// Real seating arrangement for Sky Lights 3D - Malabe (138 seats across rows H–A).
// Orientation: THEATER SCREEN at the top (closest to Row H), Row A at the back.
//
// Each row has 22 grid columns split into 3 blocks by 2 aisles:
//   - Left block:   cols 0..5  (6 cols)
//   - Center block: cols 6..17 (12 cols)
//   - Right block:  cols 18..21 (4 cols)
// `null` indicates an empty space (no physical seat at that grid position).

export const AISLE_AFTER_COLS = [5, 17];

export const SEAT_LAYOUT = [
  {
    rowLabel: 'H',
    seats: [
      null, 'H20', 'H19', 'H18', 'H17', 'H16',
      'H15', 'H14', 'H13', 'H12', 'H11', 'H10', 'H9', 'H8', 'H7', 'H6', 'H5', 'H4',
      'H3', 'H2', 'H1', null
    ]
  },
  {
    rowLabel: 'G',
    seats: [
      null, 'G20', 'G19', 'G18', 'G17', 'G16',
      'G15', 'G14', 'G13', 'G12', 'G11', 'G10', 'G9', 'G8', 'G7', 'G6', 'G5', 'G4',
      'G3', 'G2', 'G1', null
    ]
  },
  {
    rowLabel: 'F',
    seats: [
      null, 'F20', 'F19', 'F18', 'F17', 'F16',
      'F15', 'F14', 'F13', 'F12', 'F11', 'F10', 'F9', 'F8', 'F7', 'F6', 'F5', 'F4',
      'F3', 'F2', 'F1', null
    ]
  },
  {
    rowLabel: 'E',
    seats: [
      null, 'E20', 'E19', 'E18', 'E17', 'E16',
      'E15', 'E14', 'E13', 'E12', 'E11', 'E10', 'E9', 'E8', 'E7', 'E6', 'E5', 'E4',
      'E3', 'E2', 'E1', null
    ]
  },
  {
    rowLabel: 'D',
    seats: [
      'D22', 'D21', 'D20', 'D19', 'D18', 'D17',
      'D16', 'D15', 'D14', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5',
      'D4', 'D3', 'D2', 'D1'
    ]
  },
  {
    rowLabel: 'C',
    seats: [
      'C22', 'C21', 'C20', 'C19', 'C18', 'C17',
      'C16', 'C15', 'C14', 'C13', 'C12', 'C11', 'C10', 'C9', 'C8', 'C7', 'C6', 'C5',
      'C4', 'C3', 'C2', 'C1'
    ]
  },
  {
    rowLabel: 'B',
    seats: [
      null, null, 'B11', 'B10', 'B9', 'B8',
      'B7', 'B6', 'B5', null, null, null, null, null, null, null, 'B4', 'B3',
      null, 'B2', 'B1', null
    ]
  },
  {
    rowLabel: 'A',
    seats: [
      null, null, null, null, null, null,
      null, null, null, null, null, null, null, null, null, null, 'A3', 'A2',
      null, null, 'A1', null
    ]
  }
];

export const TOTAL_SEATS = SEAT_LAYOUT.reduce(
  (sum, row) => sum + row.seats.filter(Boolean).length,
  0
);

// Builds an 8x22 numeric seat status matrix:
//   -1 = empty space (no physical seat)
//    0 = available seat
export const createDefaultSeatMatrix = () =>
  SEAT_LAYOUT.map(row => row.seats.map(label => (label ? 0 : -1)));

// Returns the real seat label (e.g. "H20", "D22", "A1") for a [row, col] coordinate.
// Falls back to generic row/col naming if the cinema has a custom seat matrix.
export const getSeatLabel = (rowIndex, colIndex, customSeats = null) => {
  if (
    !customSeats ||
    !customSeats.length ||
    (customSeats.length === SEAT_LAYOUT.length &&
      Array.isArray(customSeats[0]) &&
      customSeats[0].length === SEAT_LAYOUT[0].seats.length)
  ) {
    const row = SEAT_LAYOUT[rowIndex];
    if (row && row.seats[colIndex]) return row.seats[colIndex];
  }
  const rows = customSeats && customSeats.length ? customSeats.length : SEAT_LAYOUT.length;
  return `${String.fromCharCode(65 + Math.max(0, rows - 1 - rowIndex))}${colIndex + 1}`;
};

export const formatSeatCoords = (coords, customSeats = null) =>
  (Array.isArray(coords) ? coords : []).map(coord => {
    if (!Array.isArray(coord) || coord.length < 2) return String(coord);
    return getSeatLabel(coord[0], coord[1], customSeats);
  });
