import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { jwtDecode, JwtPayload } from 'jwt-decode'
import { refreshAccessToken } from './actions/auth/refresh'

// Route configurations
const ROUTES = {
  protected: ['/chat'],
  auth: ['/login', '/register'],
}

// Extended JWT payload type
interface AuthToken extends JwtPayload {
  scope: string
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const accessToken = request.cookies.get('accessToken')?.value
  const refreshToken = request.cookies.get('refreshToken')?.value

  // Set up response with path header
  const headers = new Headers(request.headers)
  headers.set('x-current-path', pathname)
  const response = NextResponse.next({ request: { headers } })

  // Handle token refresh if needed
  if (accessToken && refreshToken) {
    const tokenRefreshResult = await handleTokenRefresh(accessToken, refreshToken, response)
    if (tokenRefreshResult) {
      response.cookies.set('accessToken', tokenRefreshResult.accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        sameSite: 'lax',
      })
      response.cookies.set('refreshToken', tokenRefreshResult.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        sameSite: 'lax',
      })
    }
  }

  // Route protection logic
  if (accessToken) {
    // Redirect authenticated users away from auth pages
    if (isMatchingRoute(pathname, ROUTES.auth)) {
      return NextResponse.redirect(new URL('/chat', request.url))
    }
  } else {
    // Redirect unauthenticated users away from protected routes
    if (isMatchingRoute(pathname, [...ROUTES.protected])) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
  }

  return response
}

/**
 * Checks if token needs refresh and handles the refresh process
 * Returns new tokens if refresh was performed, null otherwise
 */
async function handleTokenRefresh(
  accessToken: string,
  refreshToken: string,
  response: NextResponse
) {
  try {
    const decoded = decodeToken(accessToken)

    // Only refresh if token expires within the next 5 minutes (300 seconds)
    const bufferTime = 300
    if (decoded?.exp && decoded.exp < (Date.now() / 1000) + bufferTime) {
      console.log('Refreshing token due to expiration')
      const { data } = await refreshAccessToken(refreshToken)
      if (data?.accessToken && data?.refreshToken) {
        return {
          accessToken: data.accessToken,
          refreshToken: data.refreshToken
        }
      }
    }
    return null
  } catch (error) {
    console.error('Token decode error:', error)
    response.cookies.delete('accessToken')
    response.cookies.delete('refreshToken')
    return null
  }
}

/**
 * Safely decodes a JWT token
 */
function decodeToken(token: string): AuthToken | null {
  try {
    return jwtDecode<AuthToken>(token)
  } catch {
    return null
  }
}

/**
 * Checks if a pathname matches any route in the routes array
 */
function isMatchingRoute(pathname: string, routes: string[]): boolean {
  return routes.some(route => pathname.startsWith(route))
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}
