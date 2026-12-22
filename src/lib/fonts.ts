import { Rubik, Space_Grotesk, Ubuntu_Mono } from "next/font/google"

const rubik = Rubik({
  variable: "--font-rubik",
  subsets: ["latin"],
})

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["500", "700"],
})

const ubuntuMono = Ubuntu_Mono({
  variable: "--font-ubuntu-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
})

/** Class names that define the font CSS variables used in globals.css. */
export const fontVariables = `${rubik.variable} ${spaceGrotesk.variable} ${ubuntuMono.variable}`
