import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useSeo } from '../lib/seo';
import { inr } from '../lib/format';
import { useStore } from '../context/Store';
import { MEDIA } from '../lib/media';
import { useFaqs } from '../lib/faqs';
import { ParallaxImage, Reveal, ScrollWords } from '../components/Motion';
import { Area, Empty, Field, PageHead, Select } from '../components/ui';

export function About() {
  useSeo({ title: 'About Designer Diary', description: 'Affordable, contemporary, trendy unisex fashion.' });
  return (
    <>
      <PageHead eyebrow="Our diary" title="Fashion for real, everyday stories." />
      <ParallaxImage src={MEDIA.editorial} alt="Clothing rails with neutral-toned pieces" className="h-[60vh]" eager />
      <div className="wrap py-28"><ScrollWords text="We make style feel personal and possible: modern shirts, easy tees, hard-working totes and the small accessories that finish a look." className="mx-auto max-w-4xl text-center text-3xl font-medium leading-tight md:text-5xl" /></div>
      <div className="wrap grid gap-5 pb-24 md:grid-cols-3">
        {[['Contemporary', 'Unisex pieces chosen for how people dress now.'], ['Affordable', 'Trends that respect your budget.'], ['Personal', 'Order on WhatsApp and talk to a real person.']].map(([t, d], i) => (
          <Reveal key={t} delay={i * 0.1}><div className="card h-full"><h2 className="font-serif text-3xl italic">{t}</h2><p className="mt-3 text-sm text-mute">{d}</p></div></Reveal>
        ))}
      </div>
    </>
  );
}

const TOPICS = ['An order I placed', 'Sizing or styling', 'Delivery', 'Returns or exchange', 'Something else'];

