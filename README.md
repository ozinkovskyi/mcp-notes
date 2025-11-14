# MCP Notes Analyzer

An AI-powered notes analyzer that connects to your local notes or macOS Notes, analyzes them using LLM (Ollama or OpenAI), and answers questions about your content.

## ✨ Features

- 📝 **Multiple Note Sources**: Support for local notes (`backend/notes/`) and macOS Notes
- 🔍 **Smart Search**: Search notes by keywords with SQLite or AppleScript
- 🤖 **LLM Integration**: Works with Ollama (local) or OpenAI API
- 📊 **Lazy Loading**: Efficient infinite scroll for large note collections
- 🔒 **Privacy-First**: Use local Ollama for 100% private analysis
- 🎨 **Modern UI**: Clean React interface with Tailwind CSS

## 🏗️ Project Structure

```
mcp-notes/
├── frontend/          # React + Vite + Tailwind CSS
│   ├── src/
│   │   ├── components/  # React components
│   │   ├── api/         # API client
│   │   └── App.jsx      # Main app component
│   └── package.json
├── backend/           # Node.js + Express + MCP
│   ├── mcp/
│   │   └── modules/     # MCP modules (local-notes, macos-notes)
│   ├── notes/          # Local notes directory
│   ├── server.js       # Express API server
│   ├── llm.js          # LLM integration (Ollama/OpenAI)
│   └── package.json
├── SECURITY.md         # Security & privacy guide
└── README.md
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm
- For macOS Notes: Full Disk Access permission (optional)
- For Ollama: [Install Ollama](https://ollama.ai) and run locally (optional)

### Backend Setup

1. Navigate to backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Configure environment variables:
```bash
# Create .env file
cat > .env << EOF
# LLM Provider Configuration
# Options: 'openai' or 'ollama'
LLM_PROVIDER=ollama

# OpenAI Configuration (if using OpenAI)
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4o-mini

# Ollama Configuration (if using local LLM)
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=phi3:mini

# Server Configuration
PORT=3001

# Notes Source (optional)
# Set to 'true' to use macOS Notes, 'false' for local notes
USE_MACOS_NOTES=false
EOF
```

4. Start the backend server:
```bash
npm start
```

The backend will run on `http://localhost:3001`

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The frontend will run on `http://localhost:5173`

## 📖 Usage

### Adding Notes

**Local Notes**: Add `.md` or `.txt` files to `backend/notes/` directory

**macOS Notes**: Grant Full Disk Access to Node.js/Terminal in System Settings → Privacy & Security

### Querying Notes

1. Open `http://localhost:5173` in your browser
2. Browse your notes in the left sidebar
3. Ask questions like:
   - "What are the main themes in my notes?"
   - "Find me notes about [keyword]"
   - "Summarize my recent notes"

### LLM Providers

**Ollama (Recommended for Privacy)**:
- 100% local processing
- No data sent to external servers
- Works offline
- Set `LLM_PROVIDER=ollama` in `.env`

**OpenAI**:
- More powerful models
- Requires API key
- Data sent to OpenAI servers
- Set `LLM_PROVIDER=openai` and add `OPENAI_API_KEY` in `.env`

See [SECURITY.md](./SECURITY.md) for privacy considerations.

## 📦 Dependencies

### Backend
- `express` - Web server
- `better-sqlite3` - SQLite database access
- `openai` - OpenAI API client
- `axios` - HTTP client
- `dotenv` - Environment variables
- `cors` - CORS middleware

### Frontend
- `react` - UI framework
- `vite` - Build tool
- `tailwindcss` - CSS framework
- `axios` - HTTP client
- `@tanstack/react-query` - Data fetching & caching

## 🔧 API Endpoints

- `GET /health` - Health check
- `GET /api/notes` - List notes (with pagination)
- `GET /api/notes/:name` - Get note content
- `GET /api/notes/search/:query` - Search notes
- `POST /api/query` - Query LLM about notes
- `GET /api/config` - Get LLM configuration

## 🔒 Security & Privacy

See [SECURITY.md](./SECURITY.md) for detailed information about:
- Data privacy comparison (Ollama vs OpenAI)
- Security best practices
- macOS Notes access permissions
- API data handling

## 🛠️ Development

### Running Tests

```bash
# Test backend API
cd backend
node test-api.js

# Test notes access
node test-notes-access.js

# Test search
node test-search.js
```

### Project Status

✅ **Completed Features**:
- Local notes support
- macOS Notes integration (SQLite + AppleScript)
- LLM integration (Ollama & OpenAI)
- Search functionality
- Lazy loading / infinite scroll
- Error handling & fallbacks
- Security documentation

## 📝 License

See [LICENSE](./LICENSE) file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## 🙏 Acknowledgments

- Built with [MCP (Model Context Protocol)](https://modelcontextprotocol.io)
- Uses [Ollama](https://ollama.ai) for local LLM
- UI built with [Tailwind CSS](https://tailwindcss.com)
