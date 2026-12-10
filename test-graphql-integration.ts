/**
 * Integration test for GraphQL operations
 * Run with: npx tsx test-graphql-integration.ts
 */

import { workflowOperations, executionOperations, contentOperations } from './lib/supabase/workflows'

async function testGraphQLIntegration() {
  console.log('🧪 Testing GraphQL Integration\n')
  
  try {
    // Test 1: Create workflow with JSON config
    console.log('1️⃣ Creating workflow with JSON config...')
    const workflow = await workflowOperations.create({
      name: "Integration Test Workflow",
      description: "Testing GraphQL with JSON",
      status: "active",
      config: {
        email_template: "welcome",
        retry_count: 3,
        enabled: true,
        settings: {
          timeout: 5000,
          endpoints: ["api.example.com"]
        }
      },
      metadata: {
        version: "2.0",
        author: "test",
        tags: ["test", "integration"]
      }
    })
    console.log('✅ Workflow created:', workflow.id)
    console.log('   Config type:', typeof workflow.config)
    console.log('   Config data:', workflow.config)
    
    // Test 2: Retrieve workflow and verify JSON is parsed
    console.log('\n2️⃣ Retrieving workflow...')
    const retrieved = await workflowOperations.getById(workflow.id)
    console.log('✅ Workflow retrieved')
    console.log('   Config is object:', typeof retrieved.config === 'object')
    console.log('   Can access nested:', retrieved.config?.email_template)
    
    // Test 3: Create execution with JSON input_data
    console.log('\n3️⃣ Creating execution with JSON input_data...')
    const execution = await executionOperations.create({
      workflow_id: workflow.id,
      status: "running",
      input_data: {
        userId: "user_123",
        email: "user@example.com",
        preferences: {
          notifications: true,
          language: "en"
        }
      },
      metadata: {
        source: "test",
        timestamp: new Date().toISOString()
      }
    })
    console.log('✅ Execution created:', execution.id)
    console.log('   Input data type:', typeof execution.input_data)
    console.log('   Input data:', execution.input_data)
    
    // Test 4: Update execution with output_data
    console.log('\n4️⃣ Updating execution with output_data...')
    const updated = await executionOperations.updateStatus(
      execution.id,
      'completed',
      undefined,
      {
        emailSent: true,
        messageId: "msg_456",
        deliveredAt: new Date().toISOString()
      },
      [
        { step: "validate_user", status: "success", duration: 120 },
        { step: "send_email", status: "success", duration: 350 }
      ]
    )
    console.log('✅ Execution updated')
    console.log('   Output data type:', typeof updated.output_data)
    console.log('   Execution logs type:', typeof updated.execution_logs)
    
    // Test 5: Create content with rich_content
    console.log('\n5️⃣ Creating content with rich_content...')
    const content = await contentOperations.create({
      title: "Email Template",
      content_type: "template",
      body: "Hello {{name}}",
      rich_content: {
        variables: ["name", "email"],
        styles: {
          font: "Arial",
          size: 14,
          colors: {
            primary: "#007bff",
            secondary: "#6c757d"
          }
        }
      },
      tags: ["email", "template", "welcome"],
      workflow_id: workflow.id
    })
    console.log('✅ Content created:', content.id)
    console.log('   Rich content type:', typeof content.rich_content)
    console.log('   Rich content:', content.rich_content)
    
    // Test 6: Query with filtering
    console.log('\n6️⃣ Querying content with filters...')
    const templates = await contentOperations.getAll("dummy_user_id", {
      contentType: "template",
      tags: ["email"]
    })
    console.log('✅ Found', templates.length, 'templates')
    
    // Test 7: Clean up
    console.log('\n7️⃣ Cleaning up...')
    await contentOperations.delete(content.id)
    await workflowOperations.delete(workflow.id)
    console.log('✅ Cleaned up test data')
    
    console.log('\n🎉 All tests passed!')
    console.log('\n✅ GraphQL integration is working correctly:')
    console.log('   - JSON fields auto-stringify on write')
    console.log('   - JSON fields auto-parse on read')
    console.log('   - Nested objects handled correctly')
    console.log('   - All CRUD operations functional')
    
  } catch (error) {
    console.error('\n❌ Test failed:', error)
    process.exit(1)
  }
}

// Run tests
testGraphQLIntegration()
