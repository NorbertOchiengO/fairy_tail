import { MomentsHero } from '@/components/home/MomentsHero'
import { DiningSection, ExperiencesPackages, FamilySection, FinalCta, GalleryMosaic, LocationSection, MeetingsSection, StaySection, Testimonials, Welcome, WeddingsSection } from '@/components/home/HomeSections'
import { useSeo } from '@/hooks/useSeo'
import { useEffect } from 'react'
import { ScrollTrigger } from '@/lib/gsap'

export default function HomePage() {
  useSeo({ title: 'Fairy Tail Resort & Restaurant — Stay, Dine, Celebrate', description: 'Stay with us, eat well, celebrate here or meet here. Check dates for a room, or tell us about your event.' })
  // Recompute trigger positions once fonts and images have settled.
  useEffect(() => {
    const refresh = () => ScrollTrigger.refresh()
    void document.fonts?.ready.then(refresh)
    window.addEventListener('load', refresh)
    const t = window.setTimeout(refresh, 1500)
    return () => { window.removeEventListener('load', refresh); window.clearTimeout(t) }
  }, [])
  return (
    <>
      <MomentsHero />
      <Welcome />
      <DiningSection />
      <WeddingsSection />
      <MeetingsSection />
      <FamilySection />
      <StaySection />
      <ExperiencesPackages />
      <GalleryMosaic />
      <Testimonials />
      <LocationSection />
      <FinalCta />
    </>
  )
}
