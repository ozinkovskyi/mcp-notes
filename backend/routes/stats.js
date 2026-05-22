import { Router } from 'express';
import { listMacOSNotes, checkNotesAccess } from '../mcp/modules/macos-notes.js';
import { listNotes as listLocalNotes } from '../mcp/modules/local-notes.js';

const USE_MACOS_NOTES = process.env.USE_MACOS_NOTES === 'true';
const router = Router();

// GET /api/notes/stats — lightweight aggregate metrics across the notes
// catalog. Single round trip, cheap to call from header chips and
// dashboard counters. Returns:
//   • total        — number of notes in the active source
//   • source       — which backend answered ("local" or "macos")
//   • lastModified — ISO timestamp of the most-recently-modified note,
//                    or null when the catalog is empty
//   • totalBytes   — sum of file sizes (local source only; null on
//                    macOS because the AppleScript / SQLite paths
//                    don't expose per-note size)
router.get('/', async (req, res) => {
  try {
    let notes = [];
    let source = 'local';

    if (USE_MACOS_NOTES) {
      try {
        const hasAccess = await checkNotesAccess();
        if (hasAccess) {
          // macOS path uses ORDER BY modified DESC LIMIT 2000 already,
          // so the first row is the freshest. 2000 is sufficient for
          // any "last modified" snapshot; total falls through to the
          // returned length unless the catalog is larger than the cap
          // (in which case we still report the visible total — Notes.app
          // users with >2000 notes are an edge case).
          notes = await listMacOSNotes();
          source = 'macos';
        } else {
          throw new Error('macOS Notes database not accessible');
        }
      } catch (error) {
        console.warn(
          'Failed to compute macOS notes stats, falling back to local:',
          error.message,
        );
        notes = await listLocalNotes();
        source = 'local';
      }
    } else {
      notes = await listLocalNotes();
    }

    const total = notes.length;
    // Newest-first sort so notes[0] is the freshest entry.
    notes.sort((a, b) => (b.modified ?? '').localeCompare(a.modified ?? ''));
    const lastModified = total > 0 ? notes[0].modified : null;
    // Size is only meaningful for the local source.
    const totalBytes =
      source === 'local'
        ? notes.reduce((sum, n) => sum + (n.size ?? 0), 0)
        : null;

    res.json({ total, source, lastModified, totalBytes });
  } catch (error) {
    console.error('Error computing notes stats:', error);
    res.status(500).json({
      error: 'Failed to compute notes stats',
      message: error.message,
    });
  }
});

export default router;
