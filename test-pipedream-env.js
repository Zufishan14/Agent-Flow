#!/usr/bin/env node

// Quick test to verify Pipedream SDK environment setup
require('dotenv').config({ path: '.env.local' })

console.log('\n🧪 Testing Pipedream SDK Environment\n')

const env = process.env.PIPEDREAM_ENVIRONMENT
const envLower = env?.toLowerCase()
const validEnv = (envLower === 'development' || envLower === 'production') ? envLower : 'production'

console.log('PIPEDREAM_ENVIRONMENT:', env || '(not set)')
console.log('Normalized:', envLower || '(will use default)')
console.log('Valid environment:', validEnv)
console.log('✅ Will use:', validEnv)

console.log('\nRequired env vars:')
console.log('PIPEDREAM_PROJECT_ID:', process.env.PIPEDREAM_PROJECT_ID ? '✅ Set' : '❌ Missing')
console.log('PIPEDREAM_CLIENT_ID:', process.env.PIPEDREAM_CLIENT_ID ? '✅ Set' : '❌ Missing')
console.log('PIPEDREAM_CLIENT_SECRET:', process.env.PIPEDREAM_CLIENT_SECRET ? '✅ Set' : '❌ Missing')

if (!process.env.PIPEDREAM_PROJECT_ID || !process.env.PIPEDREAM_CLIENT_ID || !process.env.PIPEDREAM_CLIENT_SECRET) {
  console.log('\n❌ Missing required Pipedream credentials!')
  console.log('\nAdd to .env.local:')
  console.log('PIPEDREAM_PROJECT_ID=proj_...')
  console.log('PIPEDREAM_CLIENT_ID=...')
  console.log('PIPEDREAM_CLIENT_SECRET=...')
  console.log('PIPEDREAM_ENVIRONMENT=production  # Optional, defaults to production\n')
  process.exit(1)
}

console.log('\n✅ All environment variables configured correctly!\n')
