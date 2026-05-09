"use client";

import { use, useEffect, useState } from "react";
import { doc, setDoc, onSnapshot, collection, updateDoc } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { signInAnonymously } from "firebase/auth";
import Lobby from "./components/Lobby";
import GameBoard from "./components/GameBoard";
import PlayerHand from "./components/PlayerHand";
import PlayerCard from "./components/PlayerCard";
import { BOARD_LAYOUT } from "@/lib/board";
import { TWO_EYED_JACKS, ONE_EYED_JACKS } from "@/lib/deck";
import { findNewSequences, getRequiredSequences, type TeamColor } from "@/lib/gameLogic";

/* ── Types ───────────────────────────────────────────────────── */
interface Player {
    uid: string;
    name: string;
    team: TeamColor | null;
    hand?: string[];
}

interface Room {
    code: string;
    status: string;
    createdBy: string;
    currentTurn: string;
    turnOrder: string[];
    deck: string[];
    chips: Record<number, TeamColor>;
    locked: number[];
    sequences: Record<string, number>;
    winner: string | null;
}

interface Move {
    who: string;
    actor: string;
    kind: "place" | "wild" | "remove";
    boardIdx: number;
    card: string;
    when: string;
}

/* ── Helpers ─────────────────────────────────────────────────── */
const SUIT_GLYPH: Record<string, string> = { S: "♠", H: "♥", D: "♦", C: "♣" };
const COL_LETTERS = ["A","B","C","D","E","F","G","H","I","J"];

