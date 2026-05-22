import { Router } from 'express';
import { listMacOSNotes, checkNotesAccess } from '../mcp/modules/macos-notes.js';
import { listNotes as listLocalNotes } from '../mcp/modules/local-notes.js';

const USE_MACOS_NOTES = process.env.USE_MACOS_NOTES === 'true';
const router = Router();

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

// GET /api/notes/recent?limit=<n> — most recently modified notes,
// newest first. Symmetric to a list view ordered by mtime; useful
// for "what did I work on lately?" surfaces without paging the full
// /api/notes catalog. Optional limit in [1, 100], defaults to 10.
router.get('/', async (req, res) => {
  let limit = DEFAULT_LIMIT;
  if (req.query.limit !== undefined) {
    const parsed = parseInt(req.query.limit, 10);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_LIMIT) {
      return res.status(400).json({
        error: `limit must be an integer between 1 and ${MAX_LIMIT}`,
      });
    }
    limit = parsed;
  }

  try {
    let notes = [];
    let source = 'local';

    if (USE_MACOS_NOTES) {
      try {
        const hasAccess = await checkNotesAccess();
        if (hasAccess) {
          // Fetch a generous page from AppleScript, then trim to limit
          // after sorting. AppleScript ordering is not guaranteed
          // by modified-desc, so we sort here.
          const macosNotes = await listMacOSNotes(MAX_LIMIT);
          notes = macosNotes.map((n) => ({
            name: n.name,
            id: n.id,
            modified: n.modified,
            size: 0,
            source: 'macos',
          }));
          source = 'macos';
        } else {
          throw new Error('macOS Notes database not accessible');
        }
      } catch (error) {
        console.warn(
          'Failed to list macOS Notes for /recent, falling back to local notes:',
          error.message,
        );
        notes = await listLocalNotes();
        source = 'local';
      }
    } else {
      notes = await listLocalNotes();
    }

    // Newest first. Both sources expose `modified` as an ISO string;
    // string compare is fine for ISO 8601 (lexical == chronological).
    notes.sort((a, b) => (b.modified ?? '').localeCompare(a.modified ?? ''));
    const recent = notes.slice(0, limit);

    res.json({ notes: recent, count: recent.length, limit, source });
  } catch (error) {
    console.error('Error listing recent notes:', error);
    res.status(500).json({
      error: 'Failed to list recent notes',
      message: error.message,
    });
  }
});

export default router;
