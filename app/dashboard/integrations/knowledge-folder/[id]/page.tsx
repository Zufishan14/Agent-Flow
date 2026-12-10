import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { KnowledgeFolderDetail } from "@/components/dashboard/knowledge-folder-detail"

export default async function KnowledgeFolderPage({ 
  params 
}: { 
  params: Promise<{ id: string }> 
}) {
  const { id } = await params
  // In a real app, fetch folder data based on id
  const folderName = id === "folder-1" ? "Folder 1" : `Folder ${id}`

  return (
    <DashboardLayout
      pageTitle={folderName}
      breadcrumbs={[
        { label: "Integrations", href: "/dashboard/integrations" },
        { label: "Knowledge folder", href: "/dashboard/integrations" },
        { label: folderName },
      ]}
    >
      <KnowledgeFolderDetail folderId={id} folderName={folderName} />
    </DashboardLayout>
  )
}
