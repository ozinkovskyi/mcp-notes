import { exec } from 'child_process';
import { promisify } from 'util';
import Database from 'better-sqlite3';
import path from 'path';
import os from 'os';

const execAsync = promisify(exec);

// Path to macOS Notes database
const NOTES_DB_PATH = path.join(
  os.homedir(),
  'Library/Group Containers/group.com.apple.notes/NoteStore.sqlite'
);

/**
 * Check if macOS Notes database is accessible
 * @returns {Promise<boolean>}
 */
export async function checkNotesAccess() {
  try {
    const fs = await import('fs/promises');
    await fs.access(NOTES_DB_PATH);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * List all notes from macOS Notes app
 * Tries SQLite first (faster), falls back to AppleScript if SQLite fails
 * @param {number} limit - Maximum number of notes to return (default: 500)
 * @returns {Promise<Array<{name: string, id: string, modified: string}>>}
 */
export async function listMacOSNotes(limit = 500) {
  // Try SQLite first (much faster for large collections)
  try {
    const notes = await listMacOSNotesFromSQLite();
    return notes.slice(0, limit);
  } catch (sqliteError) {
    // SQLite requires Full Disk Access permission
    // Fallback to AppleScript which works without special permissions
    console.warn('SQLite access failed (needs Full Disk Access), using AppleScript:', sqliteError.message);
    try {
      // Limit AppleScript to smaller batches for performance
      const appleScriptLimit = Math.min(limit, 100);
      return await listMacOSNotesFromAppleScript(appleScriptLimit);
    } catch (error) {
      console.error('Error listing macOS Notes via AppleScript:', error.message);
      throw new Error(`Failed to access macOS Notes. To use faster SQLite access, grant Full Disk Access to Terminal/Node.js in System Settings > Privacy & Security. AppleScript error: ${error.message}`);
    }
  }
}

/**
 * List notes using AppleScript (slower but more reliable)
 * Uses a more efficient approach for large collections
 * @param {number} limit - Maximum number of notes to return (default: 500)
 * @returns {Promise<Array>}
 */
async function listMacOSNotesFromAppleScript(limit = 500) {
  // First, get the count quickly
  const countScript = 'tell application "Notes" to count notes';
  
  let totalCount = 0;
  try {
    const { stdout: countOutput } = await execAsync(`osascript -e '${countScript}'`, { timeout: 5000 });
    totalCount = parseInt(countOutput.trim()) || 0;
  } catch (error) {
    console.warn('Could not get note count:', error.message);
  }

  // Use a more efficient AppleScript that processes notes in reverse order
  // (newest first) and exits early
  const appleScript = `
    tell application "Notes"
      set noteList to {}
      set noteCount to 0
      set maxNotes to ${Math.min(limit, 100)}
      set allNotes to notes
      set noteTotal to count of allNotes
      
      -- Process notes in reverse (newest first) up to limit
      repeat with i from noteTotal to 1 by -1
        if noteCount >= maxNotes then exit repeat
        try
          set theNote to item i of allNotes
          set noteName to name of theNote
          set noteId to id of theNote
          set noteDate to modification date of theNote
          set end of noteList to {noteName, noteId, noteDate as string}
          set noteCount to noteCount + 1
        end try
      end repeat
      return noteList
    end tell
  `;

  try {
    // Increase timeout for large collections
    const timeoutMs = Math.min(60000, 5000 + (limit * 100)); // Max 60s
    const { stdout } = await execAsync(`osascript -e '${appleScript}'`, { timeout: timeoutMs });
    const lines = stdout.trim().split('\n').filter(line => line.trim());
    
    const notes = [];
    for (let i = 0; i < lines.length; i += 3) {
      if (lines[i] && lines[i + 1] && lines[i + 2]) {
        notes.push({
          name: lines[i].trim(),
          id: lines[i + 1].trim(),
          modified: lines[i + 2].trim(),
        });
      }
    }
    
    // Add total count info if we have it
    if (totalCount > 0 && notes.length < totalCount) {
      console.log(`Retrieved ${notes.length} of ${totalCount} total notes via AppleScript`);
    }
    
    return notes;
  } catch (error) {
    console.error('Error listing macOS Notes via AppleScript:', error.message);
    throw error;
  }
}

/**
 * Get note content from macOS Notes app using AppleScript
 * @param {string} noteId - Note ID (SQLite numeric ID or Core Data ID)
 * @returns {Promise<{name: string, content: string, id: string}>}
 */
export async function getMacOSNoteContent(noteId) {
  // Check if it's a Core Data ID (from AppleScript) or SQLite numeric ID
  const isCoreDataId = noteId.toString().startsWith('x-coredata://');
  
  if (isCoreDataId) {
    // Core Data ID - use AppleScript directly
    return await getMacOSNoteContentFromAppleScript(noteId);
  } else {
    // SQLite numeric ID - try SQLite first, then fallback to AppleScript by name
    try {
      const note = await getMacOSNoteContentFromSQLite(noteId);
      // If SQLite returned placeholder content, try AppleScript by name
      if (note.content && (
        note.content.includes('not available via SQLite') ||
        note.content.includes('Content format not supported') ||
        note.content.length < 10
      )) {
        console.log(`SQLite content incomplete for note "${note.name}", trying AppleScript by name`);
        return await getMacOSNoteContentFromAppleScriptByName(note.name);
      }
      return note;
    } catch (sqliteError) {
      console.warn('SQLite content retrieval failed, trying AppleScript by ID:', sqliteError.message);
      // Last resort: try AppleScript (will fail for SQLite IDs, but worth trying)
      try {
        return await getMacOSNoteContentFromAppleScript(noteId);
      } catch (appleScriptError) {
        throw new Error(`Failed to retrieve note "${noteId}": SQLite error - ${sqliteError.message}, AppleScript error - ${appleScriptError.message}`);
      }
    }
  }
}

/**
 * Get note content using AppleScript by note name (fallback for SQLite IDs)
 * @param {string} noteName - Note name
 * @returns {Promise<{name: string, content: string, id: string}>}
 */
async function getMacOSNoteContentFromAppleScriptByName(noteName) {
  // Use a safer approach - pass note name as a variable to avoid escaping issues
  // We'll use AppleScript's text item delimiters and comparison
  const appleScript = `
    tell application "Notes"
      set targetName to "${noteName.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"
      repeat with theNote in notes
        try
          set currentName to name of theNote
          if currentName is targetName then
            set noteName to name of theNote
            set noteBody to body of theNote
            set noteId to id of theNote
            return {noteName, noteBody, noteId}
          end if
        end try
      end repeat
      -- Try partial match if exact match fails
      repeat with theNote in notes
        try
          set currentName to name of theNote
          if currentName contains targetName then
            set noteName to name of theNote
            set noteBody to body of theNote
            set noteId to id of theNote
            return {noteName, noteBody, noteId}
          end if
        end try
      end repeat
      return {"", "Note not found", ""}
    end tell
  `;

  try {
    const timeoutMs = 10000;
    const { stdout } = await execAsync(`osascript -e '${appleScript}'`, { timeout: timeoutMs });
    const lines = stdout.trim().split('\n').filter(line => line.trim());
    
    if (lines.length >= 2 && !lines[1].includes('Note not found')) {
      return {
        name: lines[0].trim(),
        content: lines.length >= 3 ? lines.slice(1, -1).join('\n').trim() : lines.slice(1).join('\n').trim(),
        id: lines.length >= 3 ? lines[lines.length - 1].trim() : '',
      };
    }
    
    throw new Error(`Note "${noteName}" not found`);
  } catch (error) {
    console.error('Error getting macOS Note via AppleScript by name:', error);
    throw new Error(`Failed to retrieve note "${noteName}": ${error.message}`);
  }
}

/**
 * Get note content using AppleScript (more reliable for full content)
 * @param {string} noteId - Note ID
 * @returns {Promise<{name: string, content: string, id: string}>}
 */
async function getMacOSNoteContentFromAppleScript(noteId) {
  // Check if it's a Core Data ID (starts with x-coredata://) or SQLite numeric ID
  const isCoreDataId = noteId.toString().startsWith('x-coredata://');
  
  let appleScript;
  if (isCoreDataId) {
    // Use Core Data ID directly
    const escapedId = noteId.toString().replace(/"/g, '\\"');
    appleScript = `
      tell application "Notes"
        try
          set theNote to note id "${escapedId}"
          set noteName to name of theNote
          set noteBody to body of theNote
          return {noteName, noteBody}
        on error errMsg
          return {"", "Note not found: " & errMsg}
        end try
      end tell
    `;
  } else {
    // SQLite numeric ID - need to find note by iterating and matching Z_PK
    // This is slow but necessary for SQLite IDs
    // We'll need to get the note name first, then search by name
    // Actually, better approach: get note name from SQLite, then search by name in AppleScript
    throw new Error(`Cannot use AppleScript with SQLite numeric ID "${noteId}". Use SQLite method or provide Core Data ID.`);
  }

  try {
    const timeoutMs = 10000; // 10 second timeout
    const { stdout } = await execAsync(`osascript -e '${appleScript}'`, { timeout: timeoutMs });
    const lines = stdout.trim().split('\n').filter(line => line.trim());
    
    if (lines.length >= 2 && !lines[1].includes('Note not found')) {
      return {
        name: lines[0].trim(),
        content: lines.slice(1).join('\n').trim(),
        id: noteId,
      };
    }
    
    throw new Error(`Note "${noteId}" not found`);
  } catch (error) {
    console.error('Error getting macOS Note via AppleScript:', error);
    throw new Error(`Failed to retrieve note "${noteId}": ${error.message}`);
  }
}

/**
 * List notes from SQLite database (primary method - faster)
 * @returns {Promise<Array>}
 */
async function listMacOSNotesFromSQLite() {
  try {
    // Check if file exists and is readable first
    const fs = await import('fs/promises');
    try {
      await fs.access(NOTES_DB_PATH);
    } catch (accessError) {
      throw new Error(`Notes database not accessible: ${accessError.message}. Make sure Terminal/Node.js has Full Disk Access in System Settings.`);
    }
    
    const db = new Database(NOTES_DB_PATH, { readonly: true });
    
    // Query to get notes - try different table structures for different macOS versions
    let query = `
      SELECT 
        Z_PK as id,
        ZTITLE as title,
        ZMODIFICATIONDATE as modified
      FROM ZICCLOUDSYNCINGOBJECT
      WHERE ZTITLE IS NOT NULL
        AND ZMARKEDFORDELETION = 0
      ORDER BY ZMODIFICATIONDATE DESC
      LIMIT 2000
    `;
    
    let notes;
    try {
      notes = db.prepare(query).all();
    } catch (error) {
      // Try alternative table structure (older macOS versions)
      try {
        query = `
          SELECT 
            Z_PK as id,
            ZTITLE1 as title,
            ZMODIFICATIONDATE1 as modified
          FROM ZICCLOUDSYNCINGOBJECT
          WHERE ZTITLE1 IS NOT NULL
            AND ZMARKEDFORDELETION = 0
          ORDER BY ZMODIFICATIONDATE1 DESC
          LIMIT 2000
        `;
        notes = db.prepare(query).all();
      } catch (error2) {
        db.close();
        throw new Error(`SQLite query failed. Tried multiple table structures. Error: ${error.message}`);
      }
    }
    
    db.close();
    
    // Convert macOS timestamp (seconds since 2001-01-01) to ISO string
    const macEpoch = new Date('2001-01-01').getTime() / 1000;
    
    return notes.map(note => ({
      name: note.title || 'Untitled',
      id: note.id.toString(),
      modified: note.modified 
        ? new Date((note.modified + macEpoch) * 1000).toISOString()
        : new Date().toISOString(),
    }));
  } catch (error) {
    console.error('Error reading Notes from SQLite:', error);
    throw error; // Re-throw to let caller handle
  }
}

/**
 * Get note content from SQLite database (fallback method)
 * @param {string} noteId - Note ID
 * @returns {Promise<{name: string, content: string, id: string}>}
 */
async function getMacOSNoteContentFromSQLite(noteId) {
  try {
    const fs = await import('fs/promises');
    try {
      await fs.access(NOTES_DB_PATH);
    } catch (accessError) {
      throw new Error(`Notes database not accessible: ${accessError.message}`);
    }
    
    const db = new Database(NOTES_DB_PATH, { readonly: true });
    const noteIdInt = parseInt(noteId);
    
    if (isNaN(noteIdInt)) {
      db.close();
      throw new Error(`Invalid note ID: "${noteId}"`);
    }
    
    // First, get the note title from ZICCLOUDSYNCINGOBJECT
    let titleQuery = `
      SELECT 
        Z_PK as id,
        ZTITLE as title
      FROM ZICCLOUDSYNCINGOBJECT
      WHERE Z_PK = ?
    `;
    
    let note = db.prepare(titleQuery).get(noteIdInt);
    
    // Try alternative column name if first query fails
    if (!note) {
      titleQuery = `
        SELECT 
          Z_PK as id,
          ZTITLE1 as title
        FROM ZICCLOUDSYNCINGOBJECT
        WHERE Z_PK = ?
      `;
      note = db.prepare(titleQuery).get(noteIdInt);
    }
    
    if (!note) {
      db.close();
      throw new Error(`Note "${noteId}" not found`);
    }
    
    // Get note content from ZICNOTEDATA table
    let contentQuery = `
      SELECT ZDATA as data
      FROM ZICNOTEDATA
      WHERE ZNOTE = ?
      LIMIT 1
    `;
    
    const noteData = db.prepare(contentQuery).get(noteIdInt);
    db.close();
    
    // Extract text from data blob
    let content = '';
    if (noteData && noteData.data) {
      try {
        // The data is stored as a binary blob, try to extract readable text
        const buffer = Buffer.from(noteData.data);
        // Try to find readable text in the buffer
        // Notes data format can vary, so we'll try multiple approaches
        const text = buffer.toString('utf8');
        // Remove null bytes and control characters, keep printable text
        content = text.replace(/\0/g, '').replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '').trim();
        
        // If content is still empty or too short, try as base64 or other encoding
        if (content.length < 10) {
          // Try extracting from RTF or HTML-like structures
          const rtfMatch = buffer.toString('latin1').match(/\\par\s+(.+?)(?:\\par|$)/g);
          if (rtfMatch) {
            content = rtfMatch.map(m => m.replace(/\\par\s*/, '').trim()).join('\n');
          }
        }
      } catch (parseError) {
        console.warn('Error parsing note data:', parseError.message);
        content = '(Content format not supported - use AppleScript to retrieve)';
      }
    }
    
    // If we couldn't extract content from SQLite, return a message
    if (!content || content.length < 5) {
      content = '(Note content not available via SQLite - content may be encrypted or in unsupported format)';
    }
    
    return {
      name: note.title || 'Untitled',
      content: content,
      id: note.id.toString(),
    };
  } catch (error) {
    console.error('Error reading note from SQLite:', error);
    throw error;
  }
}

/**
 * Search notes using SQLite (fast method)
 * @param {string} query - Search query
 * @returns {Promise<Array>}
 */
export async function searchMacOSNotes(query) {
  try {
    // Try SQLite first (fast)
    return await searchMacOSNotesFromSQLite(query);
  } catch (sqliteError) {
    console.warn('SQLite search failed, falling back to AppleScript:', sqliteError.message);
    // Fallback to AppleScript
    return await searchMacOSNotesFromAppleScript(query);
  }
}

/**
 * Search notes from SQLite database (primary method - faster)
 * @param {string} query - Search query
 * @returns {Promise<Array>}
 */
async function searchMacOSNotesFromSQLite(query) {
  try {
    const fs = await import('fs/promises');
    try {
      await fs.access(NOTES_DB_PATH);
    } catch (accessError) {
      throw new Error(`Notes database not accessible: ${accessError.message}`);
    }
    
    const db = new Database(NOTES_DB_PATH, { readonly: true });
    
    // Search in title and summary fields
    const searchTerm = `%${query}%`;
    let searchQuery = `
      SELECT 
        Z_PK as id,
        ZTITLE as title,
        ZMODIFICATIONDATE as modified,
        ZSUMMARY as summary
      FROM ZICCLOUDSYNCINGOBJECT
      WHERE (ZTITLE LIKE ? OR ZSUMMARY LIKE ? OR ZADDITIONALINDEXABLETEXT LIKE ?)
        AND ZMARKEDFORDELETION = 0
      ORDER BY ZMODIFICATIONDATE DESC
      LIMIT 100
    `;
    
    let results;
    try {
      results = db.prepare(searchQuery).all(searchTerm, searchTerm, searchTerm);
    } catch (error) {
      // Try alternative column names
      try {
        searchQuery = `
          SELECT 
            Z_PK as id,
            ZTITLE1 as title,
            ZMODIFICATIONDATE1 as modified,
            ZSUMMARY as summary
          FROM ZICCLOUDSYNCINGOBJECT
          WHERE (ZTITLE1 LIKE ? OR ZSUMMARY LIKE ? OR ZADDITIONALINDEXABLETEXT LIKE ?)
            AND ZMARKEDFORDELETION = 0
          ORDER BY ZMODIFICATIONDATE1 DESC
          LIMIT 100
        `;
        results = db.prepare(searchQuery).all(searchTerm, searchTerm, searchTerm);
      } catch (error2) {
        db.close();
        throw new Error(`SQLite search failed: ${error.message}`);
      }
    }
    
    db.close();
    
    const macEpoch = new Date('2001-01-01').getTime() / 1000;
    
    return results.map(note => ({
      name: note.title || 'Untitled',
      id: note.id.toString(),
      modified: note.modified 
        ? new Date((note.modified + macEpoch) * 1000).toISOString()
        : new Date().toISOString(),
    }));
  } catch (error) {
    console.error('Error searching Notes from SQLite:', error);
    throw error;
  }
}

/**
 * Search notes using AppleScript (fallback method - slower)
 * @param {string} query - Search query
 * @returns {Promise<Array>}
 */
async function searchMacOSNotesFromAppleScript(query) {
  // Escape special characters for AppleScript
  const escapedQuery = query.replace(/"/g, '\\"').replace(/\\/g, '\\\\');
  
  const appleScript = `
    tell application "Notes"
      set results to {}
      set noteCount to 0
      set maxNotes to 100
      set allNotes to notes
      
      repeat with theNote in allNotes
        if noteCount >= maxNotes then exit repeat
        try
          set noteName to name of theNote
          set noteBody to body of theNote
          if noteName contains "${escapedQuery}" or noteBody contains "${escapedQuery}" then
            set end of results to {name of theNote, id of theNote}
            set noteCount to noteCount + 1
          end if
        end try
      end repeat
      return results
    end tell
  `;

  try {
    const timeoutMs = 30000; // 30 second timeout
    const { stdout } = await execAsync(`osascript -e '${appleScript}'`, { timeout: timeoutMs });
    const lines = stdout.trim().split('\n').filter(line => line.trim());
    
    const results = [];
    for (let i = 0; i < lines.length; i += 2) {
      if (lines[i] && lines[i + 1]) {
        results.push({
          name: lines[i].trim(),
          id: lines[i + 1].trim(),
        });
      }
    }
    
    return results;
  } catch (error) {
    console.error('Error searching macOS Notes via AppleScript:', error);
    throw new Error(`Failed to search notes: ${error.message}`);
  }
}

