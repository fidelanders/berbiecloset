import React, { useState, useMemo } from 'react';
import { formatPrice } from '../data/products';
import { useCatalog } from '../context/CatalogContext';

interface ShopViewProps {
  onNavigate: (page: string, params?: { id?: number }) => void;
}

const CATEGORIES = ['ALL', 'DRESSES', 'OUTFITS', 'CO-ORDS', 'DENIM', 'TOPS', 'JACKETS'] as const;

export const ShopView: React.FC<ShopViewProps> = ({ onNavigate }) => {
  const { products } = useCatalog();
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const orderedProducts = useMemo(() => {
    // Show newly uploaded pieces (id > 14) first so fresh uploads appear right at the top
    return [...products].sort((a, b) => {
      const aNew = a.id > 14 ? 1 : 0;
      const bNew = b.id > 14 ? 1 : 0;
      if (aNew !== bNew) return bNew - aNew;
      if (aNew && bNew) return b.id - a.id;
      return a.id - b.id;
    });
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'ALL') return orderedProducts;
    return orderedProducts.filter((p) => p.category.toUpperCase() === selectedCategory);
  }, [orderedProducts, selectedCategory]);

  return (
    <section className="bc-page">
      <p className="bc-eyebrow">CURATED FOR THE WAY YOU ARE</p>
      <h1>
        The collection<span>.</span>
      </h1>
      <p className="bc-page-intro">
        Handcrafted silhouettes selected from our Lagos edit and Instagram collection. Tap any piece to view styling details, select your size, or order directly via WhatsApp.
      </p>

      {/* Category filter tabs - responsive horizontal scroll on mobile */}
      <div className="bc-category-scroll">
        <div className="bc-category-tabs">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`bc-category-tab ${selectedCategory === cat ? 'active' : ''}`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="bc-product-grid">
        {filteredProducts.map((p, index) => (
          <article className="bc-product" key={p.id}>
            <a
              href={`/product/${p.id}`}
              className="bc-product-image"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('product', { id: p.id });
              }}
              aria-label={`View ${p.name}`}
            >
              <img
                src={p.image}
                alt={p.name}
                loading={index < 4 ? 'eager' : 'lazy'}
                fetchPriority={index < 2 ? 'high' : 'auto'}
                decoding="async"
                onError={(e) => {
                  if (p.id <= 9) {
                    (e.currentTarget as HTMLImageElement).src = `/assets/img/collection/look-0${p.id}.jpg`;
                  }
                }}
              />
              <span className="bc-product-index">
                {String(p.id).padStart(2, '0')}
              </span>
              <span className="bc-quick-add">
                View piece ↗
              </span>
            </a>

            <div className="bc-product-info">
              <div>
                <h3>{p.name}</h3>
                <p>{p.note}</p>
              </div>
              <strong>{formatPrice(p.price)}</strong>
            </div>

            <div className="bc-preview-note">
              {p.sizes ? `AVAILABLE SIZES ${p.sizes}` : 'LIMITED RUN'}
            </div>
          </article>
        ))}
      </div>

      <p className="bc-catalog-disclaimer">
        Styles and sizes are listed from our Lagos collection. Please confirm current size availability before ordering.
      </p>
    </section>
  );
};
