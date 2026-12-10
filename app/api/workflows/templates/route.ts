import { type NextRequest, NextResponse } from "next/server"
import { WORKFLOW_TEMPLATES, getWorkflowTemplate } from "@/lib/workflows/templates"

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const category = searchParams.get("category")
    const templateId = searchParams.get("id")

    if (templateId) {
      const template = getWorkflowTemplate(templateId)
      if (!template) {
        return NextResponse.json({ error: "Template not found" }, { status: 404 })
      }
      return NextResponse.json({ template })
    }

    let templates = WORKFLOW_TEMPLATES
    if (category) {
      templates = templates.filter(t => t.category === category)
    }

    return NextResponse.json({ templates })
  } catch (error) {
    console.error('Workflow template error:', error)
    return NextResponse.json({ error: "Failed to fetch templates" }, { status: 500 })
  }
}

