# Backend

This directory contains the backend server code for the game.

## Setup

1. Copy the backend files from the other repo into this directory:
   - `index.js`
   - `package.json`
   - `package-lock.json`
   - `.gitignore` (or merge with root .gitignore)

2. Install dependencies:
   ```bash
   cd backend
   npm install
   ```

3. Create a `.env` file with your MongoDB connection string:
   - Copy `.env.example` to `.env`: `cp .env.example .env`
   - Open `.env` and set `MONGODB_PATH` to your Atlas connection string.
   - From Atlas: Database → Connect → Connect your application → Node.js → copy the URI.
   - Replace `<username>`, `<password>`, and optionally `<dbname>` in the URI.

4. Run the server:
   ```bash
   npm start
   # or
   node index.js
   ```

The server will run on port 3001 (or the port specified in your environment).
