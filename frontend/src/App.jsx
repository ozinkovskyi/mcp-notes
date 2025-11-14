import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getNotes, queryLLM, healthCheck } from './api';
import NotesList from './components/NotesList';
import QueryBox from './components/QueryBox';
import ResponseView from './components/ResponseView';

function App() {
  const [selectedNote, setSelectedNote] = useState(null);
  const [queryResponse, setQueryResponse] = useState(null);
  const [isQuerying, setIsQuerying] = useState(false);
  const [queryError, setQueryError] = useState(null);

  // Health check
  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: healthCheck,
    refetchInterval: 30000, // Check every 30 seconds
  });

  // Fetch initial notes count (for header display)
  const { data: notesData, isLoading: notesLoading, error: notesError } = useQuery({
    queryKey: ['notes-count'],
    queryFn: () => getNotes(1, 0), // Just get count
    refetchInterval: 30000, // Refresh every 30 seconds
  });
  
  const totalCount = notesData?.totalCount || 0;
  const notesSource = notesData?.source || 'unknown';

  const handleQuery = async (question) => {
    setIsQuerying(true);
    setQueryError(null);
    setQueryResponse(null);

    try {
      const response = await queryLLM(question);
      setQueryResponse(response);
    } catch (error) {
      console.error('Query error:', error);
      setQueryError(error.response?.data?.error || error.response?.data?.message || error.message || 'Failed to process query');
    } finally {
      setIsQuerying(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">MCP Notes Analyzer</h1>
              <div className="flex items-center gap-3 mt-1">
                <p className="text-sm text-gray-500">AI-powered analysis of your notes</p>
                {!notesLoading && totalCount > 0 && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    {totalCount} {totalCount === 1 ? 'note' : 'notes'}
                  </span>
                )}
                {notesLoading && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                    Loading...
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${health ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <span className="text-xs text-gray-600">
                {health ? 'Connected' : 'Disconnected'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Notes List */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 sticky top-4">
              {notesLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div>
                </div>
              ) : notesError ? (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-800">Failed to load notes</p>
                  <p className="text-xs text-red-600 mt-1">{notesError.message}</p>
                </div>
              ) : (
                <NotesList
                  onNoteSelect={setSelectedNote}
                  selectedNote={selectedNote}
                  totalCount={totalCount}
                />
              )}
            </div>
          </div>

          {/* Right Column: Query and Response */}
          <div className="lg:col-span-2 space-y-6">
            {/* Query Box */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <QueryBox onQuery={handleQuery} isLoading={isQuerying} />
            </div>

            {/* Response View */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <ResponseView
                response={queryResponse}
                isLoading={isQuerying}
                error={queryError}
              />
            </div>

            {/* Selected Note Preview */}
            {selectedNote && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-gray-800">{selectedNote.name}</h2>
                  <button
                    onClick={() => setSelectedNote(null)}
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <div className="prose prose-sm max-w-none">
                  <pre className="whitespace-pre-wrap text-sm text-gray-700 bg-gray-50 p-4 rounded-lg border border-gray-200 overflow-x-auto">
                    {selectedNote.content}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
