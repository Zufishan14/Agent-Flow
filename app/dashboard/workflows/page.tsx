import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { WorkflowsContent } from "@/components/dashboard/workflows-content"

export default function WorkflowsPage() {
  return (
    <DashboardLayout pageTitle="Workflows">
      <WorkflowsContent />
    </DashboardLayout>
  )
}
