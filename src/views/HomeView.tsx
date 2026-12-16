import React from 'react';

interface HomeViewProps {
  onNavigate: (page: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onNavigate }) => {
  const handleNav = (page: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    onNavigate(page);
  };

  return (
    <>
      {/* Hero Section */}
      <section className="bc-hero bc-home-hero">
        <div className="bc-hero-copy">
          <p className="bc-eyebrow">THE NEW NIGERIAN WARDROBE</p>
          <h1>
            Dress like<br />
            <em>you mean it.</em>
          </h1>
          <p className="bc-hero-intro">
            Distinctive pieces for women who move with intention. A little bold, always considered. Handcrafted in Lagos, Nigeria.
          </p>

          <div className="bc-hero-cta-wrapper">
            <a
              href="/shop"
              className="bc-button bc-button-dark"
              onClick={handleNav('shop')}
            >
              Explore the collection <span>↗</span>
            </a>
          </div>

          <div className="bc-hero-foot">
            <span>THE SIGNATURE EDIT</span>
            <span>LAGOS · EVERYWHERE</span>
          </div>
        </div>

        <div className="bc-hero-art">
          <img
            className="bc-hero-photo"
            src="/assets/img/hero.jpg"
            alt="BERBIECLOSET black and silver evening collection look"
            fetchPriority="high"
            decoding="async"
          />
          <div className="bc-hero-scrim" aria-hidden="true" />
          <div className="bc-hero-stamp">
            THE<br />
            ART OF<br />
            <i>GETTING</i><br />
            DRESSED
          </div>
          <span className="bc-photo-caption">FORM / FEELING / FREEDOM</span>
        </div>
      </section>

      {/* Brand Ethos Strip */}
      <div className="bc-ethos-strip">
        <div className="bc-ethos-item">
          <strong>LAGOS CRAFTSMANSHIP</strong>
          <span>Cut and styled with distinctive detail</span>
        </div>
        <div className="bc-ethos-divider" aria-hidden="true">·</div>
        <div className="bc-ethos-item">
          <strong>DIRECT CONCIERGE</strong>
          <span>Orders and sizing confirmed on WhatsApp</span>
        </div>
        <div className="bc-ethos-divider" aria-hidden="true">·</div>
        <div className="bc-ethos-item">
          <strong>GLOBAL DISPATCH</strong>
          <span>Nationwide Nigeria & worldwide delivery</span>
        </div>
      </div>

      {/* Home Quick Links - desktop only; on mobile, these are inside the hamburger menu */}
      <div className="bc-home-links hidden md:flex">
        <a
          href="/shop"
          className="bc-button bc-button-dark"
          onClick={handleNav('shop')}
        >
          Shop the Collection <span>↗</span>
        </a>
        <a
          href="/about"
          className="bc-button bc-button-outline"
          onClick={handleNav('about')}
        >
          Our Story <span>↗</span>
        </a>
        <a
          href="/contact"
          className="bc-button bc-button-outline"
          onClick={handleNav('contact')}
        >
          Get in Touch <span>↗</span>
        </a>
      </div>
    </>
  );
};
