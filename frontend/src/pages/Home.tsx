import { useSeo, absolute } from '../lib/seo';
import { Collections, ColourStage, FullRail } from '../components/Closet';
import { Lineup } from '../components/Lineup';
import { Rail } from '../components/Rail';

export function Home() {
  useSeo({
    title: "Designer Diary — Unisex Hoodies, Jackets, Tees & Shirts",
    description: "Contemporary, affordable unisex fashion. Shop hoodies, jackets, T-shirts, shirts, tote bags and accessories, and order on WhatsApp.",
    jsonLd: { '@context': 'https://schema.org', '@type': 'Organization', name: 'Designer Diary', url: absolute('/'), logo: absolute('/logo.png') },
  });
  return (
    <div className="bg-studio">
      <Rail />
      <Lineup />
      <ColourStage />
      <FullRail />
      <Collections />
    </div>
  );
}
