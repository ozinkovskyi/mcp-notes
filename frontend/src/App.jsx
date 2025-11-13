import { useState, useEffect } from 'react';
import axios from 'axios';

const API_URL = 'http://localhost:3001';

function App() {
  const [backendStatus, setBackendStatus] = useState('checking...');
  const [testMessage, setTestMessage] = useState('');

  useEffect(() => {
    // Test backend connection
    axios.get(`${API_URL}/health`)
      .then(response => {
        setBackendStatus('✅ Connected');
      })
      .catch(error => {
        setBackendStatus('❌ Not connected');
        console.error('Backend connection error:', error);
      });
  }, []);

  const handleTest = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/test`);
      setTestMessage(response.data.message);
    } catch (error) {
      setTestMessage('Error: Could not connect to backend');
      console.error('Test error:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-lg p-8 max-w-md w-full">
        <h1 className="text-3xl font-bold text-gray-800 mb-6 text-center">
          MCP Notes Analyzer
        </h1>
        
        <div className="space-y-4">
          <div className="p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600 mb-1">Backend Status:</p>
            <p className="text-lg font-semibold">{backendStatus}</p>
          </div>

          <button
            onClick={handleTest}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
          >
            Test Backend API
          </button>

          {testMessage && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-800">{testMessage}</p>
            </div>
          )}

          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-sm text-gray-500 text-center">
              Phase 1: Project Setup ✅
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
