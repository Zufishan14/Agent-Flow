// Pipedream API client for workflow automation and integrations
export interface IntegrationApp {
  id: string
  name: string
  description: string
  logo: string
  category: string
}

const PIPEDREAM_BASE_URL = "https://api.pipedream.com/v1"
const API_TIMEOUT = 10000 // 10 seconds

export class PipedreamClient {
  private accessToken: string

  constructor(accessToken: string) {
    this.accessToken = accessToken
  }

  private async makeRequest(endpoint: string, options: RequestInit = {}) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT)

    try {
      const response = await fetch(`${PIPEDREAM_BASE_URL}${endpoint}`, {
        ...options,
        headers: {
          "Authorization": `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
          ...options.headers,
        },
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: "Request failed" }))
        throw new Error(error.error || `HTTP ${response.status}`)
      }

      return await response.json()
    } catch (error) {
      clearTimeout(timeoutId)
      console.error("[Pipedream] Request error:", error)
      throw error
    }
  }

  // Get user's workflows
  async getWorkflows() {
    return this.makeRequest('/workflows')
  }

  // Get workflow details
  async getWorkflow(workflowId: string) {
    return this.makeRequest(`/workflows/${workflowId}`)
  }

  // Create a new workflow
  async createWorkflow(name: string, config: any) {
    return this.makeRequest('/workflows', {
      method: 'POST',
      body: JSON.stringify({ name, ...config }),
    })
  }

  // Get user's projects
  async getProjects() {
    return this.makeRequest('/projects')
  }

  // Get available actions/apps
  async getApps() {
    return this.makeRequest('/apps')
  }

  // Get user profile
  async getUserProfile() {
    return this.makeRequest('/users/me')
  }
}

// Available apps for integration
export const AVAILABLE_APPS: IntegrationApp[] = [
  {
    id: "slack",
    name: "Slack",
    description: "Team communication and collaboration platform",
    logo: "/integrations/slack.svg",
    category: "Communication",
  },
  {
    id: "microsoft-teams",
    name: "Microsoft Teams",
    description: "Chat, meetings, and collaboration in Microsoft 365",
    logo: "/integrations/teams.svg",
    category: "Communication",
  },
  {
    id: "jira",
    name: "Jira",
    description: "Project management and issue tracking for agile teams",
    logo: "/integrations/jira.svg",
    category: "Project Management",
  },
  {
    id: "confluence",
    name: "Confluence",
    description: "Collaborative workspace that connects teams with the content they need",
    logo: "/integrations/confluence.svg",
    category: "Documentation",
  },
  {
    id: "airtable",
    name: "Airtable",
    description: "Database solution combining spreadsheet simplicity with powerful database capabilities",
    logo: "/integrations/airtable.svg",
    category: "Database",
  },
  {
    id: "notion",
    name: "Notion",
    description: "All-in-one workspace for notes, docs, wikis, and project management",
    logo: "/integrations/notion.svg",
    category: "Productivity",
  },
  {
    id: "gmail",
    name: "Gmail",
    description: "Email service by Google with powerful search and organization",
    logo: "/integrations/gmail.svg",
    category: "Email",
  },
  {
    id: "google-calendar",
    name: "Google Calendar",
    description: "Time management and scheduling calendar service",
    logo: "/integrations/google-calendar.svg",
    category: "Calendar",
  },
  {
    id: "google-drive",
    name: "Google Drive",
    description: "Cloud storage and file synchronization service",
    logo: "/integrations/google-drive.svg",
    category: "Storage",
  },
  {
    id: "outlook",
    name: "Outlook",
    description: "Email and calendar service by Microsoft",
    logo: "/integrations/outlook.svg",
    category: "Email",
  },
  {
    id: "office-365",
    name: "Office 365",
    description: "Cloud-based suite of productivity apps and services",
    logo: "/integrations/office365.svg",
    category: "Productivity",
  },
  {
    id: "sharepoint",
    name: "SharePoint",
    description: "Document management and collaboration platform",
    logo: "/integrations/sharepoint.svg",
    category: "Storage",
  },
  {
    id: "salesforce",
    name: "Salesforce",
    description: "Customer relationship management (CRM) platform",
    logo: "/integrations/salesforce.svg",
    category: "CRM",
  },
  {
    id: "hubspot",
    name: "HubSpot",
    description: "Marketing, sales, and service software platform",
    logo: "/integrations/hubspot.svg",
    category: "CRM",
  },
  {
    id: "zendesk",
    name: "Zendesk",
    description: "Customer service and support ticketing system",
    logo: "/integrations/zendesk.svg",
    category: "Support",
  },
  {
    id: "pipedream",
    name: "Pipedream",
    description: "Workflow automation platform to connect APIs and automate tasks",
    logo: "/integrations/pipedream.svg",
    category: "Automation",
  },
]
