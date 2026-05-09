"use client";

import { BOARD_LAYOUT } from "@/lib/board";

type TeamColor = "green" | "blue" | "red";

interface BoardSquare {
  index: number;
  card: string;
  chip: TeamColor | null;
  locked: boolean;
}

interface GameBoardProps {
  squares: BoardSquare[];
  selectedCard: string | null;
  onSquareClick: (index: number) => void;
  highlightMode: "wild" | "remove" | null;
  myTeam: TeamColor | null;
}

const SUIT_GLYPH: Record<string, string> = { S: "♠", H: "♥", D: "♦", C: "♣" };

function parseCard(str: string) {
  return { rank: str.slice(0, -1), suit: str.slice(-1) };
}

function MiniCardFace({ card }: { card: string }) {
  const { rank, suit } = parseCard(card);
  const glyph = SUIT_GLYPH[suit] ?? "";
  const colorClass = (suit === "H" || suit === "D") ? "red" : "black";
  return (
    <div className={`cardface ${colorClass}`}>
      <div className="pip-tl">
        <span className="cf-rank">{rank}</span>
        <span className="cf-suit">{glyph}</span>
      </div>
      <div className="cf-center">{glyph}</div>
      <div className="pip-br">
        <span className="cf-rank">{rank}</span>
        <span className="cf-suit">{glyph}</span>
      </div>
    </div>
  );
}

export default function GameBoard({ squares, selectedCard, onSquareClick, highlightMode, myTeam }: GameBoardProps) {
  return (
    <div className="board-wrap">
      <div className="board-frame">
        <div className="board">
          {BOARD_LAYOUT.map((card, index) => {
            const square = squares[index];
            const isFree = card === "FREE";
            const hasChip = !!square?.chip;
            const isLocked = square?.locked ?? false;

            const isLegalPlace = !isFree && !hasChip && (
              highlightMode === "wild" ||
              (!highlightMode && selectedCard === card)
            );
            const isLegalRemove =
              highlightMode === "remove" &&
              hasChip &&
              square?.chip !== myTeam &&
              !isLocked;

            const cls = ["cell"];
            if (isFree) cls.push("free");
            if (isLegalPlace) cls.push("legal");
            if (isLegalRemove) cls.push("legal-remove");
            if (isLocked) cls.push("in-sequence");

            return (
              <div
                key={index}
                className={cls.join(" ")}
                onClick={() => !isFree && onSquareClick(index)}
              >
                {!isFree && <MiniCardFace card={card} />}
                {square?.chip && (
                  <div className={`chip ${square.chip}${isLocked ? " locked" : ""}`} />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
