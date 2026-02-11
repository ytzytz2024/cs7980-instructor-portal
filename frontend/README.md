# Frontend

This directory contains all the frontend game files.

## Running the Game

### Option 1: Direct File Access
Open `index.html` directly in your web browser. Note that some features may be limited due to CORS restrictions when opening files directly.

### Option 2: Local Server (Recommended)
Use a local server to run the game:

**Python:**
```bash
cd frontend
python -m http.server 8000
```
Then open `http://localhost:8000` in your browser.

**Node.js (http-server):**
```bash
npm install -g http-server
cd frontend
http-server
```

**VS Code:**
Use the "Live Server" extension to serve the files.

## File Structure

- `index.html` - Login/start screen
- `storyScreen.html` - Story introduction screen
- `mainGame.html` - Main game interface
- `endScreen.html` - End game survey screen
- `main.js` - Main game logic
- `storyScript.js` - Story screen logic
- `endScreen.js` - End screen logic
- `styles.css` - Game styles
- `sql-wasm.js` / `sql-wasm.wasm` - SQL.js library for in-browser SQL
- `database/main.db` - SQLite database file
- `audio/` - Sound effects
- `images/` - Game images
- `UI/` - UI design files
