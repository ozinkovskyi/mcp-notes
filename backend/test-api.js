import axios from 'axios';

const BASE_URL = 'http://localhost:3001';

const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

async function testEndpoint(name, method, url, data = null) {
  try {
    log(`\n🧪 Testing: ${name}`, 'blue');
    log(`   ${method} ${url}`, 'blue');
    
    const config = {
      method,
      url: `${BASE_URL}${url}`,
      headers: { 'Content-Type': 'application/json' },
    };
    
    if (data) {
      config.data = data;
    }
    
    const response = await axios(config);
    log(`   ✅ Success (${response.status})`, 'green');
    
    if (response.data) {
      const preview = JSON.stringify(response.data, null, 2).substring(0, 200);
      log(`   Response: ${preview}${response.data.length > 200 ? '...' : ''}`, 'reset');
    }
    
    return { success: true, response };
  } catch (error) {
    if (error.response) {
      log(`   ❌ Error (${error.response.status}): ${error.response.data?.error || error.response.data?.message || error.message}`, 'red');
      return { success: false, error: error.response.data };
    } else {
      log(`   ❌ Error: ${error.message}`, 'red');
      return { success: false, error: error.message };
    }
  }
}

async function runTests() {
  log('\n═══════════════════════════════════════', 'blue');
  log('   API Endpoint Test Suite', 'blue');
  log('═══════════════════════════════════════\n', 'blue');

  const results = [];

  // Test 1: Health check
  results.push(await testEndpoint('Health Check', 'GET', '/health'));

  // Test 2: Get LLM config
  results.push(await testEndpoint('LLM Configuration', 'GET', '/api/config'));

  // Test 3: List notes
  results.push(await testEndpoint('List Notes', 'GET', '/api/notes'));

  // Test 4: Get specific note
  results.push(await testEndpoint('Get Note Content', 'GET', '/api/notes/idea1.md'));

  // Test 5: Search notes
  results.push(await testEndpoint('Search Notes', 'GET', '/api/notes/search/productivity'));

  // Test 6: Query LLM (may fail without valid API key)
  const queryResult = await testEndpoint('Query LLM', 'POST', '/api/query', {
    question: 'What is this project about?',
  });
  results.push(queryResult);

  // Test 7: Error handling - non-existent note (should return 404)
  const error404Result = await testEndpoint('Error Handling (404)', 'GET', '/api/notes/nonexistent.md');
  // 404 is expected, so mark as success
  if (error404Result.error?.error?.includes('not found')) {
    error404Result.success = true;
    log('   ✅ Correctly returns 404 for non-existent note', 'green');
  }
  results.push(error404Result);

  // Test 8: Error handling - invalid query (should return 400)
  const error400Result = await testEndpoint('Error Handling (400)', 'POST', '/api/query', {
    question: '',
  });
  // 400 is expected, so mark as success
  if (error400Result.error?.error?.includes('required')) {
    error400Result.success = true;
    log('   ✅ Correctly returns 400 for invalid input', 'green');
  }
  results.push(error400Result);

  // Summary
  log('\n═══════════════════════════════════════', 'blue');
  log('   Test Summary', 'blue');
  log('═══════════════════════════════════════\n', 'blue');

  const passed = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;

  log(`✅ Passed: ${passed}`, 'green');
  log(`❌ Failed: ${failed}`, failed > 0 ? 'red' : 'green');

  // Check LLM configuration
  const configResult = results.find(r => r.response?.data?.provider);
  if (configResult && configResult.success) {
    const config = configResult.response.data;
    log('\n📋 LLM Configuration:', 'yellow');
    log(`   Provider: ${config.provider}`, 'yellow');
    log(`   OpenAI Configured: ${config.openaiConfigured ? '✅ Yes' : '❌ No'}`, config.openaiConfigured ? 'green' : 'red');
    
    if (!config.openaiConfigured && config.provider === 'openai') {
      log('\n⚠️  To test /api/query endpoint:', 'yellow');
      log('   1. Get OpenAI API key from: https://platform.openai.com/api-keys', 'yellow');
      log('   2. Update .env file: OPENAI_API_KEY=sk-...', 'yellow');
      log('   OR', 'yellow');
      log('   1. Install Ollama: https://ollama.ai', 'yellow');
      log('   2. Update .env file: LLM_PROVIDER=ollama', 'yellow');
    }
  }

  process.exit(failed > 0 ? 1 : 0);
}

// Run tests
runTests().catch(error => {
  log(`\n❌ Test suite failed: ${error.message}`, 'red');
  process.exit(1);
});

