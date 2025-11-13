# MCP Notes Analyzer

An interactive "AI mirror" for your notes that analyzes and answers questions about your Markdown notes using LLM + MCP architecture.

## 🏗️ Project Structure

```
mcp-notes/
├── frontend/          # React + Vite + Tailwind
├── backend/           # Node.js + Express + MCP Host
└── PLAN.md            # Implementation plan
```

## 🚀 Quick Start

### Backend Setup

1. Navigate to backend directory:
```bash
cd backend
```

2. Install dependencies (already done):
```bash
npm install
```

3. Create `.env` file:
```bash
cp .env.example .env
# Edit .env and add your OPENAI_API_KEY
```

4. Start the backend server:
```bash
npm run dev
```

The backend will run on `http://localhost:3001`

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies (already done):
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The frontend will run on `http://localhost:5173` (default Vite port)

## 📦 Dependencies

### Backend
- `express` - Web server
- `@modelcontextprotocol/sdk` - MCP SDK
- `openai` - OpenAI API client
- `axios` - HTTP client
- `dotenv` - Environment variables
- `cors` - CORS middleware

### Frontend
- `react` - UI framework
- `vite` - Build tool
- `tailwindcss` - CSS framework
- `axios` - HTTP client
- `@tanstack/react-query` - Data fetching

## 📝 Next Steps

See `PLAN.md` for the complete implementation roadmap.

Phase 1 ✅ - Project Setup (completed)
Phase 2 - MCP Module "local-notes"
Phase 3 - LLM Integration
Phase 4 - Express API
Phase 5 - React UI
Phase 6 - Testing
Phase 7 - Optional Enhancements

