"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Upload } from "lucide-react"
import { AddPasswordModal } from "@/components/settings/add-password-modal"
import { useAuth } from "@/lib/auth/context"
import { useProfile } from "@/lib/auth/hooks"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"

export default function ProfilePage() {
  const { user } = useAuth()
  const { profile, loading: profileLoading, updateProfile } = useProfile()
  const { toast } = useToast()
  
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [fullName, setFullName] = useState("")
  const [profileImage, setProfileImage] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  // Load profile data when available
  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "")
      setProfileImage(profile.avatar_url || "")
    } else if (user) {
      // Fallback to user email if profile not loaded yet
      setFullName(user.user_metadata?.full_name || "")
      setProfileImage(user.user_metadata?.avatar_url || "")
    }
  }, [profile, user])

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return

    try {
      setIsSaving(true)
      
      const supabase = createClient()
      
      // Upload to Supabase Storage
      const fileExt = file.name.split('.').pop()
      const fileName = `${user.id}-${Date.now()}.${fileExt}`
      const filePath = `${user.id}/${fileName}`

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true })

      if (uploadError) throw uploadError

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath)

      setProfileImage(publicUrl)
      
      // Update profile with new avatar URL
      await updateProfile({ avatar_url: publicUrl })

      toast({
        title: "Success",
        description: "Profile image updated successfully",
      })
    } catch (error) {
      console.error('Error uploading image:', error)
      toast({
        title: "Error",
        description: "Failed to upload image. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveProfile = async () => {
    if (!user) return

    try {
      setIsSaving(true)
      await updateProfile({ full_name: fullName })

      toast({
        title: "Success",
        description: "Profile updated successfully",
      })
    } catch (error) {
      console.error('Error updating profile:', error)
      toast({
        title: "Error",
        description: "Failed to update profile. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  if (profileLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <p className="text-muted-foreground">Loading profile...</p>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">Profile</h1>
        <p className="text-sm text-muted-foreground">Manage your profile</p>
      </div>

      <div className="space-y-6">
        {/* Profile Image Section */}
        <div className="rounded-lg border border-border bg-card p-6">
          <Label className="mb-4 block text-sm font-medium">Profile image</Label>
          <div className="flex flex-col items-center gap-4">
            <Avatar className="h-24 w-24">
              <AvatarImage src={profileImage || "/placeholder.svg"} alt={fullName} />
              <AvatarFallback>
                {fullName
                  .split(" ")
                  .map((n) => n[0])
                  .join("")}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col items-center gap-2">
              <Button variant="outline" size="sm" className="relative bg-transparent">
                <Upload className="mr-2 h-4 w-4" />
                Upload image
                <input
                  type="file"
                  accept=".jpeg,.jpg,.png,.heif,.svg,.xml"
                  onChange={handleImageUpload}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </Button>
              <p className="text-xs text-muted-foreground">Allowed types: .jpeg, .jpg, .png, .heif, .svg+xml</p>
            </div>
          </div>
        </div>

        {/* Full Name Section */}
        <div className="rounded-lg border border-border bg-card p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="fullName" className="text-sm font-medium">
                Full name
              </Label>
            </div>
            <Input 
              id="fullName" 
              value={fullName} 
              onChange={(e) => setFullName(e.target.value)} 
              placeholder="Enter your full name"
              className="max-w-md" 
            />
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium text-muted-foreground">
                Email
              </Label>
            </div>
            <Input 
              value={user?.email || ""} 
              disabled 
              className="max-w-md bg-muted" 
            />
            <Button 
              onClick={handleSaveProfile} 
              disabled={isSaving || !fullName}
              className="mt-2"
            >
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </div>

        {/* Password Section */}
        <div className="rounded-lg border border-border bg-card p-6">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium">Password</Label>
            <Button variant="outline" onClick={() => setShowPasswordModal(true)}>
              Add password
            </Button>
          </div>
        </div>
      </div>

      <AddPasswordModal open={showPasswordModal} onOpenChange={setShowPasswordModal} />
    </div>
  )
}
