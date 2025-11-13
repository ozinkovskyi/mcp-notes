import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { listNotes, getNoteContent, searchNotes } from './mcp/modules/local-notes.js';
import { askLLM, getLLMConfig } from './llm.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'MCP Notes Analyzer Backend is running' });
});

// Get LLM configuration
app.get('/api/config', (req, res) => {
  try {
    const config = getLLMConfig();
    res.json(config);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// List all notes
app.get('/api/notes', async (req, res) => {
  try {
    const notes = await listNotes();
    res.json({ notes, count: notes.length });
  } catch (error) {
    console.error('Error listing notes:', error);
    res.status(500).json({ error: 'Failed to list notes', message: error.message });
  }
});

// Get specific note content
app.get('/api/notes/:name', async (req, res) => {
  try {
    const { name } = req.params;
    const note = await getNoteContent(name);
    res.json(note);
  } catch (error) {
    console.error(`Error getting note ${req.params.name}:`, error);
    if (error.message.includes('not found')) {
      res.status(404).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Failed to get note', message: error.message });
    }
  }
});

// Search notes
app.get('/api/notes/search/:query', async (req, res) => {
  try {
    const { query } = req.params;
    if (!query || query.trim().length === 0) {
      return res.status(400).json({ error: 'Search query is required' });
    }
    const results = await searchNotes(query);
    res.json({ query, results, count: results.length });
  } catch (error) {
    console.error('Error searching notes:', error);
    res.status(500).json({ error: 'Failed to search notes', message: error.message });
  }
});

// Query LLM about notes
app.post('/api/query', async (req, res) => {
  try {
    const { question, includeNotes } = req.body;

    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      return res.status(400).json({ error: 'Question is required and must be a non-empty string' });
    }

    let context = '';
    
    // If includeNotes is true or not specified, include all notes as context
    if (includeNotes !== false) {
      const notes = await listNotes();
      const noteContents = await Promise.all(
        notes.map(async (note) => {
          try {
            const content = await getNoteContent(note.name);
            return `--- ${note.name} ---\n${content.content}`;
          } catch (error) {
            console.warn(`Failed to load note ${note.name}:`, error.message);
            return null;
          }
        })
      );
      context = noteContents.filter(Boolean).join('\n\n');
    }

    const answer = await askLLM(question.trim(), context);

    res.json({
      question: question.trim(),
      answer,
      contextUsed: context.length > 0,
      noteCount: includeNotes !== false ? (await listNotes()).length : 0,
    });
  } catch (error) {
    console.error('Error processing query:', error);
    res.status(500).json({ 
      error: 'Failed to process query', 
      message: error.message 
    });
  }
});

// Test endpoint (kept for backward compatibility)
app.get('/api/test', (req, res) => {
  res.json({ message: 'Backend API is working!' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

app.listen(PORT, () => {
  console.log(`🚀 Backend server running on http://localhost:${PORT}`);
  console.log(`📡 Health check: http://localhost:${PORT}/health`);
  console.log(`📝 API endpoints:`);
  console.log(`   GET  /api/notes - List all notes`);
  console.log(`   GET  /api/notes/:name - Get note content`);
  console.log(`   GET  /api/notes/search/:query - Search notes`);
  console.log(`   POST /api/query - Query LLM about notes`);
  console.log(`   GET  /api/config - Get LLM configuration`);
});

