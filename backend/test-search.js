#!/usr/bin/env node

import { searchMacOSNotes } from './mcp/modules/macos-notes.js';

const query = 'bar';
console.log(`Testing search for: "${query}"\n`);

try {
  const results = await searchMacOSNotes(query);
  console.log(`✅ Found ${results.length} results:`);
  results.slice(0, 5).forEach((note, i) => {
    console.log(`  ${i + 1}. ${note.name} (ID: ${note.id})`);
  });
} catch (error) {
  console.error('❌ Search error:', error.message);
  console.error(error.stack);
}

