import React, { useState } from 'react';
import { MessageCircle, ShoppingBag, Instagram, ArrowLeft, Check } from 'lucide-react';
import { formatPrice, getWhatsAppUrl, Product } from '../data/products';
import { useCart } from '../context/CartContext';
import { useCatalog } from '../context/CatalogContext';

interface ProductViewProps {
  productId: number;
  onNavigate: (page: string, params?: { id?: number }) => void;
}

export const ProductView: React.FC<ProductViewProps> = ({ productId, onNavigate }) => {
  const { addToCart } = useCart();
  const { products, isLoading } = useCatalog();
  const [added, setAdded] = useState(false);

  // Do not fall back to another look: a stale or deleted link must not show, or add to bag, the wrong product.
  const product: Product | undefined = products.find((p) => p.id === productId);

  const availableSizes = React.useMemo(() => {
    if (!product?.sizes) return ['Standard'];
    if (product.sizes.includes('10–16')) return ['10', '12', '14', '16'];
    if (product.sizes.includes('10–18')) return ['10', '12', '14', '16', '18'];
    if (product.sizes.includes('10–14')) return ['10', '12', '14'];
    return [product.sizes];
  }, [product?.sizes]);

  const [selectedSize, setSelectedSize] = useState<string>(availableSizes[0]);

  if (!product) {
    if (isLoading) {
      return <section className="bc-page bc-product-detail" aria-busy="true" />;
    }
    return (
      <section className="bc-page">
        <p className="bc-eyebrow">Look not found</p>
        <h1>This look is no longer available.</h1>
        <button type="button" className="bc-button bc-button-dark" onClick={() => onNavigate('shop')}>
          Back to collection
        </button>
      </section>
    );
  }

  const handleAdd = () => {
    addToCart(product, selectedSize);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const getWhatsAppMessage = () => {
    const sizeNote = selectedSize ? ` in Size ${selectedSize}` : '';
    const message = `Hello BERBIECLOSET, I would like to make an enquiry about the "${product.name}"${sizeNote}. Is it currently available? Please confirm price and delivery details.`;
    return getWhatsAppUrl(message);
  };

  return (
    <section className="bc-page bc-product-detail">
      {/* Product Image */}
      <div className="bc-product-media">
        <img
          src={product.image}
          alt={product.name}
          className="bc-product-hero-image"
          fetchPriority="high"
          decoding="async"
          onError={(e) => {
            if (product.id <= 9) {
              (e.currentTarget as HTMLImageElement).src = `/assets/img/collection/look-0${product.id}.jpg`;
            }
          }}
        />
        <span className="bc-media-pill">{String(product.id).padStart(2, '0')} · {product.category}</span>
      </div>

      {/* Product Details */}
      <div className="bc-product-summary">
        <p className="bc-eyebrow">
          {product.category} · BERBIECLOSET LAGOS
        </p>
        
        <h1 className="bc-product-title">{product.name}</h1>
        
        <p className="bc-detail-note">{product.note}</p>
        
        <div className="bc-product-price-row">
          <strong className="bc-product-price">{formatPrice(product.price)}</strong>
          <span className="bc-stock-status">Available on order</span>
        </div>

        {/* Size Selection */}
        <div className="bc-size-picker">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-[#b3a17f] uppercase tracking-wider">
              Select Size (UK Standard)
            </span>
            <span className="text-[11px] text-[#8e8067]">True to fit</span>
          </div>

          <div className="bc-size-buttons">
            {availableSizes.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setSelectedSize(size)}
                className={`bc-size-btn ${selectedSize === size ? 'active' : ''}`}
                aria-pressed={selectedSize === size}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        <p className="bc-catalog-disclaimer">
          {product.price
            ? 'Listed from our Instagram feed. Confirm current size availability before immediate payment.'
            : 'Custom size fittings and prices confirmed directly on WhatsApp with our Lagos styling team.'}
        </p>

        <ul className="mt-6 space-y-2 border-t border-[#261f14] pt-5 text-xs text-[#8e8067]">
          <li className="flex items-center gap-2">
            <span className="text-[#c6a15b]">✦</span>
            <span>Handcrafted in Lagos with distinctive artisan finishing</span>
          </li>
          <li className="flex items-center gap-2">
            <span className="text-[#c6a15b]">✦</span>
            <span>Available for express delivery across Nigeria &amp; Worldwide</span>
          </li>
        </ul>

        {/* Action Buttons - Stacked responsively on mobile */}
        <div className="bc-product-actions">
          <button
            type="button"
            className="bc-button bc-button-dark bc-action-primary"
            onClick={handleAdd}
          >
            {added ? (
              <>
                <Check className="w-4 h-4 text-[#100d07]" />
                <span>Added to Bag (Size {selectedSize})</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-4 h-4 text-[#100d07]" />
                <span>Add to Bag (Size {selectedSize})</span>
              </>
            )}
          </button>

          <a
            className="bc-button bc-button-outline bc-action-whatsapp"
            href={getWhatsAppMessage()}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle className="w-4 h-4 text-[#c6a15b]" />
            <span>Enquire on WhatsApp ↗</span>
          </a>

          <a
            className="bc-button bc-button-outline bc-action-instagram"
            href={product.instagramUrl}
            target="_blank"
            rel="noreferrer"
          >
            <Instagram className="w-4 h-4 text-[#c6a15b]" />
            <span>{product.ig ? 'Watch Reel on Instagram ↗' : 'View on Instagram ↗'}</span>
          </a>
        </div>

        {/* Back Link */}
        <div className="mt-8 pt-4 border-t border-[#332a1c]">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 text-xs text-[#c6a15b] hover:text-[#dfbd7b] transition-colors py-2"
            onClick={() => onNavigate('shop')}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to collection</span>
          </button>
        </div>
      </div>
    </section>
  );
};