function timestamp() {
    const d = new Date();
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2,"0")}`;
}
function cardLabel(card: string) {
    const suit = card.slice(-1);
    return `${card.slice(0,-1)}${SUIT_GLYPH[suit] ?? suit}`;
}
function coordOf(idx: number) {
    return `${COL_LETTERS[idx % 10]}${Math.floor(idx / 10) + 1}`;
}
function isRedCard(card: string) {
    const s = card.slice(-1);
    return s === "H" || s === "D";
}

/* ── Component ───────────────────────────────────────────────── */
export default function RoomPage({ params }: { params: Promise<{ code: string }> }) {
    const { code } = use(params);
    const [room, setRoom] = useState<Room | null>(null);
    const [players, setPlayers] = useState<Player[]>([]);
    const [myHand, setMyHand] = useState<string[]>([]);
    const [selectedCard, setSelectedCard] = useState<string | null>(null);
    const [chips, setChips] = useState<Record<number, TeamColor>>({});
    const [moves, setMoves] = useState<Move[]>([]);
    const [lastPlayedCard, setLastPlayedCard] = useState<string | null>(null);

    useEffect(() => {
        async function init() {
            await signInAnonymously(auth);
            const name = sessionStorage.getItem("playerName") || "Anonymous";

            let playerId = sessionStorage.getItem("playerId");
            if (!playerId) {
                playerId = crypto.randomUUID();
                sessionStorage.setItem("playerId", playerId);
            }

            await setDoc(doc(db, "rooms", code, "players", playerId), {
                uid: playerId,
                name,
                team: null,
            }, { merge: true });

            onSnapshot(doc(db, "rooms", code), (snap) => {
                const data = snap.data() as Room;
                setRoom(data);
                if (data?.chips) setChips(data.chips);
            });

            onSnapshot(collection(db, "rooms", code, "players"), (snap) => {
                setPlayers(snap.docs.map((d) => d.data() as Player));
            });

            if (playerId) {
                onSnapshot(doc(db, "rooms", code, "players", playerId), (snap) => {
                    const data = snap.data();
                    if (data?.hand) setMyHand(data.hand);
                });
            }
        }

        init();
    }, [code]);

    async function handleSquareClick(index: number) {
        const playerId = sessionStorage.getItem("playerId");
        if (!selectedCard || !playerId) return;
        if (room?.currentTurn !== playerId) return;

        const boardCard = BOARD_LAYOUT[index];
        if (boardCard === "FREE") return;

        const me = players.find((p) => p.uid === playerId);
        if (!me?.team) return;

        const isWild = TWO_EYED_JACKS.includes(selectedCard);
        const isRemoval = ONE_EYED_JACKS.includes(selectedCard);
        const lockedSet = new Set(room?.locked ?? []);

        if (isWild) {
            if (chips[index]) return;
        } else if (isRemoval) {
            if (!chips[index]) return;
            if (chips[index] === me.team) return;
            if (lockedSet.has(index)) return;
        } else {
            if (chips[index]) return;
            if (selectedCard !== boardCard) return;
        }

        const updatedHand = [...myHand];
        updatedHand.splice(updatedHand.indexOf(selectedCard), 1);
        const newDeck = [...(room?.deck ?? [])];
        const newCard = newDeck.splice(0, 1)[0];
        if (newCard) updatedHand.push(newCard);

        const turnOrder = room?.turnOrder ?? [];
        const nextTurn = turnOrder[(turnOrder.indexOf(playerId) + 1) % turnOrder.length];

        const moveKind: Move["kind"] = isWild ? "wild" : isRemoval ? "remove" : "place";
        const moveEntry: Move = {
            who: me.team,
            actor: me.name,
            kind: moveKind,
            boardIdx: index,
            card: selectedCard,
            when: timestamp(),
        };

        setLastPlayedCard(selectedCard);
        setMoves(prev => [...prev, moveEntry]);

        if (isRemoval) {
            const newChips = { ...chips };
            delete newChips[index];
            await updateDoc(doc(db, "rooms", code), {
                chips: newChips,
                deck: newDeck,
                currentTurn: nextTurn,
            });
            await updateDoc(doc(db, "rooms", code, "players", playerId), { hand: updatedHand });
            setSelectedCard(null);
            return;
        }

        const newChips = { ...chips, [index]: me.team };
        const newSeqs = findNewSequences(index, me.team, newChips, lockedSet);
        const newLockedArr = [...(room?.locked ?? [])];
        for (const seq of newSeqs) {
            for (const idx of seq) {
                if (!lockedSet.has(idx)) { newLockedArr.push(idx); lockedSet.add(idx); }
            }
        }

        const newSequenceCounts = { ...(room?.sequences ?? {}) };
        if (newSeqs.length > 0) {
            newSequenceCounts[me.team] = (newSequenceCounts[me.team] ?? 0) + newSeqs.length;
        }

        const activeTeams = [...new Set(players.map(p => p.team).filter(Boolean) as string[])];
        const required = getRequiredSequences(activeTeams.length);
        const winner = (newSequenceCounts[me.team] ?? 0) >= required ? me.team : null;

        await updateDoc(doc(db, "rooms", code), {
            chips: newChips,
            deck: newDeck,
            currentTurn: nextTurn,
            locked: newLockedArr,
            sequences: newSequenceCounts,
            ...(winner ? { status: "finished", winner } : {}),
        });
        await updateDoc(doc(db, "rooms", code, "players", playerId), { hand: updatedHand });
        setSelectedCard(null);
    }

    async function handlePlayAgain() {
        await updateDoc(doc(db, "rooms", code), {
            status: "lobby",
            chips: {}, locked: [], sequences: {}, winner: null,
            deck: [], currentTurn: "", turnOrder: [],
        });
    }

    /* ── Loading ───────────────────────────────────────────────── */
    if (!room) {
        return (
            <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--cream)", color: "var(--ink-mute)", fontSize: 14 }}>
                Loading…
            </div>
        );
    }

    const playerId = sessionStorage.getItem("playerId");
    const isCreator = room.createdBy === playerId;
    const isMyTurn = room.currentTurn === playerId;
    const myTeam = players.find(p => p.uid === playerId)?.team ?? null;

    /* ── Lobby ─────────────────────────────────────────────────── */
    if (room.status === "lobby") {
        return <Lobby code={code} players={players} isCreator={isCreator} creatorId={room.createdBy} />;
    }

    /* ── Finished ──────────────────────────────────────────────── */
    if (room.status === "finished") {
        const winColor = room.winner as TeamColor | null;
        const didIWin = !!myTeam && myTeam === room.winner;
        const finishedLockedSet = new Set(room.locked ?? []);

        return (
            <div style={{
                minHeight: "100vh",
                display: "grid",
                gridTemplateColumns: "400px 1fr",
                background: "var(--cream)",
            }}>
                {/* Left: result panel */}
                <div style={{
                    display: "flex", flexDirection: "column", justifyContent: "center",
                    padding: "60px 48px",
                    borderRight: "1px solid var(--line)",
                }}>
                    <div className="brand" style={{ marginBottom: 40 }}>
                        <span className="mark" />
                        <h1 className="serif" style={{ fontSize: 22, margin: 0 }}>Sequence <em>Online</em></h1>
                    </div>

                    <p className="serif" style={{ fontSize: 52, margin: "0 0 10px", lineHeight: 1, letterSpacing: "-0.02em" }}>
                        Game Over
                    </p>

                    <p style={{
                        fontSize: 30, fontWeight: 700, margin: "0 0 6px",
                        color: winColor ? `var(--${winColor})` : "var(--ink)",
                    }}>
                        {myTeam ? (didIWin ? "You Won!" : "You Lost.") : `${room.winner} team wins!`}
                    </p>

                    <p style={{ fontSize: 14, color: "var(--ink-mute)", margin: "0 0 40px", textTransform: "capitalize" }}>
                        {room.winner} team wins the game
                    </p>

                    {isCreator ? (
                        <button
                            className="btn primary"
                            onClick={handlePlayAgain}
                            style={{ alignSelf: "flex-start", height: 42, paddingInline: 24, fontSize: 14, borderRadius: 10 }}
                        >
                            Play Again
                        </button>
                    ) : (
                        <p style={{ color: "var(--ink-mute)", fontSize: 13 }}>
                            Waiting for host to start a new game…
                        </p>
                    )}
                </div>

                {/* Right: final board */}
                <div style={{ display: "grid", placeItems: "center", padding: "32px", overflow: "auto" }}>
                    <div>
                        <p style={{
                            fontSize: 11, fontWeight: 500, letterSpacing: ".1em", textTransform: "uppercase",
                            color: "var(--ink-mute)", textAlign: "center", marginBottom: 12,
                            fontFamily: "var(--font-geist-mono, monospace)",
                        }}>
                            Final Board
                        </p>
                        <GameBoard
                            squares={BOARD_LAYOUT.map((_, index) => ({
                                index,
                                card: BOARD_LAYOUT[index],
                                chip: chips[index] ?? null,
                                locked: finishedLockedSet.has(index),
                            }))}
                            selectedCard={null}
                            onSquareClick={() => {}}
                            highlightMode={null}
                            myTeam={myTeam}
                        />
                    </div>
                </div>
            </div>
        );
    }

    /* ── Playing ───────────────────────────────────────────────── */
    if (room.status === "playing") {
        const lockedSet = new Set(room.locked ?? []);
        const activeTeams = [...new Set(players.map(p => p.team).filter(Boolean) as string[])];
        const required = getRequiredSequences(activeTeams.length);

        const isWild = !!selectedCard && TWO_EYED_JACKS.includes(selectedCard);
        const isRemoval = !!selectedCard && ONE_EYED_JACKS.includes(selectedCard);
        const highlightMode: "wild" | "remove" | null =
            isMyTurn && isWild ? "wild" :
            isMyTurn && isRemoval ? "remove" : null;

        const statusEmText = () => {
            if (!isMyTurn) return "waiting for opponent…";
            if (!selectedCard) return "pick a card to play";
            if (isWild) return "pick any open cell";
            if (isRemoval) return "pick an opponent chip to remove";
            return "pick a matching cell";
        };

        const currentPlayer = players.find(p => p.uid === room.currentTurn);
        const turnTeam = currentPlayer?.team ?? null;

        // Sort: current player first
        const sortedPlayers = [...players].sort((a, b) =>
            a.uid === playerId ? -1 : b.uid === playerId ? 1 : 0
        );

        return (
            <div className="app">
                {/* ── Topbar ── */}
                <header className="topbar">
                    <div className="brand">
                        <span className="mark" />
                        <h1 className="serif">Sequence <em>Online</em></h1>
                    </div>
                    <div className="crumbs">
                        <span>Room</span>
                        <span className="sep" />
                        <strong>{code}</strong>
                    </div>
                    <span className="spacer" />
                    <span className="hint-tag">
                        {activeTeams.map((team, i) => (
                            <span key={team} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                {i > 0 && <span style={{ margin: "0 4px", color: "var(--line)" }}>·</span>}
                                <span className="legend-swatch" style={{ background: `var(--${team})` }} />
                                <span style={{ textTransform: "capitalize" }}>{team}</span>
                                &nbsp;{room.sequences?.[team] ?? 0}/{required}
                            </span>
                        ))}
                    </span>
                </header>

                {/* ── Stage ── */}
                <div className="stage">
                    {/* Left: player cards */}
                    <aside className="col left scroll-area">
                        {sortedPlayers.map(player => (
                            <PlayerCard
                                key={player.uid}
                                uid={player.uid}
                                name={player.name}
                                team={player.team}
                                isActive={room.currentTurn === player.uid}
                                isYou={player.uid === playerId}
                                sequences={room.sequences?.[player.team ?? ""] ?? 0}
                                required={required}
                                handSize={player.hand?.length ?? 0}
                            />
                        ))}

                        <div className="panel">
                            <div className="panel-h"><span>How to win</span></div>
                            <div className="panel-body" style={{ fontSize: 12.5, lineHeight: 1.5, color: "var(--ink-soft)" }}>
                                <p style={{ margin: "0 0 10px" }}>Form <strong>{required === 1 ? "one sequence" : "two sequences"}</strong> of 5 chips in a row — horizontal, vertical, or diagonal. Corners are wild.</p>
                                <div style={{ marginBottom: 6 }}>
                                    <span className="hint-tag" style={{ marginRight: 6, fontSize: 10 }}>J♦ J♣</span>
                                    Two-eyed — place anywhere.
                                </div>
                                <div>
                                    <span className="hint-tag" style={{ marginRight: 6, fontSize: 10 }}>J♥ J♠</span>
                                    One-eyed — remove a chip.
                                </div>
                            </div>
                        </div>
                    </aside>

                    {/* Middle: status + board + handbar */}
                    <main className="col middle">
                        <div className="status-banner">
                            <div className="turn-text serif">
                                {turnTeam && <span className={`turn-dot ${turnTeam}`} />}
                                <span>
                                    {isMyTurn ? "Your turn" : `${currentPlayer?.name ?? "Opponent"}'s turn`}
                                    {" — "}
                                    <em>{statusEmText()}</em>
                                </span>
                            </div>
                            <div className="status-right">
                                <span className="hint-tag">Deck · {room.deck?.length ?? 0}</span>
                            </div>
                        </div>

                        <GameBoard
                            squares={BOARD_LAYOUT.map((_, index) => ({
                                index,
                                card: BOARD_LAYOUT[index],
                                chip: chips[index] ?? null,
                                locked: lockedSet.has(index),
                            }))}
                            selectedCard={selectedCard}
                            onSquareClick={handleSquareClick}
                            highlightMode={highlightMode}
                            myTeam={myTeam}
                        />

                        <div className="handbar">
                            {/* Deck */}
                            <div className="deck-stack">
                                <div className="pile l3" />
                                <div className="pile l2" />
                                <div className="pile" />
                                <div className="deck-count">DECK · {room.deck?.length ?? 0}</div>
                            </div>

                            {/* Hand cards */}
                            <PlayerHand
                                hand={myHand}
                                selectedCard={selectedCard}
                                onCardSelect={setSelectedCard}
                                isMyTurn={isMyTurn}
                            />

                            {/* Discard pile */}
                            {lastPlayedCard ? (
                                <div className="discard-pile has-card">
                                    <div style={{ fontSize: 11, fontWeight: 600, color: isRedCard(lastPlayedCard) ? "var(--pip-red)" : "var(--pip-black)" }}>
                                        {cardLabel(lastPlayedCard)}
                                    </div>
                                    <div style={{ display: "grid", placeItems: "center", fontSize: 20, color: isRedCard(lastPlayedCard) ? "var(--pip-red)" : "var(--pip-black)" }}>
                                        {SUIT_GLYPH[lastPlayedCard.slice(-1)] ?? ""}
                                    </div>
                                    <div style={{ fontSize: 9, color: "var(--ink-mute)", textAlign: "right", letterSpacing: ".05em" }}>DISCARD</div>
                                </div>
                            ) : (
                                <div className="discard-pile">Discard</div>
                            )}
                        </div>
                    </main>

                    {/* Right: move log */}
                    <aside className="col right scroll-area">
                        <div className="panel">
                            <div className="panel-h">
                                <span>Move history</span>
                                <span style={{ color: "var(--ink-mute)" }}>{moves.length}</span>
                            </div>
                            <div className="panel-body scroll-area">
                                {moves.length === 0 && (
                                    <div style={{ color: "var(--ink-mute)", fontSize: 12, padding: "4px 0" }}>No moves yet.</div>
                                )}
                                {[...moves].reverse().map((m, i) => (
                                    <div key={i} className="log-row">
                                        <div className={`log-dot ${m.who}`} />
                                        <div className="log-text">
                                            <strong>{m.actor}</strong>{" "}
                                            {m.kind === "place" && <>played <span className={`card-tag${isRedCard(m.card) ? " red" : ""}`}>{cardLabel(m.card)}</span> at <span className="mono" style={{ fontSize: 10 }}>{coordOf(m.boardIdx)}</span></>}
                                            {m.kind === "wild"   && <>used wild <span className={`card-tag${isRedCard(m.card) ? " red" : ""}`}>{cardLabel(m.card)}</span> on <span className="mono" style={{ fontSize: 10 }}>{coordOf(m.boardIdx)}</span></>}
                                            {m.kind === "remove" && <>removed chip with <span className="card-tag">{cardLabel(m.card)}</span> at <span className="mono" style={{ fontSize: 10 }}>{coordOf(m.boardIdx)}</span></>}
                                        </div>
                                        <div className="log-when">{m.when}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </aside>
                </div>
            </div>
        );
    }

    return null;
}
