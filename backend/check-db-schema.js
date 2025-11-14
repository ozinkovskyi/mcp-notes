#!/usr/bin/env node

/**
 * Check the actual schema of the Notes database
 */

import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NOTES_DB_PATH = path.join(process.env.HOME, 'Library/Group Containers/group.com.apple.notes/NoteStore.sqlite');

console.log('🔍 Checking Notes database schema...\n');
console.log('Database path:', NOTES_DB_PATH);

try {
  const db = new Database(NOTES_DB_PATH, { readonly: true });
  
  console.log('\n📊 Available tables:');
  const tables = db.prepare(`
    SELECT name FROM sqlite_master 
    WHERE type='table' 
    ORDER BY name
  `).all();
  
  tables.forEach(table => {
    console.log(`  - ${table.name}`);
  });
  
  // Check for notes-related tables
  const notesTables = tables.filter(t => 
    t.name.toLowerCase().includes('note') || 
    t.name.toLowerCase().includes('cloud') ||
    t.name.toLowerCase().includes('sync')
  );
  
  if (notesTables.length > 0) {
    console.log('\n📝 Notes-related tables:');
    notesTables.forEach(table => {
      console.log(`\n  Table: ${table.name}`);
      try {
        const columns = db.prepare(`PRAGMA table_info(${table.name})`).all();
        console.log('    Columns:');
        columns.forEach(col => {
          console.log(`      - ${col.name} (${col.type})`);
        });
        
        // Try to get a sample row
        const sample = db.prepare(`SELECT * FROM ${table.name} LIMIT 1`).get();
        if (sample) {
          console.log('    Sample row keys:', Object.keys(sample).join(', '));
        }
      } catch (e) {
        console.log(`    Error reading table: ${e.message}`);
      }
    });
  }
  
  db.close();
  console.log('\n✅ Schema check complete');
  
} catch (error) {
  console.error('❌ Error:', error.message);
  if (error.message.includes('authorization denied') || error.message.includes('unable to open')) {
    console.error('\n💡 Grant Full Disk Access to Node.js:');
    console.error('   System Settings → Privacy & Security → Full Disk Access');
    console.error('   Add: /Users/vozinkovskyi/.nvm/versions/node/v22.21.0/bin/node');
  }
  process.exit(1);
}

