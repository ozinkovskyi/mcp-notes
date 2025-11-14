#!/usr/bin/env node

/**
 * Test script to verify macOS Notes database access
 * Run this after granting Full Disk Access to Node.js
 */

import { checkNotesAccess, listMacOSNotes } from './mcp/modules/macos-notes.js';

console.log('🔍 Testing macOS Notes access...\n');

try {
  // Test 1: Check if database file is accessible
  console.log('Test 1: Checking database file access...');
  const hasAccess = await checkNotesAccess();
  
  if (hasAccess) {
    console.log('✅ Database file is accessible\n');
  } else {
    console.log('❌ Database file is NOT accessible');
    console.log('   → Grant Full Disk Access to Node.js in System Settings\n');
    process.exit(1);
  }

  // Test 2: Try to read notes via SQLite
  console.log('Test 2: Attempting to read notes via SQLite...');
  try {
    const notes = await listMacOSNotes(10);
    console.log(`✅ Successfully read ${notes.length} notes via SQLite`);
    console.log('\n📝 Sample notes:');
    notes.slice(0, 3).forEach((note, i) => {
      console.log(`   ${i + 1}. ${note.name} (modified: ${note.modified})`);
    });
    console.log('\n🎉 Full Disk Access is working correctly!');
    console.log('   Your backend can now use fast SQLite access.\n');
  } catch (error) {
    if (error.message.includes('authorization denied') || error.message.includes('unable to open database')) {
      console.log('❌ SQLite access denied');
      console.log('   → Grant Full Disk Access to Node.js in System Settings');
      console.log('   → Path: /Users/vozinkovskyi/.nvm/versions/node/v22.21.0/bin/node');
      console.log('   → Then restart your backend server\n');
    } else {
      console.log('⚠️  SQLite error:', error.message);
      console.log('   → Falling back to AppleScript (slower but works)\n');
    }
  }

} catch (error) {
  console.error('❌ Error:', error.message);
  process.exit(1);
}

