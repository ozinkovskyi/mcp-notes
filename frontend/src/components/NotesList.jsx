import { useState } from 'react';
import { getNote } from '../api';

export default function NotesList({ notes, onNoteSelect, selectedNote }) {
  const [loadingNote, setLoadingNote] = useState(null);

  const handleNoteClick = async (noteName) => {
    if (selectedNote?.name === noteName) {
      onNoteSelect(null);
      return;
    }

    setLoadingNote(noteName);
    try {
      const noteContent = await getNote(noteName);
      onNoteSelect(noteContent);
    } catch (error) {
      console.error('Error loading note:', error);
      alert(`Failed to load note: ${error.response?.data?.error || error.message}`);
    } finally {
      setLoadingNote(null);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  if (!notes || notes.length === 0) {
    return (
      <div className="p-6 text-center text-gray-500">
        <p>No notes found.</p>
        <p className="text-sm mt-2">Add notes to the /backend/notes/ directory</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <h2 className="text-lg font-semibold text-gray-800 mb-4">Notes ({notes.length})</h2>
      <div className="space-y-1">
        {notes.map((note) => {
          const isSelected = selectedNote?.name === note.name;
          const isLoading = loadingNote === note.name;

          return (
            <button
              key={note.name}
              onClick={() => handleNoteClick(note.name)}
              disabled={isLoading}
              className={`w-full text-left p-3 rounded-lg border transition-all ${
                isSelected
                  ? 'bg-blue-50 border-blue-300 shadow-sm'
                  : 'bg-white border-gray-200 hover:border-gray-300 hover:shadow-sm'
              } ${isLoading ? 'opacity-50 cursor-wait' : 'cursor-pointer'}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 truncate">{note.name}</p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                    <span>{formatSize(note.size)}</span>
                    <span>•</span>
                    <span>{formatDate(note.modified)}</span>
                  </div>
                </div>
                {isLoading && (
                  <div className="ml-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-600 border-t-transparent"></div>
                  </div>
                )}
                {isSelected && !isLoading && (
                  <div className="ml-2">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

