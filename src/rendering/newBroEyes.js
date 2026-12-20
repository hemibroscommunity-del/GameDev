// Eye offsets are in the measured 256px standing frame.
export const sockets = {
  south: [[-7, 1, 4.5, 5], [8, 1, 4.5, 5]],
  southwest: [[-12, 2, 3.5, 5], [1, 2, 4, 5]],
  east: [[11.5, 1, 4, 5]],
};

// The palette role protects the whites and skin around the iris.
export function isIrisPixel(x, y, role) {
  return Math.abs(x) <= 2 && Math.abs(y) <= 3 && role === 0;
}
