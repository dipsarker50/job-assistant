import type { Metadata } from "next";
import { Chapters } from "@/components/landing/chapters";
import { Contact } from "@/components/landing/contact";
import { Footer } from "@/components/landing/footer";
import { Questions } from "@/components/landing/questions";
import { Story } from "@/components/landing/story";
import { TheApp } from "@/components/landing/the-app";
import { TopBar } from "@/components/landing/top-bar";
import { buttonStyle } from "@/components/ui/button-style";
import Link from "@/components/ui/link";
import { getContactLinks } from "@/lib/contact";
import "./landing.css";

export const metadata: Metadata = {
  title: "Job Assistant: find the jobs that fit your CV",
  description:
    "Job Assistant searches job websites, checks each job with your CV and helps you write your documents. You review and apply.",
};

/** What visitors see at "/" before they log in (see proxy.ts). */
export default function WelcomePage() {
  const contact = getContactLinks();
  return (
    <div className="landing">
      <a className="skip" href="#app">
        Skip the 3D story
      </a>
      <TopBar hasContact={contact.length > 0} />
      <Story />
      <main>
        <Chapters />
        <div id="rest">
          <TheApp />
          <Questions />
          {contact.length > 0 && <Contact links={contact} />}
          <section id="end">
            <div className="in">
              <h2>Let tomorrow’s jobs come to you</h2>
              <Link href="/signup" className={buttonStyle("dark", "big")}>
                Create an account
              </Link>
            </div>
          </section>
        </div>
      </main>
      <Footer contact={contact} />
    </div>
  );
}
