import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useCart } from '../../../shared/hooks/useCart';
import { formatPrice } from '../../../shared/utils/formatPrice';
import { buildCloudinaryUrl } from '../../../shared/utils/buildCloudinaryUrl';
import { LuCheck } from 'react-icons/lu';

export const ProductCard = ({ product }) => {
  const { addToCart } = useCart();
  const reduce = useReducedMotion();
  const [justAdded, setJustAdded] = useState(false);

  const imageSource = product.image || product.images?.[0]?.url || product.images?.[0];
  const imageUrl = buildCloudinaryUrl(imageSource, { width: 700, height: 840 });
  const isOutOfStock = product.inStock === false || product.stock === 0;
  const currentPrice = Number(product.price);
  const compareAtPrice = Number(product.compareAtPrice);
  const hasDiscount =
    Number.isFinite(currentPrice) &&
    Number.isFinite(compareAtPrice) &&
    compareAtPrice > currentPrice;
  const savings = hasDiscount
    ? Math.round(((compareAtPrice - currentPrice) / compareAtPrice) * 100)
    : 0;

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    addToCart(product, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 2000);
  };

  return (
    <article className="group flex h-full flex-col bg-white">
      <Link to={`/retail/${product.slug}`} className="block focus:outline-none" aria-label={`View ${product.title}`}>
        <div className="relative aspect-[5/6] overflow-hidden bg-surface">
          {imageUrl ? (
            <motion.img
              src={imageUrl}
              alt={product.title}
              loading="lazy"
              width="700"
              height="840"
              whileHover={reduce ? undefined : { scale: 1.035 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="h-full w-full object-cover object-center motion-reduce:transform-none"
            />
          ) : null}
          {product.cardOfferLabel?.trim() ? (
            <span className="absolute left-3 top-3 bg-white px-2.5 py-1.5 font-inter text-[10px] font-semibold uppercase tracking-wide text-ink shadow-sm sm:left-4 sm:top-4">
              {product.cardOfferLabel}
            </span>
          ) : null}
          {isOutOfStock ? (
            <span className="absolute right-3 top-3 bg-white/95 px-2.5 py-1.5 font-inter text-[10px] font-semibold uppercase tracking-wide text-muted sm:right-4 sm:top-4">
              Sold out
            </span>
          ) : null}
        </div>

        <div className="pt-3 sm:pt-4">
          <h3 className="line-clamp-2 font-inter text-sm font-medium leading-snug text-ink sm:text-[15px]">
            {product.title}
          </h3>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 font-inter text-xs sm:text-sm">
            <span className="font-semibold text-ink">{formatPrice(product.price)}</span>
            {hasDiscount ? (
              <>
                <del className="text-muted">{formatPrice(compareAtPrice)}</del>
                <span className="rounded-full bg-[#c74735] px-2.5 py-1 font-inter text-[10px] font-semibold uppercase tracking-wide text-white">
                  Save {savings}%
                </span>
              </>
            ) : null}
          </div>
        </div>
      </Link>

      <button
        type="button"
        onClick={handleAddToCart}
        disabled={isOutOfStock}
        className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 border border-ink px-3 py-2 font-inter text-xs font-medium text-ink transition-colors hover:bg-ink hover:text-white disabled:cursor-not-allowed disabled:border-border disabled:text-muted disabled:hover:bg-white sm:mt-4 sm:min-h-11 sm:text-sm"
      >
        {justAdded ? <LuCheck aria-hidden="true" className="h-4 w-4" /> : null}
        {isOutOfStock ? 'Unavailable' : justAdded ? 'Added to cart' : 'Add to cart'}
      </button>
    </article>
  );
};

export default ProductCard;
