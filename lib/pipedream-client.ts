// Pipedream API client for managing workflows, apps, and actions
export interface PipedreamApp {
  id: string
  name: string
  name_slug: string
  description: string
  img_src?: string
  categories?: string[]
  auth_type?: string
}

export interface PipedreamAction {
  key: string
  name: string
  description: string
  operation: {
    type: string
  }
}

export interface PipedreamWorkflow {
  id: string
  name: string
  description?: string
  active: boolean
  created_at: string
  updated_at: string
}

export interface PipedreamAccount {
  id: string
  app_id: string
  app_slug: string
  name?: string
  created_at: string
}

// Pipedream uses different API endpoints:
// - Connect API: https://api.pipedream.com/v1 (for apps, workflows)
// - REST API: Uses user access tokens
const PIPEDREAM_API_BASE = "https://api.pipedream.com/v1"
const API_TIMEOUT = 30000 // 30 seconds

export class PipedreamClient {
  private clientId: string
  private clientSecret: string
  private projectId: string
  private environment: string

  constructor(config?: {
    clientId?: string
    clientSecret?: string
    projectId?: string
    environment?: string
  }) {
    this.clientId = config?.clientId || process.env.PIPEDREAM_CLIENT_ID || ""
    this.clientSecret = config?.clientSecret || process.env.PIPEDREAM_CLIENT_SECRET || ""
    this.projectId = config?.projectId || process.env.PIPEDREAM_PROJECT_ID || ""
    this.environment = config?.environment || process.env.PIPEDREAM_ENVIRONMENT || "production"
  }

  private isConfigured(): boolean {
    return !!(this.clientId && this.clientSecret && this.projectId)
  }

  private async fetchWithTimeout(url: string, options: RequestInit, timeout = API_TIMEOUT): Promise<Response> {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeout)

