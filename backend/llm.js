import OpenAI from 'openai';
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

// Configuration
const LLM_PROVIDER = process.env.LLM_PROVIDER || 'openai'; // 'openai' or 'ollama'
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2';

// Initialize OpenAI client if API key is provided
let openaiClient = null;
if (OPENAI_API_KEY) {
  openaiClient = new OpenAI({
    apiKey: OPENAI_API_KEY,
  });
}

/**
 * Ask LLM a question with optional context
 * @param {string} prompt - The question or prompt
 * @param {string} context - Optional context (e.g., note contents)
 * @returns {Promise<string>} LLM response
 */
export async function askLLM(prompt, context = '') {
  try {
    // Build the full prompt with context
    const fullPrompt = context
      ? `Context:\n${context}\n\nQuestion: ${prompt}\n\nAnswer:`
      : prompt;

    if (LLM_PROVIDER === 'ollama') {
      return await askOllama(fullPrompt);
    } else {
      return await askOpenAI(fullPrompt);
    }
  } catch (error) {
    throw new Error(`LLM request failed: ${error.message}`);
  }
}

/**
 * Query OpenAI API
 * @param {string} prompt - The full prompt
 * @returns {Promise<string>} OpenAI response
 */
async function askOpenAI(prompt) {
  if (!openaiClient) {
    throw new Error(
      'OpenAI API key not configured. Set OPENAI_API_KEY environment variable or use Ollama (set LLM_PROVIDER=ollama).'
    );
  }

  try {
    const response = await openaiClient.chat.completions.create({
      model: OPENAI_MODEL,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 1000,
    });

    return response.choices[0].message.content.trim();
  } catch (error) {
    throw new Error(`OpenAI API error: ${error.message}`);
  }
}

/**
 * Query Ollama (local LLM)
 * @param {string} prompt - The full prompt
 * @returns {Promise<string>} Ollama response
 */
async function askOllama(prompt) {
  try {
    const response = await axios.post(
      `${OLLAMA_BASE_URL}/api/generate`,
      {
        model: OLLAMA_MODEL,
        prompt: prompt,
        stream: false,
      },
      {
        timeout: 60000, // 60 second timeout
      }
    );

    return response.data.response.trim();
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      throw new Error(
        `Cannot connect to Ollama at ${OLLAMA_BASE_URL}. Make sure Ollama is running.`
      );
    }
    throw new Error(`Ollama API error: ${error.message}`);
  }
}

/**
 * Get current LLM configuration
 * @returns {object} Configuration object
 */
export function getLLMConfig() {
  return {
    provider: LLM_PROVIDER,
    openaiModel: OPENAI_MODEL,
    ollamaBaseUrl: OLLAMA_BASE_URL,
    ollamaModel: OLLAMA_MODEL,
    openaiConfigured: !!OPENAI_API_KEY,
  };
}

