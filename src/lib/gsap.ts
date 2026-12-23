import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Observer } from 'gsap/Observer'
import { SplitText } from 'gsap/SplitText'
import { Flip } from 'gsap/Flip'

// Registered once. All plugins ship free in the `gsap` package.
gsap.registerPlugin(useGSAP, ScrollTrigger, Observer, SplitText, Flip)

export const REDUCED = '(prefers-reduced-motion: reduce)'
export const NO_PREF = '(prefers-reduced-motion: no-preference)'
export { gsap, useGSAP, ScrollTrigger, Observer, SplitText, Flip }
