// Minimal ambient Deno typings so the Edge Functions can be type-checked with Node's tsc (`npm run typecheck:functions`).
declare const Deno: {
  env: { get(key: string): string | undefined }
  serve(handler: (req: Request) => Response | Promise<Response>): unknown
}
