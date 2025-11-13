import axios from 'axios';

const API_URL = 'http://localhost:3001';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Get all notes
 * @returns {Promise<Array>} List of notes
 */
export async function getNotes() {
  const response = await api.get('/api/notes');
  return response.data.notes || [];
}

/**
 * Get specific note content
 * @param {string} name - Note filename
 * @returns {Promise<Object>} Note content
 */
export async function getNote(name) {
  const response = await api.get(`/api/notes/${encodeURIComponent(name)}`);
  return response.data;
}

/**
 * Search notes
 * @param {string} query - Search query
 * @returns {Promise<Array>} Search results
 */
export async function searchNotes(query) {
  const response = await api.get(`/api/notes/search/${encodeURIComponent(query)}`);
  return response.data.results || [];
}

/**
 * Query LLM about notes
 * @param {string} question - Question to ask
 * @param {boolean} includeNotes - Whether to include notes as context (default: true)
 * @returns {Promise<Object>} LLM response
 */
export async function queryLLM(question, includeNotes = true) {
  const response = await api.post('/api/query', {
    question,
    includeNotes,
  });
  return response.data;
}

/**
 * Get LLM configuration
 * @returns {Promise<Object>} LLM configuration
 */
export async function getLLMConfig() {
  const response = await api.get('/api/config');
  return response.data;
}

/**
 * Health check
 * @returns {Promise<Object>} Health status
 */
export async function healthCheck() {
  const response = await api.get('/health');
  return response.data;
}

export default api;

