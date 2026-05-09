export const BOARD_LAYOUT: string[] = [
    // Row 0
    "FREE", "10S", "QS", "KS", "AS", "2D", "3D", "4D", "5D", "FREE",
    // Row 1
    "9S", "10H", "9H", "8H", "7H", "6H", "5H", "4H", "3H", "6D",
    // Row 2
    "8S", "QH", "7D", "8D", "9D", "10D", "QD", "KD", "2H", "7D",
    // Row 3
    "7S", "KH", "6D", "2C", "AH", "KH", "QH", "AD", "2S", "8D",
    // Row 4
    "6S", "AH", "5D", "3C", "4H", "3H", "10H", "AC", "3S", "9D",
    // Row 5
    "5S", "2C", "4D", "4C", "5H", "2H", "9H", "KC", "4S", "10D",
    // Row 6
    "4S", "3C", "3D", "5C", "6H", "7H", "8H", "QC", "5S", "QD",
    // Row 7
    "3S", "4C", "2D", "6C", "7C", "8C", "9C", "10C", "6S", "KD",
    // Row 8
    "2S", "5C", "AS", "KS", "QS", "10S", "9S", "8S", "7S", "AD",
    // Row 9
    "FREE", "6C", "7C", "8C", "9C", "10C", "QC", "KC", "AC", "FREE",
];

export function getIndex(row: number, col: number): number {
    return row * 10 + col;
}

export function getPosition(index: number): { row: number; col: number } {
    return { row: Math.floor(index / 10), col: index % 10 };
}