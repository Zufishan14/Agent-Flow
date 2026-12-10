import { Suspense } from "react"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { ChatInterface } from "@/components/dashboard/chat-interface"
import { ChatInterfaceSkeleton } from "@/components/dashboard/skeletons"

export const dynamic = "force-dynamic"

export default function DashboardPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<ChatInterfaceSkeleton />}>
        <ChatInterface />
      </Suspense>
    </DashboardLayout>
  )
}
