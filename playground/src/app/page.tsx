import Header from "@/components/Header";
import Hero from "@/sections/Hero";
import { Showcase } from "@/sections/Showcase";
import { Playground } from "@/sections/Playground";

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-white">
      <Header />
      <main className="mx-auto w-full max-w-7xl px-6">
        <Hero />
        <Showcase />
        <Playground />
      </main>
    </div>
  );
}
