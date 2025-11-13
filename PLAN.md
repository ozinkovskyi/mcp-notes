# MVP Plan: LLM + MCP → Notes Analyzer

## 🎯 Project Goal

Create an interactive "AI mirror" for notes that:
- Connects to a local `/Notes` folder (via MCP module)
- Passes content to an LLM model
- Returns answers: summaries, themes, thought patterns, idea evolution

## 🏗️ Architecture Overview

```
┌───────────────────────────────┐
│         React UI              │
│  Query input / View responses │
└──────────────┬────────────────┘
               │ REST / WebSocket
┌──────────────┴────────────────┐
│      Node.js Backend          │
│ ├─ Express API (/query, /notes)│
│ ├─ MCP Host (connects modules) │
│ └─ LLM Proxy (OpenAI/Ollama)  │
└──────────────┬────────────────┘
               │ JSON via MCP
┌──────────────┴──────────────────────────────┐
│      MCP Module "local-notes"               │
│  • listNotes() → file list                  │
│  • getNoteContent(path) → content           │
│  • searchNotes(query) → text search         │
└──────────────┬──────────────────────────────┘
               │
        Local folder /Notes/*.md
```

## 🛠️ Technology Stack

| Layer | Technologies |
|-------|-------------|
| Frontend | React + Vite + Tailwind + Axios |
| Backend | Node.js + Express + MCP SDK (npm) |
| LLM Integration | OpenAI API / Ollama (local) |
| Note Files | Markdown / TXT |
| Storage (optional) | SQLite or JSON cache |

## 📋 Implementation Plan

### Phase 1: Project Setup (0.5 day)

**Structure:**
- Create monorepo or 2 directories:
  - `/frontend` (React)
  - `/backend` (Node + MCP)

**Dependencies:**

Backend:
```bash
npm install express axios dotenv openai
npm install @modelcontextprotocol/sdk
```

Frontend:
```bash
npm create vite@latest
npm install axios react-query
npm install tailwindcss
```

### Phase 2: MCP Module "local-notes" (1 day)

**Goal:** Implement module that provides data from local `/Notes` folder as API.

**Structure:**
```
/backend/mcp/
  ├─ index.js
  ├─ modules/
  │   └─ local-notes.js
  └─ notes/
      ├─ idea1.md
      ├─ reflection.txt
```

**Key Functions:**
- `listNotes()` → returns array of note files
- `getNoteContent(filename)` → returns note content
- `searchNotes(query)` → text search across notes

**MCP Export:**
```javascript
export const modules = {
  'local-notes': {
    listNotes,
    getNoteContent,
    searchNotes,
  }
};
```

### Phase 3: LLM Integration (0.5 day)

**Implementation:**
- Simple adapter for OpenAI API
- Support for Ollama (local) as alternative
- Function: `askLLM(prompt, context)` → returns LLM response

**Example:**
```javascript
import OpenAI from "openai";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function askLLM(prompt, context = '') {
  const fullPrompt = context ? `Context:\n${context}\n\nQ: ${prompt}` : prompt;
  
  const res = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: fullPrompt }],
  });
  
  return res.choices[0].message.content;
}
```

### Phase 4: Express API (1 day)

**Endpoints:**
- `GET /notes` → list all notes
- `GET /notes/:name` → get specific note content
- `POST /query` → ask question about notes (uses LLM)

**Features:**
- CORS enabled
- JSON body parsing
- Error handling
- MCP module integration
- LLM proxy integration

**Example Structure:**
```javascript
import express from "express";
import cors from "cors";
import { listNotes, getNoteContent } from "./mcp/modules/local-notes.js";
import { askLLM } from "./llm.js";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/notes", async (req, res) => res.json(await listNotes()));
app.get("/notes/:name", async (req, res) => 
  res.json(await getNoteContent(req.params.name))
);

app.post("/query", async (req, res) => {
  const { question } = req.body;
  const notes = await listNotes();
  const allText = notes
    .map(n => getNoteContent(n.name).content)
    .join("\n\n");
  const answer = await askLLM(question, allText);
  res.json({ answer });
});

app.listen(3001, () => console.log("MCP host on 3001"));
```

### Phase 5: React UI (1 day)

**Structure:**
```
/frontend/src/
  ├─ components/
  │   ├─ NotesList.jsx
  │   ├─ QueryBox.jsx
  │   └─ ResponseView.jsx
  ├─ api/
  │   └─ index.js
  ├─ App.jsx
```

**Components:**
- **NotesList**: Display available notes
- **QueryBox**: Input field + submit button for questions
- **ResponseView**: Display LLM responses with formatting

**Features:**
- Tailwind CSS styling
- Loading states
- Error handling
- Responsive design

### Phase 6: Testing (0.5 day)

**Checklist:**
- ✅ Notes are readable via `/notes` endpoint
- ✅ Note content is returned correctly
- ✅ LLM responds appropriately to content-based questions
- ✅ Frontend displays data correctly
- ✅ Error handling works

### Phase 7: Optional Enhancements

**Future improvements:**
- Semantic search (embeddings)
- Authentication
- iCloud / Notion synchronization
- Temporal memory: "what we discussed yesterday"
- Note categorization
- Topic extraction
- Thought pattern visualization

## 🚀 Expected Result

A fully functional LLM + MCP MVP where:
- **Backend** acts as contextual brain
- **MCP module** serves as "eyes and ears" (notes access)
- **LLM** interprets meaning
- **React UI** provides the interface

## 📝 Notes

- Keep it simple for MVP
- Focus on core functionality first
- Use TypeScript if preferred (optional for MVP)
- Environment variables for API keys
- Clear separation of concerns


