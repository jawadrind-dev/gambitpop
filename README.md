# ♞ GambitPop

> **Play Fast. Attack Bold. Learn Brilliant Chess.**  
> A **100% free, open-source**, playful & toony Chess.com-inspired web academy for mastering speed chess, aggressive gambits, opening theory, immortal sacrifices, deep calculation, blindfold visualization, and full games against expressive cartoon bots.

🌐 **Live Demo:** [https://jawadrind-dev.github.io/gambitpop/](https://jawadrind-dev.github.io/gambitpop/)  
📜 **License:** [MIT](LICENSE) — zero ads, zero paywalls, zero logins required!

---

## ✨ Features

### 🌐 Database-Free Online Multiplayer (P2P WebRTC!)
- **Play friends directly browser-to-browser** with zero database, zero backend, and zero sign-up!
- Powered by **PeerJS WebRTC DataChannels** across the internet + instant **BroadcastChannel** detection for side-by-side browser tabs.
- Shareable 5-character room codes & invite links (`#/online?room=K7X2M`), synced speed-chess clocks, premoves, color choice, draw/resign/rematch, latency indicator, floating **emoji reactions**, and live chat.

### 🔊 Studio Web Audio Sound Packs & Viral Chess-Edit FX
- Dynamic **Web Audio API** synthesizer with master compression, velocity jitter, layered woody piece thocks, deep **808 sub-bass drops**, diamond shimmer chords on **`!!` Brilliant** moves, vinyl bass dips on blunders, urgent countdown ticks, and cinematic **Checkmate** impacts.
- Switch between **Edit**, **Wood**, and **Arcade Pop** sound packs + toggle **FX MAX / OFF** (shockwave rings, punch-in zooms, screen flashes, radial diamond bursts, and kinetic **`BRILLIANT!!` / `CHECKMATE!`** stamps!).

### 🎮 Full Games vs 7 Expressive Cartoon Bots + Speed Arena
- **7 Distinct Bot Personalities (450 → 2050):** Pip (Chick), Bramble (Early Queen Goblin), Barnaby (London Badger), Foxy (Gambit Trickster), Blaze (All-Out Attacking Dragon), Nova (Blitz Cyber-Ace), and Grandma Vera (Owl GM).
- **Speed Chess Time Controls:** `1+0`, `1+1`, `2+1`, `3+0`, `3+2`, `5+0`, `10+0`, and `Untimed` coaching mode — complete with **premoves**, low-clock alarm ticks, and **Pass & Play**.
- **Live Eval Bar, Hint Arrows & Coach:** Instant move classification badges (**`!!` Brilliant**, **`!` Great**, **`★` Best**, **`?!` Inaccuracy**, **`?` Mistake**, **`??` Blunder**, **`×` Miss**), reactive bot speech bubbles & mood faces, takebacks, right-drag arrows, and PGN copy/download.
- **Dual Chess Engines:** Instant zero-latency built-in TypeScript alpha-beta engine (`GambitBot` with tapered PeSTO eval, transposition table, quiescence, LMR, null-move & aggression personalities) **plus** optional single-threaded **Stockfish** WebAssembly engine — runs 100% client-side with zero backend or special COOP/COEP headers!

### 📚 Opening Lab & Killer Gambits (14 Curated Lines)
- Fried Liver Attack, King’s Gambit, Evans Gambit, Danish Gambit, Stafford Gambit, Vienna Gambit, Scotch Gambit, Smith-Morra Gambit, Sicilian Dragon (Yugoslav Attack), Traxler Counterattack, Scholar’s Mate Smasher, Englund Gambit Trap, London System, and Caro-Kann Tal Variation.
- Interactive **Study Mode** with tactical arrows & "WHY" commentary, **Drill Quiz Mode** (bot auto-plays responses & tracks mastery %), and one-click **"Practice vs Bot"**.

### ✨ Brilliant Ideas Cinema
- Step through 6 verified classics (*The Opera Game*, *The Immortal Game*, *The Evergreen Game*, *Game of the Century*, *Greek Gift Demolition*, and *Philidor’s Smothered Mate*).
- Auto-play slideshow, `!!` sparkle animations, **"Guess the !! Move" quiz mode**, and **"Play From Here"**.

### 🧠 Calculation & Tactics Lab
- **Rated Tactics & Motif Filters** (Sacrifice, Mate, Fork, Pin, Deflection, Trap, Smothered, Greek Gift, King Hunt).
- **2-Minute Puzzle Rush** (3 strikes clock mode!).
- **CCT Blind-Calc Trainer:** Sketch candidate arrows without moving pieces, type your forcing Checks → Captures → Threats line mentally, then verify!

### 👁️ Visualization & Blindfold Gym
- **Coordinates Rush:** 30s speed run (with optional Black view & hidden labels hard mode).
- **Square Color Flash:** Instant Light/Dark intuition builder.
- **Knight Route Planner:** Shortest L-jump pathfinding against par.
- **Phantom Blindfold Calc:** Visualize move sequences mentally across Normal / Ghost / Full Blindfold boards!

### 🎓 Interactive Academy (6 Tracks)
- Hands-on visual lessons for **Speed Chess**, **Aggressive Attacking**, **CCT Calculation**, **Opening Principles & Gambits**, **Visualization**, and **Checkmate Patterns**.

### 📊 Post-Game Review & PGN Studio
- Paste any PGN or review your recent bot games with **White/Black Accuracy %**, clickable **Eval Sparkline Graph**, move-by-move coaching badges, best-move arrows, and **Retry Mistakes** drill mode.

### 🎨 Toony Customization & Sound
- **6 Board Themes** (Classic Green, Sky Splash, Bubblegum, Lava Blitz, Cozy Wood, Midnight Mint), **3 Piece Styles** (Toony Neo, Candy Eyes, Wood Classic), **Dark & Daylight modes**, custom inline SVG pieces & avatars, confetti bursts, XP/levels/daily streak persistence in `localStorage`, and synthesized **Web Audio API** sound effects (zero external audio files).

---

## 🛠️ Tech Stack

- **React 19 + TypeScript + Vite**
- **Tailwind CSS v4**
- **chess.js** (full legal move generation & PGN/FEN parsing)
- **Custom TypeScript Alpha-Beta Engine** (Web Worker, PeSTO tapered eval, Zobrist TT, quiescence, PVS/LMR)
- **Stockfish.js** (single-threaded WebAssembly UCI engine bundled in `public/stockfish/`)
- **lucide-react** icons & **Web Audio API** synthesizer
- **GitHub Pages** automatic deployment via GitHub Actions

---

## 🚀 Run Locally

```bash
git clone https://github.com/jawadrind-dev/gambitpop.git
cd gambitpop
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

---

## 🤝 Contributing

Contributions are warmly welcome! Ideas: more curated openings & puzzles, Lichess/Chess.com PGN import helpers, sound packs, or mobile UX tweaks. Fork the repo, make your changes, verify `npm run build`, and open a Pull Request!

## 📄 Credits & License

- GambitPop app code is licensed under the **MIT License** — see [LICENSE](LICENSE).
- Bundled Stockfish engine (`public/stockfish/`) is provided by `stockfish.js` under GPLv3.