export function Contact() {
  const { settings } = useStore();
  useSeo({ title: 'Contact Us', description: 'Questions about sizing, orders or delivery? Get in touch with Designer Diary.' });
  const [form, setForm] = useState({ name: '', topic: TOPICS[0], order: '', message: '' });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  // Only details saved in Admin > Settings are shown; nothing here is made up.
  const whatsapp = settings?.whatsappNumber;
  const email = settings?.contactEmail;
  const channel = whatsapp ? 'WhatsApp' : email ? 'email' : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const order = form.order.trim();
    const text = [`Hello Designer Diary! I am ${form.name.trim()}.`, `Topic: ${form.topic}`, ...(order ? [`Order ID: ${order}`] : []), '', form.message.trim()].join('\n');
    if (whatsapp) window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    else if (email) window.location.href = `mailto:${email}?subject=${encodeURIComponent(form.topic)}&body=${encodeURIComponent(text)}`;
  };

  const cards: { label: string; value: ReactNode; note: string }[] = [];
  if (whatsapp) cards.push({ label: 'WhatsApp', note: 'Orders, sizing and styling help', value: <a className="link" target="_blank" rel="noreferrer" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent('Hello Designer Diary!')}`}>Start a chat</a> });
  if (email) cards.push({ label: 'Email', note: 'Write to us any time', value: <a className="link break-all" href={`mailto:${email}`}>{email}</a> });
  if (settings?.contactPhone) cards.push({ label: 'Phone', note: 'Talk to us', value: <a className="link" href={`tel:${settings.contactPhone.replace(/\s/g, '')}`}>{settings.contactPhone}</a> });
  if (settings?.contactAddress) cards.push({ label: 'Address', note: 'Find us', value: <span className="whitespace-pre-line">{settings.contactAddress}</span> });
  const socials = ([['Instagram', settings?.instagramUrl], ['Facebook', settings?.facebookUrl], ['Pinterest', settings?.pinterestUrl]] as const).filter(([, url]) => url);

  return (
    <>
      <PageHead eyebrow="We’d love to hear from you" title="Contact us" text="Questions about a size, an order or a delivery? Write to us and a real person will reply." />
      <div className="wrap grid gap-6 pb-24 lg:grid-cols-[1.2fr_1fr] lg:items-start">
        <form onSubmit={submit} className="card space-y-4 md:!p-9">
          <h2 className="font-serif text-3xl italic">Send us a message</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name" autoComplete="name" required maxLength={80} value={form.name} onChange={set('name')} />
            <Select label="What is it about?" value={form.topic} onChange={set('topic')}>{TOPICS.map((t) => <option key={t}>{t}</option>)}</Select>
          </div>
          <Field label="Order ID (optional)" maxLength={40} value={form.order} onChange={set('order')} />
          <Area label="Message" required maxLength={800} rows={5} value={form.message} onChange={set('message')} />
          <button className="btn-dark w-full sm:w-auto" disabled={!channel}>{channel === 'email' ? 'Continue to email' : 'Continue on WhatsApp'}</button>
          <p className="text-xs text-mute" role="status">
            {channel ? `This opens ${channel === 'email' ? 'your email app' : 'WhatsApp'} with your message filled in. It reaches us only after you press send there.`
              : settings ? 'Messaging is being set up. Please check back soon.' : 'Loading contact options…'}
          </p>
        </form>

        <div className="space-y-4">
          {cards.map((c) => (
            <div key={c.label} className="rounded-2xl bg-cream p-6">
              <p className="eyebrow text-rouge">{c.label}</p>
              <div className="mt-2 text-xl font-medium">{c.value}</div>
              <p className="mt-1 text-sm text-mute">{c.note}</p>
            </div>
          ))}
          <div className="rounded-2xl bg-gradient-to-br from-rouge to-wine p-6 text-paper md:p-8">
            <h2 className="font-serif text-3xl italic">Quick answers</h2>
            <ul className="mt-4 divide-y divide-white/15">
              {[['Frequently asked questions', '/faqs'], ['My orders', '/account/orders'], ['Shipping policy', '/shipping-policy'], ['Returns and refunds', '/returns-policy']].map(([n, to]) => (
                <li key={to}><Link to={to} className="flex justify-between gap-4 py-3 text-sm hover:text-blush">{n}<span aria-hidden>→</span></Link></li>
              ))}
            </ul>
            {socials.length > 0 && <p className="mt-5 flex flex-wrap gap-4 text-sm">{socials.map(([n, url]) => <a key={n} href={url!} target="_blank" rel="noreferrer" className="underline underline-offset-4">{n}</a>)}</p>}
          </div>
        </div>
      </div>
    </>
  );
}

export function Faqs() {
  const faqs = useFaqs();
  useSeo({ title: 'FAQs', jsonLd: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) } });
  return (
    <>
      <PageHead title="Questions, answered" />
      <div className="wrap max-w-3xl divide-y divide-line pb-24">
        {faqs.map(([q, a]) => <details key={q} className="group py-5"><summary className="flex cursor-pointer list-none justify-between gap-4 text-lg font-medium">{q}<span aria-hidden className="transition group-open:rotate-45">+</span></summary><p className="mt-3 text-mute">{a}</p></details>)}
        <p className="pt-8 text-sm">Still stuck? <Link to="/contact" className="link">Contact us</Link>.</p>
      </div>
    </>
  );
}

type Section = [string, string];
export function Policy({ kind }: { kind: 'shipping' | 'returns' | 'privacy' | 'terms' }) {
  const { settings } = useStore();
  const pages: Record<typeof kind, { title: string; sections: Section[] }> = {
    shipping: { title: 'Shipping Policy', sections: [
      ['Charges', settings ? `Standard shipping is ${inr(settings.shippingFee)}.${settings.freeShippingThreshold != null ? ` Orders worth ${inr(settings.freeShippingThreshold)} or more after discounts ship free.` : ''}` : 'Charges are shown at checkout.'],
      ['Dispatch', 'Orders are dispatched after confirmation and, for prepaid orders, after payment is verified. We share timelines and tracking details on WhatsApp.'],
      ['Address accuracy', 'Please check your address and PIN code before ordering. Tell us immediately if something needs to change.'],
    ] },
    returns: { title: 'Returns and Refund Policy', sections: settings?.returnPolicy ? [['Our policy', settings.returnPolicy]] : [
      ['Before you order', 'Our detailed return terms are being finalised. Please ask us on WhatsApp about returns, exchanges and refunds before you confirm your order.'],
      ['Damaged or wrong items', 'Message us as soon as your parcel arrives, with your order ID and photos.'],
    ] },
    privacy: { title: 'Privacy Policy', sections: [
      ['What we collect', 'Your name, mobile number, email (if given), delivery address, order history, wishlist and, if you subscribe, your newsletter email.'],
      ['How we use it', 'To process and deliver orders, provide support, secure accounts and send updates you asked for.'],
      ['Who processes it', 'Our database, authentication and hosting providers process data for us. Delivery partners receive what they need to deliver. Messages you send on WhatsApp are also subject to WhatsApp’s own privacy policy.'],
      ['Browser storage', 'We store your sign-in session, guest bag, wishlist and recent order access keys in your browser.'],
      ['Your choices', 'Contact us to access, correct or delete your information. We may retain records required by law.'],
    ] },
    terms: { title: 'Terms and Conditions', sections: [
      ['Orders', 'Placing an order on this website is a request to buy. It is accepted when we confirm it. We may cancel orders that cannot be fulfilled.'],
      ['Prices and stock', 'Prices are in Indian Rupees and may change. The price recorded on your order applies to it.'],
      ['Payment', 'This website does not collect payments. Pay only using details shared by Designer Diary’s official WhatsApp number. An order stays unpaid until we verify the payment.'],
      ['Content', 'Product colours may look slightly different on different screens. Site content belongs to Designer Diary.'],
      ['Accounts', 'Keep your sign-in details private and tell us about any unauthorised use.'],
    ] },
  };
  const page = pages[kind];
  useSeo({ title: page.title });
  return (
    <>
      <PageHead title={page.title} />
      <div className="wrap max-w-3xl space-y-10 pb-24">
        {page.sections.map(([h, body]) => <section key={h}><h2 className="mb-3 text-xl font-medium">{h}</h2><p className="whitespace-pre-line leading-relaxed text-mute">{body}</p></section>)}
      </div>
    </>
  );
}

export function NotFound() {
  useSeo({ title: 'Page not found', noindex: true });
  return <div className="pt-32"><Empty title="This page is missing from the diary" to="/" action="Go home" /></div>;
}
