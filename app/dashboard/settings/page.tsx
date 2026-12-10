import { redirect } from 'next/navigation'

export default function SettingsPage() {
  // Redirect to workspace settings overview
  redirect('/dashboard/settings/workspace/overview')
}

