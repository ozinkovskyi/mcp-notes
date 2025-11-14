import { useState, useEffect, useRef, useCallback } from 'react';
import { getNote, getNotes } from '../api';

export default function NotesList({ onNoteSelect, selectedNote, totalCount: initialTotalCount }) {
  const [loadingNote, setLoadingNote] = useState(null);
  const [notes, setNotes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [totalCount, setTotalCount] = useState(initialTotalCount || 0);
  const [error, setError] = useState(null);
  const observerTarget = useRef(null);
  const scrollContainerRef = useRef(null);

  // Initial load
  useEffect(() => {
    loadNotes(0);
  }, []);

  const loadNotes = async (offset = 0) => {
    try {
      if (offset === 0) {
        setIsLoading(true);
        setError(null);
      } else {
        setIsLoadingMore(true);
      }

      const data = await getNotes(50, offset);
      
      if (offset === 0) {
        setNotes(data.notes);
      } else {
        setNotes(prev => [...prev, ...data.notes]);
      }
      
      setTotalCount(data.totalCount);
      setHasMore(data.hasMore);
    } catch (err) {
      console.error('Error loading notes:', err);
      setError(err.response?.data?.error || err.message || 'Failed to load notes');
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  // Intersection Observer for infinite scroll
  useEffect(() => {
    const element = observerTarget.current;
    const scrollContainer = scrollContainerRef.current;
    if (!element || !scrollContainer) return;

    const handleObserver = (entries) => {
      const [target] = entries;
      if (target.isIntersecting && hasMore && !isLoadingMore && !isLoading) {
        const nextOffset = notes.length;
        console.log('Loading more notes, offset:', nextOffset, 'current count:', notes.length);
        loadNotes(nextOffset);
      }
    };

    // Try with scroll container as root first
    let observer;
    try {
      const option = {
        threshold: 0.1,
        rootMargin: '100px',
        root: scrollContainer,
      };
      observer = new IntersectionObserver(handleObserver, option);
      observer.observe(element);
    } catch (error) {
      // Fallback to viewport root if container root fails
      console.warn('Using viewport root for IntersectionObserver:', error);
      const option = {
        threshold: 0.1,
        rootMargin: '100px',
        root: null,
      };
      observer = new IntersectionObserver(handleObserver, option);
      observer.observe(element);
    }

    // Also add scroll listener as fallback
    const handleScroll = () => {
      if (!hasMore || isLoadingMore || isLoading) return;
      
      const container = scrollContainer;
      const scrollTop = container.scrollTop;
      const scrollHeight = container.scrollHeight;
      const clientHeight = container.clientHeight;
      
      // Load more when within 200px of bottom
      if (scrollHeight - scrollTop - clientHeight < 200) {
        const nextOffset = notes.length;
        console.log('Scroll fallback: Loading more notes, offset:', nextOffset);
        loadNotes(nextOffset);
      }
    };

    scrollContainer.addEventListener('scroll', handleScroll);

    return () => {
      if (observer) observer.disconnect();
      scrollContainer.removeEventListener('scroll', handleScroll);
    };
  }, [hasMore, isLoadingMore, isLoading, notes.length]);

  const handleNoteClick = async (note) => {
    const noteIdentifier = note.id || note.name;
    
    // Check if this note is already selected
    let isCurrentlySelected = false;
    if (selectedNote) {
      if (note.id && selectedNote.id) {
        isCurrentlySelected = selectedNote.name === note.name && selectedNote.id === note.id;
      } else if (!note.id && !selectedNote.id) {
        isCurrentlySelected = selectedNote.name === note.name;
      }
    }
    
    if (isCurrentlySelected) {
      onNoteSelect(null);
      return;
    }

    setLoadingNote(noteIdentifier);
    try {
      // Try ID first (macOS Notes), then fall back to name
      const noteContent = await getNote(note.id || note.name);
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
        <p className="text-sm text-red-800">{error}</p>
      </div>
    );
  }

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
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-800">Notes</h2>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
          {totalCount > 0 ? totalCount : notes.length}
        </span>
      </div>
      
      <div ref={scrollContainerRef} className="space-y-1 max-h-[calc(100vh-300px)] overflow-y-auto">
        {notes.map((note) => {
          const noteIdentifier = note.id || note.name;
          // Selection check: match by name (required) and id (if both exist)
          let isSelected = false;
          if (selectedNote) {
            if (note.id && selectedNote.id) {
              // Both have IDs - must match both name and id
              isSelected = selectedNote.name === note.name && selectedNote.id === note.id;
            } else if (!note.id && !selectedNote.id) {
              // Neither has ID - match by name only (local notes)
              isSelected = selectedNote.name === note.name;
            }
            // If one has ID and other doesn't, they can't match
          }
          const isLoading = loadingNote === noteIdentifier;

          return (
            <button
              key={noteIdentifier}
              onClick={() => handleNoteClick(note)}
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
                    {note.size > 0 && (
                      <>
                        <span>{formatSize(note.size)}</span>
                        <span>•</span>
                      </>
                    )}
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
        
        {/* Loading indicator for lazy load */}
        {isLoadingMore && (
          <div className="flex items-center justify-center py-4">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-600 border-t-transparent"></div>
            <span className="ml-2 text-sm text-gray-500">Loading more notes...</span>
          </div>
        )}
        
        {/* Observer target for infinite scroll */}
        {hasMore && !isLoadingMore && (
          <div ref={observerTarget} className="h-20 w-full" style={{ minHeight: '80px' }}></div>
        )}
        
        {/* End of list indicator */}
        {!hasMore && notes.length > 0 && (
          <div className="text-center py-4 text-sm text-gray-500">
            All {totalCount} notes loaded
          </div>
        )}
      </div>
    </div>
  );
}
