"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { signInAnonymously } from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { nanoid } from "nanoid";

export default function Home() {
	const router = useRouter();
	const [name, setName] = useState("");
	const [joinCode, setJoinCode] = useState("");
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		signInAnonymously(auth);
	}, []);

	async function createRoom() {
		if (!name.trim()) return setError("Enter your name first");
		setLoading(true);

		let playerId = sessionStorage.getItem("playerId");
		if (!playerId) {
			playerId = crypto.randomUUID();
			sessionStorage.setItem("playerId", playerId);
		}

		const code = nanoid(6).toUpperCase().replace(/[^A-Z0-9]/g, "X");

		await setDoc(doc(db, "rooms", code), {
			code,
			status: "lobby",
			createdBy: playerId,
			currentTurn: null,
			winner: null,
			createdAt: Date.now(),
		});

		sessionStorage.setItem("playerName", name.trim());
		router.push(`/room/${code}`);
	}

	async function joinRoom() {
		if (!name.trim()) return setError("Enter your name first");
		if (!joinCode.trim()) return setError("Enter a room code");
		setLoading(true);

		const ref = doc(db, "rooms", joinCode.toUpperCase());
		const snap = await getDoc(ref);

		if (!snap.exists()) {
			setError("Room not found");
			setLoading(false);
			return;
		}

		sessionStorage.setItem("playerName", name.trim());
		router.push(`/room/${joinCode.toUpperCase()}`);
	}

	return (
		<div className="screen">
			<div className="screen-card">
				{/* Brand */}
				<div className="screen-brand">
					<span className="mark" />
					<h1 className="serif" style={{ fontSize: 28, margin: 0 }}>
						Sequence <em>Online</em>
					</h1>
				</div>
				<p className="screen-tagline">Two sequences to win. Play with friends.</p>

				{/* Name field */}
				<label className="field-label">Your name</label>
				<input
					className="field-input"
					placeholder="Enter your name"
					value={name}
					autoComplete="off"
					onChange={(e) => { setName(e.target.value); setError(""); }}
					onKeyDown={(e) => e.key === "Enter" && createRoom()}
				/>

				{error && <p className="error-msg">{error}</p>}

				{/* Create */}
				<div style={{ marginTop: 16 }}>
					<button
						onClick={createRoom}
						disabled={loading}
						className="btn primary"
						style={{ width: "100%", height: 42, fontSize: 14, justifyContent: "center", borderRadius: 10 }}
					>
						Create Room
					</button>
				</div>

				<div className="divider">or join</div>

				{/* Join */}
				<div style={{ display: "flex", gap: 8 }}>
					<input
						className="field-input"
						placeholder="Room code"
						value={joinCode}
						autoComplete="off"
						style={{ flex: 1, textTransform: "uppercase", letterSpacing: ".06em" }}
						onChange={(e) => { setJoinCode(e.target.value); setError(""); }}
						onKeyDown={(e) => e.key === "Enter" && joinRoom()}
					/>
					<button
						onClick={joinRoom}
						disabled={loading}
						className="btn primary"
						style={{ height: 42, paddingInline: 18, borderRadius: 10, flexShrink: 0 }}
					>
						Join
					</button>
				</div>
			</div>
		</div>
	);
}
