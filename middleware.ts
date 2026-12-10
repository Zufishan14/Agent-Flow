import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value,
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value,
            ...options,
          })
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value: '',
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value: '',
            ...options,
          })
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Protect dashboard routes
  if (request.nextUrl.pathname.startsWith('/dashboard') && !user) {
    return NextResponse.redirect(new URL('/signin', request.url))
  }

  // Redirect authenticated users from auth pages
  if ((request.nextUrl.pathname === '/signin' || request.nextUrl.pathname === '/signup') && user) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  // ROOT FIX: Add caching headers to API routes
  if (request.nextUrl.pathname.startsWith('/api')) {
    const method = request.method
    
    if (method === 'GET') {
      const path = request.nextUrl.pathname
      
      // Determine cache duration based on endpoint
      if (path.includes('/chat') || path.includes('/messages')) {
        response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120')
      } else if (path.includes('/user') || path.includes('/profile')) {
        response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600')
      } else if (path.includes('/integrations')) {
        response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600')
      } else {
        response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240')
      }
      
      response.headers.set('CDN-Cache-Control', 'public, s-maxage=300')
      response.headers.set('Vercel-CDN-Cache-Control', 'public, s-maxage=300')
    } else if (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE') {
      response.headers.set('Cache-Control', 'no-store, must-revalidate')
    }
  }

  return response
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/signin',
    '/signup',
    '/auth/callback',
    '/api/:path*', // Add API routes to middleware
  ],
}

