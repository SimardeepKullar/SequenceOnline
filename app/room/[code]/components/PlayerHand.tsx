"use client";

import { TWO_EYED_JACKS, ONE_EYED_JACKS } from "@/lib/deck";

interface PlayerHandProps {
    hand: string[];
    selectedCard: string | null;
    onCardSelect: (card: string) => void;
    isMyTurn: boolean;
}

const SUIT_GLYPH: Record<string, string> = { S: "♠", H: "♥", D: "♦", C: "♣" };

function parseCard(str: string) {
    return { rank: str.slice(0, -1), suit: str.slice(-1) };
}

export default function PlayerHand({ hand, selectedCard, onCardSelect, isMyTurn }: PlayerHandProps) {
    return (
        <div className="hand">
            {hand.map((card, i) => {
                const isWild = TWO_EYED_JACKS.includes(card);
                const isRemoval = ONE_EYED_JACKS.includes(card);
                const { rank, suit } = parseCard(card);
                const glyph = SUIT_GLYPH[suit] ?? "";
                const isRed = suit === "H" || suit === "D";
                const isSelected = selectedCard === card;
                const jackKind = isWild ? "wild" : isRemoval ? "remove" : null;

                const cls = ["handcard", isRed ? "red" : "black"];
                if (isSelected) cls.push("selected");
                if (!isMyTurn) cls.push("unplayable");

                return (
                    <div key={i} className="handcard-wrap">
                        <div
                            className={cls.join(" ")}
                            onClick={() => isMyTurn && onCardSelect(card)}
                        >
                            <div className="hc-pip-tl">
                                <span className="hc-rank">{rank}</span>
                                <span className="hc-suit">{glyph}</span>
                            </div>
                            <div className="hc-center">{glyph}</div>
                            <div className="hc-pip-br">
                                <span className="hc-rank">{rank}</span>
                                <span className="hc-suit">{glyph}</span>
                            </div>
                            {jackKind && (
                                <div className={`jack-badge ${jackKind}`}>
                                    {jackKind === "wild" ? "W" : "X"}
                                </div>
                            )}
                        </div>
                        <div className="handcard-hint">
                            {jackKind === "wild" ? "Wild" : jackKind === "remove" ? "Remove" : ""}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
