import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { listMacOSNotes, getMacOSNoteContent, searchMacOSNotes, checkNotesAccess } from './mcp/modules/macos-notes.js';
import { listNotes as listLocalNotes, getNoteContent as getLocalNoteContent, searchNotes as searchLocalNotes } from './mcp/modules/local-notes.js';
import { askLLM, getLLMConfig } from './llm.js';

// Use macOS Notes by default, fallback to local notes if unavailable
const USE_MACOS_NOTES = process.env.USE_MACOS_NOTES === 'true'; // Default to false - use local notes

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

// List all notes with pagination support
app.get('/api/notes', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    
    let notes = [];
    let source = 'local';
    
    let totalCount = null;
    
    if (USE_MACOS_NOTES) {
      try {
        const hasAccess = await checkNotesAccess();
        if (hasAccess) {
          // Get total count first
          try {
            const { exec } = await import('child_process');
            const { promisify } = await import('util');
            const execAsync = promisify(exec);
            const { stdout } = await execAsync('osascript -e \'tell application "Notes" to count notes\'', { timeout: 5000 });
            totalCount = parseInt(stdout.trim()) || null;
          } catch (error) {
            // Ignore count error, continue with listing
          }
          
          // Fetch more notes than needed to support offset, then slice
          const fetchLimit = Math.min(offset + limit, 1000); // Max 1000 at a time
          const macosNotes = await listMacOSNotes(fetchLimit);
          
          // Apply offset and limit
          const paginatedNotes = macosNotes.slice(offset, offset + limit);
          
          notes = paginatedNotes.map(note => ({
            name: note.name,
            id: note.id,
            modified: note.modified,
            size: 0, // Size not available from AppleScript
            source: 'macos',
          }));
          source = 'macos';
        } else {
          throw new Error('macOS Notes database not accessible');
        }
      } catch (error) {
        console.error('Failed to access macOS Notes:', error.message);
        console.error('Error details:', error);
        // Fallback to local notes but log the issue
        console.warn('Falling back to local notes directory. To use macOS Notes:');
        console.warn('1. Grant Full Disk Access to Terminal/Node.js in System Settings > Privacy & Security');
        console.warn('2. Or ensure AppleScript has permission to access Notes app');
        const allLocalNotes = await listLocalNotes();
        notes = allLocalNotes.slice(offset, offset + limit);
        totalCount = allLocalNotes.length;
        source = 'local';
      }
    } else {
      const allLocalNotes = await listLocalNotes();
      notes = allLocalNotes.slice(offset, offset + limit);
      totalCount = allLocalNotes.length;
      source = 'local';
    }
    
    res.json({ 
      notes, 
      count: notes.length, 
      totalCount: totalCount || notes.length,
      source,
      limit,
      offset,
      hasMore: totalCount ? (offset + notes.length) < totalCount : false
    });
  } catch (error) {
    console.error('Error listing notes:', error);
    res.status(500).json({ error: 'Failed to list notes', message: error.message });
  }
});

