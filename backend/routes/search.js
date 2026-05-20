import { Router } from 'express';
import { searchMacOSNotes, checkNotesAccess } from '../mcp/modules/macos-notes.js';
import { searchNotes as searchLocalNotes } from '../mcp/modules/local-notes.js';

const USE_MACOS_NOTES = process.env.USE_MACOS_NOTES === 'true';
const router = Router();

router.get('/:query', async (req, res) => {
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
          results = macosResults.map((result) => ({
            name: result.name,
            id: result.id,
            matches: [{ line: 1, text: result.name }],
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

export default router;
