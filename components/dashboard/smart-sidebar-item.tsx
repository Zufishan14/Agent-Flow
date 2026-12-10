"use client"

import { useRef } from "react"
import Link from "next/link"
import { useSidebarPrefetch } from "@/hooks/use-route-prefetch"
import { cn } from "@/lib/utils"

interface SmartSidebarItemProps {
  href: string
  icon?: React.ReactNode
  label: string
  prefetchType?: "integrations" | "prompts"
  active?: boolean
}

/**
 * Sidebar item that prefetches data when it becomes visible
 * Much more efficient than hover-based prefetching
 */
export function SmartSidebarItem({ 
  href, 
  icon, 
  label, 
  prefetchType,
  active 
}: SmartSidebarItemProps) {
  const itemRef = useRef<HTMLAnchorElement>(null)
  
  // Prefetch when this item scrolls into view
  useSidebarPrefetch(itemRef, prefetchType || "")

  return (
    <Link
      ref={itemRef}
      href={href}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
        active
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      {icon}
      <span>{label}</span>
    </Link>
  )
}