// Get specific note content
app.get('/api/notes/:name', async (req, res) => {
  try {
    const { name } = req.params;
    let note;
    
    if (USE_MACOS_NOTES) {
      try {
        const hasAccess = await checkNotesAccess();
        if (hasAccess) {
          note = await getMacOSNoteContent(name);
          note.source = 'macos';
        } else {
          throw new Error('macOS Notes database not accessible');
        }
      } catch (error) {
        console.warn('Failed to access macOS Notes, falling back to local notes:', error.message);
        note = await getLocalNoteContent(name);
        note.source = 'local';
      }
    } else {
      note = await getLocalNoteContent(name);
      note.source = 'local';
    }
    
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
    
    let results = [];
    let source = 'local';
    
    if (USE_MACOS_NOTES) {
      try {
        const hasAccess = await checkNotesAccess();
        if (hasAccess) {
          const macosResults = await searchMacOSNotes(query);
          results = macosResults.map(result => ({
            name: result.name,
            id: result.id,
            matches: [{ line: 1, text: result.name }], // Simplified for macOS Notes
            matchCount: 1,
          }));
          source = 'macos';
        } else {
          throw new Error('macOS Notes database not accessible');
        }
      } catch (error) {
        console.warn('Failed to search macOS Notes, falling back to local notes:', error.message);
        results = await searchLocalNotes(query);
        source = 'local';
      }
    } else {
      results = await searchLocalNotes(query);
      source = 'local';
    }
    
    res.json({ query, results, count: results.length, source });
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

    const questionLower = question.trim().toLowerCase();
    
    // Detect search-like queries (e.g., "find notes about X", "show me notes with Y")
    const searchPatterns = [
      /find\s+(me\s+)?notes?\s+(about|with|containing|related\s+to)\s+(.+)/i,
      /show\s+(me\s+)?notes?\s+(about|with|containing|related\s+to)\s+(.+)/i,
      /search\s+(for\s+)?notes?\s+(about|with|containing|related\s+to)\s+(.+)/i,
      /notes?\s+(about|with|containing|related\s+to)\s+(.+)/i,
    ];
    
    let searchQuery = null;
    for (const pattern of searchPatterns) {
      const match = question.match(pattern);
      if (match) {
        searchQuery = match[match.length - 1].trim();
        break;
      }
    }

    let context = '';
    let notes = [];
    
    // If includeNotes is true or not specified, include notes as context
    if (includeNotes !== false) {
      if (searchQuery) {
        // Use search instead of loading all notes
        console.log(`Detected search query: "${searchQuery}"`);
        const MAX_SEARCH_RESULTS = 10; // Limit search results for small LLM models
        try {
          if (USE_MACOS_NOTES) {
            const hasAccess = await checkNotesAccess();
            if (hasAccess) {
              const searchResults = await searchMacOSNotes(searchQuery);
              notes = searchResults.slice(0, MAX_SEARCH_RESULTS); // Limit to top 10
              console.log(`Found ${searchResults.length} notes matching "${searchQuery}", using top ${notes.length} for LLM context`);
              if (notes.length === 0) {
                console.warn(`No notes found matching "${searchQuery}"`);
              }
            } else {
              throw new Error('macOS Notes database not accessible');
            }
          } else {
            const searchResults = await searchLocalNotes(searchQuery);
            notes = searchResults.slice(0, MAX_SEARCH_RESULTS);
            console.log(`Found ${searchResults.length} local notes matching "${searchQuery}"`);
          }
        } catch (error) {
          console.warn('Search failed, falling back to local search:', error.message);
          try {
            if (USE_MACOS_NOTES) {
              const searchResults = await searchLocalNotes(searchQuery);
              notes = searchResults.slice(0, MAX_SEARCH_RESULTS);
            }
          } catch (fallbackError) {
            console.error('Fallback search also failed:', fallbackError.message);
            notes = []; // Empty results
          }
        }
      } else {
        // Load all notes (but limit to reasonable number for performance)
        const MAX_NOTES_FOR_CONTEXT = 20; // Reduced for small models
        try {
          if (USE_MACOS_NOTES) {
            const hasAccess = await checkNotesAccess();
            if (hasAccess) {
              notes = await listMacOSNotes(MAX_NOTES_FOR_CONTEXT);
            } else {
              throw new Error('macOS Notes database not accessible');
            }
          } else {
            const allNotes = await listLocalNotes();
            notes = allNotes.slice(0, MAX_NOTES_FOR_CONTEXT);
          }
        } catch (error) {
          console.warn('Failed to access macOS Notes, falling back to local notes:', error.message);
          const allNotes = await listLocalNotes();
          notes = allNotes.slice(0, MAX_NOTES_FOR_CONTEXT);
        }
      }
      
      // Load note contents (limit concurrent requests and content size)
      const MAX_CONCURRENT = 3; // Reduced for small models to avoid timeouts
      const MAX_CONTENT_LENGTH = 3000; // Increased for better context
      const noteContents = [];
      
      if (notes.length === 0) {
        console.warn('No notes found for context');
        if (searchQuery) {
          context = `No notes found matching "${searchQuery}". Please try a different search term or check if any notes contain this keyword.`;
        } else {
          context = 'No notes available.';
        }
      } else {
        console.log(`Loading content for ${notes.length} notes for LLM analysis...`);
        let successCount = 0;
        let failCount = 0;
        
        for (let i = 0; i < notes.length; i += MAX_CONCURRENT) {
          const batch = notes.slice(i, i + MAX_CONCURRENT);
          const batchContents = await Promise.allSettled(
            batch.map(async (note) => {
              try {
                let content;
                // Check if it's a macOS note (has id property) or local note
                if (USE_MACOS_NOTES && note.id) {
                  content = await getMacOSNoteContent(note.id || note.name);
                } else {
                  content = await getLocalNoteContent(note.name);
                }
                // Truncate content if too long
                const truncatedContent = content.content && content.content.length > MAX_CONTENT_LENGTH
                  ? content.content.substring(0, MAX_CONTENT_LENGTH) + '... [truncated]'
                  : (content.content || '(Content not available)');
                return `--- ${content.name} ---\n${truncatedContent}`;
              } catch (error) {
                console.warn(`Failed to load note ${note.name || note.id}:`, error.message);
                throw error;
              }
            })
          );
          
          // Process results
          batchContents.forEach((result, idx) => {
            if (result.status === 'fulfilled') {
              noteContents.push(result.value);
              successCount++;
            } else {
              failCount++;
              const note = batch[idx];
              console.warn(`Skipping note ${note.name || note.id}: ${result.reason?.message || 'Unknown error'}`);
            }
          });
        }
        
        context = noteContents.filter(Boolean).join('\n\n');
        console.log(`Context prepared: ${context.length} characters from ${successCount} notes (${failCount} failed)`);
      }
    }

    const answer = await askLLM(question.trim(), context);

    res.json({
      question: question.trim(),
      answer,
      contextUsed: context.length > 0,
      noteCount: notes.length,
      searchQuery: searchQuery || null,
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

