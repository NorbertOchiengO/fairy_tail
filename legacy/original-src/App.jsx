import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Footer from './components/Footer'
import { Intro, Stay, Events, Experiences, Dining, Rating, Visit } from './components/Sections'
import { useTheme } from './hooks/useTheme'

export default function App() {
  const [dark, toggle] = useTheme()
  return (
    <main className="relative overflow-x-hidden">
      <Navbar dark={dark} toggle={toggle} />
      <Hero />
      <Intro /><Stay /><Events /><Experiences /><Dining /><Rating /><Visit />
      <Footer />
    </main>
  )
}
