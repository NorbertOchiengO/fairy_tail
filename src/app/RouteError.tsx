import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'
export function RouteError() {
  const e = useRouteError()
  const status = isRouteErrorResponse(e) ? e.status : 500
  return (
    <main className="grid min-h-screen place-items-center bg-background px-6 text-center text-foreground">
      <div><p className="eyebrow mb-3">Error {status}</p><h1 className="h2">That didn’t go as planned.</h1>
        <p className="lead mx-auto mt-4">Something went wrong loading this page.</p>
        <Link to="/" className="mt-8 inline-block rounded-full bg-champagne px-6 py-3 font-medium text-midnight">Back to home</Link></div>
    </main>
  )
}
