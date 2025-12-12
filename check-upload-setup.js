// Quick diagnostic script to check upload setup
// Run: node check-upload-setup.js

const fs = require('fs');
const path = require('path');

console.log('🔍 Checking Upload Setup...\n');

// Check .env.local
const envPath = path.join(process.cwd(), '.env.local');
let envVars = {};

if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const match = line.match(/^([^=]+)=(.*)$/);
    if (match) {
      envVars[match[1].trim()] = match[2].trim();
    }
  });
  console.log('✅ .env.local file exists');
} else {
  console.log('❌ .env.local file NOT FOUND');
  console.log('   Create it in the project root with your Supabase credentials');
}

// Check required env vars
console.log('\n📋 Environment Variables:');
const required = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY'
];

required.forEach(key => {
  const value = envVars[key];
  if (value && value !== '' && !value.includes('placeholder') && !value.includes('your-')) {
    console.log(`✅ ${key}: Set (${value.substring(0, 20)}...)`);
  } else {
    console.log(`❌ ${key}: MISSING or INVALID`);
    if (key === 'SUPABASE_SERVICE_ROLE_KEY') {
      console.log('   ⚠️  This is CRITICAL for uploads to work!');
      console.log('   Get it from: Supabase Dashboard → Settings → API → service_role key');
    }
  }
});

console.log('\n📦 Next Steps:');
console.log('1. Ensure .env.local has SUPABASE_SERVICE_ROLE_KEY');
console.log('2. Create storage buckets in Supabase Dashboard:');
console.log('   - models (Public)');
console.log('   - snapshots (Public)');
console.log('   - exports (Public)');
console.log('3. Restart dev server: npm run dev');
console.log('\n✅ Run this script again after making changes to verify setup.');


