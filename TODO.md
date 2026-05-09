# TODO

## Game Over Screen
When a player/team wins, the final screen should show "Winner" or "Loser" (based on the current player's team), but also display the final state of the game board on the side so players can see how the game ended.

## Game Logic
Needs to be reviewed and fixed. Known issues to address:
- Turn enforcement, sequence detection edge cases, and win condition need thorough testing.
- **Bug: overlapping sequence counted as a new win.** If a player places a chip that completes a new 5-in-a-row by reusing chips already locked in a previous sequence, the game incorrectly awards another sequence. A new sequence should only be counted if it contains at least one chip that is not already part of a locked sequence (i.e. a fresh chip must anchor the new line). Fix in `lib/gameLogic.ts` `findNewSequences`.

## Testing Mode — REVERT BEFORE SHIPPING
`Lobby.tsx` `startGame()` currently deals every player a full hand of wild jacks (`Array(handSize).fill("JD")`) instead of real cards. The original line is commented out:
```ts
// const hand = remainingDeck.splice(0, handSize);
```
Uncomment that and remove the test line before going to production.