    try {
      console.log("[Pipedream] Making request to:", url)
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      })
      clearTimeout(timeoutId)
      return response
    } catch (error) {
      clearTimeout(timeoutId)
      if (error instanceof Error) {
        if (error.name === "AbortError") {
          console.error("[Pipedream] Request timeout")
          throw new Error("Request timeout - the API took too long to respond")
        }
        console.error("[Pipedream] Fetch error:", error.message)
        throw error
      }
      throw new Error("Unknown fetch error")
    }
  }

  private async parseResponse(response: Response) {
    const contentType = response.headers.get("content-type")
    if (contentType && contentType.includes("application/json")) {
      return await response.json()
    }
    const text = await response.text()
    throw new Error(text || "Unknown error occurred")
  }

  private getAuthHeaders(token?: string): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    }

    if (token) {
      headers["Authorization"] = `Bearer ${token}`
    }

    return headers
  }

  // OAuth Methods
  async getOAuthUrl(redirectUri: string, state?: string): Promise<string> {
    if (!this.isConfigured()) {
      throw new Error("Pipedream client is not configured")
    }

    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
    })

    if (state) {
      params.append("state", state)
    }

    // Pipedream Connect OAuth endpoint
    return `https://api.pipedream.com/connect/oauth/authorize?${params.toString()}`
  }

  async exchangeCodeForToken(code: string, redirectUri: string): Promise<{ access_token: string; refresh_token: string }> {
    if (!this.isConfigured()) {
      throw new Error("Pipedream client is not configured")
    }

    const response = await this.fetchWithTimeout(`${PIPEDREAM_API_BASE}/oauth/token`, {
      method: "POST",
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    })

    if (!response.ok) {
      const errorData = await this.parseResponse(response).catch(() => ({ error: "Failed to exchange code for token" }))
      throw new Error(errorData.error || "Failed to exchange code for token")
    }

    return await this.parseResponse(response)
  }

  // Apps Methods
  async getAllApps(token: string, page = 1, limit = 100): Promise<{ data: PipedreamApp[]; page_info: any }> {
    if (!this.isConfigured()) {
      console.log("[Pipedream] Client is not configured. Returning empty apps list.")
      return { data: [], page_info: { count: 0 } }
    }

    try {
      const response = await this.fetchWithTimeout(
        `${PIPEDREAM_API_BASE}/apps?page=${page}&limit=${limit}`,
        {
          headers: this.getAuthHeaders(token),
        }
      )

      if (!response.ok) {
        const errorData = await this.parseResponse(response).catch(() => ({ error: "Failed to fetch apps" }))
        console.error("[Pipedream] API error:", errorData)
        return { data: [], page_info: { count: 0 } }
      }

      const result = await this.parseResponse(response)
      console.log("[Pipedream] Apps fetched:", result.data?.length || 0)
      return result
    } catch (error) {
      if (error instanceof Error) {
        console.error("[Pipedream] Error fetching apps:", error.message)
      }
      return { data: [], page_info: { count: 0 } }
    }
  }

  async getApp(token: string, appSlug: string): Promise<PipedreamApp | null> {
    if (!this.isConfigured()) {
      throw new Error("Pipedream client is not configured")
    }

    try {
      const response = await this.fetchWithTimeout(`${PIPEDREAM_API_BASE}/apps/${appSlug}`, {
        headers: this.getAuthHeaders(token),
      })

      if (!response.ok) {
        const errorData = await this.parseResponse(response).catch(() => ({ error: "Failed to fetch app" }))
        console.error("[Pipedream] API error:", errorData)
        return null
      }

      return await this.parseResponse(response)
    } catch (error) {
      if (error instanceof Error) {
        console.error("[Pipedream] Error fetching app:", error.message)
      }
      return null
    }
  }

  async getAppActions(token: string, appSlug: string): Promise<PipedreamAction[]> {
    if (!this.isConfigured()) {
      console.log("[Pipedream] Client is not configured. Returning empty actions list.")
      return []
    }

    try {
      const response = await this.fetchWithTimeout(`${PIPEDREAM_API_BASE}/apps/${appSlug}/actions`, {
        headers: this.getAuthHeaders(token),
      })

      if (!response.ok) {
        const errorData = await this.parseResponse(response).catch(() => ({ error: "Failed to fetch actions" }))
        console.error("[Pipedream] API error:", errorData)
        return []
      }

      const result = await this.parseResponse(response)
      console.log("[Pipedream] Actions fetched for app:", result.data?.length || 0)
      return result.data || []
    } catch (error) {
      if (error instanceof Error) {
        console.error("[Pipedream] Error fetching actions:", error.message)
      }
      return []
    }
  }

  // Workflows Methods
  async getWorkflows(token: string): Promise<PipedreamWorkflow[]> {
    if (!this.isConfigured()) {
      console.log("[Pipedream] Client is not configured. Returning empty workflows list.")
      return []
    }

    try {
      const response = await this.fetchWithTimeout(`${PIPEDREAM_API_BASE}/workflows`, {
        headers: this.getAuthHeaders(token),
      })

      if (!response.ok) {
        const errorData = await this.parseResponse(response).catch(() => ({ error: "Failed to fetch workflows" }))
        console.error("[Pipedream] API error:", errorData)
        return []
      }

      const result = await this.parseResponse(response)
      console.log("[Pipedream] Workflows fetched:", result.data?.length || 0)
      return result.data || []
    } catch (error) {
      if (error instanceof Error) {
        console.error("[Pipedream] Error fetching workflows:", error.message)
      }
      return []
    }
  }

  async createWorkflow(
    token: string,
    workflow: {
      name: string
      description?: string
      steps: any[]
    }
  ): Promise<PipedreamWorkflow | null> {
    if (!this.isConfigured()) {
      throw new Error("Pipedream client is not configured")
    }

    try {
      const response = await this.fetchWithTimeout(`${PIPEDREAM_API_BASE}/workflows`, {
        method: "POST",
        headers: this.getAuthHeaders(token),
        body: JSON.stringify(workflow),
      })

      if (!response.ok) {
        const errorData = await this.parseResponse(response).catch(() => ({ error: "Failed to create workflow" }))
        throw new Error(errorData.error || "Failed to create workflow")
      }

      return await this.parseResponse(response)
    } catch (error) {
      console.error("[Pipedream] Error creating workflow:", error)
      throw error
    }
  }

  async updateWorkflow(token: string, workflowId: string, updates: Partial<PipedreamWorkflow>): Promise<PipedreamWorkflow | null> {
    if (!this.isConfigured()) {
      throw new Error("Pipedream client is not configured")
    }

    try {
      const response = await this.fetchWithTimeout(`${PIPEDREAM_API_BASE}/workflows/${workflowId}`, {
        method: "PATCH",
        headers: this.getAuthHeaders(token),
        body: JSON.stringify(updates),
      })

      if (!response.ok) {
        const errorData = await this.parseResponse(response).catch(() => ({ error: "Failed to update workflow" }))
        throw new Error(errorData.error || "Failed to update workflow")
      }

      return await this.parseResponse(response)
    } catch (error) {
      console.error("[Pipedream] Error updating workflow:", error)
      throw error
    }
  }

  async deleteWorkflow(token: string, workflowId: string): Promise<boolean> {
    if (!this.isConfigured()) {
      throw new Error("Pipedream client is not configured")
    }

    try {
      const response = await this.fetchWithTimeout(`${PIPEDREAM_API_BASE}/workflows/${workflowId}`, {
        method: "DELETE",
        headers: this.getAuthHeaders(token),
      })

      if (!response.ok) {
        const errorData = await this.parseResponse(response).catch(() => ({ error: "Failed to delete workflow" }))
        throw new Error(errorData.error || "Failed to delete workflow")
      }

      return true
    } catch (error) {
      console.error("[Pipedream] Error deleting workflow:", error)
      throw error
    }
  }

  // Connected Accounts Methods
  async getConnectedAccounts(token: string): Promise<PipedreamAccount[]> {
    if (!this.isConfigured()) {
      console.log("[Pipedream] Client is not configured. Returning empty accounts list.")
      return []
    }

    try {
      const response = await this.fetchWithTimeout(`${PIPEDREAM_API_BASE}/accounts`, {
        headers: this.getAuthHeaders(token),
      })

      if (!response.ok) {
        const errorData = await this.parseResponse(response).catch(() => ({ error: "Failed to fetch connected accounts" }))
        console.error("[Pipedream] API error:", errorData)
        return []
      }

      const result = await this.parseResponse(response)
      console.log("[Pipedream] Connected accounts fetched:", result.data?.length || 0)
      return result.data || []
    } catch (error) {
      if (error instanceof Error) {
        console.error("[Pipedream] Error fetching connected accounts:", error.message)
      }
      return []
    }
  }

  async connectAccount(token: string, appSlug: string): Promise<{ auth_url: string }> {
    if (!this.isConfigured()) {
      throw new Error("Pipedream client is not configured")
    }

    try {
      const response = await this.fetchWithTimeout(`${PIPEDREAM_API_BASE}/accounts`, {
        method: "POST",
        headers: this.getAuthHeaders(token),
        body: JSON.stringify({
          app: appSlug,
        }),
      })

      if (!response.ok) {
        const errorData = await this.parseResponse(response).catch(() => ({ error: "Failed to connect account" }))
        throw new Error(errorData.error || "Failed to connect account")
      }

      return await this.parseResponse(response)
    } catch (error) {
      console.error("[Pipedream] Error connecting account:", error)
      throw error
    }
  }

  async disconnectAccount(token: string, accountId: string): Promise<boolean> {
    if (!this.isConfigured()) {
      throw new Error("Pipedream client is not configured")
    }

    try {
      const response = await this.fetchWithTimeout(`${PIPEDREAM_API_BASE}/accounts/${accountId}`, {
        method: "DELETE",
        headers: this.getAuthHeaders(token),
      })

      if (!response.ok) {
        const errorData = await this.parseResponse(response).catch(() => ({ error: "Failed to disconnect account" }))
        throw new Error(errorData.error || "Failed to disconnect account")
      }

      return true
    } catch (error) {
      console.error("[Pipedream] Error disconnecting account:", error)
      throw error
    }
  }
}
