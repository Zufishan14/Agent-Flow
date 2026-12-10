'use client'

import { useAuth } from '@/lib/auth/context'
import { useProfile } from '@/lib/auth/hooks'
import { Button } from '@/components/ui/button'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

export default function AuthTestPage() {
  const { user, session, loading, supabase } = useAuth()
  const { profile, loading: profileLoading } = useProfile()
  const router = useRouter()

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    toast.success('Signed out successfully')
    router.push('/')
  }

  if (loading || profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Not Authenticated</h1>
          <Button onClick={() => router.push('/signin')}>Go to Sign In</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold">Authentication Test Page</h1>
          <Button onClick={handleSignOut} variant="outline">
            Sign Out
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* User Info */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">User Info</h2>
            <div className="space-y-2">
              <div>
                <span className="font-medium">ID:</span>
                <p className="text-sm text-gray-600 font-mono">{user.id}</p>
              </div>
              <div>
                <span className="font-medium">Email:</span>
                <p className="text-sm text-gray-600">{user.email}</p>
              </div>
              <div>
                <span className="font-medium">Email Confirmed:</span>
                <p className="text-sm text-gray-600">
                  {user.email_confirmed_at ? '✅ Yes' : '❌ No'}
                </p>
              </div>
              <div>
                <span className="font-medium">Created:</span>
                <p className="text-sm text-gray-600">
                  {new Date(user.created_at).toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          {/* Profile Info */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">Profile Info</h2>
            {profile ? (
              <div className="space-y-2">
                <div>
                  <span className="font-medium">Full Name:</span>
                  <p className="text-sm text-gray-600">{profile.full_name || 'Not set'}</p>
                </div>
                <div>
                  <span className="font-medium">Username:</span>
                  <p className="text-sm text-gray-600">{profile.username || 'Not set'}</p>
                </div>
                <div>
                  <span className="font-medium">Avatar:</span>
                  {profile.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt="Avatar"
                      className="w-16 h-16 rounded-full mt-2"
                    />
                  ) : (
                    <p className="text-sm text-gray-600">No avatar</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-600">No profile found</p>
            )}
          </div>

          {/* Session Info */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">Session Info</h2>
            <div className="space-y-2">
              <div>
                <span className="font-medium">Access Token:</span>
                <p className="text-xs text-gray-600 font-mono break-all">
                  {session?.access_token.substring(0, 50)}...
                </p>
              </div>
              <div>
                <span className="font-medium">Expires:</span>
                <p className="text-sm text-gray-600">
                  {session?.expires_at
                    ? new Date(session.expires_at * 1000).toLocaleString()
                    : 'N/A'}
                </p>
              </div>
            </div>
          </div>

          {/* User Metadata */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">User Metadata</h2>
            <pre className="text-xs bg-gray-100 p-4 rounded overflow-auto max-h-64">
              {JSON.stringify(user.user_metadata, null, 2)}
            </pre>
          </div>
        </div>

        <div className="mt-8 bg-green-50 border border-green-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-green-800 mb-2">
            ✅ Authentication Working!
          </h3>
          <p className="text-green-700">
            You are successfully authenticated. All auth systems are functioning correctly.
          </p>
        </div>
      </div>
    </div>
  )
}
