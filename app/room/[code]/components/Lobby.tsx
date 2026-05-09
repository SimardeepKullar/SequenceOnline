"use client";

import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { shuffledDeck, getHandSize } from "@/lib/deck";

interface Player {
    uid: string;
    name: string;
    team: "green" | "blue" | "red" | null;
}

interface LobbyProps {
    code: string;
    players: Player[];
    isCreator: boolean;
    creatorId: string;
}

function getInitials(name: string) {
    return name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
}

export default function Lobby({ code, players, isCreator, creatorId }: LobbyProps) {
    const [loading, setLoading] = useState(false);
    const [copied, setCopied] = useState(false);
    const uid = typeof window !== "undefined" ? sessionStorage.getItem("playerId") : null;
    const me = players.find((p) => p.uid === uid);
    const creator = players.find((p) => p.uid === creatorId);
    const roomTitle = creator ? `${creator.name.split(" ")[0]}'s Room` : "Game Lobby";

    async function pickTeam(team: "green" | "blue" | "red") {
        const playerId = sessionStorage.getItem("playerId");
        if (!playerId) return;
        await updateDoc(doc(db, "rooms", code, "players", playerId), { team });
    }

    async function startGame() {
        setLoading(true);
        const deck = shuffledDeck();
        const handSize = getHandSize(players.length);
        const remainingDeck = [...deck];

        for (const player of players) {
            // START OFF WITH ALL JACKS
            //const hand = remainingDeck.splice(0, handSize);
            const hand = Array(handSize).fill("JD"); // TEST: all wild jacks
            await updateDoc(doc(db, "rooms", code, "players", player.uid), { hand });
        }

        await updateDoc(doc(db, "rooms", code), {
            status: "playing",
            deck: remainingDeck,
            chips: {},
            locked: [],
            sequences: {},
            winner: null,
            currentTurn: players[0].uid,
            turnOrder: players.map((p) => p.uid),
        });
    }

    function copyCode() {
        navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    }

    const teams = {
        red:   players.filter((p) => p.team === "red"),
        blue:  players.filter((p) => p.team === "blue"),
        green: players.filter((p) => p.team === "green"),
    };

    const canStart = players.length >= 2;

    return (
        <div className="page">
            {/* Topbar */}
            <header className="topbar">
                <div className="brand">
                    <span className="mark" />
                    <h1 className="serif" style={{ fontSize: 22, margin: 0 }}>
                        Sequence <em>Online</em>
                    </h1>
                </div>
                <div className="crumbs">
                    <span>Lobby</span>
                    <span className="sep" />
                    <strong>{code}</strong>
                </div>
                <span style={{ flex: 1 }} />
                <span className="hint-tag">
                    {players.length} {players.length === 1 ? "player" : "players"} connected
                </span>
            </header>

            {/* Page body */}
            <div className="page-body">
                <div className="container">
                    {/* Room header */}
                    <div className="room-head">
                        <h2 className="serif">{roomTitle}</h2>
                        <div className="room-code">
                            <span className="lbl">Room code</span>
                            <span className="code">{code}</span>
                            <span className="copy" onClick={copyCode}>
                                {copied ? "Copied!" : "Copy"}
                            </span>
                        </div>
                    </div>

                    {/* Two-column layout */}
                    <div className="lobby">
                        {/* Left: teams + action bar */}
                        <div>
                            <div className="tables three">
                                {(["red", "blue", "green"] as const).map((team) => {
                                    const seated = teams[team];
                                    const iAmHere = me?.team === team;
                                    return (
                                        <div key={team} className={`team ${team}`}>
                                            <div className="team-head">
                                                <span className="name serif">
                                                    <span className={`chip-dot ${team}`} />
                                                    {team.charAt(0).toUpperCase() + team.slice(1)} Team
                                                </span>
                                                <span className="count">{seated.length} / 2</span>
                                            </div>

                                            {seated.map((p) => (
                                                <div
                                                    key={p.uid}
                                                    className={`seat filled${p.uid === uid ? " you" : ""}`}
                                                >
                                                    <div className={`ava ${team}`}>{getInitials(p.name)}</div>
                                                    <div className="who">
                                                        <div className="seat-name">
                                                            {p.name}
                                                            {p.uid === uid && <span className="youtag">YOU</span>}
                                                        </div>
                                                        {p.uid === creatorId && (
                                                            <div className="seat-meta">Host</div>
                                                        )}
                                                    </div>
                                                    {p.uid === creatorId && (
                                                        <span className="host-pill">Host</span>
                                                    )}
                                                </div>
                                            ))}

                                            {!iAmHere && (
                                                <div className="seat empty" onClick={() => pickTeam(team)}>
                                                    <div className="ava">+</div>
                                                    <div className="who">
                                                        <div className="seat-name">
                                                            Join {team} team
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Action bar */}
                            <div className="action-bar">
                                <div className="ready-summary">
                                    <strong>{players.length}</strong>{" "}
                                    {players.length === 1 ? "player" : "players"} in lobby
                                    {!canStart && (
                                        <span style={{ marginLeft: 8, color: "var(--ink-mute)" }}>
                                            — need at least 2 to start
                                        </span>
                                    )}
                                </div>
                                <div className="actions">
                                    {isCreator ? (
                                        <button
                                            onClick={startGame}
                                            disabled={loading || !canStart}
                                            className="btn lg gold"
                                        >
                                            {loading ? "Starting…" : "Start match →"}
                                        </button>
                                    ) : (
                                        <div
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: 10,
                                                fontSize: 13,
                                                color: "var(--ink-mute)",
                                            }}
                                        >
                                            <span
                                                style={{
                                                    width: 8,
                                                    height: 8,
                                                    borderRadius: "50%",
                                                    background: "var(--gold)",
                                                    display: "inline-block",
                                                    animation: "pulse 1.5s ease-in-out infinite",
                                                }}
                                            />
                                            Waiting for host to start…
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Right sidebar */}
                        <div className="lobby-side">
                            {/* Invite */}
                            <div className="set-card">
                                <div className="h">Invite friends</div>
                                <div className="body">
                                    <p
                                        style={{
                                            margin: "0 0 12px",
                                            fontSize: 13,
                                            color: "var(--ink-soft)",
                                            lineHeight: 1.5,
                                        }}
                                    >
                                        Share this code to invite players to the room.
                                    </p>
                                    <div className="room-code">
                                        <span className="lbl">Code</span>
                                        <span className="code">{code}</span>
                                        <span className="copy" onClick={copyCode}>
                                            {copied ? "Copied!" : "Copy"}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Connected players */}
                            <div className="set-card">
                                <div className="h">
                                    <span>Players</span>
                                    <span style={{ fontSize: 11, color: "var(--ink-mute)" }}>
                                        {players.length} connected
                                    </span>
                                </div>
                                <div className="body" style={{ padding: "8px 16px" }}>
                                    {players.map((p) => (
                                        <div key={p.uid} className="player-row">
                                            <div className={`pr-ava ${p.team ?? "no-team"}`}>
                                                {getInitials(p.name)}
                                            </div>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div className="pr-name">
                                                    {p.name}
                                                    {p.uid === uid && (
                                                        <span className="you-tag">YOU</span>
                                                    )}
                                                </div>
                                                <div className="pr-team">
                                                    {p.team ? `${p.team} team` : "No team"}
                                                </div>
                                            </div>
                                            {p.uid === creatorId && (
                                                <span className="pr-host">HOST</span>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
