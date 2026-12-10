/**
 * Pre-built Pipedream workflow templates for common integrations
 */

export interface WorkflowTemplate {
  id: string
  name: string
  description: string
  category: string
  app_integrations: string[]
  trigger_type: 'webhook' | 'scheduled' | 'manual'
  config_template: {
    pipedream_workflow_id: string // Placeholder - will be created in Pipedream
    steps: WorkflowStep[]
  }
  setup_instructions: string
}

export interface WorkflowStep {
  type: 'code' | 'action'
  name: string
  description: string
  code?: string // For code steps
  action?: {
    app: string
    action_name: string
    params: Record<string, any>
  }
}

export const WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  {
    id: 'slack-notification',
    name: 'Slack Notification',
    description: 'Send AI chat summaries to a Slack channel',
    category: 'Communication',
    app_integrations: ['slack'],
    trigger_type: 'webhook',
    config_template: {
      pipedream_workflow_id: 'p_placeholder',
      steps: [
        {
          type: 'code',
          name: 'Parse Input',
          description: 'Extract chat data from webhook',
          code: `export default defineComponent({
  async run({ steps, $ }) {
    const { chatId, userQuestion, aiResponse, userId } = steps.trigger.event.body
    
    return {
      chatId,
      userQuestion,
      aiResponse: aiResponse.substring(0, 500),
      userId
    }
  }
})`,
        },
        {
          type: 'action',
          name: 'Send to Slack',
          description: 'Post message to Slack channel',
          action: {
            app: 'slack',
            action_name: 'chat.postMessage',
            params: {
              channel: '#ai-insights',
              text: 'New AI Chat Summary',
              blocks: [
                {
                  type: 'section',
                  text: {
                    type: 'mrkdwn',
                    text: '*Question:* {{userQuestion}}\n*AI Response:* {{aiResponse}}'
                  }
                }
              ]
            }
          }
        }
      ]
    },
    setup_instructions: '1. Create a webhook trigger in Pipedream\n2. Configure Slack app connection\n3. Set channel ID\n4. Copy workflow ID to AgentFlow'
  },
  {
    id: 'jira-ticket',
    name: 'Create Jira Ticket',
    description: 'Create Jira tickets from AI chat conversations',
    category: 'Productivity',
    app_integrations: ['jira'],
    trigger_type: 'webhook',
    config_template: {
      pipedream_workflow_id: 'p_placeholder',
      steps: [
        {
          type: 'code',
          name: 'Parse Bug Report',
          description: 'Extract issue details from request',
          code: `export default defineComponent({
  async run({ steps, $ }) {
    const { description, priority, labels } = steps.trigger.event.body
    
    return {
      summary: description.split('\\n')[0],
      description,
      priority: priority || 'Medium',
      labels: labels || ['ai-generated']
    }
  }
})`,
        },
        {
          type: 'action',
          name: 'Create Jira Issue',
          description: 'Create ticket in Jira',
          action: {
            app: 'jira',
            action_name: 'createIssue',
            params: {
              project: 'PROJ',
              summary: '{{summary}}',
              description: '{{description}}',
              issuetype: 'Bug',
              priority: '{{priority}}',
              labels: '{{labels}}'
            }
          }
        }
      ]
    },
    setup_instructions: '1. Connect Jira account in Pipedream\n2. Set project key\n3. Configure issue type\n4. Copy workflow ID'
  },
  {
    id: 'gmail-email',
    name: 'Send Email via Gmail',
    description: 'Send AI-generated emails through Gmail',
    category: 'Communication',
    app_integrations: ['gmail'],
    trigger_type: 'webhook',
    config_template: {
      pipedream_workflow_id: 'p_placeholder',
      steps: [
        {
          type: 'code',
          name: 'Format Email',
          description: 'Prepare email content',
          code: `export default defineComponent({
  async run({ steps, $ }) {
    const { to, subject, body } = steps.trigger.event.body
    
    return {
      to,
      subject: subject || 'AI Generated Email',
      html: body,
      text: body.replace(/<[^>]*>/g, '')
    }
  }
})`,
        },
        {
          type: 'action',
          name: 'Send Email',
          description: 'Send via Gmail',
          action: {
            app: 'gmail',
            action_name: 'sendEmail',
            params: {
              to: '{{to}}',
              subject: '{{subject}}',
              html: '{{html}}',
              text: '{{text}}'
            }
          }
        }
      ]
    },
    setup_instructions: '1. Connect Gmail account\n2. Authorize OAuth\n3. Copy workflow ID'
  },
  {
    id: 'notion-page',
    name: 'Save to Notion',
    description: 'Archive AI conversations to Notion database',
    category: 'Productivity',
    app_integrations: ['notion'],
    trigger_type: 'webhook',
    config_template: {
      pipedream_workflow_id: 'p_placeholder',
      steps: [
        {
          type: 'code',
          name: 'Format for Notion',
          description: 'Convert chat to Notion format',
          code: `export default defineComponent({
  async run({ steps, $ }) {
    const { title, messages, tags } = steps.trigger.event.body
    
    const markdown = messages.map(m => 
      \`**\${m.role}:** \${m.content}\`
    ).join('\\n\\n')
    
    return { title, markdown, tags }
  }
})`,
        },
        {
          type: 'action',
          name: 'Create Notion Page',
          description: 'Add page to Notion database',
          action: {
            app: 'notion',
            action_name: 'createPage',
            params: {
              parent: { database_id: '{{NOTION_DATABASE_ID}}' },
              properties: {
                Name: { title: [{ text: { content: '{{title}}' } }] },
                Tags: { multi_select: '{{tags}}' }
              },
              children: [
                {
                  object: 'block',
                  type: 'paragraph',
                  paragraph: {
                    rich_text: [{ text: { content: '{{markdown}}' } }]
                  }
                }
              ]
            }
          }
        }
      ]
    },
    setup_instructions: '1. Connect Notion integration\n2. Get database ID\n3. Set up properties\n4. Copy workflow ID'
  },
  {
    id: 'google-calendar',
    name: 'Create Calendar Event',
    description: 'Create Google Calendar events from AI chat',
    category: 'Productivity',
    app_integrations: ['google-calendar'],
    trigger_type: 'webhook',
    config_template: {
      pipedream_workflow_id: 'p_placeholder',
      steps: [
        {
          type: 'code',
          name: 'Parse Event Details',
          description: 'Extract event information',
          code: `export default defineComponent({
  async run({ steps, $ }) {
    const { title, description, startTime, endTime } = steps.trigger.event.body
    
    return {
      summary: title,
      description,
      start: { dateTime: startTime },
      end: { dateTime: endTime }
    }
  }
})`,
        },
        {
          type: 'action',
          name: 'Create Event',
          description: 'Add event to calendar',
          action: {
            app: 'google-calendar',
            action_name: 'createEvent',
            params: {
              calendarId: 'primary',
              summary: '{{summary}}',
              description: '{{description}}',
              start: '{{start}}',
              end: '{{end}}'
            }
          }
        }
      ]
    },
    setup_instructions: '1. Connect Google Calendar\n2. Authorize access\n3. Copy workflow ID'
  }
]

export function getWorkflowTemplate(id: string): WorkflowTemplate | undefined {
  return WORKFLOW_TEMPLATES.find(t => t.id === id)
}

export function getWorkflowTemplatesByCategory(category: string): WorkflowTemplate[] {
  return WORKFLOW_TEMPLATES.filter(t => t.category === category)
}

