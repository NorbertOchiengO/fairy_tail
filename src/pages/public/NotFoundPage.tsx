import { Container } from '@/components/ui/Layout'
import { LinkButton } from '@/components/ui/Button'
import { useSeo } from '@/hooks/useSeo'

export default function NotFoundPage() {
  useSeo({ title: 'Page not found' })
  return <Container narrow className="py-32 text-center"><p className="eyebrow">404</p><h1 className="display mt-4 !text-foreground">This page wandered off.</h1><p className="mt-4 text-muted">The page you’re looking for doesn’t exist or has moved.</p><div className="mt-8 flex justify-center gap-3"><LinkButton to="/">Home</LinkButton><LinkButton to="/accommodation" variant="outline">Browse stays</LinkButton></div></Container>
}
