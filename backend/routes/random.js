import { Router } from 'express';
import { listMacOSNotes, checkNotesAccess } from '../mcp/modules/macos-notes.js';
import { listNotes as listLocalNotes } from '../mcp/modules/local-notes.js';

const USE_MACOS_NOTES = process.env.USE_MACOS_NOTES === 'true';
const router = Router();

// GET /api/notes/random — return a single uniformly-random note from
// the active catalog. Useful for "surprise me" surfaces and for
// smoke-testing that the catalog is readable without paging the full
// /api/notes list. Returns 404 when the catalog is empty.
router.get('/', async (req, res) => {
  try {
    let notes = [];
    let source = 'local';

    if (USE_MACOS_NOTES) {
      try {
        const hasAccess = await checkNotesAccess();
        if (hasAccess) {
          notes = await listMacOSNotes();
          source = 'macos';
        } else {
          throw new Error('macOS Notes database not accessible');
        }
      } catch (error) {
        console.warn(
          'Failed to list macOS Notes for /random, falling back to local notes:',
          error.message,
        );
        notes = await listLocalNotes();
        source = 'local';
      }
    } else {
      notes = await listLocalNotes();
    }

    if (notes.length === 0) {
      return res.status(404).json({ error: 'No notes available' });
    }

    const idx = Math.floor(Math.random() * notes.length);
    const note = notes[idx];

    res.json({ note, source, total: notes.length });
  } catch (error) {
    console.error('Error picking random note:', error);
    res.status(500).json({
      error: 'Failed to pick random note',
      message: error.message,
    });
  }
});

export default router;
