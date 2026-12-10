import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { AgentEditForm } from "@/components/dashboard/agent-edit-form"

export default async function EditAssistantPage({ 
  params 
}: { 
  params: Promise<{ agentId: string }> 
}) {
  const { agentId } = await params
  
  return (
    <DashboardLayout pageTitle="Edit Agent">
      <AgentEditForm agentId={agentId} />
    </DashboardLayout>
  )
}
