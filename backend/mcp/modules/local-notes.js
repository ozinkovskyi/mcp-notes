import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Path to the notes directory (relative to backend root)
const NOTES_DIR = path.join(__dirname, '../../notes');

/**
 * List all note files in the /notes directory
 * @returns {Promise<Array<{name: string, path: string, size: number}>>}
 */
export async function listNotes() {
  try {
    const files = await fs.readdir(NOTES_DIR);
    const notes = [];

    for (const file of files) {
      const filePath = path.join(NOTES_DIR, file);
      const stats = await fs.stat(filePath);
      
      // Only include markdown and text files
      if (stats.isFile() && (file.endsWith('.md') || file.endsWith('.txt'))) {
        notes.push({
          name: file,
          path: filePath,
          size: stats.size,
          modified: stats.mtime.toISOString(),
        });
      }
    }

    return notes.sort((a, b) => b.modified.localeCompare(a.modified));
  } catch (error) {
    if (error.code === 'ENOENT') {
      // Notes directory doesn't exist, return empty array
      return [];
    }
    throw error;
  }
}

/**
 * Get the content of a specific note file
 * @param {string} filename - Name of the note file
 * @returns {Promise<{name: string, content: string, path: string}>}
 */
export async function getNoteContent(filename) {
  try {
    // Sanitize filename to prevent directory traversal
    const safeFilename = path.basename(filename);
    const filePath = path.join(NOTES_DIR, safeFilename);

    // Verify the file exists and is within the notes directory
    const realPath = await fs.realpath(filePath);
    const realNotesDir = await fs.realpath(NOTES_DIR);
    
    if (!realPath.startsWith(realNotesDir)) {
      throw new Error('Invalid file path');
    }

    const content = await fs.readFile(filePath, 'utf-8');
    
    return {
      name: safeFilename,
      content,
      path: filePath,
    };
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(`Note "${filename}" not found`);
    }
    throw error;
  }
}

/**
 * Search for text across all notes
 * @param {string} query - Search query
 * @returns {Promise<Array<{name: string, matches: Array<{line: number, text: string}>}>>}
 */
export async function searchNotes(query) {
  try {
    const notes = await listNotes();
    const results = [];
    const lowerQuery = query.toLowerCase();

    for (const note of notes) {
      const content = await getNoteContent(note.name);
      const lines = content.content.split('\n');
      const matches = [];

      lines.forEach((line, index) => {
        if (line.toLowerCase().includes(lowerQuery)) {
          matches.push({
            line: index + 1,
            text: line.trim(),
          });
        }
      });

      if (matches.length > 0) {
        results.push({
          name: note.name,
          matches,
          matchCount: matches.length,
        });
      }
    }

    return results;
  } catch (error) {
    throw error;
  }
}

