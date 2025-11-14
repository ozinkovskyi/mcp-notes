import * as localNotes from './modules/local-notes.js';
import * as macosNotes from './modules/macos-notes.js';

/**
 * MCP Modules export
 * Provides access to local notes and macOS Notes functionality
 */
export const modules = {
  'local-notes': {
    listNotes: localNotes.listNotes,
    getNoteContent: localNotes.getNoteContent,
    searchNotes: localNotes.searchNotes,
  },
  'macos-notes': {
    listNotes: macosNotes.listMacOSNotes,
    getNoteContent: macosNotes.getMacOSNoteContent,
    searchNotes: macosNotes.searchMacOSNotes,
    checkAccess: macosNotes.checkNotesAccess,
  },
};

/**
 * Get a specific module by name
 * @param {string} moduleName - Name of the module
 * @returns {object|null} Module object or null if not found
 */
export function getModule(moduleName) {
  return modules[moduleName] || null;
}

/**
 * List all available modules
 * @returns {Array<string>} Array of module names
 */
export function listModules() {
  return Object.keys(modules);
}

