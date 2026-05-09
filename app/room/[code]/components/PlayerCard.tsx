"use client";

interface PlayerCardProps {
    uid: string;
    name: string;
    team: "green" | "blue" | "red" | null;
    isActive: boolean;
    isYou: boolean;
    sequences: number;
    required: number;
    handSize: number;
}

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
}

export default function PlayerCard({ name, team, isActive, isYou, sequences, required, handSize }: PlayerCardProps) {
    const pips = Array.from({ length: required }, (_, i) => i < sequences);

    return (
        <div className={`player-card${isActive ? " active" : ""}`}>
            <div className="pc-row">
                <div className={`avatar${team ? ` ${team}` : ""}`}>
                    {getInitials(name)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="pc-name">
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
                        {isYou && <span className="you-tag">You</span>}
                    </div>
                    <div className="pc-meta">{team ?? "no team"}</div>
                </div>
            </div>
            <div className="score-row">
                {pips.map((filled, i) => (
                    <div key={i} className={`score-pip${filled && team ? ` filled ${team}` : ""}`} />
                ))}
                <span className="score-label">Seq · {sequences}/{required}</span>
            </div>
            {!isYou && handSize > 0 && (
                <div className="opp-hand">
                    {Array.from({ length: Math.min(handSize, 10) }).map((_, i) => (
                        <div key={i} className="mini-card-back" />
                    ))}
                </div>
            )}
        </div>
    );
}
