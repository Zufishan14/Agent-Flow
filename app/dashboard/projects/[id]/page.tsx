import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { ProjectDetailContent } from "@/components/dashboard/project-detail-content"

export default async function ProjectDetailPage({ 
  params 
}: { 
  params: Promise<{ id: string }> 
}) {
  const { id } = await params
  
  return (
    <DashboardLayout>
      <ProjectDetailContent projectId={id} />
    </DashboardLayout>
  )
}
